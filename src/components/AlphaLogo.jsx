export default function AlphaLogo({ size = 56 }) {
  return (
    <img
      src="./alpha-logo.png"
      alt="Alpha Gym Logo"
      style={{
        height: size,
        width: 'auto',
        objectFit: 'contain',
        background: 'transparent',
        display: 'block',
        filter: 'drop-shadow(0 2px 10px rgba(0, 0, 0, 0.55))',
      }}
    />
  );
}
