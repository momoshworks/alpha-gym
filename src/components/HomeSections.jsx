import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useScrollReveal } from '../utils/useScrollReveal';
import {
  DIFFERENT_IMAGE,
  GALLERY_PHOTOS,
  HERO_SLIDES,
  LEGACY_PHOTOS,
  TESTIMONIALS,
  TRAINING_SLIDES,
  TRANSLATIONS,
} from '../data/alphaData';

export function HeroCarousel({ onNavigate, lang = 'en' }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  const prev = () => setActiveIndex((i) => (i - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  const next = () => setActiveIndex((i) => (i + 1) % HERO_SLIDES.length);

  return (
    <section className="hero-section" aria-label="Featured at Alpha">
      <div className="hero-badge-new">{t.newBadge}</div>

      <div
        className="hero-slides-track"
        style={{ transform: `translateX(-${activeIndex * 100}%)` }}
      >
        {HERO_SLIDES.map((slide, idx) => {
          const Heading = idx === activeIndex ? 'h1' : 'h2';
          return (
          <div
            key={slide.id}
            className={`hero-slide ${idx === activeIndex ? 'hero-slide--active' : ''}`}
            aria-hidden={idx !== activeIndex}
            inert={idx !== activeIndex}
          >
            <img
              src={slide.image}
              alt={slide.title}
              className={slide.type === 'video' ? 'hero-video-sim' : 'hero-slide-bg'}
              style={{ position: 'absolute', inset: 0 }}
              loading={idx === 0 ? 'eager' : 'lazy'}
              fetchPriority={idx === 0 ? 'high' : undefined}
            />
            <div className="hero-slide-scrim" />

            <div className="hero-content">
              <span className="hero-eyebrow">{slide.eyebrow}</span>
              {slide.highlight && (
                <span className="hero-highlight-banner">{slide.highlight}</span>
              )}
              <Heading className="hero-title">{slide.title}</Heading>
              <p className="hero-sub">{slide.subtitle}</p>

              <div className="hero-meta-row">
                {slide.meta.map((m) => (
                  <span key={m}>{m}</span>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onNavigate(slide.ctaRoute)}
                className="btn-sharp btn-sharp--white"
                style={{ marginTop: 8 }}
              >
                {slide.ctaLabel}
              </button>
            </div>
          </div>
          );
        })}
      </div>

      <button
        type="button"
        className="hero-arrow hero-arrow--prev"
        onClick={prev}
        aria-label="Previous slide"
      >
        <ChevronLeft size={24} />
      </button>
      <button
        type="button"
        className="hero-arrow hero-arrow--next"
        onClick={next}
        aria-label="Next slide"
      >
        <ChevronRight size={24} />
      </button>

      <div className="hero-dots" role="group" aria-label="Hero slide pagination">
        {HERO_SLIDES.map((slide, idx) => (
          <button
            key={slide.id}
            type="button"
            onClick={() => setActiveIndex(idx)}
            aria-label={idx === 2 ? 'Show the video' : `Show slide ${idx + 1}`}
            className={`hero-dot ${idx === activeIndex ? 'hero-dot--active' : ''}`}
          />
        ))}
      </div>
    </section>
  );
}

export function ExploreSections({ onNavigate, lang = 'en' }) {
  const [active, setActive] = useState('legacy');
  const { ref, visible } = useScrollReveal();
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  const tabs = [
    {
      id: 'legacy',
      label: lang === 'ar' ? 'إرث ألفا' : 'GLOBAL LEGACY',
      title: t.legacyTitle,
      body: t.legacyBody,
    },
    {
      id: 'story',
      label: lang === 'ar' ? 'قصتنا' : 'LOCAL STORY',
      title: t.storyTitle,
      body: t.storyBody,
    },
    {
      id: 'different',
      label: lang === 'ar' ? 'لماذا ألفا' : 'WHY ALPHA',
      title: t.diffTitle,
      body: t.diffBody,
    },
  ];

  const current = tabs.find((tab) => tab.id === active) || tabs[0];

  return (
    <section
      ref={ref}
      className={`explore-section reveal-section ${visible ? 'reveal-section--visible' : ''}`}
      aria-label="About Alpha Club"
    >
      <div className="explore-inner">
        <div className="explore-head">
          <span className="explore-eyebrow">
            {lang === 'ar' ? 'اكتشف نادي ألفا' : 'DISCOVER ALPHA'}
          </span>
          <div className="explore-tabs" role="tablist" aria-label="About Alpha sections">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                id={`explore-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={active === tab.id}
                aria-controls={`explore-panel-${tab.id}`}
                className={`explore-tab ${active === tab.id ? 'explore-tab--active' : ''}`}
                onClick={() => setActive(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div
          id={`explore-panel-${current.id}`}
          role="tabpanel"
          aria-labelledby={`explore-tab-${current.id}`}
          className="explore-panel"
          key={current.id}
        >
          <div className="explore-visual">
            {current.id === 'legacy' ? (
              <div className="legacy-collage explore-collage" aria-label="Alpha heritage collage">
                {LEGACY_PHOTOS.map((photo, idx) => (
                  <img
                    key={photo.alt}
                    src={photo.src}
                    alt={photo.alt}
                    className={`legacy-photo legacy-photo--${idx + 1}`}
                    loading="lazy"
                    decoding="async"
                  />
                ))}
              </div>
            ) : (
              <img
                src={current.id === 'story' ? './gym-deadlift.jpg' : DIFFERENT_IMAGE}
                alt={current.title}
                className="explore-image"
                loading="lazy"
                decoding="async"
              />
            )}
          </div>

          <div className="explore-copy">
            <h2 className="heading-yellow">{current.title}</h2>
            <p>{current.body}</p>
            <button
              type="button"
              onClick={() => onNavigate('locations')}
              className="btn-sharp btn-sharp--white"
            >
              {t.findClubBtn}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export function TrainingSlideshow() {
  const [slideIdx, setSlideIdx] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const intervalMs = 50;
    const durationMs = 5000;
    const step = (intervalMs / durationMs) * 100;

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev + step >= 100) {
          setSlideIdx((s) => (s + 1) % TRAINING_SLIDES.length);
          return 0;
        }
        return prev + step;
      });
    }, intervalMs);

    return () => clearInterval(timer);
  }, []);

  const goPrev = () => {
    setSlideIdx((s) => (s - 1 + TRAINING_SLIDES.length) % TRAINING_SLIDES.length);
    setProgress(0);
  };

  const goNext = () => {
    setSlideIdx((s) => (s + 1) % TRAINING_SLIDES.length);
    setProgress(0);
  };

  const current = TRAINING_SLIDES[slideIdx];

  return (
    <section className="training-section">
      <div className="training-container">
        <div className="training-grid">
          <div className="training-card">
            <div className="training-eyebrow">{current.eyebrow}</div>
            <h2 className="training-title">{current.title}</h2>
            <p className="training-desc">{current.description}</p>

            <div className="training-controls-row">
              <div className="training-arrow-box">
                <button
                  type="button"
                  className="training-arrow-btn"
                  onClick={goPrev}
                  aria-label="Previous training slide"
                >
                  <ArrowLeft size={18} />
                </button>
                <button
                  type="button"
                  className="training-arrow-btn"
                  onClick={goNext}
                  aria-label="Next training slide"
                >
                  <ArrowRight size={18} />
                </button>
              </div>
              <div className="training-progress-track">
                <div
                  className="training-progress-fill"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          </div>

          <div className="training-image-wrap">
            <img
              key={current.title}
              src={current.image}
              alt={current.title}
              className="training-image"
              loading="lazy"
              decoding="async"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

export function ClubGallery({ lang = 'en' }) {
  const { ref, visible } = useScrollReveal();
  return (
    <section
      ref={ref}
      className={`gallery-section reveal-section ${visible ? 'reveal-section--visible' : ''}`}
    >
      <div className="gallery-inner">
        <div style={{ textAlign: 'center' }}>
          <h2 className="heading-yellow" style={{ fontSize: 'clamp(2rem, 3.6vw, 3rem)', marginBottom: 10 }}>
            {lang === 'ar' ? 'داخل نادي ألفا' : 'INSIDE ALPHA CLUB'}
          </h2>
          <p style={{ color: '#d4d4d8', fontSize: 17 }}>
            {lang === 'ar'
              ? 'أحدث أجهزة القوة والحديد والكارديو في محلة زياد — مركز سمنود'
              : 'Dedicated men’s strength floor, heavy iron, and Olympic platforms in Mahallat Al-Ziyad'}
          </p>
        </div>

        <div className="gallery-grid">
          {GALLERY_PHOTOS.map((item, idx) => (
            <div
              key={`${item.caption}-${idx}`}
              className="gallery-item"
              style={{
                transitionDelay: `${idx * 70}ms`,
              }}
            >
              <img
                src={item.src}
                alt={lang === 'ar' ? item.captionAr : item.caption}
                loading="lazy"
                decoding="async"
              />
              <div className="gallery-caption">
                {lang === 'ar' ? item.captionAr : item.caption}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function LegendsVideoSection({ lang = 'en' }) {
  const { ref, visible } = useScrollReveal();
  const legends = [
    {
      name: lang === 'ar' ? 'روني كولمان' : 'RONNIE COLEMAN',
      title: lang === 'ar' ? '8× مستر أولمبيا — "Yeah Buddy!"' : '8× Mr. Olympia — "Yeah Buddy!"',
      note:
        lang === 'ar'
          ? 'رمز رفع الأوزان الثقيلة والتمرين الشاق بدون أعذار.'
          : 'The undisputed king of heavy iron and relentless intensity.',
    },
    {
      name: lang === 'ar' ? 'أرنولد شوارزنيجر' : 'ARNOLD SCHWARZENEGGER',
      title: lang === 'ar' ? '7× مستر أولمبيا — العصر الذهبي' : '7× Mr. Olympia — Golden Era',
      note:
        lang === 'ar'
          ? 'التناغم العضلي الكامل والانضباط الذهني داخل الصالة.'
          : 'Master of chest symmetry, mind-muscle connection, and vision.',
    },
    {
      name: lang === 'ar' ? 'دوريان ييتس' : 'DORIAN YATES',
      title: lang === 'ar' ? '6× مستر أولمبيا — "Blood & Guts"' : '6× Mr. Olympia — "Blood & Guts"',
      note:
        lang === 'ar'
          ? 'التدريب عالي الشدة حتى الفشل العضلي التام.'
          : 'High-intensity training pushed past every mental limit.',
    },
  ];

  return (
    <section
      ref={ref}
      className={`legends-section reveal-section ${visible ? 'reveal-section--visible' : ''}`}
    >
      <div className="legends-inner">
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <span
            style={{
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: '0.18em',
              color: '#38BDF8',
              textTransform: 'uppercase',
            }}
          >
            {lang === 'ar' ? 'إلهام الأبطال' : 'HALL OF IRON'}
          </span>
          <h2
            className="heading-yellow"
            style={{ fontSize: 'clamp(2rem, 3.6vw, 3rem)', marginTop: 8, marginBottom: 10 }}
          >
            {lang === 'ar' ? 'أساطير كمال الأجسام والحديد' : 'LEGENDS OF THE IRON'}
          </h2>
          <p style={{ color: '#d4d4d8', fontSize: 16, maxWidth: 660, margin: '0 auto' }}>
            {lang === 'ar'
              ? 'استمد حماسك من أعظم أبطال التاريخ قبل ما تدخل صالة الأوزان الثقيلة في ألفا.'
              : 'Fuel your mindset with the greatest champions in bodybuilding history before you hit the Alpha floor.'}
          </p>
        </div>

        <div className="cards-grid-2" style={{ alignItems: 'center' }}>
          {/* Embedded Legends Motivation Video */}
          <div
            style={{
              position: 'relative',
              paddingBottom: '56.25%',
              height: 0,
              overflow: 'hidden',
              border: '1px solid rgba(45, 212, 191, 0.4)',
              background: '#000000',
            }}
          >
            <iframe
              src="https://www.youtube.com/embed/b17im2Y3WZQ?rel=0"
              title="Ronnie Coleman — Light Weight Baby! Gym Legends Video"
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                border: 0,
              }}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>

          {/* Legends Highlights */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {legends.map((leg) => (
              <div
                key={leg.name}
                className="alpha-card"
                style={{ padding: '20px 24px', borderLeft: '3px solid #2DD4BF' }}
              >
                <div>
                  <div style={{ fontSize: 12, color: '#38BDF8', fontWeight: 700, marginBottom: 4 }}>
                    {leg.title}
                  </div>
                  <h3 className="font-heading" style={{ fontSize: 22, marginBottom: 6 }}>
                    {leg.name}
                  </h3>
                  <p style={{ fontSize: 14, color: '#d4d4d8' }}>{leg.note}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function TestimonialsSlider({ lang = 'en' }) {
  const [index, setIndex] = useState(0);
  const { ref, visible } = useScrollReveal();
  const maxIndex = TESTIMONIALS.length - 1;
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  const prev = () => setIndex((i) => (i - 1 + TESTIMONIALS.length) % TESTIMONIALS.length);
  const next = () => setIndex((i) => (i + 1) % TESTIMONIALS.length);

  return (
    <section
      ref={ref}
      className={`testimonials-section reveal-section ${visible ? 'reveal-section--visible' : ''}`}
    >
      <div className="testimonials-header" dir="rtl">
        <h2 className="heading-yellow" style={{ fontFamily: 'var(--font-arabic)', fontWeight: 800 }}>
          {t.testimonialsTitle}
        </h2>
        <p style={{ fontFamily: 'var(--font-arabic)' }}>{t.testimonialsSub}</p>
      </div>

      <div className="testimonials-track-wrap">
        <div className="testimonials-viewport">
          <div
            className="testimonials-track"
            style={{ transform: `translateX(-${Math.min(index, maxIndex) * 374}px)` }}
          >
            {TESTIMONIALS.map((item) => (
              <article
                key={item.name}
                className="testimonial-card"
                dir="rtl"
                style={{ fontFamily: 'var(--font-arabic)' }}
              >
                <div className="testimonial-avatar" aria-hidden="true">
                  {item.initials}
                </div>
                <h3
                  className="testimonial-name"
                  style={{ fontFamily: 'var(--font-arabic)', fontWeight: 800 }}
                >
                  {item.name}
                </h3>
                <p className="testimonial-quote">“{item.quote}”</p>
              </article>
            ))}
          </div>
        </div>

        <div className="testimonials-controls">
          <button
            type="button"
            className="circle-arrow-btn"
            onClick={prev}
            aria-label="Previous testimonial"
          >
            <ChevronLeft size={20} />
          </button>

          <div style={{ display: 'flex', gap: 8 }}>
            {TESTIMONIALS.map((item, idx) => (
              <button
                key={item.name}
                type="button"
                onClick={() => setIndex(idx)}
                aria-label={`Show testimonial ${idx + 1}`}
                className={`hero-dot ${idx === index ? 'hero-dot--active' : ''}`}
              />
            ))}
          </div>

          <button
            type="button"
            className="circle-arrow-btn"
            onClick={next}
            aria-label="Next testimonial"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>
    </section>
  );
}
