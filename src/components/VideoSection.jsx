import { useEffect, useRef, useState } from 'react';
import { Play, Volume2, VolumeX } from 'lucide-react';
import { resolveMediaUrl, shouldConserveDataOrMotion } from '../utils/mediaUtils';

export function HeroVideoBackground({ heroMedia, alt }) {
  const [muted, setMuted] = useState(true);
  const [manualPlay, setManualPlay] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const videoRef = useRef(null);
  const conserve = shouldConserveDataOrMotion();

  const poster = resolveMediaUrl(heroMedia?.posterUrl) || './hero-chest-legend.webp';
  const mp4 = resolveMediaUrl(heroMedia?.videoUrlMp4);
  const webm = resolveMediaUrl(heroMedia?.videoUrlWebm);
  const hasVideo = Boolean((mp4 || webm) && !videoFailed);

  const toggleMute = () => {
    if (!videoRef.current) return;
    videoRef.current.muted = !muted;
    setMuted(!muted);
  };

  if (!hasVideo || (conserve && !manualPlay)) {
    return (
      <>
        {/* TODO: Replace placeholder poster/video with original Alpha Club Mahallat Al-Ziyad footage */}
        <img
          src={poster}
          alt={alt}
          width={1376}
          height={768}
          className="hero-img"
          loading="eager"
          fetchPriority="high"
        />
        {hasVideo && conserve && (
          <button
            type="button"
            className="icon-toggle-btn"
            onClick={() => setManualPlay(true)}
            aria-label="Play hero video"
            style={{ position: 'absolute', bottom: 20, insetInlineEnd: 20, zIndex: 4 }}
          >
            <Play size={16} />
          </button>
        )}
      </>
    );
  }

  return (
    <>
      {/* TODO: Upload club-owned hero.mp4 / hero.webm (720p, <=4MB) to R2 or public/assets/videos/ */}
      <video
        ref={videoRef}
        className="hero-img"
        poster={poster}
        autoPlay
        muted={muted}
        loop
        playsInline
        preload="auto"
        onError={() => setVideoFailed(true)}
      >
        {webm && <source src={webm} type="video/webm" />}
        {mp4 && <source src={mp4} type="video/mp4" />}
      </video>

      <button
        type="button"
        className="icon-toggle-btn"
        onClick={toggleMute}
        aria-label={muted ? 'Unmute video' : 'Mute video'}
        style={{
          position: 'absolute',
          bottom: 20,
          insetInlineEnd: 20,
          zIndex: 4,
          background: 'rgba(18, 21, 29, 0.72)',
        }}
      >
        {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
      </button>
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
