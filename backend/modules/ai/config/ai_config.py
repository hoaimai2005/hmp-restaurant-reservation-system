"""AI & Machine Learning Configuration."""

import os

AI_CONFIG = {
    "model_name": os.environ.get("AI_MODEL_NAME", "gemini-1.5-flash"),
    "temperature": float(os.environ.get("AI_TEMPERATURE", "0.7")),
    "occupancy_threshold": float(os.environ.get("AI_OCCUPANCY_THRESHOLD", "0.85")),
    "weights": {
        "capacity": 0.40,
        "preferences": 0.35,
        "zone": 0.15,
        "tier": 0.10
    }
}

