const SIGNUPS_KEY = 'alpha_gym_signups_v1';
const SIGNUP_COMPLETED_KEY = 'alpha_signup_completed_v1';
const SUBMITTED_PHONE_KEY = 'alpha_submitted_phone_v1';
const ADMIN_TOKEN_KEY = 'alpha_admin_jwt_v1';
const ADMIN_ROLE_KEY = 'alpha_admin_role_v1';
const ADMIN_USER_KEY = 'alpha_admin_user_v1';
export const CLOUDFLARE_API_URL =
  import.meta.env.VITE_CLOUDFLARE_API_URL || 'https://alpha-gym-api.momosh991.workers.dev';

export function getAdminRole() {
  try {
    return sessionStorage.getItem(ADMIN_ROLE_KEY) || 'owner';
  } catch {
    return 'owner';
  }
}

export function getAdminUsername() {
  try {
    return sessionStorage.getItem(ADMIN_USER_KEY) || 'owner';
  } catch {
    return 'owner';
  }
}

export function getAdminToken() {
  try {
    return sessionStorage.getItem(ADMIN_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAdminToken(token) {
  try {
    if (token) sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
    else sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {
    // Ignore storage error
  }
}

function authHeaders(extra = {}) {
  const token = getAdminToken();
  return token ? { Authorization: `Bearer ${token}`, ...extra } : { ...extra };
}

export async function loginAdmin(password, username = '') {
  const res = await fetch(`${CLOUDFLARE_API_URL}/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password, username: username || undefined }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, status: res.status, error: data.error || 'Login failed' };
  if (data.token) setAdminToken(data.token);
  try {
    if (data.role) sessionStorage.setItem(ADMIN_ROLE_KEY, data.role);
    if (data.user) sessionStorage.setItem(ADMIN_USER_KEY, data.user);
  } catch {
    // Ignore storage error
  }
  return { ok: true, expiresAt: data.expiresAt, user: data.user || 'owner', role: data.role || 'owner' };
}

export async function logoutAdmin() {
  setAdminToken('');
  try {
    sessionStorage.removeItem(ADMIN_ROLE_KEY);
    sessionStorage.removeItem(ADMIN_USER_KEY);
    await fetch(`${CLOUDFLARE_API_URL}/auth/logout`, { method: 'POST', credentials: 'include' });
  } catch {
    // Ignore
  }
}

export async function checkAdminSession() {
  const token = getAdminToken();
  if (!token) return null;
  try {
    const res = await fetch(`${CLOUDFLARE_API_URL}/auth/session`, {
      credentials: 'include',
      headers: authHeaders(),
    });
    if (!res.ok) {
      setAdminToken('');
      return null;
    }
    const data = await res.json().catch(() => ({}));
    try {
      if (data.role) sessionStorage.setItem(ADMIN_ROLE_KEY, data.role);
      if (data.user) sessionStorage.setItem(ADMIN_USER_KEY, data.user);
    } catch {
      // Ignore
    }
    return { authenticated: true, user: data.user || 'owner', role: data.role || 'owner' };
  } catch {
    return null;
  }
}

export function hasCompletedSignup() {
  try {
    return localStorage.getItem(SIGNUP_COMPLETED_KEY) === '1';
  } catch {
    return false;
  }
}

export function markSignupCompleted(phone) {
  try {
    localStorage.setItem(SIGNUP_COMPLETED_KEY, '1');
    if (phone) localStorage.setItem(SUBMITTED_PHONE_KEY, phone);
  } catch {
    // Ignore
  }
}

export function getSubmittedPhone() {
  try {
    return localStorage.getItem(SUBMITTED_PHONE_KEY) || '';
  } catch {
    return '';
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

// ─── PUBLIC API ───────────────────────────────────────────────────────────────
export async function fetchPublicMedia() {
  try {
    const res = await fetch(`${CLOUDFLARE_API_URL}/api/media`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.media) ? data.media : [];
  } catch {
    return [];
  }
}

export async function fetchPublicOffers() {
  try {
    const res = await fetch(`${CLOUDFLARE_API_URL}/api/offers`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.offers) ? data.offers : [];
  } catch {
    return [];
  }
}

export async function submitRegistration(payload) {
  const res = await fetch(`${CLOUDFLARE_API_URL}/api/registrations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, error: data.error || 'تعذر حفظ البيانات' };
  }
  if (data.registration?.phone) {
    markSignupCompleted(data.registration.phone);
  }
  return { ok: true, duplicate: Boolean(data.duplicate), registration: data.registration };
}

export async function logWhatsAppClickIfSubmitted() {
  const phone = getSubmittedPhone();
  if (!phone) return;
  try {
    await fetch(`${CLOUDFLARE_API_URL}/api/registrations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, source: 'whatsapp_click' }),
    });
  } catch {
    // Ignore
  }
}

export async function saveSignupRecord(record) {
  return submitRegistration({
    full_name: record.name,
    phone: record.phone,
    goal: record.goal || 'muscle',
    preferred_time: record.preferredTime || '',
    source: record.source || 'hero_form',
    consent: true,
    notes: record.notes || '',
  });
}

// ─── ADMIN API (JWT REQUIRED) ─────────────────────────────────────────────────
export async function fetchAdminRegistrations({ q = '', status = 'all', source = 'all', sort = 'desc', page = 1, limit = 15 } = {}) {
  const params = new URLSearchParams({ q, status, source, sort, page: String(page), limit: String(limit) });
  const res = await fetch(`${CLOUDFLARE_API_URL}/api/admin/registrations?${params}`, {
    credentials: 'include',
    headers: authHeaders(),
  });
  if (!res.ok) return null;
  return res.json();
}

export async function updateAdminRegistration(id, patch) {
  const res = await fetch(`${CLOUDFLARE_API_URL}/api/admin/registrations/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(patch),
  });
  return res.ok ? res.json() : null;
}

export async function deleteAdminRegistration(id) {
  const res = await fetch(`${CLOUDFLARE_API_URL}/api/admin/registrations/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: authHeaders(),
  });
  return res.ok;
}

export async function convertAdminRegistration(id, memberPayload) {
  const res = await fetch(`${CLOUDFLARE_API_URL}/api/admin/registrations/${encodeURIComponent(id)}/convert`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(memberPayload),
  });
  return res.ok ? res.json() : null;
}

export async function fetchAdminMedia() {
  const res = await fetch(`${CLOUDFLARE_API_URL}/api/admin/media`, {
    credentials: 'include',
    headers: authHeaders(),
  });
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data.media) ? data.media : [];
}

export async function createAdminMedia(payload) {
  const res = await fetch(`${CLOUDFLARE_API_URL}/api/admin/media`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return res.ok ? res.json() : null;
}

export async function updateAdminMedia(id, payload) {
  const res = await fetch(`${CLOUDFLARE_API_URL}/api/admin/media/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return res.ok;
}

export async function deleteAdminMedia(id) {
  const res = await fetch(`${CLOUDFLARE_API_URL}/api/admin/media/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: authHeaders(),
  });
  return res.ok;
}

export async function reorderAdminMedia(order) {
  const res = await fetch(`${CLOUDFLARE_API_URL}/api/admin/media/reorder`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ order }),
  });
  return res.ok;
}

export async function uploadMediaToR2(file) {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${CLOUDFLARE_API_URL}/api/admin/media/upload`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders(),
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, ...data };
}

export async function fetchAdminOffers() {
  const res = await fetch(`${CLOUDFLARE_API_URL}/api/admin/offers`, {
    credentials: 'include',
    headers: authHeaders(),
  });
  if (!res.ok) return null;
  const data = await res.json();
  return Array.isArray(data.offers) ? data.offers : null;
}

export async function saveAdminOffers(offers) {
  const res = await fetch(`${CLOUDFLARE_API_URL}/api/admin/offers`, {
    method: 'PUT',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ offers }),
  });
  return res.ok;
}

export async function fetchAdminStats() {
  const res = await fetch(`${CLOUDFLARE_API_URL}/api/admin/stats`, {
    credentials: 'include',
    headers: authHeaders(),
  });
  if (!res.ok) return null;
  return res.json();
}

export async function fetchSignupsFromCloud() {
  try {
    const res = await fetch(`${CLOUDFLARE_API_URL}/signups`, {
      credentials: 'include',
      headers: authHeaders(),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (Array.isArray(data.signups)) return data.signups;
  } catch {
    // Fallback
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
    if (Array.isArray(data.members) && data.members.length > 0) return data.members;
  } catch {
    // Fallback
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
    // Fallback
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
    if (Array.isArray(data.logs)) return data.logs;
  } catch {
    // Fallback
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
    // Fallback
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

// ─── PHASE 3: PUBLIC PLANS, SETTINGS & PRIVACY-FRIENDLY ANALYTICS ─────────────
export async function fetchPublicPlans() {
  try {
    const res = await fetch(`${CLOUDFLARE_API_URL}/api/plans`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.plans) ? data.plans : [];
  } catch {
    return [];
  }
}

export async function fetchPublicSettings() {
  try {
    const res = await fetch(`${CLOUDFLARE_API_URL}/api/settings/public`);
    if (!res.ok) return null;
    const data = await res.json();
    return data.settings || null;
  } catch {
    return null;
  }
}

export function trackEvent(event, page = '/memberships', planId = '') {
  try {
    fetch(`${CLOUDFLARE_API_URL}/api/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, page, planId }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Ignore telemetry error
  }
}

// ─── PHASE 3: ADMIN TODAY, SEARCH, SCAN, RENEW, UNDO, PROFILE ─────────────────
async function adminJson(path, options = {}) {
  try {
    const res = await fetch(`${CLOUDFLARE_API_URL}${path}`, {
      ...options,
      credentials: 'include',
      headers: authHeaders(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json', ...(options.headers || {}) } : options.headers),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, status: res.status, error: data.error || 'Request failed' };
    return { ok: true, ...data };
  } catch {
    return { ok: false, error: 'Network error' };
  }
}

export const fetchTodayDashboard = () => adminJson('/api/admin/dashboard/today');
export const searchAdminGlobal = (q) => adminJson(`/api/admin/search?q=${encodeURIComponent(q)}`);
export const scanMemberGate = (memberId, branch) =>
  adminJson('/api/admin/scan', { method: 'POST', body: JSON.stringify({ memberId, branch }) });
export const renewMemberApi = (memberId, payload) =>
  adminJson(`/api/admin/members/${encodeURIComponent(memberId)}/renew`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
export const freezeMemberApi = (memberId) =>
  adminJson(`/api/admin/members/${encodeURIComponent(memberId)}/freeze`, { method: 'POST' });
export const deleteMemberApi = (memberId) =>
  adminJson(`/api/admin/members/${encodeURIComponent(memberId)}`, { method: 'DELETE' });
export const undoAdminAction = (undoId) =>
  adminJson('/api/admin/undo', { method: 'POST', body: JSON.stringify({ undoId }) });
export const fetchMemberProfile = (memberId) =>
  adminJson(`/api/admin/members/${encodeURIComponent(memberId)}/profile`);

// ─── PHASE 3: REMINDERS, REFERRALS, PAYMENTS, FUNNEL, AUDIT, SETTINGS ─────────
export const fetchReminders = () => adminJson('/api/admin/reminders');
export const markMemberReminded = (memberId) =>
  adminJson(`/api/admin/reminders/${encodeURIComponent(memberId)}/mark`, { method: 'POST' });
export const fetchReferrals = () => adminJson('/api/admin/referrals');
export const grantReferralBonus = (referralId) =>
  adminJson(`/api/admin/referrals/${encodeURIComponent(referralId)}/grant`, { method: 'POST' });
export const fetchPayments = ({ from = '', to = '', method = 'all' } = {}) => {
  const qs = new URLSearchParams();
  if (from) qs.set('from', from);
  if (to) qs.set('to', to);
  if (method) qs.set('method', method);
  return adminJson(`/api/admin/payments?${qs.toString()}`);
};
export const fetchFunnel = (days = 30) => adminJson(`/api/admin/funnel?days=${days}`);
export const fetchAuditLogs = () => adminJson('/api/admin/audit');
export const fetchAdminPlans = () => adminJson('/api/admin/plans');
export const saveAdminPlan = (plan) =>
  adminJson('/api/admin/plans', { method: 'POST', body: JSON.stringify(plan) });
export const deleteAdminPlan = (id) =>
  adminJson(`/api/admin/plans/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const fetchAdminSettings = () => adminJson('/api/admin/settings');
export const saveAdminSettings = (settings) =>
  adminJson('/api/admin/settings', { method: 'PUT', body: JSON.stringify({ settings }) });
export const fetchAdminTemplates = () => adminJson('/api/admin/templates');
export const saveAdminTemplates = (templates) =>
  adminJson('/api/admin/templates', { method: 'PUT', body: JSON.stringify({ templates }) });
export const fetchAdminUsers = () => adminJson('/api/admin/users');
export const createAdminUser = (payload) =>
  adminJson('/api/admin/users', { method: 'POST', body: JSON.stringify(payload) });
export const deleteAdminUser = (id) =>
  adminJson(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const importMembersCsv = (members) =>
  adminJson('/api/admin/members/import', { method: 'POST', body: JSON.stringify({ members }) });
