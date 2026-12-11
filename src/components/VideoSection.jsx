import { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Volume2, VolumeX } from 'lucide-react';
import { resolveMediaUrl, shouldConserveDataOrMotion } from '../utils/mediaUtils';

const STORY_DURATION_MS = 4500;

const DEFAULT_HERO_STORIES = [
  {
    src: './hero-chest-legend.webp',
    altAr: 'صالة الحديد والأوزان الثقيلة في نادي ألفا',
    altEn: 'Heavy weights floor at Alpha Club',
  },
  {
    src: './gym-deadlift.webp',
    altAr: 'منصة الرفع الأولمبي والرفعة الميتة',
    altEn: 'Olympic lifting & deadlift platform',
  },
  {
    src: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1400&q=80',
    altAr: 'أجهزة وتجهيزات الجيم الحديثة في نادي ألفا',
    altEn: 'Modern gym equipment at Alpha Club',
  },
  {
    src: 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=1400&q=80',
    altAr: 'تدريب القوة وبناء العضلات للرجال',
    altEn: 'Men strength and muscle training',
  },
];

function isLikelyImageUrl(url) {
  if (!url) return false;
  if (url.includes('youtube.com/watch') || url.includes('youtu.be/')) return false;
  return true;
}

export function HeroVideoBackground({ heroMedia, alt }) {
  const conserve = shouldConserveDataOrMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedSrcs, setFailedSrcs] = useState({});

  const slides = useMemo(() => {
    const list = [];
    const customPoster = resolveMediaUrl(heroMedia?.posterUrl);
    if (isLikelyImageUrl(customPoster)) {
      list.push({ src: customPoster, altAr: alt, altEn: alt });
    }
    for (const item of DEFAULT_HERO_STORIES) {
      if (!list.some((x) => x.src === item.src)) {
        list.push(item);
      }
    }
    return list;
  }, [heroMedia?.posterUrl, alt]);

  useEffect(() => {
    if (conserve || slides.length <= 1) return undefined;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, STORY_DURATION_MS);
    return () => clearInterval(timer);
  }, [conserve, slides.length]);

  const safeIndex = activeIndex % slides.length;

  return (
    <>
      {/* Story Progress Bars at top of Hero */}
      <div className="hero-story-bars" role="tablist" aria-label="معرض صور النادي">
        {slides.map((slide, idx) => {
          const stateClass =
            idx < safeIndex ? 'is-done' : idx === safeIndex ? (conserve ? 'is-done' : 'is-active') : '';
          return (
            <button
              key={slide.src}
              type="button"
              role="tab"
              aria-selected={idx === safeIndex}
              aria-label={`صورة ${idx + 1}`}
              className={`hero-story-bar ${stateClass}`}
              onClick={() => setActiveIndex(idx)}
            >
              <span
                className="hero-story-fill"
                style={{ animationDuration: `${STORY_DURATION_MS}ms` }}
              />
            </button>
          );
        })}
      </div>

      {/* Crossfading Story Images */}
      {slides.map((slide, idx) => {
        const src = failedSrcs[slide.src] ? './hero-chest-legend.webp' : slide.src;
        return (
          <img
            key={slide.src}
            src={src}
            alt={idx === safeIndex ? slide.altAr || alt : ''}
            width={1376}
            height={768}
            className={`hero-img hero-story-img ${idx === safeIndex ? 'is-active' : ''}`}
            loading={idx === 0 ? 'eager' : 'lazy'}
            fetchPriority={idx === 0 ? 'high' : 'auto'}
            onError={() => {
              if (!failedSrcs[slide.src]) {
                setFailedSrcs((prev) => ({ ...prev, [slide.src]: true }));
              }
            }}
          />
        );
      })}
    </>
  );
}

