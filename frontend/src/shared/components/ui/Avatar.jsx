// src/shared/components/ui/Avatar.jsx
const SIZES = { xs: 20, sm: 28, md: 36, lg: 48, xl: 64 };

function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase() || '?';
}

export function Avatar({ src, name = '', size = 'md', className = '', alt }) {
  const px = SIZES[size] ?? SIZES.md;
  const style = { width: px, height: px, fontSize: Math.max(10, px * 0.38) };

  if (src) {
    return (
      <img
        src={src}
        alt={alt || name}
        style={style}
        className={`rounded-full object-cover bg-ink-100 ${className}`}
      />
    );
  }
  return (
    <span
      style={style}
      className={`rounded-full bg-navy-900 text-white inline-flex items-center justify-center font-semibold shrink-0 ${className}`}
      aria-label={name}
    >
      {initials(name)}
    </span>
  );
}

export default Avatar;