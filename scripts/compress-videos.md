# Video Compression & Poster Generation Guide (`ffmpeg`)

Use these commands to prepare club-owned motivational clips for **Alpha Club** before uploading to Cloudflare R2 (or placing in `public/assets/videos/`).

## 1. Hero Loop Video (720p, muted, ~3–4 MB max, 8–12s)

```bash
# MP4 (H.264, faststart for instant streaming)
ffmpeg -i raw-hero.mp4 -an -t 10 -vf "scale=-2:720,fps=24" -c:v libx264 -preset slow -crf 27 -movflags +faststart -pix_fmt yuv420p public/assets/videos/hero.mp4

# WebM (VP9, smaller payload)
ffmpeg -i raw-hero.mp4 -an -t 10 -vf "scale=-2:720,fps=24" -c:v libvpx-vp9 -b:v 0 -crf 35 public/assets/videos/hero.webm

# WebP Poster Frame
ffmpeg -i raw-hero.mp4 -ss 00:00:02 -vframes 1 -vf "scale=-2:720" -c:v libwebp -quality 82 public/hero-chest-legend.webp
```

## 2. Gallery Clips (5–10s, 720p, ≤ 2–3 MB each, muted)

```bash
# MP4 (H.264)
ffmpeg -i raw-clip.mp4 -an -t 8 -vf "scale=-2:720,fps=24" -c:v libx264 -preset slow -crf 28 -movflags +faststart -pix_fmt yuv420p public/assets/videos/clip.mp4

# WebM (VP9)
ffmpeg -i raw-clip.mp4 -an -t 8 -vf "scale=-2:720,fps=24" -c:v libvpx-vp9 -b:v 0 -crf 36 public/assets/videos/clip.webm

# WebP Poster Frame
ffmpeg -i raw-clip.mp4 -ss 00:00:01 -vframes 1 -vf "scale=-2:720" -c:v libwebp -quality 80 public/assets/videos/clip-poster.webp
```

> **Note:** Upload final `.mp4`, `.webm`, and `.webp` files to your Cloudflare R2 public bucket (`https://pub-<id>.r2.dev/...`) and update `VITE_MEDIA_BASE_URL` or paste the URLs in the **Admin Portal → Videos** tab.
