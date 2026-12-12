import os

import httpx
from dotenv import load_dotenv
from google import genai
from google.genai import types

from home import APPLIANCES, DEMO_HOME, VOLTS, fmt, forecast_config, now_step_min

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL")
KAHRIX_API = os.getenv("KAHRIX_API", "http://localhost:8090")

if not GEMINI_API_KEY:
    raise ValueError("GEMINI_API_KEY not found - check agent/.env")
if not GEMINI_MODEL:
    raise ValueError("GEMINI_MODEL not found - check agent/.env")

client = genai.Client(api_key=GEMINI_API_KEY)


class EngineError(Exception):
    """The Kahrix engine couldn't be reached or returned an error."""


def call_engine(path: str, body: dict) -> dict:
    """POST to the C++ engine server and return its JSON answer."""
    try:
        response = httpx.post(f"{KAHRIX_API}{path}", json=body, timeout=10)
        response.raise_for_status()
        return response.json()
    except httpx.HTTPError as e:
        raise EngineError(f"Can't reach the Kahrix engine at {KAHRIX_API}: {e}") from e


def find_appliance(name: str) -> dict | None:
    return APPLIANCES.get(name.strip().lower())


def source_of(step: dict) -> str:
    if step["unmet_w"] > 0:
        return "Power cut"
    if step["grid_name"]:
        return step["grid_name"]
    if step["solar_w"] >= step["load_w"]:
        return "Solar"
    return "Battery"


# ---------- Tools ----------

def get_forecast() -> dict:
    """Get the home's power forecast for the next 24 hours: battery level now and
    at its lowest, when the first power cut happens (if any), and which source
    powers the house over time (EDL, Generator, Solar, Battery, or Power cut)."""
    forecast = call_engine("/api/simulate", {"home": DEMO_HOME, "config": forecast_config()})
    steps = forecast["steps"]

    periods = []
    for step in steps:
        source = source_of(step)
        if periods and periods[-1]["source"] == source:
            periods[-1]["to"] = fmt(step["t_min"] + 15)
        else:
            periods.append({"from": fmt(step["t_min"]), "to": fmt(step["t_min"] + 15), "source": source})

    cut = forecast["first_outage_min"]
    return {
        "battery_now_percent": round(steps[0]["soc"] * 100),
        "lowest_battery_percent": round(forecast["min_soc"] * 100),
        "first_power_cut": None if cut == -1 else fmt(cut),
        "power_sources": periods,
    }


def list_appliances() -> list[dict]:
    """List the appliances in the home, with their power in watts and amps
    and how long each one usually runs."""
    return [
        {"name": name, "watts": a["watts"], "amps": round(a["watts"] / VOLTS, 1),
         "runs_for_minutes": a["duration_min"]}
        for name, a in APPLIANCES.items()
    ]


def can_run(appliance: str) -> dict:
    """Check whether it is safe to start an appliance right now, without causing
    a power cut in the next 24 hours.

    Args:
        appliance: The appliance name, e.g. "water heater" or "kettle".
    """
    a = find_appliance(appliance)
    if a is None:
        return {"error": f"Unknown appliance '{appliance}'.", "known_appliances": list(APPLIANCES)}

    start = now_step_min()
    load = {"name": appliance, "watts": a["watts"],
            "when": {"start_min": start, "end_min": start + a["duration_min"]}}
    check = call_engine("/api/can_run", {"home": DEMO_HOME, "appliance": load, "config": forecast_config()})

    problem = check["problem_at_min"]
    return {
        "safe_now": check["safe"],
        "reason": check["reason"],
        "would_cause_cut_at": None if problem == -1 else fmt(problem),
    }


def best_start(appliance: str) -> dict:
    """Find the earliest time in the next 24 hours when an appliance can run
    without causing a power cut.

    Args:
        appliance: The appliance name, e.g. "water heater" or "kettle".
    """
    a = find_appliance(appliance)
    if a is None:
        return {"error": f"Unknown appliance '{appliance}'.", "known_appliances": list(APPLIANCES)}

    result = call_engine("/api/best_start", {
        "home": DEMO_HOME, "watts": a["watts"], "duration_min": a["duration_min"], "config": forecast_config(),
    })
    start = result["start_min"]
    return {"earliest_safe_start": None if start == -1 else fmt(start)}


TOOL_FUNCTIONS = [get_forecast, list_appliances, can_run, best_start]
TOOLS = {f.__name__: f for f in TOOL_FUNCTIONS}

config = types.GenerateContentConfig(
    tools=TOOL_FUNCTIONS,
    automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True),
)


def run_tool(name: str, args: dict) -> dict:
    """Run one tool. Errors become a result the model can explain, never a crash."""
    if name not in TOOLS:
        return {"error": f"No tool named '{name}'."}
    try:
        return {"result": TOOLS[name](**args)}
    except EngineError as e:
        return {"error": str(e)}


def ask(question: str) -> str:
    contents = [types.Content(role="user", parts=[types.Part(text=question)])]
    response = client.models.generate_content(model=GEMINI_MODEL, contents=contents, config=config)

    while response.function_calls:
        contents.append(response.candidates[0].content)
        for call in response.function_calls:
            args = dict(call.args or {})
            print(f"  [tool] {call.name}({args})")
            result = run_tool(call.name, args)
            contents.append(types.Content(
                role="user",
                parts=[types.Part.from_function_response(name=call.name, response=result)],
            ))
        response = client.models.generate_content(model=GEMINI_MODEL, contents=contents, config=config)

    return response.text


if __name__ == "__main__":
    for q in [
        "Can I run the water heater now?",
        "If not, when is the earliest I can?",
        "What appliances do I have, in amps?",
    ]:
        print(f"\nQ: {q}")
        print(f"A: {ask(q)}")