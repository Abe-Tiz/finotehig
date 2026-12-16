import { useEffect } from 'react';
import { setSeo } from '../../lib/seo';

export function SeoHead({ title, description, image, url, type = 'website', jsonLd }) {
  useEffect(() => {
    setSeo({ title, description, image, url, type });
    const id = 'cfh-jsonld';
    const existing = document.getElementById(id);
    if (existing) existing.remove();
    if (jsonLd) {
      const script = document.createElement('script');
      script.id = id;
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }
  }, [title, description, image, url, type, jsonLd]);
  return null;
}