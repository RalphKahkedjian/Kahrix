import os

import httpx
from dotenv import load_dotenv
from google import genai
from google.genai import types

from home import DEMO_HOME, fmt, forecast_config

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL")
KAHRIX_API = os.getenv("KAHRIX_API", "http://localhost:8090")

if not GEMINI_API_KEY:
    raise ValueError("GEMINI_API_KEY not found - check agent/.env")
if not GEMINI_MODEL:
    raise ValueError("GEMINI_MODEL not found - check agent/.env")

client = genai.Client(api_key=GEMINI_API_KEY)


def source_of(step: dict) -> str:
    if step["unmet_w"] > 0:
        return "Power cut"
    if step["grid_name"]:
        return step["grid_name"]
    if step["solar_w"] >= step["load_w"]:
        return "Solar"
    return "Battery"


def get_forecast() -> dict:
    """Get the home's power forecast for the next 24 hours: battery level now and
    at its lowest, when the first power cut happens (if any), and which source
    powers the house over time (EDL, Generator, Solar, Battery, or Power cut)."""
    response = httpx.post(
        f"{KAHRIX_API}/api/simulate",
        json={"home": DEMO_HOME, "config": forecast_config()},
        timeout=10,
    )
    response.raise_for_status()
    forecast = response.json()
    steps = forecast["steps"]

    # Compress 96 steps into a few "from - to: source" periods.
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


TOOLS = {"get_forecast": get_forecast}

config = types.GenerateContentConfig(
    tools=[get_forecast],
    automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True),
)

question = "Will my battery last the night?"
contents = [types.Content(role="user", parts=[types.Part(text=question)])]

response = client.models.generate_content(model=GEMINI_MODEL, contents=contents, config=config)

# The agent loop: as long as the model asks for tools, run them and send back the results.
while response.function_calls:
    contents.append(response.candidates[0].content)  # the model's request, kept in the history

    for call in response.function_calls:
        print(f"[tool] {call.name}({call.args})")
        result = TOOLS[call.name](**(call.args or {}))
        contents.append(types.Content(
            role="user",
            parts=[types.Part.from_function_response(name=call.name, response={"result": result})],
        ))

    response = client.models.generate_content(model=GEMINI_MODEL, contents=contents, config=config)

print(response.text)