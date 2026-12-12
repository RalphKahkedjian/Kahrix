from datetime import datetime

MINUTES_PER_DAY = 1440
STEP_MIN = 15
VOLTS = 220.0  # same as kMainsVoltage in engine/include/kahrix/units.hpp

APPLIANCES = {
    "water heater":    {"watts": 2000, "duration_min": 60},
    "washing machine": {"watts": 800,  "duration_min": 90},
    "air conditioner": {"watts": 1200, "duration_min": 120},
    "iron":            {"watts": 1200, "duration_min": 30},
    "kettle":          {"watts": 2200, "duration_min": 15},
    "microwave":       {"watts": 1000, "duration_min": 15},
}


def every_day(start_hour: int, end_hour: int, days: int = 2) -> list[dict]:
    """A daily window repeated for tomorrow too, in minutes since midnight today."""
    return [
        {"start_min": start_hour * 60 + d * MINUTES_PER_DAY,
         "end_min": end_hour * 60 + d * MINUTES_PER_DAY}
        for d in range(days)
    ]


DEMO_HOME = {
    "base_load_w": 350,
    "battery": {
        "capacity_wh": 5000,
        "charge_wh": 5000 * 0.6,
        "min_soc": 0.2,
        "max_charge_w": 2000,
        "max_discharge_w": 3000,
    },
    "solar": {"peak_w": 2400},
    "grid": [
        {"name": "EDL", "max_w": 4000, "on": every_day(6, 9)},
        {"name": "Generator", "max_w": 5 * VOLTS, "on": every_day(17, 23)},
    ],
    "loads": [],
}


def now_step_min() -> int:
    """The current time in minutes since midnight, rounded down to a 15-minute step."""
    now = datetime.now()
    minutes = now.hour * 60 + now.minute
    return minutes - minutes % STEP_MIN


def forecast_config() -> dict:
    return {"start_min": now_step_min(), "horizon_min": MINUTES_PER_DAY, "step_min": STEP_MIN}


def fmt(minutes: int) -> str:
    """Minutes since midnight today -> 'HH:MM', or 'HH:MM tomorrow'."""
    day, m = divmod(minutes, MINUTES_PER_DAY)
    text = f"{m // 60:02d}:{m % 60:02d}"
    return text + " tomorrow" if day >= 1 else text