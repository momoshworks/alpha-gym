-- Phase 2 Migration: media + registrations + indexes (preserves all existing tables)

CREATE TABLE IF NOT EXISTS media (
  id TEXT PRIMARY KEY,
  title_ar TEXT NOT NULL,
  title_en TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('hero', 'gallery')),
  video_url_mp4 TEXT NOT NULL DEFAULT '',
  video_url_webm TEXT NOT NULL DEFAULT '',
  poster_url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_media_type_active_sort
  ON media (type, is_active, sort_order);

CREATE TABLE IF NOT EXISTS registrations (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  age INTEGER,
  goal TEXT NOT NULL DEFAULT 'muscle' CHECK (goal IN ('muscle', 'fat_loss', 'boxing', 'other')),
  preferred_time TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'hero_form' CHECK (source IN ('hero_form', 'whatsapp_click', 'video_cta', 'walk_in', 'manual')),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'trial_booked', 'converted', 'not_interested')),
  notes TEXT NOT NULL DEFAULT '',
  consent INTEGER NOT NULL DEFAULT 0,
  member_id TEXT REFERENCES members(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  contacted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_registrations_phone ON registrations (phone);
CREATE INDEX IF NOT EXISTS idx_registrations_status ON registrations (status);
CREATE INDEX IF NOT EXISTS idx_registrations_created_at ON registrations (created_at);

-- Seed initial media placeholders (TODO: replace video URLs with club-owned R2 or /assets/videos/ MP4+WebM files)
INSERT OR IGNORE INTO media (id, title_ar, title_en, type, video_url_mp4, video_url_webm, poster_url, sort_order, is_active, created_at)
VALUES
  ('med-hero-1', 'فيديو الهيرو الرئيسي', 'Main Hero Loop', 'hero', './assets/videos/hero.mp4', './assets/videos/hero.webm', './hero-chest-legend.webp', 1, 1, '2026-12-06T00:00:00Z'),
  ('med-gal-1', 'تمرين الحديد الثقيل', 'Heavy Iron Strength', 'gallery', './assets/videos/iron.mp4', './assets/videos/iron.webm', './gym-deadlift.webp', 1, 1, '2026-12-06T00:00:00Z'),
  ('med-gal-2', 'تدريب البوكسينج', 'Boxing Conditioning', 'gallery', './assets/videos/boxing.mp4', './assets/videos/boxing.webm', 'https://images.unsplash.com/photo-1539156171122-7fb21d1535eb?auto=format&fit=crop&w=900&q=80', 2, 1, '2026-12-06T00:00:00Z'),
  ('med-gal-3', 'الرفع الأولمبي', 'Olympic Lifting', 'gallery', './assets/videos/olympic.mp4', './assets/videos/olympic.webm', 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=900&q=80', 3, 1, '2026-12-06T00:00:00Z'),
  ('med-gal-4', 'ركن الدمبل والقوة', 'Dumbbell Power Zone', 'gallery', './assets/videos/dumbbells.mp4', './assets/videos/dumbbells.webm', 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?auto=format&fit=crop&w=900&q=80', 4, 1, '2026-12-06T00:00:00Z');
