const ALLOWED_ORIGINS = new Set([
  'https://momoshworks.github.io',
  'http://localhost:5173',
  'http://localhost:5178',
  'http://localhost:4173',
  'http://127.0.0.1:5178',
  'http://127.0.0.1:4173',
]);

const RATE_LIMIT_MAX = 8;
const REG_RATE_LIMIT_MAX = 15;
const EVENT_RATE_LIMIT_MAX = 120;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const SESSION_TTL_SECONDS = 12 * 60 * 60;

const VALID_GOALS = new Set(['muscle', 'fat_loss', 'boxing', 'other']);
const VALID_SOURCES = new Set([
  'hero_form',
  'whatsapp_click',
  'video_cta',
  'memberships_page',
  'trial_pass',
  'walk_in',
  'manual',
]);
const VALID_STATUSES = new Set(['new', 'contacted', 'trial_booked', 'converted', 'not_interested']);
const VALID_EVENTS = new Set([
  'memberships_view',
  'plan_clicked',
  'form_started',
  'form_submitted',
  'whatsapp_clicked',
  'trial_clicked',
]);
const VALID_METHODS = new Set(['cash', 'vodafone_cash', 'instapay', 'card', 'other']);

let schemaBootstrapped = false;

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

function diffDaysISO(fromDateStr, toDateStr) {
  const a = new Date(`${fromDateStr}T00:00:00Z`).getTime();
  const b = new Date(`${toDateStr}T00:00:00Z`).getTime();
  return Math.round((b - a) / 86400000);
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

async function safeExec(db, sql) {
  try {
    await db.prepare(sql).run();
  } catch (err) {
    const msg = String(err?.message || err).toLowerCase();
    if (!msg.includes('duplicate column') && !msg.includes('already exists')) {
      throw err;
    }
  }
}

async function ensurePhase3Schema(db) {
  if (schemaBootstrapped) return;
  const ddl = [
    `CREATE TABLE IF NOT EXISTS plans (
      id TEXT PRIMARY KEY,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      duration_days INTEGER NOT NULL,
      price REAL NOT NULL,
      features_json TEXT NOT NULL DEFAULT '{}',
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_plans_active_sort ON plans (is_active, sort_order)`,
    `CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      member_id TEXT NOT NULL,
      plan_id TEXT,
      offer_id TEXT,
      plan_name TEXT NOT NULL,
      price REAL NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_by TEXT NOT NULL DEFAULT 'owner',
      created_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_subscriptions_member ON subscriptions (member_id, created_at)`,
    `CREATE INDEX IF NOT EXISTS idx_subscriptions_end_date ON subscriptions (end_date)`,
    `CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      member_id TEXT NOT NULL,
      subscription_id TEXT,
      amount REAL NOT NULL,
      method TEXT NOT NULL DEFAULT 'cash',
      received_by TEXT NOT NULL DEFAULT 'owner',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_payments_member ON payments (member_id, created_at)`,
    `CREATE INDEX IF NOT EXISTS idx_payments_created_at ON payments (created_at)`,
    `CREATE INDEX IF NOT EXISTS idx_payments_method ON payments (method)`,
    `CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS message_templates (
      key TEXT PRIMARY KEY,
      title_ar TEXT NOT NULL,
      body_ar TEXT NOT NULL,
      body_en TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS referrals (
      id TEXT PRIMARY KEY,
      referrer_member_id TEXT NOT NULL,
      registration_id TEXT,
      referred_member_id TEXT,
      bonus_days INTEGER NOT NULL DEFAULT 7,
      bonus_granted_at TEXT,
      created_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON referrals (referrer_member_id, created_at)`,
    `CREATE TABLE IF NOT EXISTS analytics_events (
      id TEXT PRIMARY KEY,
      event TEXT NOT NULL,
      page TEXT NOT NULL,
      plan_id TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_analytics_events_created ON analytics_events (created_at, event)`,
    `CREATE TABLE IF NOT EXISTS audit_log (
      id TEXT PRIMARY KEY,
      user TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'owner',
      action TEXT NOT NULL,
      entity TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_audit_log_created ON audit_log (created_at)`,
    `CREATE INDEX IF NOT EXISTS idx_audit_log_entity ON audit_log (entity, entity_id)`,
    `CREATE TABLE IF NOT EXISTS admin_users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    )`,
  ];

  for (const sql of ddl) {
    await safeExec(db, sql);
  }

  const alters = [
    `ALTER TABLE offers ADD COLUMN plan_id TEXT`,
    `ALTER TABLE offers ADD COLUMN discount_type TEXT NOT NULL DEFAULT 'percent'`,
    `ALTER TABLE offers ADD COLUMN discount_value REAL NOT NULL DEFAULT 0`,
    `ALTER TABLE offers ADD COLUMN starts_at TEXT`,
    `ALTER TABLE offers ADD COLUMN ends_at TEXT`,
    `ALTER TABLE offers ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE registrations ADD COLUMN plan_id TEXT`,
    `ALTER TABLE registrations ADD COLUMN offer_id TEXT`,
    `ALTER TABLE registrations ADD COLUMN referral_code TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE members ADD COLUMN referral_code TEXT`,
    `ALTER TABLE members ADD COLUMN referred_by_member_id TEXT`,
    `ALTER TABLE members ADD COLUMN reminded_at TEXT`,
  ];
  for (const sql of alters) {
    await safeExec(db, sql);
  }

  // Upgrade registrations CHECK(source IN (...)) to allow memberships_page and trial_pass
  const regSchema = await db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'registrations'").first();
  if (regSchema?.sql && !regSchema.sql.includes('memberships_page')) {
    await db.batch([
      db.prepare(`CREATE TABLE IF NOT EXISTS registrations_v3 (
        id TEXT PRIMARY KEY,
        full_name TEXT NOT NULL,
        phone TEXT NOT NULL UNIQUE,
        age INTEGER,
        goal TEXT NOT NULL DEFAULT 'muscle',
        preferred_time TEXT NOT NULL DEFAULT '',
        source TEXT NOT NULL DEFAULT 'hero_form',
        status TEXT NOT NULL DEFAULT 'new',
        notes TEXT NOT NULL DEFAULT '',
        consent INTEGER NOT NULL DEFAULT 0,
        member_id TEXT,
        plan_id TEXT,
        offer_id TEXT,
        referral_code TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        contacted_at TEXT
      )`),
      db.prepare(`INSERT INTO registrations_v3 (id, full_name, phone, age, goal, preferred_time, source, status, notes, consent, member_id, plan_id, offer_id, referral_code, created_at, updated_at, contacted_at)
        SELECT id, full_name, phone, age, goal, preferred_time, source, status, notes, consent, member_id, plan_id, offer_id, COALESCE(referral_code, ''), created_at, updated_at, contacted_at FROM registrations`),
      db.prepare(`DROP TABLE registrations`),
      db.prepare(`ALTER TABLE registrations_v3 RENAME TO registrations`),
      db.prepare(`CREATE INDEX IF NOT EXISTS idx_registrations_phone ON registrations (phone)`),
      db.prepare(`CREATE INDEX IF NOT EXISTS idx_registrations_status ON registrations (status)`),
      db.prepare(`CREATE INDEX IF NOT EXISTS idx_registrations_created_at ON registrations (created_at)`),
    ]);
  }
  await safeExec(db, `CREATE INDEX IF NOT EXISTS idx_members_referral_code ON members (referral_code)`);

  // Ensure existing members have a referral code
  await safeExec(
    db,
    `UPDATE members SET referral_code = 'REF-' || UPPER(REPLACE(id, 'ALP-', '')) WHERE referral_code IS NULL OR referral_code = ''`
  );

  const now = new Date().toISOString();
  await db.batch([
    db.prepare(
      `INSERT OR IGNORE INTO plans (id, name_ar, name_en, duration_days, price, features_json, is_featured, is_active, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      'plan-monthly',
      'اشتراك شهري',
      'Monthly Plan',
      30,
      200,
      JSON.stringify({
        ar: ['دخول كامل لصالة الحديد والأجهزة', 'كارت دخول ذكي بالـ QR', 'لوكر خاص وغرف تغيير ملابس'],
        en: ['Full weights & machines access', 'Smart QR entry pass', 'Personal locker & changing rooms'],
      }),
      0,
      1,
      1,
      now,
      now
    ),
    db.prepare(
      `INSERT OR IGNORE INTO plans (id, name_ar, name_en, duration_days, price, features_json, is_featured, is_active, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      'plan-quarterly',
      'اشتراك 3 شهور',
      '3-Month Plan',
      90,
      550,
      JSON.stringify({
        ar: ['دخول شامل للحديد والكارديو والكلاسات', 'توجيه مدرب وبرنامج تدريب مبدئي', 'تجميد الاشتراك حتى 10 أيام', 'لوكر خاص وغرف تغيير ملابس'],
        en: ['Full gym, cardio & group classes', 'Coach guidance & starter plan', 'Freeze option up to 10 days', 'Personal locker & changing rooms'],
      }),
      1,
      1,
      2,
      now,
      now
    ),
    db.prepare(
      `INSERT OR IGNORE INTO plans (id, name_ar, name_en, duration_days, price, features_json, is_featured, is_active, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      'plan-yearly',
      'اشتراك سنوي',
      'Yearly Plan',
      365,
      1900,
      JSON.stringify({
        ar: ['دخول غير محدود طوال العام + الكلاسات', 'متابعة شهرية مع الكابتن', 'تجميد مرن حتى 30 يوم + 4 دعوات أصدقاء', 'أولوية في الحصص والتدريب'],
        en: ['Unlimited year-round access + classes', 'Monthly coach check-ins', 'Flexible 30-day freeze + 4 guest passes', 'Priority class booking'],
      }),
      0,
      1,
      3,
      now,
      now
    ),
    db.prepare(`INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)`).bind('gym_name_ar', 'نادي ألفا', now),
    db.prepare(`INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)`).bind('gym_name_en', 'Alpha Club', now),
    db.prepare(`INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)`).bind('whatsapp_number', '201550580437', now),
    db.prepare(`INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)`).bind('phone_display', '+20 15 50580437', now),
    db.prepare(`INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)`).bind('hours_ar', 'مفتوح يوميًا من 6 ص حتى 12 م', now),
    db.prepare(`INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)`).bind('hours_en', 'Open daily 6:00 AM – 12:00 AM', now),
    db.prepare(`INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)`).bind('address_ar', 'محلة زياد، مركز سمنود، محافظة الغربية', now),
    db.prepare(`INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)`).bind('address_en', 'Mahallat Al-Ziyad, Samannoud, Gharbia, Egypt', now),
    db.prepare(`INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)`).bind('trial_enabled', 'true', now),
    db.prepare(`INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)`).bind('trial_days', '1', now),
    db.prepare(`INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)`).bind('referral_bonus_days', '7', now),
    db.prepare(`INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)`).bind(
      'payment_methods_json',
      JSON.stringify([
        {
          id: 'cash',
          labelAr: 'الدفع في الجيم (كاش)',
          labelEn: 'Pay at the gym (Cash)',
          detailsAr: 'ادفع في الاستقبال عند أول تمرينة',
          detailsEn: 'Pay at reception on your first visit',
          enabled: true,
        },
        {
          id: 'vodafone_cash',
          labelAr: 'فودافون كاش',
          labelEn: 'Vodafone Cash',
          detailsAr: 'حوّل على رقم 010xxxxxxxx وأرسل صورة التحويل على واتساب',
          detailsEn: 'Transfer to 010xxxxxxxx and send receipt on WhatsApp',
          enabled: true,
        },
        {
          id: 'instapay',
          labelAr: 'إنستا باي (InstaPay)',
          labelEn: 'InstaPay',
          detailsAr: 'حوّل عبر InstaPay وأرسل تأكيد التحويل على واتساب',
          detailsEn: 'Transfer via InstaPay and confirm on WhatsApp',
          enabled: true,
        },
      ]),
      now
    ),
    db.prepare(
      `INSERT OR IGNORE INTO message_templates (key, title_ar, body_ar, body_en, updated_at) VALUES (?, ?, ?, ?, ?)`
    ).bind(
      'renewal_3days',
      'تذكير قبل انتهاء الاشتراك',
      'أهلاً يا كابتن {name} 💪 اشتراكك ({plan}) في نادي ألفا هينتهي يوم {end_date}. تقدر تجدد النهارده من الاستقبال أو تبعتلنا هنا عشان نجهزلك التجديد!',
      'Hi {name}, your {plan} membership at Alpha Club ends on {end_date}. Reply here or visit reception to renew!',
      now
    ),
    db.prepare(
      `INSERT OR IGNORE INTO message_templates (key, title_ar, body_ar, body_en, updated_at) VALUES (?, ?, ?, ?, ?)`
    ).bind(
      'renewal_expired',
      'تذكير بعد انتهاء الاشتراك',
      'وحشتنا في التمرين يا {name}! اشتراكك ({plan}) انتهى يوم {end_date}. مستنيينك ترجع تكمل فورمتك في نادي ألفا 🔥',
      'We miss you at Alpha Club, {name}! Your {plan} ended on {end_date}. Come back and keep training!',
      now
    ),
    db.prepare(
      `INSERT OR IGNORE INTO message_templates (key, title_ar, body_ar, body_en, updated_at) VALUES (?, ?, ?, ?, ?)`
    ).bind(
      'trial_welcome',
      'ترحيب الحصة التجريبية',
      'أهلاً {name} في نادي ألفا! حجزنا لك يومك التجريبي المجاني. مواعيدنا يوميًا من 6 ص حتى 12 م في محلة زياد.',
      'Welcome {name} to Alpha Club! Your free trial pass is booked. Open daily 6 AM - 12 AM.',
      now
    ),
  ]);

  schemaBootstrapped = true;
}

async function logAudit(db, session, action, entity, entityId, details = {}) {
  const id = `AUD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  await db
    .prepare(
      `INSERT INTO audit_log (id, user, role, action, entity, entity_id, details_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      sanitizeText(session?.sub || 'owner', 60),
      sanitizeText(session?.role || 'owner', 30),
      sanitizeText(action, 40),
      sanitizeText(entity, 40),
      sanitizeText(entityId, 60),
      JSON.stringify(details).slice(0, 4000),
      new Date().toISOString()
    )
    .run();
  return id;
}

function requireOwner(request, session) {
  if ((session?.role || 'owner') !== 'owner') {
    return json(request, { error: 'Forbidden: Owner role required' }, 403);
  }
  return null;
}

function parsePlanRow(p) {
  let features = { ar: [], en: [] };
  try {
    const parsed = JSON.parse(p.features_json || '{}');
    if (Array.isArray(parsed)) {
      features = { ar: parsed, en: parsed };
    } else {
      features = {
        ar: Array.isArray(parsed.ar) ? parsed.ar : [],
        en: Array.isArray(parsed.en) ? parsed.en : [],
      };
    }
  } catch {
    features = { ar: [], en: [] };
  }
  return {
    id: p.id,
    nameAr: p.name_ar,
    nameEn: p.name_en,
    durationDays: Number(p.duration_days),
    price: Number(p.price),
    featuresAr: features.ar,
    featuresEn: features.en,
    isFeatured: Boolean(p.is_featured),
    isActive: Boolean(p.is_active),
    sortOrder: Number(p.sort_order || 0),
  };
}

function parseOfferRow(o) {
  return {
    id: o.id,
    badge: o.badge,
    text: o.text,
    active: Boolean(o.active && (o.is_active === undefined || o.is_active === null || o.is_active === 1)),
    planId: o.plan_id || null,
    discountType: o.discount_type || 'percent',
    discountValue: Number(o.discount_value || 0),
    startsAt: o.starts_at || null,
    endsAt: o.ends_at || null,
  };
}

function computeMemberStatus(m, today) {
  if (m.is_frozen) return { status: 'frozen', daysLeft: 0 };
  const daysLeft = diffDaysISO(today, m.end_date);
  if (daysLeft < 0) return { status: 'expired', daysLeft };
  if (daysLeft <= 3) return { status: 'expiring', daysLeft };
  return { status: 'active', daysLeft };
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    try {
      await ensurePhase3Schema(env.DB);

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
        const username = sanitizeText(body.username || '', 60).toLowerCase();
        const candidate = String(body.password || '').trim();
        let authorized = false;
        let role = 'owner';
        let userLabel = username || 'owner';
        let userId = 'owner-root';

        if (username) {
          const user = await env.DB.prepare(
            'SELECT id, username, password_hash as passwordHash, role, is_active as isActive FROM admin_users WHERE LOWER(username) = ?'
          )
            .bind(username)
            .first();
          if (user && user.isActive) {
            const candidateHash = await sha256Hex(candidate);
            if (timingSafeEqual(candidateHash, String(user.passwordHash).trim().toLowerCase())) {
              authorized = true;
              role = user.role;
              userLabel = user.username;
              userId = user.id;
            }
          }
        }

        // Backward-compatible root owner login via Worker secret
        if (!authorized && (!username || username === 'owner' || username === 'admin')) {
          if (env.ADMIN_PASSWORD_HASH) {
            const candidateHash = await sha256Hex(candidate);
            authorized = timingSafeEqual(candidateHash, String(env.ADMIN_PASSWORD_HASH).trim().toLowerCase());
          } else if (env.ADMIN_PASSWORD) {
            authorized = timingSafeEqual(candidate, String(env.ADMIN_PASSWORD).trim());
          }
          if (authorized) {
            role = 'owner';
            userLabel = 'owner';
            userId = 'owner-root';
          }
        }

        if (!authorized) {
          await bumpRateLimit(env.DB, ip, rl.attempts, rl.resetAt);
          return json(request, { error: 'بيانات الدخول غير صحيحة' }, 401);
        }

        await env.DB.prepare('DELETE FROM login_attempts WHERE ip = ?').bind(ip).run();
        const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
        const token = await signJwt({ sub: userLabel, userId, role, exp }, env.JWT_SECRET);
        await logAudit(env.DB, { sub: userLabel, role }, 'login', 'session', userId, { username: userLabel });
        const cookie = `alpha_session=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=${SESSION_TTL_SECONDS}`;
        return json(request, { ok: true, token, expiresAt: exp, user: userLabel, role }, 200, { 'Set-Cookie': cookie });
      }

      if (path === '/auth/logout' && request.method === 'POST') {
        return json(request, { ok: true }, 200, {
          'Set-Cookie': 'alpha_session=; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=0',
        });
      }

      if (path === '/auth/session' && request.method === 'GET') {
        const session = await verifyJwt(extractToken(request), env.JWT_SECRET);
        if (!session) return json(request, { authenticated: false }, 401);
        return json(request, {
          authenticated: true,
          expiresAt: session.exp,
          user: session.sub || 'owner',
          role: session.role || 'owner',
        });
      }

      // ─── PUBLIC MEDIA STREAM ────────────────────────────────────────────────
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

      // ─── PUBLIC ROUTES ──────────────────────────────────────────────────────
      if (path === '/api/media' && request.method === 'GET') {
        const { results } = await env.DB.prepare(
          'SELECT id, title_ar as titleAr, title_en as titleEn, type, video_url_mp4 as videoUrlMp4, video_url_webm as videoUrlWebm, poster_url as posterUrl, sort_order as sortOrder, is_active as isActive FROM media WHERE is_active = 1 ORDER BY sort_order ASC, created_at ASC'
        ).all();
        return json(request, {
          media: results.map((m) => ({ ...m, isActive: Boolean(m.isActive) })),
        });
      }

      if (path === '/api/plans' && request.method === 'GET') {
        const { results } = await env.DB.prepare(
          'SELECT * FROM plans WHERE is_active = 1 ORDER BY sort_order ASC, duration_days ASC'
        ).all();
        return json(request, { plans: results.map(parsePlanRow) });
      }

      if (path === '/api/offers' && request.method === 'GET') {
        const today = new Date().toISOString().slice(0, 10);
        const { results } = await env.DB.prepare(
          'SELECT * FROM offers WHERE active = 1 ORDER BY updated_at DESC'
        ).all();
        const offers = results
          .map(parseOfferRow)
          .filter((o) => (!o.startsAt || o.startsAt <= today) && (!o.endsAt || o.endsAt >= today));
        return json(request, { offers });
      }

      if (path === '/api/settings/public' && request.method === 'GET') {
        const { results } = await env.DB.prepare('SELECT key, value FROM settings').all();
        const map = Object.fromEntries(results.map((r) => [r.key, r.value]));
        let paymentMethods = [];
        try {
          paymentMethods = JSON.parse(map.payment_methods_json || '[]');
        } catch {
          paymentMethods = [];
        }
        return json(request, {
          settings: {
            gymNameAr: map.gym_name_ar || 'نادي ألفا',
            gymNameEn: map.gym_name_en || 'Alpha Club',
            whatsappNumber: map.whatsapp_number || '201550580437',
            phoneDisplay: map.phone_display || '+20 15 50580437',
            hoursAr: map.hours_ar || 'مفتوح يوميًا من 6 ص حتى 12 م',
            hoursEn: map.hours_en || 'Open daily 6:00 AM – 12:00 AM',
            addressAr: map.address_ar || 'محلة زياد، مركز سمنود، محافظة الغربية',
            addressEn: map.address_en || 'Mahallat Al-Ziyad, Samannoud, Gharbia, Egypt',
            trialEnabled: map.trial_enabled !== 'false',
            trialDays: Number(map.trial_days || 1),
            referralBonusDays: Number(map.referral_bonus_days || 7),
            paymentMethods: Array.isArray(paymentMethods) ? paymentMethods.filter((m) => m.enabled !== false) : [],
          },
        });
      }

      if (path === '/api/events' && request.method === 'POST') {
        const ip = `evt:${request.headers.get('CF-Connecting-IP') || 'unknown'}`;
        const rl = await checkRateLimit(env.DB, ip, EVENT_RATE_LIMIT_MAX);
        if (rl.limited) return json(request, { ok: true, throttled: true }, 200);

        const body = await request.json().catch(() => null);
        if (!body || !VALID_EVENTS.has(body.event)) {
          return json(request, { error: 'Invalid event' }, 400);
        }
        await bumpRateLimit(env.DB, ip, rl.attempts, rl.resetAt);
        const id = `EVT-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
        await env.DB.prepare(
          'INSERT INTO analytics_events (id, event, page, plan_id, created_at) VALUES (?, ?, ?, ?, ?)'
        )
          .bind(
            id,
            body.event,
            sanitizeText(body.page || '/memberships', 60),
            sanitizeText(body.planId || body.plan_id || '', 40),
            new Date().toISOString()
          )
          .run();
        return json(request, { ok: true }, 201);
      }

      if (path === '/api/registrations' && request.method === 'POST') {
        const ip = `reg:${request.headers.get('CF-Connecting-IP') || 'unknown'}`;
        const rl = await checkRateLimit(env.DB, ip, REG_RATE_LIMIT_MAX);
        if (rl.limited) {
          return json(request, { error: 'Too many requests. Please try again shortly.' }, 429);
        }

        const body = await request.json().catch(() => null);
        if (!body) return json(request, { error: 'Invalid JSON payload' }, 400);
        if (body.website || body.hp) return json(request, { ok: true }, 200);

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

        const existing = await env.DB.prepare(
          'SELECT id, full_name as fullName, phone, age, goal, preferred_time as preferredTime, source, status, notes, consent, member_id as memberId, plan_id as planId, offer_id as offerId, referral_code as referralCode, created_at as createdAt, updated_at as updatedAt FROM registrations WHERE phone = ?'
        )
          .bind(phone)
          .first();

        if (source === 'whatsapp_click') {
          if (!existing) return json(request, { ok: false, ignored: true }, 200);
          const updatedNotes = existing.notes
            ? `${existing.notes}\n[${now.slice(0, 10)}] نقر على زر واتساب`
            : `[${now.slice(0, 10)}] نقر على زر واتساب`;
          await env.DB.prepare('UPDATE registrations SET notes = ?, updated_at = ? WHERE id = ?')
            .bind(updatedNotes.slice(0, 800), now, existing.id)
            .run();
          return json(request, { ok: true, duplicate: true, registration: { ...existing, notes: updatedNotes } }, 200);
        }

        const fullName = sanitizeText(body.full_name || body.name, 80);
        if (!fullName) return json(request, { error: 'الاسم مطلوب' }, 400);
        if (!body.consent) return json(request, { error: 'يرجى الموافقة على سياسة الخصوصية والتواصل' }, 400);

        const goal = VALID_GOALS.has(body.goal) ? body.goal : 'muscle';
        const preferredTime = sanitizeText(body.preferred_time || body.preferredTime, 60);
        const age = body.age ? Number(body.age) : null;
        const incomingNote = sanitizeText(body.notes, 300);
        const planId = body.planId || body.plan_id ? sanitizeText(body.planId || body.plan_id, 40) : null;
        const offerId = body.offerId || body.offer_id ? sanitizeText(body.offerId || body.offer_id, 40) : null;
        const referralCode = sanitizeText(body.referralCode || body.referral_code || '', 40).toUpperCase();
        const isTrial = Boolean(body.isTrial || source === 'trial_pass');
        const nextStatus = isTrial ? 'trial_booked' : 'new';

        await bumpRateLimit(env.DB, ip, rl.attempts, rl.resetAt);

        if (existing) {
          const mergedNote = incomingNote
            ? `${existing.notes ? existing.notes + '\n' : ''}[${now.slice(0, 10)}] ${incomingNote}`
            : existing.notes;
          await env.DB.prepare(
            'UPDATE registrations SET goal = ?, preferred_time = ?, notes = ?, plan_id = COALESCE(?, plan_id), offer_id = COALESCE(?, offer_id), updated_at = ? WHERE id = ?'
          )
            .bind(
              goal,
              preferredTime || existing.preferredTime,
              mergedNote.slice(0, 800),
              planId,
              offerId,
              now,
              existing.id
            )
            .run();
          return json(
            request,
            {
              ok: true,
              duplicate: true,
              registration: {
                ...existing,
                goal,
                preferredTime: preferredTime || existing.preferredTime,
                notes: mergedNote,
                planId: planId || existing.planId,
                offerId: offerId || existing.offerId,
                updatedAt: now,
              },
            },
            200
          );
        }

        const id = `REG-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        await env.DB.prepare(
          `INSERT INTO registrations (id, full_name, phone, age, goal, preferred_time, source, status, notes, consent, member_id, plan_id, offer_id, referral_code, created_at, updated_at, contacted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, NULL)`
        )
          .bind(
            id,
            fullName,
            phone,
            Number.isFinite(age) ? age : null,
            goal,
            preferredTime,
            source,
            nextStatus,
            incomingNote,
            1,
            planId,
            offerId,
            referralCode,
            now,
            now
          )
          .run();

        let referralMatched = false;
        if (referralCode) {
          const referrer = await env.DB.prepare(
            'SELECT id FROM members WHERE UPPER(referral_code) = ? OR UPPER(id) = ?'
          )
            .bind(referralCode, referralCode)
            .first();
          if (referrer) {
            referralMatched = true;
            const bonusSetting = await env.DB.prepare("SELECT value FROM settings WHERE key = 'referral_bonus_days'").first();
            const bonusDays = Math.max(1, Number(bonusSetting?.value || 7));
            await env.DB.prepare(
              'INSERT INTO referrals (id, referrer_member_id, registration_id, referred_member_id, bonus_days, bonus_granted_at, created_at) VALUES (?, ?, ?, NULL, ?, NULL, ?)'
            )
              .bind(`REF-${Date.now()}-${Math.floor(Math.random() * 1000)}`, referrer.id, id, bonusDays, now)
              .run();
          }
        }

        return json(
          request,
          {
            ok: true,
            duplicate: false,
            referralMatched,
            registration: {
              id,
              fullName,
              phone,
              goal,
              preferredTime,
              source,
              status: nextStatus,
              planId,
              offerId,
              referralCode,
              createdAt: now,
            },
          },
          201
        );
      }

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
      const role = session.role || 'owner';

      // ─── ADMIN: TODAY DASHBOARD & GLOBAL SEARCH ─────────────────────────────
      if (path === '/api/admin/dashboard/today' && request.method === 'GET') {
        const today = new Date().toISOString().slice(0, 10);
        const threeDays = addDaysISO(today, 3);
        const [allMembersRes, newRegRow, recentNewRes, todayScansRes, todayPaymentsRes] = await Promise.all([
          env.DB.prepare('SELECT id, name, phone, plan, end_date as endDate, is_frozen as isFrozen, reminded_at as remindedAt FROM members').all(),
          env.DB.prepare("SELECT COUNT(*) as c FROM registrations WHERE status = 'new'").first(),
          env.DB.prepare("SELECT id, full_name as fullName, phone, goal, source, created_at as createdAt FROM registrations WHERE status = 'new' ORDER BY created_at DESC LIMIT 5").all(),
          env.DB.prepare('SELECT id, time_label as time, member_name as memberName, member_id as memberId, granted, reason FROM gate_logs WHERE created_at >= ? ORDER BY created_at DESC LIMIT 20')
            .bind(today)
            .all(),
          role === 'owner'
            ? env.DB.prepare('SELECT amount, method FROM payments WHERE created_at >= ?').bind(today).all()
            : Promise.resolve({ results: [] }),
        ]);

        const expiringSoon = (allMembersRes.results || []).filter(
          (m) => !m.isFrozen && m.endDate >= today && m.endDate <= threeDays
        );
        const expiredTodayOrRecent = (allMembersRes.results || []).filter(
          (m) => !m.isFrozen && m.endDate < today
        );

        let todayIncome = null;
        if (role === 'owner') {
          const byMethod = {};
          let total = 0;
          for (const p of todayPaymentsRes.results || []) {
            const amt = Number(p.amount || 0);
            total += amt;
            byMethod[p.method] = (byMethod[p.method] || 0) + amt;
          }
          todayIncome = { total, count: (todayPaymentsRes.results || []).length, byMethod };
        }

        return json(request, {
          today,
          expiringCount: expiringSoon.length,
          expiredCount: expiredTodayOrRecent.length,
          expiringSoon: expiringSoon.slice(0, 10),
          newRegistrationsCount: Number(newRegRow?.c || 0),
          recentNewRegistrations: recentNewRes.results || [],
          todayScansCount: (todayScansRes.results || []).length,
          todayScans: todayScansRes.results || [],
          todayIncome,
        });
      }

      if (path === '/api/admin/search' && request.method === 'GET') {
        const q = sanitizeText(url.searchParams.get('q') || '', 60).toLowerCase();
        if (!q) return json(request, { members: [], registrations: [] });
        const like = `%${q}%`;
        const [membersRes, regsRes] = await Promise.all([
          env.DB.prepare(
            'SELECT id, name, phone, plan, end_date as endDate, is_frozen as isFrozen, referral_code as referralCode FROM members WHERE LOWER(name) LIKE ? OR phone LIKE ? OR LOWER(id) LIKE ? OR LOWER(COALESCE(referral_code, \'\')) LIKE ? LIMIT 10'
          )
            .bind(like, like, like, like)
            .all(),
          env.DB.prepare(
            'SELECT id, full_name as fullName, phone, status, source FROM registrations WHERE LOWER(full_name) LIKE ? OR phone LIKE ? OR LOWER(id) LIKE ? LIMIT 8'
          )
            .bind(like, like, like)
            .all(),
        ]);
        return json(request, {
          members: (membersRes.results || []).map((m) => ({ ...m, isFrozen: Boolean(m.isFrozen) })),
          registrations: regsRes.results || [],
        });
      }

      // ─── ADMIN: GATE SCAN ───────────────────────────────────────────────────
      if (path === '/api/admin/scan' && request.method === 'POST') {
        const body = await request.json().catch(() => null);
        const rawCode = sanitizeText(body?.memberId || body?.code || '', 60);
        if (!rawCode) return json(request, { error: 'يرجى إدخال كود العضو أو مسح QR' }, 400);

        const today = new Date().toISOString().slice(0, 10);
        const member = await env.DB.prepare(
          'SELECT id, name, phone, branch, plan, start_date as startDate, end_date as endDate, is_frozen as isFrozen, referral_code as referralCode FROM members WHERE UPPER(id) = UPPER(?) OR UPPER(COALESCE(referral_code, \'\')) = UPPER(?)'
        )
          .bind(rawCode, rawCode)
          .first();

        const now = new Date().toISOString();
        const timeLabel = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });

        if (!member) {
          const logId = `LOG-${Date.now()}`;
          await env.DB.prepare(
            'INSERT INTO gate_logs (id, time_label, member_name, member_id, branch, granted, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
          )
            .bind(logId, timeLabel, 'غير مسجل', rawCode, sanitizeText(body?.branch || 'محلة زياد', 80), 0, 'كود غير موجود', now)
            .run();
          return json(request, {
            ok: true,
            status: 'not_found',
            granted: false,
            daysLeft: 0,
            reason: 'الكود غير مسجل في النظام',
            member: null,
          });
        }

        const { status, daysLeft } = computeMemberStatus(
          { is_frozen: Boolean(member.isFrozen), end_date: member.endDate },
          today
        );
        const granted = status === 'active' || status === 'expiring';
        const reason =
          status === 'frozen'
            ? 'الاشتراك مجمد حاليًا'
            : status === 'expired'
            ? `الاشتراك منتهي منذ ${Math.abs(daysLeft)} يوم`
            : status === 'expiring'
            ? `صالح — ينتهي خلال ${daysLeft} يوم`
            : `صالح — متبقي ${daysLeft} يوم`;

        const logId = `LOG-${Date.now()}`;
        await env.DB.prepare(
          'INSERT INTO gate_logs (id, time_label, member_name, member_id, branch, granted, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )
          .bind(
            logId,
            timeLabel,
            member.name,
            member.id,
            sanitizeText(body?.branch || member.branch || 'محلة زياد', 80),
            granted ? 1 : 0,
            reason,
            now
          )
          .run();

        return json(request, {
          ok: true,
          status,
          granted,
          daysLeft,
          reason,
          member: { ...member, isFrozen: Boolean(member.isFrozen) },
        });
      }

      // ─── ADMIN: MEMBER PROFILE, RENEW, FREEZE, DELETE, UNDO ─────────────────
      const memberProfileMatch = path.match(/^\/api\/admin\/members\/([^/]+)\/profile$/);
      if (memberProfileMatch && request.method === 'GET') {
        const memberId = decodeURIComponent(memberProfileMatch[1]);
        const member = await env.DB.prepare(
          `SELECT id, name, phone, email, branch, plan, price, total_paid as totalPaid, start_date as startDate, end_date as endDate, is_frozen as isFrozen, frozen_at as frozenAt, total_frozen_days as totalFrozenDays, referral_code as referralCode, referred_by_member_id as referredByMemberId, reminded_at as remindedAt
           FROM members WHERE id = ?`
        )
          .bind(memberId)
          .first();
        if (!member) return json(request, { error: 'Member not found' }, 404);

        const [subsRes, payRes, logsRes, regRow, refRes] = await Promise.all([
          env.DB.prepare('SELECT * FROM subscriptions WHERE member_id = ? ORDER BY created_at DESC LIMIT 30').bind(memberId).all(),
          role === 'owner'
            ? env.DB.prepare('SELECT * FROM payments WHERE member_id = ? ORDER BY created_at DESC LIMIT 30').bind(memberId).all()
            : Promise.resolve({ results: [] }),
          env.DB.prepare('SELECT id, time_label as time, branch, granted, reason, created_at as createdAt FROM gate_logs WHERE member_id = ? ORDER BY created_at DESC LIMIT 20')
            .bind(memberId)
            .all(),
          env.DB.prepare('SELECT id, source, goal, notes, created_at as createdAt FROM registrations WHERE member_id = ?').bind(memberId).first(),
          env.DB.prepare(
            `SELECT r.id, r.referred_member_id as referredMemberId, r.bonus_days as bonusDays, r.bonus_granted_at as bonusGrantedAt, r.created_at as createdAt, m.name as referredName
             FROM referrals r LEFT JOIN members m ON r.referred_member_id = m.id
             WHERE r.referrer_member_id = ? ORDER BY r.created_at DESC`
          )
            .bind(memberId)
            .all(),
        ]);

        return json(request, {
          member: { ...member, isFrozen: Boolean(member.isFrozen) },
          subscriptions: subsRes.results || [],
          payments: payRes.results || [],
          gateLogs: (logsRes.results || []).map((l) => ({ ...l, granted: Boolean(l.granted) })),
          registration: regRow || null,
          referralsMade: refRes.results || [],
        });
      }

      const memberRenewMatch = path.match(/^\/api\/admin\/members\/([^/]+)\/renew$/);
      if (memberRenewMatch && request.method === 'POST') {
        const memberId = decodeURIComponent(memberRenewMatch[1]);
        const existing = await env.DB.prepare('SELECT * FROM members WHERE id = ?').bind(memberId).first();
        if (!existing) return json(request, { error: 'Member not found' }, 404);

        const body = await request.json().catch(() => ({}));
        const today = new Date().toISOString().slice(0, 10);
        const now = new Date().toISOString();

        let planRow = null;
        if (body.planId) {
          planRow = await env.DB.prepare('SELECT * FROM plans WHERE id = ?').bind(sanitizeText(body.planId, 40)).first();
        }
        const durationDays = Math.max(1, Number(body.durationDays || planRow?.duration_days || 30));
        const price = Math.max(0, Number(body.price ?? planRow?.price ?? existing.price ?? 200));
        const planName = sanitizeText(body.planName || planRow?.name_ar || existing.plan || `اشتراك (${durationDays} يوم)`, 80);
        const method = VALID_METHODS.has(body.method) ? body.method : 'cash';

        const baseStart = existing.end_date >= today && !existing.is_frozen ? addDaysISO(existing.end_date, 1) : today;
        const newEndDate = sanitizeText(body.endDate || addDaysISO(baseStart, durationDays), 20);
        const newStartDate = existing.end_date >= today && !existing.is_frozen ? existing.start_date : today;
        const newTotalPaid = Number(existing.total_paid || 0) + price;

        const subId = `SUB-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const payId = `PAY-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

        await env.DB.batch([
          env.DB.prepare(
            'UPDATE members SET plan = ?, price = ?, total_paid = ?, start_date = ?, end_date = ?, is_frozen = 0, frozen_at = NULL, reminded_at = NULL, updated_at = ? WHERE id = ?'
          ).bind(planName, price, newTotalPaid, newStartDate, newEndDate, now, memberId),
          env.DB.prepare(
            'INSERT INTO subscriptions (id, member_id, plan_id, offer_id, plan_name, price, start_date, end_date, status, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
          ).bind(subId, memberId, planRow?.id || null, null, planName, price, baseStart, newEndDate, 'active', session.sub || 'owner', now),
          env.DB.prepare(
            'INSERT INTO payments (id, member_id, subscription_id, amount, method, received_by, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
          ).bind(payId, memberId, subId, price, method, session.sub || 'owner', sanitizeText(body.notes || `تجديد ${planName}`, 200), now),
        ]);

        const undoId = await logAudit(env.DB, session, 'renew', 'member', memberId, {
          previous: existing,
          subscriptionId: subId,
          paymentId: payId,
          amount: price,
          method,
        });

        const updated = await env.DB.prepare(
          'SELECT id, name, phone, email, branch, plan, price, total_paid as totalPaid, start_date as startDate, end_date as endDate, is_frozen as isFrozen, frozen_at as frozenAt, total_frozen_days as totalFrozenDays, referral_code as referralCode FROM members WHERE id = ?'
        )
          .bind(memberId)
          .first();

        return json(request, {
          ok: true,
          undoId,
          member: { ...updated, isFrozen: Boolean(updated.isFrozen) },
          payment: { id: payId, amount: price, method, createdAt: now },
        });
      }

      const memberFreezeMatch = path.match(/^\/api\/admin\/members\/([^/]+)\/freeze$/);
      if (memberFreezeMatch && request.method === 'POST') {
        const memberId = decodeURIComponent(memberFreezeMatch[1]);
        const existing = await env.DB.prepare('SELECT * FROM members WHERE id = ?').bind(memberId).first();
        if (!existing) return json(request, { error: 'Member not found' }, 404);

        const today = new Date().toISOString().slice(0, 10);
        const now = new Date().toISOString();
        let nextFrozen = 1;
        let nextFrozenAt = today;
        let nextEndDate = existing.end_date;
        let nextTotalFrozen = Number(existing.total_frozen_days || 0);

        if (existing.is_frozen) {
          nextFrozen = 0;
          const frozenDays = existing.frozen_at ? Math.max(0, diffDaysISO(existing.frozen_at, today)) : 0;
          nextTotalFrozen += frozenDays;
          nextEndDate = addDaysISO(existing.end_date, frozenDays);
          nextFrozenAt = null;
        }

        await env.DB.prepare(
          'UPDATE members SET is_frozen = ?, frozen_at = ?, total_frozen_days = ?, end_date = ?, updated_at = ? WHERE id = ?'
        )
          .bind(nextFrozen, nextFrozenAt, nextTotalFrozen, nextEndDate, now, memberId)
          .run();

        const undoId = await logAudit(env.DB, session, 'freeze', 'member', memberId, {
          previous: existing,
          isFrozen: Boolean(nextFrozen),
        });

        const updated = await env.DB.prepare(
          'SELECT id, name, phone, email, branch, plan, price, total_paid as totalPaid, start_date as startDate, end_date as endDate, is_frozen as isFrozen, frozen_at as frozenAt, total_frozen_days as totalFrozenDays, referral_code as referralCode FROM members WHERE id = ?'
        )
          .bind(memberId)
          .first();

        return json(request, {
          ok: true,
          undoId,
          member: { ...updated, isFrozen: Boolean(updated.isFrozen) },
        });
      }

      const memberDeleteMatch = path.match(/^\/api\/admin\/members\/([^/]+)$/);
      if (memberDeleteMatch && request.method === 'DELETE') {
        const deny = requireOwner(request, session);
        if (deny) return deny;
        const memberId = decodeURIComponent(memberDeleteMatch[1]);
        const existing = await env.DB.prepare('SELECT * FROM members WHERE id = ?').bind(memberId).first();
        if (!existing) return json(request, { error: 'Member not found' }, 404);

        await env.DB.prepare('DELETE FROM members WHERE id = ?').bind(memberId).run();
        const undoId = await logAudit(env.DB, session, 'delete', 'member', memberId, { previous: existing });
        return json(request, { ok: true, undoId });
      }

      if (path === '/api/admin/undo' && request.method === 'POST') {
        const body = await request.json().catch(() => null);
        const undoId = sanitizeText(body?.undoId || '', 60);
        if (!undoId) return json(request, { error: 'Missing undoId' }, 400);

        const entry = await env.DB.prepare('SELECT * FROM audit_log WHERE id = ?').bind(undoId).first();
        if (!entry) return json(request, { error: 'Undo record not found' }, 404);
        if (entry.action === 'delete' && role !== 'owner') {
          return json(request, { error: 'Forbidden' }, 403);
        }

        const ageMs = Date.now() - new Date(entry.created_at).getTime();
        if (ageMs > 45000) {
          return json(request, { error: 'انتهت مهلة التراجع (30 ثانية)' }, 400);
        }

        const details = JSON.parse(entry.details_json || '{}');
        if (details.undone || !details.previous) {
          return json(request, { error: 'تم التراجع عن هذا الإجراء بالفعل' }, 400);
        }

        const prev = details.previous;
        const now = new Date().toISOString();
        const stmts = [
          env.DB.prepare(
            `INSERT OR REPLACE INTO members (id, name, phone, email, branch, plan, price, total_paid, start_date, end_date, is_frozen, frozen_at, total_frozen_days, referral_code, referred_by_member_id, reminded_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).bind(
            prev.id,
            prev.name,
            prev.phone || '',
            prev.email || '',
            prev.branch || '',
            prev.plan || '',
            Number(prev.price || 0),
            Number(prev.total_paid ?? prev.price ?? 0),
            prev.start_date,
            prev.end_date,
            prev.is_frozen ? 1 : 0,
            prev.frozen_at || null,
            Number(prev.total_frozen_days || 0),
            prev.referral_code || null,
            prev.referred_by_member_id || null,
            prev.reminded_at || null,
            now
          ),
          env.DB.prepare('UPDATE audit_log SET details_json = ? WHERE id = ?').bind(
            JSON.stringify({ ...details, undone: true }),
            undoId
          ),
        ];

        if (entry.action === 'renew' && details.subscriptionId && details.paymentId) {
          stmts.push(env.DB.prepare('DELETE FROM payments WHERE id = ?').bind(details.paymentId));
          stmts.push(env.DB.prepare('DELETE FROM subscriptions WHERE id = ?').bind(details.subscriptionId));
        }

        await env.DB.batch(stmts);
        await logAudit(env.DB, session, 'undo', entry.entity, entry.entity_id, { revertedAuditId: undoId });
        return json(request, { ok: true });
      }

      // ─── ADMIN: REMINDERS & REFERRALS ───────────────────────────────────────
      if (path === '/api/admin/reminders' && request.method === 'GET') {
        const today = new Date().toISOString().slice(0, 10);
        const threeDays = addDaysISO(today, 3);
        const [membersRes, templatesRes] = await Promise.all([
          env.DB.prepare(
            'SELECT id, name, phone, plan, end_date as endDate, is_frozen as isFrozen, reminded_at as remindedAt FROM members WHERE is_frozen = 0 ORDER BY end_date ASC'
          ).all(),
          env.DB.prepare('SELECT key, title_ar as titleAr, body_ar as bodyAr, body_en as bodyEn FROM message_templates').all(),
        ]);

        const all = membersRes.results || [];
        const expiringSoon = all.filter((m) => m.endDate >= today && m.endDate <= threeDays);
        const expired = all.filter((m) => m.endDate < today).slice(0, 60);

        return json(request, {
          expiringSoon,
          expired,
          templates: Object.fromEntries((templatesRes.results || []).map((t) => [t.key, t])),
        });
      }

      const remindMarkMatch = path.match(/^\/api\/admin\/reminders\/([^/]+)\/mark$/);
      if (remindMarkMatch && request.method === 'POST') {
        const memberId = decodeURIComponent(remindMarkMatch[1]);
        const now = new Date().toISOString();
        await env.DB.prepare('UPDATE members SET reminded_at = ? WHERE id = ?').bind(now, memberId).run();
        await logAudit(env.DB, session, 'remind', 'member', memberId, { remindedAt: now });
        return json(request, { ok: true, remindedAt: now });
      }

      if (path === '/api/admin/referrals' && request.method === 'GET') {
        const { results } = await env.DB.prepare(
          `SELECT r.id, r.referrer_member_id as referrerMemberId, r.registration_id as registrationId, r.referred_member_id as referredMemberId,
                  r.bonus_days as bonusDays, r.bonus_granted_at as bonusGrantedAt, r.created_at as createdAt,
                  m1.name as referrerName, m1.phone as referrerPhone, m1.referral_code as referralCode,
                  reg.full_name as registrantName, reg.phone as registrantPhone,
                  m2.name as referredMemberName
           FROM referrals r
           LEFT JOIN members m1 ON r.referrer_member_id = m1.id
           LEFT JOIN registrations reg ON r.registration_id = reg.id
           LEFT JOIN members m2 ON r.referred_member_id = m2.id
           ORDER BY r.created_at DESC LIMIT 100`
        ).all();
        return json(request, { referrals: results });
      }

      const refGrantMatch = path.match(/^\/api\/admin\/referrals\/([^/]+)\/grant$/);
      if (refGrantMatch && request.method === 'POST') {
        const refId = decodeURIComponent(refGrantMatch[1]);
        const ref = await env.DB.prepare('SELECT * FROM referrals WHERE id = ?').bind(refId).first();
        if (!ref) return json(request, { error: 'Referral not found' }, 404);
        if (ref.bonus_granted_at) return json(request, { error: 'تم منح المكافأة مسبقًا' }, 400);

        const referrer = await env.DB.prepare('SELECT id, end_date as endDate FROM members WHERE id = ?')
          .bind(ref.referrer_member_id)
          .first();
        if (!referrer) return json(request, { error: 'Referrer member not found' }, 404);

        const now = new Date().toISOString();
        const today = now.slice(0, 10);
        const baseEnd = referrer.endDate >= today ? referrer.endDate : today;
        const nextEnd = addDaysISO(baseEnd, Number(ref.bonus_days || 7));

        await env.DB.batch([
          env.DB.prepare('UPDATE members SET end_date = ?, updated_at = ? WHERE id = ?').bind(nextEnd, now, referrer.id),
          env.DB.prepare('UPDATE referrals SET bonus_granted_at = ? WHERE id = ?').bind(now, refId),
        ]);
        await logAudit(env.DB, session, 'grant_referral_bonus', 'referral', refId, {
          referrerMemberId: referrer.id,
          bonusDays: ref.bonus_days,
          newEndDate: nextEnd,
        });
        return json(request, { ok: true, bonusGrantedAt: now, newEndDate: nextEnd });
      }

      // ─── ADMIN: PAYMENTS, FUNNEL, AUDIT (OWNER ONLY) ────────────────────────
      if (path === '/api/admin/payments' && request.method === 'GET') {
        const deny = requireOwner(request, session);
        if (deny) return deny;

        const from = sanitizeText(url.searchParams.get('from') || '', 20);
        const to = sanitizeText(url.searchParams.get('to') || '', 20);
        const method = sanitizeText(url.searchParams.get('method') || 'all', 30);

        const where = [];
        const binds = [];
        if (from) {
          where.push('p.created_at >= ?');
          binds.push(from);
        }
        if (to) {
          where.push('p.created_at <= ?');
          binds.push(`${to}T23:59:59Z`);
        }
        if (method !== 'all' && VALID_METHODS.has(method)) {
          where.push('p.method = ?');
          binds.push(method);
        }
        const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

        const { results } = await env.DB.prepare(
          `SELECT p.id, p.member_id as memberId, p.subscription_id as subscriptionId, p.amount, p.method, p.received_by as receivedBy, p.notes, p.created_at as createdAt, m.name as memberName, m.plan as memberPlan
           FROM payments p
           LEFT JOIN members m ON p.member_id = m.id
           ${whereSql}
           ORDER BY p.created_at DESC LIMIT 300`
        )
          .bind(...binds)
          .all();

        let total = 0;
        const byMethod = {};
        for (const p of results || []) {
          const amt = Number(p.amount || 0);
          total += amt;
          byMethod[p.method] = (byMethod[p.method] || 0) + amt;
        }
        return json(request, { payments: results || [], summary: { total, count: (results || []).length, byMethod } });
      }

      if (path === '/api/admin/funnel' && request.method === 'GET') {
        const deny = requireOwner(request, session);
        if (deny) return deny;
        const days = Math.min(365, Math.max(1, Number(url.searchParams.get('days') || 30)));
        const since = new Date(Date.now() - days * 86400 * 1000).toISOString();
        const [eventRows, planRows] = await Promise.all([
          env.DB.prepare('SELECT event, COUNT(*) as count FROM analytics_events WHERE created_at >= ? GROUP BY event')
            .bind(since)
            .all(),
          env.DB.prepare(
            "SELECT plan_id as planId, COUNT(*) as count FROM analytics_events WHERE created_at >= ? AND plan_id != '' GROUP BY plan_id"
          )
            .bind(since)
            .all(),
        ]);
        const counts = Object.fromEntries((eventRows.results || []).map((r) => [r.event, Number(r.count)]));
        const views = counts.memberships_view || 0;
        const submitted = counts.form_submitted || 0;
        return json(request, {
          days,
          counts,
          byPlan: planRows.results || [],
          conversionRate: views > 0 ? Math.round((submitted / views) * 1000) / 10 : 0,
        });
      }

      if (path === '/api/admin/audit' && request.method === 'GET') {
        const deny = requireOwner(request, session);
        if (deny) return deny;
        const { results } = await env.DB.prepare(
          'SELECT id, user, role, action, entity, entity_id as entityId, details_json as detailsJson, created_at as createdAt FROM audit_log ORDER BY created_at DESC LIMIT 200'
        ).all();
        return json(request, { logs: results || [] });
      }

      // ─── ADMIN: PLANS, SETTINGS, TEMPLATES, USERS ───────────────────────────
      if (path === '/api/admin/plans' && request.method === 'GET') {
        const { results } = await env.DB.prepare('SELECT * FROM plans ORDER BY sort_order ASC, duration_days ASC').all();
        return json(request, { plans: results.map(parsePlanRow) });
      }

      if (path === '/api/admin/plans' && request.method === 'POST') {
        const deny = requireOwner(request, session);
        if (deny) return deny;
        const body = await request.json().catch(() => null);
        if (!body || !body.nameAr || Number(body.price) < 0 || Number(body.durationDays) < 1) {
          return json(request, { error: 'بيانات الباقة غير مكتملة' }, 400);
        }
        const id = sanitizeText(body.id || `plan-${Date.now()}`, 40);
        const now = new Date().toISOString();
        const featuresJson = JSON.stringify({
          ar: Array.isArray(body.featuresAr) ? body.featuresAr : [],
          en: Array.isArray(body.featuresEn) ? body.featuresEn : [],
        });
        await env.DB.prepare(
          `INSERT OR REPLACE INTO plans (id, name_ar, name_en, duration_days, price, features_json, is_featured, is_active, sort_order, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE((SELECT created_at FROM plans WHERE id = ?), ?), ?)`
        )
          .bind(
            id,
            sanitizeText(body.nameAr, 80),
            sanitizeText(body.nameEn || body.nameAr, 80),
            Number(body.durationDays),
            Number(body.price),
            featuresJson,
            body.isFeatured ? 1 : 0,
            body.isActive === false ? 0 : 1,
            Number(body.sortOrder || 10),
            id,
            now,
            now
          )
          .run();
        await logAudit(env.DB, session, 'save_plan', 'plan', id, { nameAr: body.nameAr, price: body.price });
        return json(request, { ok: true, id }, 201);
      }

      const planMatch = path.match(/^\/api\/admin\/plans\/([^/]+)$/);
      if (planMatch && request.method === 'DELETE') {
        const deny = requireOwner(request, session);
        if (deny) return deny;
        const id = decodeURIComponent(planMatch[1]);
        await env.DB.prepare('DELETE FROM plans WHERE id = ?').bind(id).run();
        await logAudit(env.DB, session, 'delete_plan', 'plan', id, {});
        return json(request, { ok: true });
      }

      if (path === '/api/admin/settings' && request.method === 'GET') {
        const deny = requireOwner(request, session);
        if (deny) return deny;
        const { results } = await env.DB.prepare('SELECT key, value FROM settings').all();
        return json(request, { settings: Object.fromEntries(results.map((r) => [r.key, r.value])) });
      }

      if (path === '/api/admin/settings' && request.method === 'PUT') {
        const deny = requireOwner(request, session);
        if (deny) return deny;
        const body = await request.json().catch(() => null);
        if (!body || typeof body.settings !== 'object') return json(request, { error: 'Invalid settings' }, 400);
        const now = new Date().toISOString();
        const stmts = Object.entries(body.settings).map(([k, v]) =>
          env.DB.prepare('INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, ?)').bind(
            sanitizeText(k, 60),
            String(v ?? '').slice(0, 4000),
            now
          )
        );
        if (stmts.length) await env.DB.batch(stmts);
        await logAudit(env.DB, session, 'update_settings', 'settings', 'global', { keys: Object.keys(body.settings) });
        return json(request, { ok: true });
      }

      if (path === '/api/admin/templates' && request.method === 'GET') {
        const { results } = await env.DB.prepare(
          'SELECT key, title_ar as titleAr, body_ar as bodyAr, body_en as bodyEn FROM message_templates'
        ).all();
        return json(request, { templates: results });
      }

      if (path === '/api/admin/templates' && request.method === 'PUT') {
        const deny = requireOwner(request, session);
        if (deny) return deny;
        const body = await request.json().catch(() => null);
        const list = Array.isArray(body?.templates) ? body.templates : null;
        if (!list) return json(request, { error: 'Invalid templates payload' }, 400);
        const now = new Date().toISOString();
        const stmts = list.map((t) =>
          env.DB.prepare(
            'INSERT OR REPLACE INTO message_templates (key, title_ar, body_ar, body_en, updated_at) VALUES (?, ?, ?, ?, ?)'
          ).bind(
            sanitizeText(t.key, 50),
            sanitizeText(t.titleAr || t.key, 100),
            sanitizeText(t.bodyAr, 1000),
            sanitizeText(t.bodyEn || t.bodyAr, 1000),
            now
          )
        );
        if (stmts.length) await env.DB.batch(stmts);
        await logAudit(env.DB, session, 'update_templates', 'message_templates', 'all', {});
        return json(request, { ok: true });
      }

      if (path === '/api/admin/users' && request.method === 'GET') {
        const deny = requireOwner(request, session);
        if (deny) return deny;
        const { results } = await env.DB.prepare(
          'SELECT id, username, role, is_active as isActive, created_at as createdAt FROM admin_users ORDER BY created_at DESC'
        ).all();
        return json(request, { users: results.map((u) => ({ ...u, isActive: Boolean(u.isActive) })) });
      }

      if (path === '/api/admin/users' && request.method === 'POST') {
        const deny = requireOwner(request, session);
        if (deny) return deny;
        const body = await request.json().catch(() => null);
        const username = sanitizeText(body?.username || '', 40).toLowerCase();
        const password = String(body?.password || '').trim();
        const nextRole = body?.role === 'owner' ? 'owner' : 'receptionist';
        if (!username || password.length < 4) {
          return json(request, { error: 'اسم المستخدم وكلمة المرور (4 أحرف على الأقل) مطلوبان' }, 400);
        }
        const hash = await sha256Hex(password);
        const id = `USR-${Date.now()}`;
        const now = new Date().toISOString();
        await env.DB.prepare(
          'INSERT INTO admin_users (id, username, password_hash, role, is_active, created_at) VALUES (?, ?, ?, ?, 1, ?)'
        )
          .bind(id, username, hash, nextRole, now)
          .run();
        await logAudit(env.DB, session, 'create_user', 'admin_user', id, { username, role: nextRole });
        return json(request, { ok: true, id, username, role: nextRole }, 201);
      }

      const userMatch = path.match(/^\/api\/admin\/users\/([^/]+)$/);
      if (userMatch && request.method === 'DELETE') {
        const deny = requireOwner(request, session);
        if (deny) return deny;
        const id = decodeURIComponent(userMatch[1]);
        await env.DB.prepare('DELETE FROM admin_users WHERE id = ?').bind(id).run();
        await logAudit(env.DB, session, 'delete_user', 'admin_user', id, {});
        return json(request, { ok: true });
      }

      // ─── ADMIN: BULK CSV IMPORT ─────────────────────────────────────────────
      if (path === '/api/admin/members/import' && request.method === 'POST') {
        const deny = requireOwner(request, session);
        if (deny) return deny;
        const body = await request.json().catch(() => null);
        const rows = Array.isArray(body?.members) ? body.members : null;
        if (!rows || rows.length === 0) return json(request, { error: 'No rows provided' }, 400);

        const now = new Date().toISOString();
        const today = now.slice(0, 10);
        const stmts = [];
        let imported = 0;

        for (const r of rows.slice(0, 500)) {
          const name = sanitizeText(r.name, 80);
          if (!name) continue;
          const id = sanitizeText(r.id || `ALP-${Math.floor(1000 + Math.random() * 9000)}`, 32);
          const price = Math.max(0, Number(r.price || 200));
          const startDate = sanitizeText(r.startDate || today, 20);
          const endDate = sanitizeText(r.endDate || addDaysISO(startDate, 30), 20);
          const refCode = sanitizeText(r.referralCode || `REF-${id.replace(/^ALP-/i, '')}`, 32).toUpperCase();
          stmts.push(
            env.DB.prepare(
              `INSERT OR REPLACE INTO members (id, name, phone, email, branch, plan, price, total_paid, start_date, end_date, is_frozen, frozen_at, total_frozen_days, referral_code, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, ?, ?)`
            ).bind(
              id,
              name,
              sanitizeText(r.phone || '', 32),
              sanitizeText(r.email || '', 120),
              sanitizeText(r.branch || 'محلة زياد، مركز سمنود', 80),
              sanitizeText(r.plan || 'اشتراك شهري', 80),
              price,
              Number(r.totalPaid ?? price),
              startDate,
              endDate,
              r.isFrozen ? 1 : 0,
              refCode,
              now
            )
          );
          imported++;
        }
        if (stmts.length) await env.DB.batch(stmts);
        await logAudit(env.DB, session, 'bulk_import', 'members', 'batch', { count: imported });
        return json(request, { ok: true, imported }, 201);
      }

      // ─── ADMIN: REGISTRATIONS (EXISTING + PHASE 3 LINKING) ───────────────────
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
        const newRow = await env.DB.prepare("SELECT COUNT(*) as newCount FROM registrations WHERE status = 'new'").first();

        const { results } = await env.DB.prepare(
          `SELECT r.id, r.full_name as fullName, r.phone, r.age, r.goal, r.preferred_time as preferredTime, r.source, r.status, r.notes, r.consent, r.member_id as memberId, r.plan_id as planId, r.offer_id as offerId, r.referral_code as referralCode, r.created_at as createdAt, r.updated_at as updatedAt, r.contacted_at as contactedAt, m.name as memberName, m.plan as memberPlan, m.end_date as memberEndDate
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
        const deny = requireOwner(request, session);
        if (deny) return deny;
        const regId = regMatch[1];
        await env.DB.prepare('DELETE FROM registrations WHERE id = ?').bind(regId).run();
        await logAudit(env.DB, session, 'delete', 'registration', regId, {});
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
        const refCode = `REF-${memberId.replace(/^ALP-/i, '')}`;
        const method = VALID_METHODS.has(body.method) ? body.method : 'cash';
        const now = new Date().toISOString();
        const subId = `SUB-${Date.now()}`;
        const payId = `PAY-${Date.now()}`;

        await env.DB.batch([
          env.DB.prepare(
            'INSERT OR REPLACE INTO members (id, name, phone, email, branch, plan, price, total_paid, start_date, end_date, is_frozen, frozen_at, total_frozen_days, referral_code, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, 0, ?, ?)'
          ).bind(memberId, name, phone, '', branch, plan, price, price, startDate, endDate, refCode, now),
          env.DB.prepare(
            "UPDATE registrations SET member_id = ?, status = 'converted', updated_at = ?, contacted_at = COALESCE(contacted_at, ?) WHERE id = ?"
          ).bind(memberId, now, now, regId),
          env.DB.prepare(
            'INSERT INTO subscriptions (id, member_id, plan_id, offer_id, plan_name, price, start_date, end_date, status, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
          ).bind(subId, memberId, reg.plan_id || null, reg.offer_id || null, plan, price, startDate, endDate, 'active', session.sub || 'owner', now),
          env.DB.prepare(
            'INSERT INTO payments (id, member_id, subscription_id, amount, method, received_by, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
          ).bind(payId, memberId, subId, price, method, session.sub || 'owner', 'تحويل من المسجلين', now),
          env.DB.prepare('UPDATE referrals SET referred_member_id = ? WHERE registration_id = ?').bind(memberId, regId),
        ]);
        await logAudit(env.DB, session, 'convert_registration', 'member', memberId, { regId, price, method });

        return json(
          request,
          {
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
              referralCode: refCode,
              registrationSource: reg.source,
              registrationDate: reg.created_at,
            },
          },
          201
        );
      }

      // ─── ADMIN: MEDIA / VIDEOS (OWNER ONLY FOR WRITES) ──────────────────────
      if (path === '/api/admin/media' && request.method === 'GET') {
        const { results } = await env.DB.prepare(
          'SELECT id, title_ar as titleAr, title_en as titleEn, type, video_url_mp4 as videoUrlMp4, video_url_webm as videoUrlWebm, poster_url as posterUrl, sort_order as sortOrder, is_active as isActive, created_at as createdAt FROM media ORDER BY type ASC, sort_order ASC, created_at ASC'
        ).all();
        return json(request, {
          media: results.map((m) => ({ ...m, isActive: Boolean(m.isActive) })),
        });
      }

      if (path === '/api/admin/media' && request.method === 'POST') {
        const deny = requireOwner(request, session);
        if (deny) return deny;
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
        const deny = requireOwner(request, session);
        if (deny) return deny;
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
        const deny = requireOwner(request, session);
        if (deny) return deny;
        if (!env.MEDIA_BUCKET) {
          return json(
            request,
            { error: 'R2 bucket (MEDIA_BUCKET) is not configured yet. Paste an external R2/video URL instead.' },
            501
          );
        }
        const form = await request.formData();
        const file = form.get('file');
        if (!file || typeof file === 'string') return json(request, { error: 'No file provided' }, 400);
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
        const deny = requireOwner(request, session);
        if (deny) return deny;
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
        const deny = requireOwner(request, session);
        if (deny) return deny;
        await env.DB.prepare('DELETE FROM media WHERE id = ?').bind(mediaMatch[1]).run();
        return json(request, { ok: true });
      }

      // ─── ADMIN: OFFERS (EXTENDED) ───────────────────────────────────────────
      if (path === '/api/admin/offers' && request.method === 'GET') {
        const { results } = await env.DB.prepare('SELECT * FROM offers ORDER BY updated_at DESC').all();
        return json(request, { offers: results.map(parseOfferRow) });
      }

      if (path === '/api/admin/offers' && request.method === 'PUT') {
        const deny = requireOwner(request, session);
        if (deny) return deny;
        const body = await request.json().catch(() => null);
        const list = Array.isArray(body?.offers) ? body.offers : null;
        if (!list) return json(request, { error: 'Invalid offers payload' }, 400);
        const now = new Date().toISOString();
        const stmts = [env.DB.prepare('DELETE FROM offers')];
        for (const o of list) {
          const activeVal = o.active ? 1 : 0;
          stmts.push(
            env.DB.prepare(
              `INSERT INTO offers (id, badge, text, active, plan_id, discount_type, discount_value, starts_at, ends_at, is_active, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            ).bind(
              sanitizeText(o.id || `offer-${Date.now()}`, 40),
              sanitizeText(o.badge, 40),
              sanitizeText(o.text, 240),
              activeVal,
              o.planId ? sanitizeText(o.planId, 40) : null,
              o.discountType === 'fixed' ? 'fixed' : 'percent',
              Math.max(0, Number(o.discountValue || 0)),
              o.startsAt ? sanitizeText(o.startsAt, 20) : null,
              o.endsAt ? sanitizeText(o.endsAt, 20) : null,
              activeVal,
              now
            )
          );
        }
        await env.DB.batch(stmts);
        await logAudit(env.DB, session, 'update_offers', 'offers', 'all', { count: list.length });
        return json(request, { ok: true });
      }

      // ─── ADMIN: EXTENDED STATS ──────────────────────────────────────────────
      if (path === '/api/admin/stats' && request.method === 'GET') {
        const deny = requireOwner(request, session);
        if (deny) return deny;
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
                  m.referral_code as referralCode, m.reminded_at as remindedAt,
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
        const stmts = [];
        for (const m of list) {
          const price = Number(m.price);
          const totalPaid = Number(m.totalPaid ?? price);
          if (!m.id || !m.name || Number.isNaN(price) || price < 0) continue;
          const refCode = sanitizeText(m.referralCode || `REF-${String(m.id).replace(/^ALP-/i, '')}`, 32).toUpperCase();
          stmts.push(
            env.DB.prepare(
              `INSERT OR REPLACE INTO members (id, name, phone, email, branch, plan, price, total_paid, start_date, end_date, is_frozen, frozen_at, total_frozen_days, referral_code, reminded_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
              refCode,
              m.remindedAt ? sanitizeText(m.remindedAt, 32) : null,
              now
            )
          );
        }
        if (stmts.length) await env.DB.batch(stmts);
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
