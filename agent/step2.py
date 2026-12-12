import os
from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL")

if not GEMINI_API_KEY:
    raise ValueError("GEMINI_API_KEY not found - check agent/.env")
if not GEMINI_MODEL:
    raise ValueError("GEMINI_MODEL not found - check agent/.env")

client = genai.Client(api_key=GEMINI_API_KEY)

def get_forecast() -> str:
    """Get today's power forecast for the home: battery level over time,
    which source powers the house (EDL, generator, solar or battery),
    and when the first power cut will happen."""
    return "Not implemented yet";

config = types.GenerateContentConfig(
    tools = [get_forecast],
    automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True)
)

response = client.models.generate_content(
    model=GEMINI_MODEL,
    contents="Will my battery last the night?",
    config=config
)

print("Function calls:", response.function_calls)
print("Text:", response.text)
