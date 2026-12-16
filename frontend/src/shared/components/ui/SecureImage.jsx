// src/shared/components/ui/SecureImage.jsx
import { useEffect, useState } from 'react';
import { api } from '../../../api/client';

/**
 * SecureImage
 * -----------
 * Renders an image whose source may be:
 *   - a public URL (http/https/data/blob) → used directly
 *   - a document id (24-hex) → fetched as a blob via /documents/:id/download
 *   - a path (/documents/:id/download) → fetched as a blob
 *
 * Uses the authenticated api client so the bearer token is attached.
 */
export function SecureImage({ src, alt = '', className = '', fallback = null }) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let revoked = null;
    let cancelled = false;

    if (!src) return;

    // Public URL — use as-is (skip /documents/ which is protected)
    if (/^(data:|blob:)/.test(src) ||
        (/^https?:\/\//.test(src) && !src.includes('/documents/'))) {
      setBlobUrl(src);
      return;
    }

    (async () => {
      try {
        const path = src.startsWith('/documents/')
          ? src
          : `/documents/${src}/download`;

        const res = await api.get(path, { responseType: 'blob' });
        if (cancelled) return;

        const url = URL.createObjectURL(res.data);
        revoked = url;
        setBlobUrl(url);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
      if (revoked) URL.revokeObjectURL(revoked);
    };
  }, [src]);

  if (!src) return fallback;
  if (failed) {
    return (
      <div className={`${className} bg-ink-50 flex items-center justify-center text-xs text-ink-500`}>
        {fallback || 'failed to load'}
      </div>
    );
  }
  if (!blobUrl) return <div className={`${className} bg-ink-50 animate-pulse`} />;
  return <img src={blobUrl} alt={alt} className={className} />;
}