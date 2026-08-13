type DeltaProps = {
  direction: 'up' | 'down';
  size?: number;
  className?: string;
  style?: React.CSSProperties;
};

// Authored triangle icon — replaces unicode ▲/▼ glyphs, which read as
// text standing in for an icon rather than a drawn icon.
export default function Delta({ direction, size = 10, className, style }: DeltaProps) {
  const points = direction === 'up' ? '5,0 10,10 0,10' : '0,0 10,0 5,10';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 10 10"
      className={className}
      style={style}
      aria-hidden="true"
    >
      <polygon points={points} fill="currentColor" />
    </svg>
  );
}
