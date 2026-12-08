-- Phase 3 Migration: plans, payments, subscriptions, settings, templates, referrals, analytics_events, audit_log, admin_users
-- Preserves all existing tables without dropping anything.

CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY,
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  duration_days INTEGER NOT NULL,
  price REAL NOT NULL,
  features_json TEXT NOT NULL DEFAULT '[]',
  is_featured INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_plans_active_sort ON plans (is_active, sort_order);

-- Extend offers safely (run idempotently; ignore duplicate column errors if already applied)
ALTER TABLE offers ADD COLUMN plan_id TEXT REFERENCES plans(id) ON DELETE SET NULL;
ALTER TABLE offers ADD COLUMN discount_type TEXT NOT NULL DEFAULT 'percent';
ALTER TABLE offers ADD COLUMN discount_value REAL NOT NULL DEFAULT 0;
ALTER TABLE offers ADD COLUMN starts_at TEXT;
ALTER TABLE offers ADD COLUMN ends_at TEXT;
ALTER TABLE offers ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1;

-- Extend registrations safely
ALTER TABLE registrations ADD COLUMN plan_id TEXT REFERENCES plans(id) ON DELETE SET NULL;
ALTER TABLE registrations ADD COLUMN offer_id TEXT REFERENCES offers(id) ON DELETE SET NULL;
ALTER TABLE registrations ADD COLUMN referral_code TEXT NOT NULL DEFAULT '';

-- Extend members safely
ALTER TABLE members ADD COLUMN referral_code TEXT;
ALTER TABLE members ADD COLUMN referred_by_member_id TEXT REFERENCES members(id) ON DELETE SET NULL;
ALTER TABLE members ADD COLUMN reminded_at TEXT;

CREATE INDEX IF NOT EXISTS idx_members_referral_code ON members (referral_code);

CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  plan_id TEXT REFERENCES plans(id) ON DELETE SET NULL,
  offer_id TEXT REFERENCES offers(id) ON DELETE SET NULL,
  plan_name TEXT NOT NULL,
  price REAL NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  created_by TEXT NOT NULL DEFAULT 'owner',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_member ON subscriptions (member_id, created_at);
CREATE INDEX IF NOT EXISTS idx_subscriptions_end_date ON subscriptions (end_date);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  subscription_id TEXT REFERENCES subscriptions(id) ON DELETE SET NULL,
  amount REAL NOT NULL,
  method TEXT NOT NULL DEFAULT 'cash',
  received_by TEXT NOT NULL DEFAULT 'owner',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_payments_member ON payments (member_id, created_at);
