export function track(event, props = {}) {
  if (import.meta.env.DEV) {
    // eslint-disable-next-line no-console
    console.info('[analytics]', event, props);
  }
  // Plug a real provider later
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event, ...props });
}