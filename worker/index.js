const ALLOWED_ORIGINS = new Set([
  'https://momoshworks.github.io',
  'http://localhost:5173',
  'http://localhost:5178',
  'http://localhost:4173',
  'http://127.0.0.1:5178',
  'http://127.0.0.1:4173',
]);

const RATE_LIMIT_MAX = 5;
const REG_RATE_LIMIT_MAX = 12;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const SESSION_TTL_SECONDS = 12 * 60 * 60;

const VALID_GOALS = new Set(['muscle', 'fat_loss', 'boxing', 'other']);
const VALID_SOURCES = new Set(['hero_form', 'whatsapp_click', 'video_cta', 'walk_in', 'manual']);
const VALID_STATUSES = new Set(['new', 'contacted', 'trial_booked', 'converted', 'not_interested']);

function corsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  const allowOrigin = ALLOWED_ORIGINS.has(origin) ? origin : 'https://momoshworks.github.io';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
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

function normalizeEgyptPhone(raw) {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (/^01[0125]\d{8}$/.test(digits)) return `+20${digits.slice(1)}`;
  if (/^201[0125]\d{8}$/.test(digits)) return `+${digits}`;
  if (/^1[0125]\d{8}$/.test(digits)) return `+20${digits}`;
  return null;
}

function addDaysISO(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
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
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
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

async function checkRateLimit(db, key, maxAttempts) {
  const nowMs = Date.now();
  const row = await db
    .prepare('SELECT attempts, reset_at as resetAt FROM login_attempts WHERE ip = ?')
    .bind(key)
    .first();
  if (row && row.resetAt > nowMs && row.attempts >= maxAttempts) {
    return { limited: true, attempts: row.attempts, resetAt: row.resetAt };
  }
  return { limited: false, attempts: row && row.resetAt > nowMs ? row.attempts : 0, resetAt: row?.resetAt };
}

async function bumpRateLimit(db, key, currentAttempts, currentResetAt) {
  const nowMs = Date.now();
  const nextAttempts = currentAttempts + 1;
  const nextReset = currentResetAt && currentResetAt > nowMs ? currentResetAt : nowMs + RATE_LIMIT_WINDOW_MS;
  await db
    .prepare('INSERT OR REPLACE INTO login_attempts (ip, attempts, reset_at) VALUES (?, ?, ?)')
    .bind(key, nextAttempts, nextReset)
    .run();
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

      // ─── AUTH ROUTES ────────────────────────────────────────────────────────
      if (path === '/auth/login' && request.method === 'POST') {
        if (!env.JWT_SECRET || (!env.ADMIN_PASSWORD_HASH && !env.ADMIN_PASSWORD)) {
          return json(request, { error: 'Server auth secrets not configured.' }, 503);
        }
        const ip = `auth:${request.headers.get('CF-Connecting-IP') || 'unknown'}`;
        const rl = await checkRateLimit(env.DB, ip, RATE_LIMIT_MAX);
        if (rl.limited) {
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
          await bumpRateLimit(env.DB, ip, rl.attempts, rl.resetAt);
          return json(request, { error: 'Invalid credentials' }, 401);
        }

        await env.DB.prepare('DELETE FROM login_attempts WHERE ip = ?').bind(ip).run();
        const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
        const token = await signJwt({ sub: 'admin', exp }, env.JWT_SECRET);
        const cookie = `alpha_session=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=${SESSION_TTL_SECONDS}`;
        return json(request, { ok: true, token, expiresAt: exp }, 200, { 'Set-Cookie': cookie });
      }

      if (path === '/auth/logout' && request.method === 'POST') {
        return json(request, { ok: true }, 200, {
          'Set-Cookie': 'alpha_session=; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=0',
        });
      }

      if (path === '/auth/session' && request.method === 'GET') {
        const session = await verifyJwt(extractToken(request), env.JWT_SECRET);
        if (!session) return json(request, { authenticated: false }, 401);
        return json(request, { authenticated: true, expiresAt: session.exp });
      }

      // ─── PUBLIC ROUTES ──────────────────────────────────────────────────────
      const publicMediaMatch = path.match(/^\/media\/([^/]+)$/);
      if (publicMediaMatch && (request.method === 'GET' || request.method === 'HEAD')) {
        if (!env.MEDIA_BUCKET) {
          return json(request, { error: 'Media bucket not configured' }, 503);
        }
        const key = decodeURIComponent(publicMediaMatch[1]);
        const rangeHeader = request.headers.get('Range');
        const object = await env.MEDIA_BUCKET.get(key, rangeHeader ? { range: request.headers } : undefined);
        if (!object) {
          return json(request, { error: 'Media not found' }, 404);
        }
        const headers = new Headers(corsHeaders(request));
        object.writeHttpMetadata(headers);
        headers.set('etag', object.httpEtag);
        headers.set('Accept-Ranges', 'bytes');
        headers.set('Cache-Control', 'public, max-age=31536000, immutable');
        if (object.range && 'offset' in object.range) {
          const offset = object.range.offset || 0;
          const length = object.range.length || object.size - offset;
          headers.set('Content-Range', `bytes ${offset}-${offset + length - 1}/${object.size}`);
          headers.set('Content-Length', String(length));
          return new Response(request.method === 'HEAD' ? null : object.body, { status: 206, headers });
        }
        headers.set('Content-Length', String(object.size));
        return new Response(request.method === 'HEAD' ? null : object.body, { status: 200, headers });
      }

      if (path === '/api/media' && request.method === 'GET') {
        const { results } = await env.DB.prepare(
          'SELECT id, title_ar as titleAr, title_en as titleEn, type, video_url_mp4 as videoUrlMp4, video_url_webm as videoUrlWebm, poster_url as posterUrl, sort_order as sortOrder, is_active as isActive FROM media WHERE is_active = 1 ORDER BY sort_order ASC, created_at ASC'
        ).all();
        return json(request, {
          media: results.map((m) => ({ ...m, isActive: Boolean(m.isActive) })),
        });
      }

      if (path === '/api/offers' && request.method === 'GET') {
        const { results } = await env.DB.prepare(
          'SELECT id, badge, text, active FROM offers WHERE active = 1 ORDER BY updated_at DESC'
        ).all();
        return json(request, {
          offers: results.map((o) => ({ ...o, active: Boolean(o.active) })),
        });
      }

      if (path === '/api/registrations' && request.method === 'POST') {
        const ip = `reg:${request.headers.get('CF-Connecting-IP') || 'unknown'}`;
        const rl = await checkRateLimit(env.DB, ip, REG_RATE_LIMIT_MAX);
        if (rl.limited) {
          return json(request, { error: 'Too many requests. Please try again shortly.' }, 429);
        }

        const body = await request.json().catch(() => null);
        if (!body) return json(request, { error: 'Invalid JSON payload' }, 400);

        // Honeypot trap
        if (body.website || body.hp) {
          return json(request, { ok: true }, 200);
        }

        // Optional Turnstile verification if secret is configured
        if (env.TURNSTILE_SECRET_KEY && body.turnstileToken) {
          const form = new URLSearchParams({
            secret: env.TURNSTILE_SECRET_KEY,
            response: String(body.turnstileToken),
          });
          const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
            method: 'POST',
            body: form,
          });
          const verifyJson = await verifyRes.json().catch(() => ({ success: false }));
          if (!verifyJson.success) {
            return json(request, { error: 'Bot verification failed' }, 403);
          }
        }

        const phone = normalizeEgyptPhone(body.phone);
        if (!phone) {
          return json(request, { error: 'يرجى إدخال رقم موبايل مصري صحيح (01xxxxxxxxx)' }, 400);
        }

        const source = VALID_SOURCES.has(body.source) ? body.source : 'hero_form';
        const now = new Date().toISOString();

        // Check existing registration by normalized phone
        const existing = await env.DB.prepare(
          'SELECT id, full_name as fullName, phone, age, goal, preferred_time as preferredTime, source, status, notes, consent, member_id as memberId, created_at as createdAt, updated_at as updatedAt FROM registrations WHERE phone = ?'
        )
          .bind(phone)
          .first();

        // Only log whatsapp_click if visitor already submitted a registration
        if (source === 'whatsapp_click') {
          if (!existing) {
            return json(request, { ok: false, ignored: true }, 200);
          }
          const updatedNotes = existing.notes
            ? `${existing.notes}\n[${now.slice(0, 10)}] نقر على زر واتساب`
            : `[${now.slice(0, 10)}] نقر على زر واتساب`;
          await env.DB.prepare(
            'UPDATE registrations SET notes = ?, updated_at = ? WHERE id = ?'
          )
            .bind(updatedNotes.slice(0, 800), now, existing.id)
            .run();
          return json(request, { ok: true, duplicate: true, registration: { ...existing, notes: updatedNotes } }, 200);
        }

        const fullName = sanitizeText(body.full_name || body.name, 80);
        if (!fullName) {
          return json(request, { error: 'الاسم مطلوب' }, 400);
        }
        if (!body.consent) {
          return json(request, { error: 'يرجى الموافقة على سياسة الخصوصية والتواصل' }, 400);
        }

        const goal = VALID_GOALS.has(body.goal) ? body.goal : 'muscle';
        const preferredTime = sanitizeText(body.preferred_time || body.preferredTime, 60);
        const age = body.age ? Number(body.age) : null;
        const incomingNote = sanitizeText(body.notes, 300);

        await bumpRateLimit(env.DB, ip, rl.attempts, rl.resetAt);

        if (existing) {
          const mergedNote = incomingNote
            ? `${existing.notes ? existing.notes + '\n' : ''}[${now.slice(0, 10)}] ${incomingNote}`
            : existing.notes;
          await env.DB.prepare(
            'UPDATE registrations SET goal = ?, preferred_time = ?, notes = ?, updated_at = ? WHERE id = ?'
          )
            .bind(goal, preferredTime || existing.preferredTime, mergedNote.slice(0, 800), now, existing.id)
            .run();
          return json(
            request,
            {
              ok: true,
              duplicate: true,
              registration: { ...existing, goal, preferredTime: preferredTime || existing.preferredTime, notes: mergedNote, updatedAt: now },
            },
            200
          );
        }

        const id = `REG-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        await env.DB.prepare(
          'INSERT INTO registrations (id, full_name, phone, age, goal, preferred_time, source, status, notes, consent, member_id, created_at, updated_at, contacted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, NULL)'
        )
          .bind(
            id,
            fullName,
            phone,
            Number.isFinite(age) ? age : null,
            goal,
            preferredTime,
            source,
            'new',
            incomingNote,
            1,
            now,
            now
          )
          .run();

        return json(
          request,
          {
            ok: true,
            duplicate: false,
            registration: {
              id,
              fullName,
              phone,
              goal,
              preferredTime,
              source,
              status: 'new',
              createdAt: now,
            },
          },
          201
        );
      }

      // Legacy public signup endpoint kept compatible
      if (path === '/signups' && request.method === 'POST') {
        const body = await request.json().catch(() => null);
        if (!body) return json(request, { error: 'Invalid JSON' }, 400);
        const name = sanitizeText(body.name, 80);
        const phone = sanitizeText(body.phone, 32);
        if (!name || !phone) return json(request, { error: 'Name and phone are required' }, 400);
        const id = sanitizeText(body.id || `REG-${Date.now()}`, 40);
        const createdAt = new Date().toISOString();
        await env.DB.prepare(
          'INSERT OR REPLACE INTO signups (id, name, phone, email, branch, created_at) VALUES (?, ?, ?, ?, ?, ?)'
        )
          .bind(id, name, phone, sanitizeText(body.email, 120), sanitizeText(body.branch, 80), createdAt)
          .run();
        return json(request, { ok: true, id, createdAt }, 201);
      }

      // ─── ADMIN AUTH BARRIER ─────────────────────────────────────────────────
      const session = await verifyJwt(extractToken(request), env.JWT_SECRET);
      if (!session) {
        return json(request, { error: 'Unauthorized' }, 401);
      }

      // ─── ADMIN: REGISTRATIONS ───────────────────────────────────────────────
      if (path === '/api/admin/registrations' && request.method === 'GET') {
        const q = sanitizeText(url.searchParams.get('q') || '', 60).toLowerCase();
        const statusFilter = url.searchParams.get('status') || 'all';
        const sourceFilter = url.searchParams.get('source') || 'all';
        const sortDir = url.searchParams.get('sort') === 'asc' ? 'ASC' : 'DESC';
        const page = Math.max(1, Number(url.searchParams.get('page') || 1));
        const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 20)));
        const offset = (page - 1) * limit;

        const where = [];
        const binds = [];
        if (q) {
          where.push('(LOWER(r.full_name) LIKE ? OR r.phone LIKE ?)');
          binds.push(`%${q}%`, `%${q}%`);
        }
        if (statusFilter !== 'all' && VALID_STATUSES.has(statusFilter)) {
          where.push('r.status = ?');
          binds.push(statusFilter);
        }
        if (sourceFilter !== 'all' && VALID_SOURCES.has(sourceFilter)) {
          where.push('r.source = ?');
          binds.push(sourceFilter);
        }
        const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

        const totalRow = await env.DB.prepare(`SELECT COUNT(*) as total FROM registrations r ${whereSql}`)
          .bind(...binds)
          .first();
        const newRow = await env.DB.prepare(
          "SELECT COUNT(*) as newCount FROM registrations WHERE status = 'new'"
        ).first();

        const { results } = await env.DB.prepare(
          `SELECT r.id, r.full_name as fullName, r.phone, r.age, r.goal, r.preferred_time as preferredTime, r.source, r.status, r.notes, r.consent, r.member_id as memberId, r.created_at as createdAt, r.updated_at as updatedAt, r.contacted_at as contactedAt, m.name as memberName, m.plan as memberPlan, m.end_date as memberEndDate
           FROM registrations r
           LEFT JOIN members m ON r.member_id = m.id
           ${whereSql}
           ORDER BY r.created_at ${sortDir}
           LIMIT ? OFFSET ?`
        )
          .bind(...binds, limit, offset)
          .all();

        return json(request, {
          registrations: results,
          total: Number(totalRow?.total || 0),
          newCount: Number(newRow?.newCount || 0),
          page,
          limit,
        });
      }

      const regMatch = path.match(/^\/api\/admin\/registrations\/([^/]+)$/);
      if (regMatch && request.method === 'PATCH') {
        const regId = regMatch[1];
        const body = await request.json().catch(() => null);
        if (!body) return json(request, { error: 'Invalid JSON' }, 400);

        const existing = await env.DB.prepare('SELECT id, status, contacted_at as contactedAt FROM registrations WHERE id = ?')
          .bind(regId)
          .first();
        if (!existing) return json(request, { error: 'Registration not found' }, 404);

        const now = new Date().toISOString();
        const nextStatus = body.status && VALID_STATUSES.has(body.status) ? body.status : existing.status;
        const contactedAt =
          !existing.contactedAt && existing.status === 'new' && nextStatus !== 'new' ? now : existing.contactedAt;

        const updates = ['status = ?', 'updated_at = ?', 'contacted_at = ?'];
        const params = [nextStatus, now, contactedAt];

        if (body.notes !== undefined) {
          updates.push('notes = ?');
          params.push(sanitizeText(body.notes, 800));
        }
        if (body.goal && VALID_GOALS.has(body.goal)) {
          updates.push('goal = ?');
          params.push(body.goal);
        }
        if (body.preferredTime !== undefined) {
          updates.push('preferred_time = ?');
          params.push(sanitizeText(body.preferredTime, 60));
        }

        await env.DB.prepare(`UPDATE registrations SET ${updates.join(', ')} WHERE id = ?`)
          .bind(...params, regId)
          .run();

        const updated = await env.DB.prepare(
          'SELECT id, full_name as fullName, phone, age, goal, preferred_time as preferredTime, source, status, notes, member_id as memberId, created_at as createdAt, updated_at as updatedAt, contacted_at as contactedAt FROM registrations WHERE id = ?'
        )
          .bind(regId)
          .first();
        return json(request, { ok: true, registration: updated });
      }

      if (regMatch && request.method === 'DELETE') {
        const regId = regMatch[1];
        await env.DB.prepare('DELETE FROM registrations WHERE id = ?').bind(regId).run();
        return json(request, { ok: true });
      }

      const convertMatch = path.match(/^\/api\/admin\/registrations\/([^/]+)\/convert$/);
      if (convertMatch && request.method === 'POST') {
        const regId = convertMatch[1];
        const reg = await env.DB.prepare('SELECT * FROM registrations WHERE id = ?').bind(regId).first();
        if (!reg) return json(request, { error: 'Registration not found' }, 404);

        const body = await request.json().catch(() => ({}));
        const today = new Date().toISOString().slice(0, 10);
        const startDate = sanitizeText(body.startDate || today, 20);
        const days = Math.max(1, Number(body.days || 30));
        const endDate = sanitizeText(body.endDate || addDaysISO(startDate, days), 20);
        const price = Math.max(0, Number(body.price || 200));
        const plan = sanitizeText(body.plan || `اشتراك شهري (${price} EGP)`, 80);
        const name = sanitizeText(body.name || reg.full_name, 80);
        const phone = sanitizeText(body.phone || reg.phone, 32);
        const branch = sanitizeText(body.branch || 'محلة زياد، مركز سمنود', 80);
        const memberId = sanitizeText(body.memberId || `ALP-${Math.floor(1000 + Math.random() * 9000)}`, 32);
        const now = new Date().toISOString();

        await env.DB.batch([
          env.DB.prepare(
            'INSERT OR REPLACE INTO members (id, name, phone, email, branch, plan, price, total_paid, start_date, end_date, is_frozen, frozen_at, total_frozen_days, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, 0, ?)'
          ).bind(memberId, name, phone, '', branch, plan, price, price, startDate, endDate, now),
          env.DB.prepare(
            "UPDATE registrations SET member_id = ?, status = 'converted', updated_at = ?, contacted_at = COALESCE(contacted_at, ?) WHERE id = ?"
          ).bind(memberId, now, now, regId),
        ]);

        return json(request, {
          ok: true,
          member: {
            id: memberId,
            name,
            phone,
            email: '',
            branch,
            plan,
            price,
            totalPaid: price,
            startDate,
            endDate,
            isFrozen: false,
            frozenAt: null,
            totalFrozenDays: 0,
            registrationSource: reg.source,
            registrationDate: reg.created_at,
          },
        }, 201);
      }

      // ─── ADMIN: MEDIA / VIDEOS ──────────────────────────────────────────────
      if (path === '/api/admin/media' && request.method === 'GET') {
        const { results } = await env.DB.prepare(
          'SELECT id, title_ar as titleAr, title_en as titleEn, type, video_url_mp4 as videoUrlMp4, video_url_webm as videoUrlWebm, poster_url as posterUrl, sort_order as sortOrder, is_active as isActive, created_at as createdAt FROM media ORDER BY type ASC, sort_order ASC, created_at ASC'
        ).all();
        return json(request, {
          media: results.map((m) => ({ ...m, isActive: Boolean(m.isActive) })),
        });
      }

      if (path === '/api/admin/media' && request.method === 'POST') {
        const body = await request.json().catch(() => null);
        if (!body) return json(request, { error: 'Invalid JSON' }, 400);
        const type = body.type === 'hero' ? 'hero' : 'gallery';
        const titleAr = sanitizeText(body.titleAr, 100);
        const titleEn = sanitizeText(body.titleEn || titleAr, 100);
        const posterUrl = sanitizeText(body.posterUrl, 300);
        if (!titleAr || !posterUrl) {
          return json(request, { error: 'العنوان ورابط الصورة (Poster) مطلوبان' }, 400);
        }
        const id = `med-${Date.now()}`;
        const now = new Date().toISOString();
        await env.DB.prepare(
          'INSERT INTO media (id, title_ar, title_en, type, video_url_mp4, video_url_webm, poster_url, sort_order, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )
          .bind(
            id,
            titleAr,
            titleEn,
            type,
            sanitizeText(body.videoUrlMp4, 300),
            sanitizeText(body.videoUrlWebm, 300),
            posterUrl,
            Number(body.sortOrder || 10),
            body.isActive === false ? 0 : 1,
            now
          )
          .run();
        return json(request, { ok: true, id }, 201);
      }

      if (path === '/api/admin/media/reorder' && request.method === 'POST') {
        const body = await request.json().catch(() => null);
        const order = Array.isArray(body?.order) ? body.order : null;
        if (!order) return json(request, { error: 'Invalid order array' }, 400);
        const stmts = order.map((id, idx) =>
          env.DB.prepare('UPDATE media SET sort_order = ? WHERE id = ?').bind(idx + 1, sanitizeText(id, 40))
        );
        if (stmts.length) await env.DB.batch(stmts);
        return json(request, { ok: true });
      }

      if (path === '/api/admin/media/upload' && request.method === 'POST') {
        if (!env.MEDIA_BUCKET) {
          return json(
            request,
            { error: 'R2 bucket (MEDIA_BUCKET) is not configured yet. Paste an external R2/video URL instead.' },
            501
          );
        }
        const form = await request.formData();
        const file = form.get('file');
        if (!file || typeof file === 'string') {
          return json(request, { error: 'No file provided' }, 400);
        }
        const safeName = `${Date.now()}-${sanitizeText(file.name, 80).replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        await env.MEDIA_BUCKET.put(safeName, await file.arrayBuffer(), {
          httpMetadata: { contentType: file.type || 'video/mp4' },
        });
        const base = env.R2_PUBLIC_URL
          ? String(env.R2_PUBLIC_URL).replace(/\/$/, '')
          : `${new URL(request.url).origin}/media`;
        return json(request, { ok: true, key: safeName, url: `${base}/${safeName}` }, 201);
      }

      const mediaMatch = path.match(/^\/api\/admin\/media\/([^/]+)$/);
      if (mediaMatch && request.method === 'PATCH') {
        const mediaId = mediaMatch[1];
        const body = await request.json().catch(() => null);
        if (!body) return json(request, { error: 'Invalid JSON' }, 400);
        const existing = await env.DB.prepare('SELECT * FROM media WHERE id = ?').bind(mediaId).first();
        if (!existing) return json(request, { error: 'Media not found' }, 404);

        await env.DB.prepare(
          'UPDATE media SET title_ar = ?, title_en = ?, type = ?, video_url_mp4 = ?, video_url_webm = ?, poster_url = ?, sort_order = ?, is_active = ? WHERE id = ?'
        )
          .bind(
            sanitizeText(body.titleAr ?? existing.title_ar, 100),
            sanitizeText(body.titleEn ?? existing.title_en, 100),
            body.type === 'hero' || body.type === 'gallery' ? body.type : existing.type,
            sanitizeText(body.videoUrlMp4 ?? existing.video_url_mp4, 300),
            sanitizeText(body.videoUrlWebm ?? existing.video_url_webm, 300),
            sanitizeText(body.posterUrl ?? existing.poster_url, 300),
            Number(body.sortOrder ?? existing.sort_order),
            body.isActive === undefined ? existing.is_active : body.isActive ? 1 : 0,
            mediaId
          )
          .run();
        return json(request, { ok: true });
      }

      if (mediaMatch && request.method === 'DELETE') {
        await env.DB.prepare('DELETE FROM media WHERE id = ?').bind(mediaMatch[1]).run();
        return json(request, { ok: true });
      }

      // ─── ADMIN: OFFERS ──────────────────────────────────────────────────────
      if (path === '/api/admin/offers' && request.method === 'GET') {
        const { results } = await env.DB.prepare(
          'SELECT id, badge, text, active FROM offers ORDER BY updated_at DESC'
        ).all();
        return json(request, {
          offers: results.map((o) => ({ ...o, active: Boolean(o.active) })),
        });
      }

      if (path === '/api/admin/offers' && request.method === 'PUT') {
        const body = await request.json().catch(() => null);
        const list = Array.isArray(body?.offers) ? body.offers : null;
        if (!list) return json(request, { error: 'Invalid offers payload' }, 400);
        const now = new Date().toISOString();
        const stmts = [env.DB.prepare('DELETE FROM offers')];
        for (const o of list) {
          stmts.push(
            env.DB.prepare(
              'INSERT INTO offers (id, badge, text, active, updated_at) VALUES (?, ?, ?, ?, ?)'
            ).bind(
              sanitizeText(o.id || `offer-${Date.now()}`, 40),
              sanitizeText(o.badge, 40),
              sanitizeText(o.text, 240),
              o.active ? 1 : 0,
              now
            )
          );
        }
        await env.DB.batch(stmts);
        return json(request, { ok: true });
      }

      // ─── ADMIN: EXTENDED STATS ──────────────────────────────────────────────
      if (path === '/api/admin/stats' && request.method === 'GET') {
        const todayPrefix = new Date().toISOString().slice(0, 10);
        const sevenDaysAgo = new Date(Date.now() - 7 * 86400 * 1000).toISOString();

        const [totRow, todayRow, weekRow, statusRows, sourceRows, goalRows] = await Promise.all([
          env.DB.prepare('SELECT COUNT(*) as c FROM registrations').first(),
          env.DB.prepare('SELECT COUNT(*) as c FROM registrations WHERE created_at >= ?').bind(todayPrefix).first(),
          env.DB.prepare('SELECT COUNT(*) as c FROM registrations WHERE created_at >= ?').bind(sevenDaysAgo).first(),
          env.DB.prepare('SELECT status, COUNT(*) as c FROM registrations GROUP BY status').all(),
          env.DB.prepare('SELECT source, COUNT(*) as c FROM registrations GROUP BY source').all(),
          env.DB.prepare('SELECT goal, COUNT(*) as c FROM registrations GROUP BY goal').all(),
        ]);

        const total = Number(totRow?.c || 0);
        const byStatus = Object.fromEntries((statusRows.results || []).map((r) => [r.status, Number(r.c)]));
        const converted = byStatus.converted || 0;
        const contacted = (byStatus.contacted || 0) + (byStatus.trial_booked || 0) + converted;
        const conversionRate = total > 0 ? Math.round((converted / total) * 100) : 0;

        return json(request, {
          registrations: {
            total,
            today: Number(todayRow?.c || 0),
            last7Days: Number(weekRow?.c || 0),
            newCount: byStatus.new || 0,
            contacted,
            trialBooked: byStatus.trial_booked || 0,
            converted,
            notInterested: byStatus.not_interested || 0,
            conversionRate,
            bySource: sourceRows.results || [],
            byGoal: goalRows.results || [],
          },
        });
      }

      // ─── ADMIN: MEMBERS, LOGS, LEGACY SIGNUPS ───────────────────────────────
      if (path === '/signups' && request.method === 'GET') {
        const { results } = await env.DB.prepare(
          'SELECT id, name, phone, email, branch, created_at as createdAt FROM signups ORDER BY created_at DESC LIMIT 200'
        ).all();
        return json(request, { signups: results });
      }

      if (path === '/members' && request.method === 'GET') {
        const { results } = await env.DB.prepare(
          `SELECT m.id, m.name, m.phone, m.email, m.branch, m.plan, m.price, m.total_paid as totalPaid,
                  m.start_date as startDate, m.end_date as endDate, m.is_frozen as isFrozen,
                  m.frozen_at as frozenAt, m.total_frozen_days as totalFrozenDays,
                  r.id as registrationId, r.source as registrationSource, r.created_at as registrationDate
           FROM members m
           LEFT JOIN registrations r ON r.member_id = m.id
           ORDER BY m.updated_at DESC`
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
