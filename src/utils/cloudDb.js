const SIGNUPS_KEY = 'alpha_gym_signups_v1';
const SIGNUP_COMPLETED_KEY = 'alpha_signup_completed_v1';
const FIREBASE_DB_URL = import.meta.env.VITE_FIREBASE_DB_URL || '';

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

  if (FIREBASE_DB_URL) {
    try {
      const base = FIREBASE_DB_URL.replace(/\/$/, '');
      await fetch(`${base}/signups/${entry.id}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entry),
      });
    } catch {
      // Cloud sync optional fallback
    }
  }

  return entry;
}

export async function syncMembersToCloud(members) {
  if (!FIREBASE_DB_URL) return;
  try {
    const base = FIREBASE_DB_URL.replace(/\/$/, '');
    await fetch(`${base}/members.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(members),
    });
  } catch {
    // Ignore optional cloud sync failure
  }
}

export function isCloudDbConfigured() {
  return Boolean(FIREBASE_DB_URL);
}
