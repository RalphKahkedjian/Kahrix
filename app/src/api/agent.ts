// HTTP client for the Kahrix AI agent (agent/server.py, FastAPI + Gemini).

import { ApiError, apiBaseUrl } from './client';

const AGENT_PORT = 8091;
// The agent may call the model and several engine tools before it answers.
const TIMEOUT_MS = 60000;

export type ChatReply = {
  reply: string;
  session_id: string;
  tools_used: string[];
};

/**
 * Where the agent is: EXPO_PUBLIC_AGENT_URL if set, otherwise the same host
 * as the C++ server (see apiBaseUrl) on port 8091.
 */
export function agentBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_AGENT_URL;
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  const host = apiBaseUrl().replace(/:\d+$/, '');
  return `${host}:${AGENT_PORT}`;
}

const unreachable = () =>
  new ApiError(`Can't reach the Kahrix agent at ${agentBaseUrl()}. Is agent/server.py running?`);

/** FastAPI puts errors in `detail`: a string, or a list of validation errors. */
function errorMessage(data: unknown, status: number): string {
  if (data && typeof data === 'object' && 'detail' in data) {
    const detail = (data as { detail: unknown }).detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail) && detail[0] && typeof detail[0] === 'object' && 'msg' in detail[0]) {
      return String(detail[0].msg);
    }
  }
  return `HTTP ${status}`;
}

/** Send a message. Leave sessionId out to start a new conversation. */
export async function sendChat(message: string, sessionId?: string | null): Promise<ChatReply> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${agentBaseUrl()}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sessionId ? { message, session_id: sessionId } : { message }),
      signal: controller.signal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') {
      throw new ApiError('The agent took too long to answer. Try again.');
    }
    throw unreachable();
  } finally {
    clearTimeout(timer);
  }

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(`Agent error: ${errorMessage(data, response.status)}`);
  }
  return data as ChatReply;
}

/** End a conversation on the server. Failures are ignored: the screen is cleared either way. */
export async function endChat(sessionId: string): Promise<void> {
  try {
    await fetch(`${agentBaseUrl()}/chat/${encodeURIComponent(sessionId)}`, { method: 'DELETE' });
  } catch {
    // Agent not reachable: nothing to clean up on our side.
  }
}
