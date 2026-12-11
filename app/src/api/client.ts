// HTTP client for the Kahrix API server (engine/tools/kahrix_server.cpp).

import Constants from 'expo-constants';
import { Platform } from 'react-native';

import type { Forecast, Home, Load, RunCheck, SimConfig } from './types';

const API_PORT = 8090;
const TIMEOUT_MS = 8000;

/**
 * Where the server is:
 * 1. EXPO_PUBLIC_API_URL from app/.env, if set (e.g. http://192.168.1.20:8090).
 * 2. In the browser: the host the page was loaded from.
 * 3. In Expo Go: the host of the Expo dev server, i.e. the PC running
 *    `npx expo start`, which is also where kahrix_server runs.
 */
export function apiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL;
  if (configured) {
    return configured.replace(/\/+$/, '');
  }

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `http://${window.location.hostname}:${API_PORT}`;
  }

  // hostUri looks like "192.168.1.20:8081"; keep the host, swap the port.
  const devHost = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${devHost ?? 'localhost'}:${API_PORT}`;
}

/** An error with a message that can be shown to the user as is. */
export class ApiError extends Error {}

async function post<T>(path: string, body: unknown): Promise<T> {
  const url = `${apiBaseUrl()}${path}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(`Can't reach the Kahrix server at ${apiBaseUrl()}. Is kahrix_server running?`);
  } finally {
    clearTimeout(timer);
  }

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data ? String(data.error) : `HTTP ${response.status}`;
    throw new ApiError(`Server error: ${message}`);
  }
  return data as T;
}

export function simulate(home: Home, config: SimConfig): Promise<Forecast> {
  return post<Forecast>('/api/simulate', { home, config });
}

export function canRun(home: Home, appliance: Load, config: SimConfig): Promise<RunCheck> {
  return post<RunCheck>('/api/can_run', { home, appliance, config });
}

/** Earliest start (minutes) at which the appliance causes no new cut, or NO_TIME. */
export async function bestStart(
  home: Home,
  watts: number,
  durationMin: number,
  config: SimConfig,
): Promise<number> {
  const result = await post<{ start_min: number }>('/api/best_start', {
    home,
    watts,
    duration_min: durationMin,
    config,
  });
  return result.start_min;
}
