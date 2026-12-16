export function setSeo({ title, description, image, url, type = 'website' }) {
  const set = (name, content) => {
    if (!content) return;
    let el = document.querySelector(`meta[name="${name}"]`);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute('name', name);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  const setProp = (prop, content) => {
    if (!content) return;
    let el = document.querySelector(`meta[property="${prop}"]`);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute('property', prop);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  const fullTitle = title ? `${title} · Catchy Finote-hig` : 'Catchy Finote-hig';
  document.title = fullTitle;
  set('description', description);
  setProp('og:title', fullTitle);
  setProp('og:description', description);
  setProp('og:type', type);
  if (image) setProp('og:image', image);
  if (url) setProp('og:url', url);
}