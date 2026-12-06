import { Check, Clock, Dumbbell, MapPin, MessageCircle, Navigation, Tag } from 'lucide-react';
import {
  GALLERY_PHOTOS,
  GYM_CONFIG,
  MEMBERSHIPS,
  TESTIMONIALS,
  TRAINERS,
  TRAINING_SECTIONS,
  TRANSLATIONS,
} from '../data/alphaData';
import { logWhatsAppClickIfSubmitted } from '../utils/cloudDb';
import { buildGeneralWhatsAppUrl, buildMembershipWhatsAppUrl } from '../utils/subscriptionUtils';
import RegistrationForm from './RegistrationForm';
import { HeroVideoBackground } from './VideoSection';

export function HeroSection({ lang = 'ar', heroMedia, onOpenTrial }) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.ar;

  return (
    <section className="hero" aria-label={t.heroTitle}>
      <HeroVideoBackground heroMedia={heroMedia} alt={t.heroAlt} />
      <div className="hero-scrim" aria-hidden="true" />

      <div className="container">
        <div className="hero-content">
          <h1 className="hero-title">{t.heroTitle}</h1>

          <div className="hero-sub">
            <span>{t.heroSub1}</span>
            <span>{t.heroSub2}</span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <a
              href={buildGeneralWhatsAppUrl(
                lang === 'ar'
                  ? 'أهلاً نادي ألفا، أرغب في الاشتراك (من 200 جنيه) في محلة زياد.'
                  : 'Hello Alpha Club, I want to subscribe (starting from 200 EGP).'
              )}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => logWhatsAppClickIfSubmitted()}
              className="btn btn-primary"
            >
              <MessageCircle size={18} />
              <span>{t.heroCta}</span>
            </a>

            <button type="button" onClick={onOpenTrial} className="btn btn-surface">
              {lang === 'ar' ? 'حجز حصة تجريبية' : 'Book Free Trial'}
            </button>
          </div>

          <div className="hero-chip">
            <MapPin size={14} />
            <span>{lang === 'ar' ? GYM_CONFIG.addressAr : GYM_CONFIG.addressEn}</span>
          </div>
        </div>
      </div>
    </section>
  );
}

export function BottomRegistrationSection({ lang = 'ar' }) {
  return (
    <section className="section-block">
      <div className="container">
        <div className="card" style={{ maxWidth: 680, marginInline: 'auto' }}>
          <div className="section-header" style={{ marginBottom: 16 }}>
            <h2 className="section-title">
              {lang === 'ar' ? 'انضم الآن / حصة تجريبية مجانية' : 'Join Now / Free Trial'}
            </h2>
            <p className="section-sub">
              {lang === 'ar'
                ? 'سجل بياناتك في ثوانٍ وسيتواصل معك كابتن النادي لتأكيد موعدك.'
                : 'Leave your details and our coach will confirm your visit.'}
            </p>
          </div>
          <RegistrationForm source="hero_form" lang={lang} />
        </div>
      </div>
    </section>
  );
}

