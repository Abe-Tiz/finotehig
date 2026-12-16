export function Skeleton({ className = '', ...rest }) {
  return (
    <div
      className={`animate-pulse bg-ink-100 rounded-md ${className}`}
      {...rest}
    />
  );
}

export default Skeleton;