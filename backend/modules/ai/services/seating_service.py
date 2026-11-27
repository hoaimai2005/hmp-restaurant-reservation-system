"""Intelligent Multi-Criteria Table Seating Recommender."""

from typing import List, Dict, Any, Optional
from backend.modules.ai.config.ai_config import AI_CONFIG

class SeatingRecommenderService:
    WEIGHT_CAPACITY = AI_CONFIG["weights"]["capacity"]
    WEIGHT_PREFERENCES = AI_CONFIG["weights"]["preferences"]
    WEIGHT_ZONE = AI_CONFIG["weights"]["zone"]
    WEIGHT_TIER = AI_CONFIG["weights"]["tier"]

    @classmethod
    def score_table(
        cls,
        table: Dict[str, Any],
        guest_count: int,
        preferences: List[str],
        preferred_zone: Optional[str] = None,
        max_budget: Optional[float] = None,
    ) -> Dict[str, Any]:
        """Compute matching score (0-100) and rationale for a single table."""
        capacity = int(table.get("capacity") or 2)
        min_guests = int(table.get("min_guests") or 1)
        raw_features = table.get("features") or []
        features = [str(f).lower() for f in raw_features if isinstance(f, str)]
        zone = str(table.get("zone") or table.get("area") or "")
        min_spend = float(table.get("min_spend") or 0.0)

        # 1. Capacity Hard Constraints & Fit Score
        if guest_count < min_guests or guest_count > capacity:
            return {"table_id": table.get("id"), "score": 0, "eligible": False, "reasons": ["Guest count mismatch"]}

        wasted_seats = capacity - guest_count
        capacity_score = max(0.0, 1.0 - (wasted_seats * 0.18))

        # 2. Preference Tag Matching
        pref_score = 0.5
        matched_tags = []
        if preferences:
            matches = 0
            for pref in preferences:
                pref_lower = pref.lower()
                for feat in features:
                    if pref_lower in feat or feat in pref_lower:
                        matches += 1
                        matched_tags.append(pref)
                        break
            pref_score = matches / len(preferences)

        # 3. Preferred Zone Matching
        zone_score = 1.0 if preferred_zone and preferred_zone.lower() in zone.lower() else (0.6 if preferred_zone else 0.8)

        # 4. Budget / Min Spend Alignment
        budget_score = 1.0
        if max_budget is not None and min_spend > max_budget:
            budget_score = 0.3

        composite = (
            (capacity_score * cls.WEIGHT_CAPACITY)
            + (pref_score * cls.WEIGHT_PREFERENCES)
            + (zone_score * cls.WEIGHT_ZONE)
            + (budget_score * cls.WEIGHT_TIER)
        ) * 100.0

        reasons = []
        if wasted_seats == 0:
            reasons.append(f"Khớp chính xác số lượng {guest_count} khách")
        elif wasted_seats <= 2:
            reasons.append(f"Không gian ngồi thoải mái ({capacity} chỗ)")
        if matched_tags:
            reasons.append(f"Phù hợp sở thích: {', '.join(set(matched_tags))}")
        if preferred_zone and preferred_zone.lower() in zone.lower():
            reasons.append(f"Đúng khu vực yêu cầu: {zone}")

        return {
            "table_id": table.get("id"),
            "table_number": table.get("table_number"),
            "name": table.get("name") or table.get("table_number"),
            "zone": zone,
            "capacity": capacity,
            "score": round(composite, 1),
            "eligible": True,
            "matched_features": matched_tags,
            "reasons": reasons,
            "position": table.get("position"),
        }

    @classmethod
    def recommend(
        cls,
        available_tables: List[Dict[str, Any]],
        guest_count: int,
        preferences: Optional[List[str]] = None,
        preferred_zone: Optional[str] = None,
        max_budget: Optional[float] = None,
        top_k: int = 4,
    ) -> List[Dict[str, Any]]:
        """Rank and return top-k recommended available tables."""
        prefs = preferences or []
        scored = []
        for tbl in available_tables:
            res = cls.score_table(tbl, guest_count, prefs, preferred_zone, max_budget)
            if res.get("eligible"):
                scored.append(res)
        scored.sort(key=lambda x: x["score"], reverse=True)
        return scored[:top_k]

