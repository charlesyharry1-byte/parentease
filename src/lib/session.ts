import { SESSION_KEY } from "./constants";
import type { SessionUser } from "./types";

export function readSession(): SessionUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SessionUser;
    if (!parsed?.role || !parsed?.id || !parsed?.name) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeSession(session: SessionUser): void {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  window.localStorage.removeItem(SESSION_KEY);
}

export function tapHaptic(): void {
  try {
    window.navigator.vibrate?.(12);
  } catch {
    // Vibration is optional on desktop browsers.
  }
}
