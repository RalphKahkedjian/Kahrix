import uuid

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from agent import Conversation

app = FastAPI(title="Kahrix agent")

# The Expo web version runs on another port, so the browser needs permission to call us.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

MAX_SESSIONS = 100
sessions: dict[str, Conversation] = {}


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=500)
    session_id: str | None = None


class ChatResponse(BaseModel):
    reply: str
    session_id: str
    tools_used: list[str]


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest) -> ChatResponse:
    session_id = request.session_id or str(uuid.uuid4())

    conversation = sessions.get(session_id)
    if conversation is None:
        if len(sessions) >= MAX_SESSIONS:
            raise HTTPException(status_code=429, detail="Too many open conversations, try again later.")
        conversation = Conversation()
        sessions[session_id] = conversation

    reply = conversation.ask(request.message)
    return ChatResponse(reply=reply, session_id=session_id, tools_used=conversation.last_tools)


@app.delete("/chat/{session_id}")
def end_chat(session_id: str) -> dict:
    sessions.pop(session_id, None)
    return {"ended": session_id}