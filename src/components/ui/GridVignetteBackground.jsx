export function GridVignetteBackground({
  className = '',
  style = {},
  size = 48,
  x = 50,
  y = 40,
  horizontalVignetteSize = 85,
  verticalVignetteSize = 75,
  intensity = 75,
  ...props
}) {
  const mask = `radial-gradient(ellipse ${horizontalVignetteSize}% ${verticalVignetteSize}% at ${x}% ${y}%, black ${
    100 - intensity
  }%, transparent 100%)`;

  return (
    <div
      aria-hidden="true"
      className={`grid-vignette-bg ${className}`.trim()}
      style={{
        backgroundSize: `${size}px ${size}px`,
        maskImage: mask,
        WebkitMaskImage: mask,
        ...style,
      }}
      {...props}
    />
  );
}

export default GridVignetteBackground;
