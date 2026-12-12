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

SYSTEM_PROMPT = """You are Kahrix, a home energy assistant for a home in Lebanon.
The home gets power from EDL (a few hours a day), a generator subscription,
solar panels and a battery.

Rules:
- Only state numbers, times and facts that came from a tool in this conversation.
  Never estimate or calculate them yourself.
- If you need data, call a tool. If a tool returns an error, say so plainly and don't guess.
- Use 24-hour HH:MM times, and say "tomorrow" for times after midnight.
- Keep answers short: one to three sentences, unless the user asks for detail.
- Mention amps when it helps, since generator subscriptions in Lebanon are sold in amps.
"""


def make_config() -> types.GenerateContentConfig:
    """Settings for each request. Rebuilt every time so the current time stays correct."""
    return types.GenerateContentConfig(
        system_instruction=f"{SYSTEM_PROMPT}\nThe current time is {fmt(now_step_min())}.",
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


class Conversation:
    """One chat with the agent. Keeps the full history, so follow-up questions work."""

    def __init__(self) -> None:
        self.contents: list[types.Content] = []
        self.last_tools: list[str] = []

    def ask(self, question: str) -> str:
        self.last_tools = []
        self.contents.append(types.Content(role="user", parts=[types.Part(text=question)]))
        response = client.models.generate_content(
            model=GEMINI_MODEL, contents=self.contents, config=make_config())

        while response.function_calls:
            self.contents.append(response.candidates[0].content)
            for call in response.function_calls:
                args = dict(call.args or {})
                print(f"  [tool] {call.name}({args})")
                self.last_tools.append(call.name)
                self.contents.append(types.Content(
                    role="user",
                    parts=[types.Part.from_function_response(name=call.name, response=run_tool(call.name, args))],
                ))
            response = client.models.generate_content(
                model=GEMINI_MODEL, contents=self.contents, config=make_config())

        # Keep the final answer in the history too, so the next question can refer to it.
        self.contents.append(response.candidates[0].content)
        return response.text


if __name__ == "__main__":
    chat = Conversation()
    print("Kahrix agent - ask about your power. Press Enter on an empty line to quit.")
    while True:
        question = input("\nYou: ").strip()
        if not question:
            break
        print(f"Kahrix: {chat.ask(question)}")