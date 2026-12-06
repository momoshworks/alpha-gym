import { MEDIA_BASE_URL } from '../data/alphaData';

export function resolveMediaUrl(url) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (!MEDIA_BASE_URL) return url;
  const cleanBase = MEDIA_BASE_URL.replace(/\/$/, '');
  const cleanPath = url.replace(/^\.\//, '').replace(/^\//, '');
  return `${cleanBase}/${cleanPath}`;
}

export function shouldConserveDataOrMotion() {
  if (typeof window === 'undefined') return false;
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const saveData = Boolean(navigator.connection?.saveData);
  return Boolean(reducedMotion || saveData);
}
