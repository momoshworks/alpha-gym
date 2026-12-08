const ASSET_PREFIX =
  typeof window !== 'undefined' && /\/memberships\/?$/.test(window.location.pathname) ? '../' : './';

export default function AlphaLogo({ size = 48, alt = 'Alpha Club Logo' }) {
  return (
    <img
      src={`${ASSET_PREFIX}alpha-logo.webp`}
      alt={alt}
      width={Math.round((size * 626) / 702)}
      height={size}
      style={{
        height: size,
        width: 'auto',
        objectFit: 'contain',
        display: 'block',
      }}
    />
  );
}
