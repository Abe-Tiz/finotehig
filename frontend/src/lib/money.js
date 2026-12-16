export const formatMinor = (minor = 0, currency = 'ETB') =>
  `${(Number(minor) / 100).toFixed(2)} ${currency}`;

export const toMinor = (display) => Math.round(Number(display) * 100);

export const parseMinor = (display) => {
  const n = Number(String(display).replace(/,/g, ''));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
};