export function InfoStrip({ lang = 'ar' }) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.ar;
  return (
    <section className="info-strip" aria-label="Club quick info">
      <div className="container info-strip-grid">
        <div className="info-strip-item">
          <Tag size={20} color="var(--accent)" />
          <div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{t.infoPriceLabel}</div>
            <div className="info-strip-value info-strip-accent">{t.infoPriceValue}</div>
          </div>
        </div>
        <div className="info-strip-item">
          <Clock size={20} color="var(--accent)" />
          <div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{t.infoHoursLabel}</div>
            <div className="info-strip-value">{t.infoHoursValue}</div>
          </div>
        </div>
        <div className="info-strip-item">
          <MapPin size={20} color="var(--accent)" />
          <div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{t.infoAddressLabel}</div>
            <div className="info-strip-value">{t.infoAddressValue}</div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function TrainingGrid({ lang = 'ar' }) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.ar;
  return (
    <section className="section-block">
      <div className="container">
        <div className="section-header">
          <h2 className="section-title">{t.trainingTitle}</h2>
          <p className="section-sub">{t.trainingSub}</p>
        </div>

        <div className="grid-4">
          {TRAINING_SECTIONS.map((item) => (
            <article key={item.id} className="card">
              <div>
                <Dumbbell size={22} color="var(--accent)" style={{ marginBottom: 12 }} />
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: 8 }}>
                  {lang === 'ar' ? item.titleAr : item.titleEn}
                </h3>
                <p className="prose-text" style={{ fontSize: 15 }}>
                  {lang === 'ar' ? item.descAr : item.descEn}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function MembershipsSection({ lang = 'ar' }) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.ar;
  return (
    <section className="section-block" style={{ background: 'var(--surface)' }}>
      <div className="container">
        <div className="section-header section-header--center">
          <h2 className="section-title">{t.membershipsTitle}</h2>
          <p className="section-sub">{t.membershipsSub}</p>
        </div>

        <div className="grid-3">
          {MEMBERSHIPS.map((plan) => (
            <article
              key={plan.id}
              className={`card ${plan.featured ? 'card--highlight' : ''}`}
            >
              <div>
                <span className="badge-accent" style={{ marginBottom: 12 }}>
                  {lang === 'ar' ? plan.badgeAr : plan.badgeEn}
                </span>
                <h3 style={{ fontSize: '1.3rem', fontWeight: 700, marginBottom: 8 }}>
                  {lang === 'ar' ? plan.nameAr : plan.nameEn}
                </h3>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 18 }}>
                  <span className="price-figure">{plan.price.toLocaleString()}</span>
                  <span style={{ fontSize: 14, color: 'var(--text-muted)' }}>
                    {lang === 'ar' ? `جنيه / ${plan.periodAr}` : `EGP / ${plan.periodEn}`}
                  </span>
                </div>
                <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {(lang === 'ar' ? plan.featuresAr : plan.featuresEn).map((feat) => (
                    <li
                      key={feat}
                      style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15 }}
                    >
                      <Check size={16} color="var(--accent)" style={{ flexShrink: 0 }} />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <a
                href={buildMembershipWhatsAppUrl(plan, lang)}
                target="_blank"
                rel="noopener noreferrer"
                className={`btn ${plan.featured ? 'btn-primary' : 'btn-outline'}`}
                style={{ width: '100%' }}
              >
                <MessageCircle size={17} />
                <span>{t.subscribeBtn}</span>
              </a>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function TrainersSection({ lang = 'ar' }) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.ar;
  return (
    <section className="section-block">
      <div className="container">
        <div className="section-header">
          <h2 className="section-title">{t.trainersTitle}</h2>
          <p className="section-sub">{t.trainersSub}</p>
        </div>

        <div className="grid-3">
          {TRAINERS.map((coach) => (
            <article key={coach.id} className="card">
              <div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: 6 }}>
                  {lang === 'ar' ? coach.nameAr : coach.nameEn}
                </h3>
                <div style={{ color: 'var(--accent)', fontWeight: 600, fontSize: 14, marginBottom: 8 }}>
                  {lang === 'ar' ? coach.roleAr : coach.roleEn}
                </div>
                <p style={{ fontSize: 14, color: 'var(--text-muted)' }}>
                  {lang === 'ar' ? coach.expAr : coach.expEn}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ClubGallery({ lang = 'ar' }) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.ar;
  return (
    <section className="section-block" style={{ background: 'var(--surface)' }}>
      <div className="container">
        <div className="section-header">
          <h2 className="section-title">{t.galleryTitle}</h2>
          <p className="section-sub">{t.gallerySub}</p>
        </div>

        <div className="grid-3">
          {GALLERY_PHOTOS.map((photo, idx) => (
            <figure key={`${photo.src}-${idx}`} className="gallery-card">
              <img
                src={photo.src}
                width={photo.width}
                height={photo.height}
                alt={lang === 'ar' ? photo.altAr : photo.altEn}
                loading="lazy"
                decoding="async"
              />
              <figcaption className="gallery-card-caption">
                {lang === 'ar' ? photo.captionAr : photo.captionEn}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

export function TestimonialsSection({ lang = 'ar' }) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.ar;
  return (
    <section className="section-block">
      <div className="container">
        <div className="section-header">
          <h2 className="section-title">{t.testimonialsTitle}</h2>
          <p className="section-sub">{t.testimonialsSub}</p>
        </div>

        <div className="grid-2">
          {TESTIMONIALS.map((item) => (
            <article key={item.initials} className="card">
              <p className="prose-text" style={{ color: 'var(--text)' }}>
                “{lang === 'ar' ? item.quoteAr : item.quoteEn}”
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 999,
                    background: 'var(--surface-2)',
                    border: '1px solid var(--border)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 13,
                    fontWeight: 700,
                    color: 'var(--accent-text)',
                  }}
                >
                  {item.initials}
                </span>
                <strong style={{ fontSize: 15 }}>
                  {lang === 'ar' ? item.nameAr : item.nameEn}
                </strong>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function LocationSection({ lang = 'ar' }) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.ar;
  return (
    <section className="section-block" style={{ background: 'var(--surface)' }}>
      <div className="container">
        <div className="grid-2" style={{ alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h2 className="section-title">{t.locationTitle}</h2>
            <p className="prose-text">{t.locationSub}</p>
            <div style={{ fontSize: 15, color: 'var(--text)' }}>
              <div>{lang === 'ar' ? GYM_CONFIG.addressAr : GYM_CONFIG.addressEn}</div>
              <div style={{ color: 'var(--text-muted)' }}>
                {lang === 'ar' ? GYM_CONFIG.hoursAr : GYM_CONFIG.hoursEn}
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <a
                href={GYM_CONFIG.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary"
              >
                <Navigation size={16} />
                <span>{t.directionsBtn}</span>
              </a>
              <a
                href={buildGeneralWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline"
              >
                <MessageCircle size={16} />
                <span>{GYM_CONFIG.phoneDisplay}</span>
              </a>
            </div>
          </div>

          <div
            style={{
              borderRadius: 'var(--radius-lg)',
              overflow: 'hidden',
              border: '1px solid var(--border)',
              background: 'var(--surface-2)',
              minHeight: 300,
            }}
          >
            <iframe
              title={t.locationTitle}
              src={GYM_CONFIG.mapsEmbedUrl}
              width="100%"
              height="320"
              style={{ border: 0, display: 'block' }}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