function GalleryVideoCard({ item, lang, isPlaying, onRequestPlay, onRequestPause, onCtaClick }) {
  const cardRef = useRef(null);
  const videoRef = useRef(null);
  const [nearViewport, setNearViewport] = useState(false);
  const [muted, setMuted] = useState(true);
  const [videoFailed, setVideoFailed] = useState(false);

  const conserve = shouldConserveDataOrMotion();
  const hoverCapable =
    typeof window !== 'undefined' && window.matchMedia?.('(hover: hover)').matches;

  const poster = resolveMediaUrl(item.posterUrl) || './gym-deadlift.webp';
  const mp4 = resolveMediaUrl(item.videoUrlMp4);
  const webm = resolveMediaUrl(item.videoUrlWebm);
  const hasVideo = Boolean((mp4 || webm) && !videoFailed);

  // Lazy-load video sources when near viewport
  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setNearViewport(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setNearViewport(true);
          obs.disconnect();
        }
      },
      { rootMargin: '220px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Touch / phone: autoplay when >= 60% in viewport (only one at a time)
  useEffect(() => {
    if (hoverCapable || conserve || !hasVideo) return;
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
          onRequestPlay(item.id);
        } else if (isPlaying) {
          onRequestPause(item.id);
        }
      },
      { threshold: [0.25, 0.6] }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [hoverCapable, conserve, hasVideo, item.id, isPlaying, onRequestPlay, onRequestPause]);

  // Sync <video> play/pause with active ID
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !hasVideo) return;
    if (isPlaying) {
      vid.play().catch(() => {});
    } else {
      vid.pause();
      if (hoverCapable) {
        vid.currentTime = 0;
      }
    }
  }, [isPlaying, hasVideo, hoverCapable]);

  const title = lang === 'ar' ? item.titleAr : item.titleEn;

  return (
    <article
      ref={cardRef}
      className="gallery-card"
      onMouseEnter={() => {
        if (hoverCapable && !conserve && hasVideo) onRequestPlay(item.id);
      }}
      onMouseLeave={() => {
        if (hoverCapable && hasVideo) onRequestPause(item.id);
      }}
      style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
    >
      <div style={{ position: 'relative', height: 240, background: 'var(--surface-2)' }}>
        {hasVideo && nearViewport ? (
          <video
            ref={videoRef}
            poster={poster}
            muted={muted}
            loop
            playsInline
            preload="metadata"
            onError={() => setVideoFailed(true)}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          >
            {webm && <source src={webm} type="video/webm" />}
            {mp4 && <source src={mp4} type="video/mp4" />}
          </video>
        ) : (
          <img
            src={poster}
            alt={title}
            width={900}
            height={600}
            loading="lazy"
            decoding="async"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        )}

        {hasVideo && (
          <div
            style={{
              position: 'absolute',
              bottom: 10,
              insetInlineEnd: 10,
              display: 'flex',
              gap: 6,
            }}
          >
            {conserve && !isPlaying && (
              <button
                type="button"
                className="icon-toggle-btn"
                aria-label={`Play ${title}`}
                onClick={() => onRequestPlay(item.id)}
                style={{ minWidth: 38, minHeight: 38, background: 'rgba(18, 21, 29, 0.78)' }}
              >
                <Play size={15} />
              </button>
            )}
            <button
              type="button"
              className="icon-toggle-btn"
              aria-label={muted ? 'Unmute clip' : 'Mute clip'}
              onClick={() => {
                if (videoRef.current) videoRef.current.muted = !muted;
                setMuted(!muted);
              }}
              style={{ minWidth: 38, minHeight: 38, background: 'rgba(18, 21, 29, 0.78)' }}
            >
              {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
          </div>
        )}
      </div>

      <div
        style={{
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
        }}
      >
        <h3 style={{ fontSize: 15, fontWeight: 700 }}>{title}</h3>
        <button
          type="button"
          onClick={onCtaClick}
          className="btn btn-primary btn-sm"
        >
          {lang === 'ar' ? 'اشترك الآن' : 'Join Now'}
        </button>
      </div>
    </article>
  );
}

export function VideoGallerySection({ clips = [], lang = 'ar', onVideoCta }) {
  const [activeId, setActiveId] = useState(null);

  if (!clips.length) return null;

  return (
    <section className="section-block" style={{ background: 'var(--surface)' }}>
      <div className="container">
        <div className="section-header">
          <h2 className="section-title">
            {lang === 'ar' ? 'اتمرن مع الأبطال' : 'Train with the Best'}
          </h2>
          <p className="section-sub">
            {lang === 'ar'
              ? 'لقطات تحفيزية قصيرة من أجواء التمرين في نادي ألفا.'
              : 'Short motivational clips from the training floor at Alpha Club.'}
          </p>
        </div>

        <div className="grid-2">
          {clips.map((clip) => (
            <GalleryVideoCard
              key={clip.id}
              item={clip}
              lang={lang}
              isPlaying={activeId === clip.id}
              onRequestPlay={(id) => setActiveId(id)}
              onRequestPause={(id) => setActiveId((curr) => (curr === id ? null : curr))}
              onCtaClick={onVideoCta}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