CREATE INDEX IF NOT EXISTS idx_payments_created_at ON payments (created_at);
CREATE INDEX IF NOT EXISTS idx_payments_method ON payments (method);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS message_templates (
  key TEXT PRIMARY KEY,
  title_ar TEXT NOT NULL,
  body_ar TEXT NOT NULL,
  body_en TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS referrals (
  id TEXT PRIMARY KEY,
  referrer_member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  registration_id TEXT REFERENCES registrations(id) ON DELETE SET NULL,
  referred_member_id TEXT REFERENCES members(id) ON DELETE SET NULL,
  bonus_days INTEGER NOT NULL DEFAULT 7,
  bonus_granted_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON referrals (referrer_member_id, created_at);
CREATE INDEX IF NOT EXISTS idx_referrals_reg ON referrals (registration_id);

CREATE TABLE IF NOT EXISTS analytics_events (
  id TEXT PRIMARY KEY,
  event TEXT NOT NULL,
  page TEXT NOT NULL,
  plan_id TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_analytics_events_created ON analytics_events (created_at, event);

CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  user TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'owner',
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_log_created ON audit_log (created_at);
CREATE INDEX IF NOT EXISTS idx_audit_log_entity ON audit_log (entity, entity_id);

CREATE TABLE IF NOT EXISTS admin_users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'receptionist')),
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

-- Seed default plans
INSERT OR IGNORE INTO plans (id, name_ar, name_en, duration_days, price, features_json, is_featured, is_active, sort_order, created_at, updated_at)
VALUES
  ('plan-monthly', 'اشتراك شهري', 'Monthly Plan', 30, 200, '{"ar":["دخول كامل لصالة الحديد والأجهزة","كارت دخول ذكي بالـ QR","لوكر خاص وغرف تغيير ملابس"],"en":["Full weights & machines access","Smart QR entry pass","Personal locker & changing rooms"]}', 0, 1, 1, '2026-12-08T00:00:00Z', '2026-12-08T00:00:00Z'),
  ('plan-quarterly', 'اشتراك 3 شهور', '3-Month Plan', 90, 550, '{"ar":["دخول شامل للحديد والكارديو والكلاسات","توجيه مدرب وبرنامج تدريب مبدئي","تجميد الاشتراك حتى 10 أيام","لوكر خاص وغرف تغيير ملابس"],"en":["Full gym, cardio & group classes","Coach guidance & starter plan","Freeze option up to 10 days","Personal locker & changing rooms"]}', 1, 1, 2, '2026-12-08T00:00:00Z', '2026-12-08T00:00:00Z'),
  ('plan-yearly', 'اشتراك سنوي', 'Yearly Plan', 365, 1900, '{"ar":["دخول غير محدود طوال العام + الكلاسات","متابعة شهرية مع الكابتن","تجميد مرن حتى 30 يوم + 4 دعوات أصدقاء","أولوية في الحصص والتدريب"],"en":["Unlimited year-round access + classes","Monthly coach check-ins","Flexible 30-day freeze + 4 guest passes","Priority class booking"]}', 0, 1, 3, '2026-12-08T00:00:00Z', '2026-12-08T00:00:00Z');

-- Seed default settings
INSERT OR IGNORE INTO settings (key, value, updated_at)
VALUES
  ('gym_name_ar', 'نادي ألفا', '2026-12-08T00:00:00Z'),
  ('gym_name_en', 'Alpha Club', '2026-12-08T00:00:00Z'),
  ('whatsapp_number', '201550580437', '2026-12-08T00:00:00Z'),
  ('phone_display', '+20 15 50580437', '2026-12-08T00:00:00Z'),
  ('hours_ar', 'مفتوح يوميًا من 6 ص حتى 12 م', '2026-12-08T00:00:00Z'),
  ('hours_en', 'Open daily 6:00 AM – 12:00 AM', '2026-12-08T00:00:00Z'),
  ('address_ar', 'محلة زياد، مركز سمنود، محافظة الغربية', '2026-12-08T00:00:00Z'),
  ('address_en', 'Mahallat Al-Ziyad, Samannoud, Gharbia, Egypt', '2026-12-08T00:00:00Z'),
  ('trial_enabled', 'true', '2026-12-08T00:00:00Z'),
  ('trial_days', '1', '2026-12-08T00:00:00Z'),
  ('referral_bonus_days', '7', '2026-12-08T00:00:00Z'),
  ('payment_methods_json', '[{"id":"cash","labelAr":"الدفع في الجيم (كاش)","labelEn":"Pay at the gym (Cash)","detailsAr":"ادفع في الاستقبال عند أول تمرينة","detailsEn":"Pay at reception on your first visit","enabled":true},{"id":"vodafone_cash","labelAr":"فودافون كاش","labelEn":"Vodafone Cash","detailsAr":"حوّل على رقم 010xxxxxxxx وأرسل صورة التحويل على واتساب","detailsEn":"Transfer to 010xxxxxxxx and send receipt on WhatsApp","enabled":true},{"id":"instapay","labelAr":"إنستا باي (InstaPay)","labelEn":"InstaPay","detailsAr":"حوّل عبر InstaPay وأرسل تأكيد التحويل على واتساب","detailsEn":"Transfer via InstaPay and confirm on WhatsApp","enabled":true}]', '2026-12-08T00:00:00Z');

-- Seed default message templates
INSERT OR IGNORE INTO message_templates (key, title_ar, body_ar, body_en, updated_at)
VALUES
  ('renewal_3days', 'تذكير قبل انتهاء الاشتراك', 'أهلاً يا كابتن {name} 💪 اشتراكك ({plan}) في نادي ألفا هينتهي يوم {end_date}. تقدر تجدد النهارده من الاستقبال أو تبعتلنا هنا عشان نجهزلك التجديد!', 'Hi {name}, your {plan} membership at Alpha Club ends on {end_date}. Reply here or visit reception to renew!', '2026-12-08T00:00:00Z'),
  ('renewal_expired', 'تذكير بعد انتهاء الاشتراك', 'وحشتنا في التمرين يا {name}! اشتراكك ({plan}) انتهى يوم {end_date}. مستنيينك ترجع تكمل فورمتك في نادي ألفا 🔥', 'We miss you at Alpha Club, {name}! Your {plan} ended on {end_date}. Come back and keep training!', '2026-12-08T00:00:00Z'),
  ('trial_welcome', 'ترحيب الحصة التجريبية', 'أهلاً {name} في نادي ألفا! حجزنا لك يومك التجريبي المجاني. مواعيدنا يوميًا من 6 ص حتى 12 م في محلة زياد.', 'Welcome {name} to Alpha Club! Your free trial pass is booked. Open daily 6 AM - 12 AM.', '2026-12-08T00:00:00Z');
