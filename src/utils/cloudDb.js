const SIGNUPS_KEY = 'alpha_gym_signups_v1';
const SIGNUP_COMPLETED_KEY = 'alpha_signup_completed_v1';
const ADMIN_TOKEN_KEY = 'alpha_admin_jwt_v1';
export const CLOUDFLARE_API_URL =
  import.meta.env.VITE_CLOUDFLARE_API_URL || 'https://alpha-gym-api.momosh991.workers.dev';

export function getAdminToken() {
  try {
    return sessionStorage.getItem(ADMIN_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAdminToken(token) {
  try {
    if (token) {
      sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    }
  } catch {
    // Ignore storage error
  }
}

function authHeaders(extra = {}) {
  const token = getAdminToken();
  return token ? { Authorization: `Bearer ${token}`, ...extra } : { ...extra };
}

export async function loginAdmin(password) {
  const res = await fetch(`${CLOUDFLARE_API_URL}/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, status: res.status, error: data.error || 'Login failed' };
  }
  if (data.token) {
    setAdminToken(data.token);
  }
  return { ok: true, expiresAt: data.expiresAt };
}

export async function logoutAdmin() {
  setAdminToken('');
  try {
    await fetch(`${CLOUDFLARE_API_URL}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // Ignore network errors during logout
  }
}

export async function checkAdminSession() {
  const token = getAdminToken();
  if (!token) return false;
  try {
    const res = await fetch(`${CLOUDFLARE_API_URL}/auth/session`, {
      credentials: 'include',
      headers: authHeaders(),
    });
    if (!res.ok) {
      setAdminToken('');
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function hasCompletedSignup() {
  try {
    return localStorage.getItem(SIGNUP_COMPLETED_KEY) === '1';
  } catch {
    return false;
  }
}

export function markSignupCompleted() {
  try {
    localStorage.setItem(SIGNUP_COMPLETED_KEY, '1');
  } catch {
    // Ignore storage error
  }
}

export function getSavedSignups() {
  try {
    const raw = localStorage.getItem(SIGNUPS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function saveSignupRecord(record) {
  const entry = {
    id: `REG-${Date.now()}`,
    ...record,
    createdAt: new Date().toISOString(),
  };

  try {
    const existing = getSavedSignups();
    localStorage.setItem(SIGNUPS_KEY, JSON.stringify([entry, ...existing]));
    markSignupCompleted();
  } catch {
    // Ignore local storage error
  }

  try {
    await fetch(`${CLOUDFLARE_API_URL}/signups`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    });
  } catch {
    // Offline fallback stays in localStorage
  }

  return entry;
}

export async function fetchSignupsFromCloud() {
  try {
    const res = await fetch(`${CLOUDFLARE_API_URL}/signups`, {
      credentials: 'include',
      headers: authHeaders(),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (Array.isArray(data.signups)) {
      localStorage.setItem(SIGNUPS_KEY, JSON.stringify(data.signups));
      return data.signups;
    }
  } catch {
    // Fallback to localStorage
  }
  return null;
}

export async function fetchMembersFromCloud() {
  try {
    const res = await fetch(`${CLOUDFLARE_API_URL}/members`, {
      credentials: 'include',
      headers: authHeaders(),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (Array.isArray(data.members) && data.members.length > 0) {
      return data.members;
    }
  } catch {
    // Fallback to localStorage
  }
  return null;
}

export async function syncMembersToCloud(members) {
  try {
    await fetch(`${CLOUDFLARE_API_URL}/members`, {
      method: 'PUT',
      credentials: 'include',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ members }),
    });
  } catch {
    // Offline fallback stays in localStorage
  }
}

export async function fetchLogsFromCloud() {
  try {
    const res = await fetch(`${CLOUDFLARE_API_URL}/logs`, {
      credentials: 'include',
      headers: authHeaders(),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (Array.isArray(data.logs)) {
      return data.logs;
    }
  } catch {
    // Fallback to localStorage
  }
  return null;
}

export async function saveLogToCloud(logEntry) {
  try {
    await fetch(`${CLOUDFLARE_API_URL}/logs`, {
      method: 'POST',
      credentials: 'include',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(logEntry),
    });
  } catch {
    // Offline fallback stays in localStorage
  }
}

export async function checkApiHealth() {
  try {
    const res = await fetch(`${CLOUDFLARE_API_URL}/health`);
    return res.ok;
  } catch {
    return false;
  }
}
