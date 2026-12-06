const ALLOWED_ORIGINS = new Set([
  'https://momoshworks.github.io',
  'http://localhost:5173',
  'http://localhost:5178',
  'http://localhost:4173',
  'http://127.0.0.1:5178',
]);

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const SESSION_TTL_SECONDS = 12 * 60 * 60;

function corsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  const allowOrigin = ALLOWED_ORIGINS.has(origin) ? origin : 'https://momoshworks.github.io';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    Vary: 'Origin',
  };
}

function json(request, data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders(request),
      ...extraHeaders,
    },
  });
}

function sanitizeText(val, maxLen = 160) {
  return String(val || '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

function base64UrlEncode(bytes) {
  let str = '';
  for (let i = 0; i < bytes.length; i++) str += String.fromCharCode(bytes[i]);
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function sha256Hex(text) {
  const data = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function signJwt(payload, secret) {
  const header = base64UrlEncode(new TextEncoder().encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const body = base64UrlEncode(new TextEncoder().encode(JSON.stringify(payload)));
  const signingInput = `${header}.${body}`;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(signingInput)));
  return `${signingInput}.${base64UrlEncode(sig)}`;
}

async function verifyJwt(token, secret) {
  if (!token || !secret) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sigB64] = parts;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify']
  );
  const valid = await crypto.subtle.verify(
    'HMAC',
    key,
    base64UrlDecode(sigB64),
    new TextEncoder().encode(`${header}.${body}`)
  );
  if (!valid) return null;
  const payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(body)));
  if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
  return payload;
}

