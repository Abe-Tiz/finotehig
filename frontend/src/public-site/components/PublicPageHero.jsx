import { Scale } from 'lucide-react';

/** Consistent, responsive introduction for public information pages. */
export function PublicPageHero({ eyebrow, title, subtitle, children, align = 'center', tone = 'light' }) {
  const dark = tone === 'dark';
  const centered = align === 'center';
  return (
    <section className={`relative isolate overflow-hidden ${dark ? 'bg-navy-950 text-white' : 'bg-slate-50 text-navy-950'}`}>
      {dark && <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgba(59,130,246,.22),transparent_55%)]" aria-hidden="true" />}
      <div className={`mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8 lg:py-20 ${centered ? 'text-center' : ''}`}>
        {eyebrow && (
          <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold tracking-wide ${dark ? 'border-white/15 bg-white/5 text-brand-200' : 'border-brand-100 bg-white text-brand-700 shadow-sm'}`}>
            <Scale size={14} aria-hidden="true" /> {eyebrow}
          </span>
        )}
        <h1 className={`mt-4 text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl ${centered ? 'mx-auto max-w-4xl' : 'max-w-4xl'} ${dark ? 'text-white' : 'text-navy-950'}`}>
          {title}
        </h1>
        {subtitle && <p className={`mt-4 text-base leading-7 sm:text-lg sm:leading-8 ${centered ? 'mx-auto max-w-3xl' : 'max-w-3xl'} ${dark ? 'text-slate-200' : 'text-ink-600'}`}>{subtitle}</p>}
        {children && <div className={`mt-7 ${centered ? 'flex justify-center' : ''}`}>{children}</div>}
      </div>
    </section>
  );
}

export default PublicPageHero;
