"""AI Request & Response Data Models / Wrappers."""

from typing import List, Dict, Any, Optional

class RecommendationRequest:
    def __init__(
        self,
        guest_count: int,
        preferences: Optional[List[str]] = None,
        preferred_zone: Optional[str] = None,
        max_budget: Optional[float] = None,
        top_k: int = 4
    ):
        self.guest_count = guest_count
        self.preferences = preferences or []
        self.preferred_zone = preferred_zone
        self.max_budget = max_budget
        self.top_k = top_k

class OccupancyForecastResult:
    def __init__(
        self,
        target_date: str,
        is_weekend: bool,
        total_tables: int,
        peak_hour: Optional[str],
        peak_occupancy: int,
        hourly_forecast: List[Dict[str, Any]]
    ):
        self.target_date = target_date
        self.is_weekend = is_weekend
        self.total_tables = total_tables
        self.peak_hour = peak_hour
        self.peak_occupancy = peak_occupancy
        self.hourly_forecast = hourly_forecast

