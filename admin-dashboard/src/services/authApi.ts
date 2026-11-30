import { captureAdminError } from '../lib/sentry';
import type { AuthSessionItem, AuthTokenResponse, AuthUser } from '../types/admin';

const CONFIGURED_API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/$/, '') ?? '';

const isLocalHost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const API_BASE_URL = CONFIGURED_API_BASE_URL || (isLocalHost ? 'http://127.0.0.1:8000' : '');

function requireApiBaseUrl(): string {
  if (!API_BASE_URL) {
    throw new Error(
      'Backend API URL is not configured. Set VITE_API_BASE_URL in Vercel Environment Variables to your FastAPI backend URL (e.g. https://kova-api.onrender.com) and redeploy.'
    );
  }
  return API_BASE_URL;
}

let memoryAccessToken: string | null = null;
let memoryCsrfToken: string | null = null;
let inFlightRefresh: Promise<AuthTokenResponse | null> | null = null;
let unauthorizedHandler: (() => void) | null = null;

const CSRF_SESSION_HINT_KEY = 'kova_csrf_hint_v1';

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

export function getAccessToken(): string | null {
  return memoryAccessToken;
}

export function getCsrfToken(): string {
  const cookieMatch = document.cookie
    .split('; ')
    .find((row) => row.startsWith('kova_csrf_token='));
  if (cookieMatch) {
    return decodeURIComponent(cookieMatch.split('=')[1] ?? '');
  }
  if (memoryCsrfToken) return memoryCsrfToken;
  try {
    return window.sessionStorage.getItem(CSRF_SESSION_HINT_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setAuthSessionTokens(accessToken: string | null, csrfToken: string | null): void {
  memoryAccessToken = accessToken;
  memoryCsrfToken = csrfToken;
  try {
    if (csrfToken) {
      window.sessionStorage.setItem(CSRF_SESSION_HINT_KEY, csrfToken);
    } else {
      window.sessionStorage.removeItem(CSRF_SESSION_HINT_KEY);
    }
  } catch {
    // Ignore storage restriction
  }
}

export function registerUnauthorizedHandler(handler: () => void): () => void {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) {
      unauthorizedHandler = null;
    }
  };
}

export async function extractApiError(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: string; message?: string };
    return body.detail ?? body.message ?? fallback;
  } catch {
    if (response.status === 404) {
      return 'API endpoint not found (404). Verify VITE_API_BASE_URL points to your running FastAPI backend.';
    }
    return fallback;
  }
}

export async function loginAdminRequest(payload: {
  email: string;
  password: string;
  remember_me: boolean;
}): Promise<AuthTokenResponse> {
  const baseUrl = requireApiBaseUrl();
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await extractApiError(response, 'Unable to sign in.'));
  }
  const data = (await response.json()) as AuthTokenResponse;
  setAuthSessionTokens(data.access_token, data.csrf_token);
  return data;
}

export async function registerAdminRequest(payload: {
  full_name: string;
  email: string;
  phone?: string;
  password: string;
  confirm_password: string;
  invitation_code: string;
}): Promise<AuthUser> {
  const baseUrl = requireApiBaseUrl();
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await extractApiError(response, 'Unable to register administrator account.'));
  }
  return (await response.json()) as AuthUser;
}

export async function refreshAuthSession(): Promise<AuthTokenResponse | null> {
  if (!API_BASE_URL) return null;
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  inFlightRefresh = (async () => {
    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      };
      const csrf = getCsrfToken();
      if (csrf) {
        headers['X-CSRF-Token'] = csrf;
      }
      const response = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers,
      });
      if (!response.ok) {
        setAuthSessionTokens(null, null);
        return null;
      }
      const data = (await response.json()) as AuthTokenResponse;
      setAuthSessionTokens(data.access_token, data.csrf_token);
      return data;
    } catch {
      return null;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

export async function logoutAdminRequest(): Promise<void> {
  if (!API_BASE_URL) {
    setAuthSessionTokens(null, null);
    return;
  }
  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (memoryAccessToken) {
      headers.Authorization = `Bearer ${memoryAccessToken}`;
    }
    const csrf = getCsrfToken();
    if (csrf) {
      headers['X-CSRF-Token'] = csrf;
    }
    await fetch(`${API_BASE_URL}/api/auth/logout`, {
      method: 'POST',
      credentials: 'include',
      headers,
    });
  } finally {
    setAuthSessionTokens(null, null);
  }
}

export async function forgotPasswordRequest(email: string): Promise<{ ok: boolean; message: string }> {
  const baseUrl = requireApiBaseUrl();
  const response = await fetch(`${baseUrl}/api/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email }),
  });
  if (!response.ok) {
    throw new Error(await extractApiError(response, 'Unable to request password reset.'));
  }
  return (await response.json()) as { ok: boolean; message: string };
}

export async function resetPasswordRequest(payload: {
  token: string;
  new_password: string;
  confirm_password: string;
}): Promise<{ ok: boolean; message: string }> {
  const baseUrl = requireApiBaseUrl();
  const response = await fetch(`${baseUrl}/api/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await extractApiError(response, 'Unable to reset password.'));
  }
  return (await response.json()) as { ok: boolean; message: string };
}

export async function authenticatedFetch(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  const baseUrl = requireApiBaseUrl();
  const buildHeaders = () => {
    const headers = new Headers(init.headers);
    if (!headers.has('Accept')) headers.set('Accept', 'application/json');
    if (memoryAccessToken) headers.set('Authorization', `Bearer ${memoryAccessToken}`);
    const csrf = getCsrfToken();
    if (csrf) headers.set('X-CSRF-Token', csrf);
    return headers;
  };

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...init,
      credentials: 'include',
      headers: buildHeaders(),
    });
  } catch (error) {
    captureAdminError(error, { path, stage: 'network' });
    throw error;
  }

  if (response.status === 401) {
    const refreshed = await refreshAuthSession();
    if (refreshed) {
      response = await fetch(`${baseUrl}${path}`, {
        ...init,
        credentials: 'include',
        headers: buildHeaders(),
      });
    } else if (unauthorizedHandler) {
      unauthorizedHandler();
    }
  }

  if (response.status >= 500) {
    captureAdminError(new Error(`Admin API HTTP ${response.status}`), {
      path,
      status: response.status,
    });
  }

  return response;
}

export async function fetchCurrentUserRequest(): Promise<AuthUser> {
  const response = await authenticatedFetch('/api/auth/me');
  if (!response.ok) {
    throw new Error(await extractApiError(response, 'Session expired.'));
  }
  return (await response.json()) as AuthUser;
}

export async function updateProfileRequest(payload: {
  full_name: string;
  phone?: string;
}): Promise<AuthUser> {
  const response = await authenticatedFetch('/api/auth/me', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await extractApiError(response, 'Unable to update profile.'));
  }
  return (await response.json()) as AuthUser;
}

export async function getMySessionsRequest(): Promise<AuthSessionItem[]> {
  const response = await authenticatedFetch('/api/auth/sessions');
  if (!response.ok) {
    throw new Error(await extractApiError(response, 'Unable to load active sessions.'));
  }
  return (await response.json()) as AuthSessionItem[];
}

export async function revokeSessionRequest(sessionId: string): Promise<void> {
  const response = await authenticatedFetch(`/api/auth/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new Error(await extractApiError(response, 'Unable to revoke session.'));
  }
}
