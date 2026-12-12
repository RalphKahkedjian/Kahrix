import os
from dotenv import load_dotenv
from google import genai

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL")

if not GEMINI_API_KEY:
  raise ValueError("Gemini API key not found")

if not GEMINI_MODEL:
  raise ValueError("GEMINI MODEL not found")

client = genai.Client(api_key=GEMINI_API_KEY)

response = client.models.generate_content(
  model=GEMINI_MODEL,
  contents="In one sentence, what is a generator subscription in Lebanon?",
)

print(response.text)