function extractToken(request) {
  const auth = request.headers.get('Authorization') || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  const cookie = request.headers.get('Cookie') || '';
  const match = cookie.match(/(?:^|;\s*)alpha_session=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

async function ensureExtraTables(db) {
  await db.batch([
    db.prepare(`
      CREATE TABLE IF NOT EXISTS login_attempts (
        ip TEXT PRIMARY KEY,
        attempts INTEGER NOT NULL DEFAULT 0,
        reset_at INTEGER NOT NULL
      )
    `),
    db.prepare(`
      CREATE TABLE IF NOT EXISTS offers (
        id TEXT PRIMARY KEY,
        badge TEXT NOT NULL,
        text TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1,
        updated_at TEXT NOT NULL
      )
    `),
  ]);
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    try {
      if (path === '/health') {
        return json(request, { ok: true, service: 'alpha-gym-api' });
      }

      if (path === '/auth/login' && request.method === 'POST') {
        if (!env.JWT_SECRET || (!env.ADMIN_PASSWORD_HASH && !env.ADMIN_PASSWORD)) {
          return json(request, { error: 'Server auth secrets not configured.' }, 503);
        }

        await ensureExtraTables(env.DB);
        const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
        const nowMs = Date.now();
        const attemptRow = await env.DB.prepare(
          'SELECT attempts, reset_at as resetAt FROM login_attempts WHERE ip = ?'
        )
          .bind(ip)
          .first();

        if (attemptRow && attemptRow.resetAt > nowMs && attemptRow.attempts >= RATE_LIMIT_MAX) {
          return json(request, { error: 'Too many login attempts. Try again in 15 minutes.' }, 429);
        }

        const body = await request.json().catch(() => ({}));
        const candidate = String(body.password || '').trim();
        let authorized = false;

        if (env.ADMIN_PASSWORD_HASH) {
          const candidateHash = await sha256Hex(candidate);
          authorized = timingSafeEqual(candidateHash, String(env.ADMIN_PASSWORD_HASH).trim().toLowerCase());
        } else if (env.ADMIN_PASSWORD) {
          authorized = timingSafeEqual(candidate, String(env.ADMIN_PASSWORD).trim());
        }

        if (!authorized) {
          const nextAttempts = attemptRow && attemptRow.resetAt > nowMs ? attemptRow.attempts + 1 : 1;
          const nextReset = attemptRow && attemptRow.resetAt > nowMs ? attemptRow.resetAt : nowMs + RATE_LIMIT_WINDOW_MS;
          await env.DB.prepare(
            'INSERT OR REPLACE INTO login_attempts (ip, attempts, reset_at) VALUES (?, ?, ?)'
          )
            .bind(ip, nextAttempts, nextReset)
            .run();
          return json(request, { error: 'Invalid credentials' }, 401);
        }

        await env.DB.prepare('DELETE FROM login_attempts WHERE ip = ?').bind(ip).run();

        const exp = Math.floor(nowMs / 1000) + SESSION_TTL_SECONDS;
        const token = await signJwt({ sub: 'admin', exp }, env.JWT_SECRET);
        const cookie = `alpha_session=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=${SESSION_TTL_SECONDS}`;
        return json(request, { ok: true, token, expiresAt: exp }, 200, { 'Set-Cookie': cookie });
      }

      if (path === '/auth/logout' && request.method === 'POST') {
        const cookie = 'alpha_session=; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=0';
        return json(request, { ok: true }, 200, { 'Set-Cookie': cookie });
      }

      if (path === '/auth/session' && request.method === 'GET') {
        const token = extractToken(request);
        const session = await verifyJwt(token, env.JWT_SECRET);
        if (!session) return json(request, { authenticated: false }, 401);
        return json(request, { authenticated: true, expiresAt: session.exp });
      }

      // Public registration endpoint (validated & sanitized)
      if (path === '/signups' && request.method === 'POST') {
        const body = await request.json().catch(() => null);
        if (!body) return json(request, { error: 'Invalid JSON' }, 400);
        const name = sanitizeText(body.name, 80);
        const phone = sanitizeText(body.phone, 32);
        if (!name || !phone) {
          return json(request, { error: 'Name and phone are required' }, 400);
        }
        const id = sanitizeText(body.id || `REG-${Date.now()}`, 40);
        const createdAt = new Date().toISOString();
        await env.DB.prepare(
          'INSERT OR REPLACE INTO signups (id, name, phone, email, branch, created_at) VALUES (?, ?, ?, ?, ?, ?)'
        )
          .bind(
            id,
            name,
            phone,
            sanitizeText(body.email, 120),
            sanitizeText(body.branch, 80),
            createdAt
          )
          .run();
        return json(request, { ok: true, id, createdAt }, 201);
      }

      // All admin routes below require valid JWT session
      const token = extractToken(request);
      const session = await verifyJwt(token, env.JWT_SECRET);
      if (!session) {
        return json(request, { error: 'Unauthorized' }, 401);
      }

      if (path === '/signups' && request.method === 'GET') {
        const { results } = await env.DB.prepare(
          'SELECT id, name, phone, email, branch, created_at as createdAt FROM signups ORDER BY created_at DESC LIMIT 200'
        ).all();
        return json(request, { signups: results });
      }

      if (path === '/members' && request.method === 'GET') {
        const { results } = await env.DB.prepare(
          'SELECT id, name, phone, email, branch, plan, price, total_paid as totalPaid, start_date as startDate, end_date as endDate, is_frozen as isFrozen, frozen_at as frozenAt, total_frozen_days as totalFrozenDays FROM members ORDER BY updated_at DESC'
        ).all();
        return json(request, {
          members: results.map((r) => ({ ...r, isFrozen: Boolean(r.isFrozen) })),
        });
      }

      if (path === '/members' && request.method === 'PUT') {
        const body = await request.json().catch(() => null);
        const list = Array.isArray(body?.members) ? body.members : null;
        if (!list) return json(request, { error: 'Invalid members payload' }, 400);
        const now = new Date().toISOString();
        const stmts = [env.DB.prepare('DELETE FROM members')];
        for (const m of list) {
          const price = Number(m.price);
          const totalPaid = Number(m.totalPaid ?? price);
          if (!m.id || !m.name || Number.isNaN(price) || price < 0) continue;
          stmts.push(
            env.DB.prepare(
              'INSERT INTO members (id, name, phone, email, branch, plan, price, total_paid, start_date, end_date, is_frozen, frozen_at, total_frozen_days, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            ).bind(
              sanitizeText(m.id, 32),
              sanitizeText(m.name, 80),
              sanitizeText(m.phone, 32),
              sanitizeText(m.email, 120),
              sanitizeText(m.branch, 80),
              sanitizeText(m.plan, 80),
              price,
              totalPaid,
              sanitizeText(m.startDate, 20),
              sanitizeText(m.endDate, 20),
              m.isFrozen ? 1 : 0,
              m.frozenAt ? sanitizeText(m.frozenAt, 20) : null,
              Number(m.totalFrozenDays || 0),
              now
            )
          );
        }
        await env.DB.batch(stmts);
        return json(request, { ok: true, count: list.length });
      }

      if (path === '/logs' && request.method === 'GET') {
        const { results } = await env.DB.prepare(
          'SELECT id, time_label as time, member_name as memberName, member_id as memberId, branch, granted, reason FROM gate_logs ORDER BY created_at DESC LIMIT 50'
        ).all();
        return json(request, {
          logs: results.map((l) => ({ ...l, granted: Boolean(l.granted) })),
        });
      }

      if (path === '/logs' && request.method === 'POST') {
        const body = await request.json().catch(() => null);
        if (!body) return json(request, { error: 'Invalid JSON' }, 400);
        const id = sanitizeText(body.id || Date.now(), 40);
        const now = new Date().toISOString();
        await env.DB.prepare(
          'INSERT OR REPLACE INTO gate_logs (id, time_label, member_name, member_id, branch, granted, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )
          .bind(
            id,
            sanitizeText(body.time, 32),
            sanitizeText(body.memberName, 80),
            sanitizeText(body.memberId, 40),
            sanitizeText(body.branch, 80),
            body.granted ? 1 : 0,
            sanitizeText(body.reason, 120),
            now
          )
          .run();
        return json(request, { ok: true }, 201);
      }

      return json(request, { error: 'Not found' }, 404);
    } catch (err) {
      return json(request, { error: String(err?.message || err) }, 500);
    }
  },
};
