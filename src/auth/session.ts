import { AUTH_KEY, AUTH_SHIFT } from './crypto';

const STORAGE_KEY = 'jejak-sayap-auth-session-v1';
export const UNAUTHORIZED_EVENT = 'jejak-sayap:unauthorized';

export interface AuthSession {
  token: string;
  username: string;
  expiresAt: number;
}

export function readSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (
      typeof parsed.token !== 'string' ||
      typeof parsed.username !== 'string' ||
      typeof parsed.expiresAt !== 'number'
    ) {
      return null;
    }
    return { token: parsed.token, username: parsed.username, expiresAt: parsed.expiresAt };
  } catch {
    return null;
  }
}

export function saveSession(session: AuthSession): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Storage bisa penuh atau dinonaktifkan; sesi tetap berlaku di memori.
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Abaikan kegagalan storage.
  }
}

export function activeSession(): AuthSession | null {
  const session = readSession();
  if (!session || session.expiresAt <= Date.now()) {
    clearSession();
    return null;
  }
  return session;
}

/** Fetch dengan token sesi terenkripsi; otomatis logout saat server menolak sesi. */
export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const session = activeSession();
  const headers = new Headers(init.headers);
  if (session) headers.set('x-session-token', session.token);

  const response = await fetch(input, { ...init, headers, credentials: 'same-origin' });
  if (response.status === 401) {
    clearSession();
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }
  return response;
}

/** Ringkasan skema kriptografi untuk ditampilkan di UI login. */
export function cryptoSummary(): string {
  const maskedKey = AUTH_KEY.length <= 2 ? '••' : `${AUTH_KEY[0]}${'•'.repeat(AUTH_KEY.length - 2)}${AUTH_KEY[AUTH_KEY.length - 1]}`;
  return `Caesar (k=${AUTH_SHIFT}) → Vigenère (kunci ${maskedKey})`;
}
