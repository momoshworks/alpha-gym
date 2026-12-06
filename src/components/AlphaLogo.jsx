export default function AlphaLogo({ size = 48, alt = 'Alpha Club Logo' }) {
  return (
    <img
      src="./alpha-logo.webp"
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
