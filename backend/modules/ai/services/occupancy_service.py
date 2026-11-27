"""AI Occupancy Predictor Service."""

from datetime import datetime
from typing import List, Dict, Any

class OccupancyPredictorService:
    WEEKDAY_BASELINE = {
        "08:00": 10, "08:30": 12, "09:00": 15, "09:30": 15,
        "10:00": 18, "10:30": 20, "11:00": 25, "11:30": 35,
        "12:00": 65, "12:30": 75, "13:00": 60, "13:30": 40,
        "14:00": 25, "14:30": 18, "15:00": 15, "15:30": 15,
        "16:00": 18, "16:30": 20, "17:00": 25, "17:30": 35,
        "18:00": 55, "18:30": 78, "19:00": 85, "19:30": 88,
        "20:00": 80, "20:30": 65, "21:00": 45, "21:30": 30,
        "22:00": 15
    }

    WEEKEND_BASELINE = {
        "08:00": 15, "08:30": 18, "09:00": 22, "09:30": 25,
        "10:00": 28, "10:30": 30, "11:00": 35, "11:30": 50,
        "12:00": 80, "12:30": 90, "13:00": 85, "13:30": 65,
        "14:00": 40, "14:30": 28, "15:00": 22, "15:30": 22,
        "16:00": 25, "16:30": 30, "17:00": 40, "17:30": 60,
        "18:00": 82, "18:30": 94, "19:00": 96, "19:30": 98,
        "20:00": 92, "20:30": 84, "21:00": 65, "21:30": 45,
        "22:00": 25
    }

    @classmethod
    def get_busy_level(cls, occupancy_pct: int) -> str:
        if occupancy_pct >= 85:
            return "Cao điểm (Peak Rush)"
        if occupancy_pct >= 60:
            return "Đông đúc (Moderate)"
        if occupancy_pct >= 30:
            return "Thoáng đãng (Relaxed)"
        return "Yên tĩnh (Quiet)"

    @classmethod
    def predict_day(
        cls,
        target_date: str,
        total_tables: int,
        active_reservations: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        """Predict hourly occupancy curve for target_date (YYYY-MM-DD)."""
        try:
            dt = datetime.strptime(target_date, "%Y-%m-%d")
            is_weekend = dt.weekday() >= 4
        except Exception:
            is_weekend = False

        baseline = cls.WEEKEND_BASELINE if is_weekend else cls.WEEKDAY_BASELINE

        booked_by_slot: Dict[str, int] = {}
        for res in active_reservations:
            slot = res.get("time_slot")
            if slot:
                booked_by_slot[slot] = booked_by_slot.get(slot, 0) + 1

        forecast = []
        peak_slot = None
        peak_occupancy = -1

        for slot, base_pct in baseline.items():
            actual_booked = booked_by_slot.get(slot, 0)
            actual_pct = (actual_booked / max(total_tables, 1)) * 100.0

            blended = round((base_pct * 0.4) + (min(100.0, actual_pct * 1.5) * 0.6))
            blended = max(10, min(100, blended))

            if blended > peak_occupancy:
                peak_occupancy = blended
                peak_slot = slot

            forecast.append({
                "time_slot": slot,
                "occupancy_rate": blended,
                "busy_level": cls.get_busy_level(blended),
                "booked_count": actual_booked,
                "available_tables": max(0, total_tables - actual_booked),
            })

        return {
            "date": target_date,
            "is_weekend": is_weekend,
            "total_tables": total_tables,
            "peak_hour": peak_slot,
            "peak_occupancy": peak_occupancy,
            "hourly_forecast": forecast,
        }

