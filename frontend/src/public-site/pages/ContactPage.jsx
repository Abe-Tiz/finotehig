import { Mail, Phone, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SeoHead } from '../components/SeoHead';
import { ContactForm } from '../components/ContactForm';
import { SocialLinks } from '../components/SocialLinks';
import { PublicPageHero } from '../components/PublicPageHero';
import { usePublicConfig } from '../../hooks/queries/usePublicQuery';

export default function ContactPage() {
  const { t } = useTranslation();
  const { data: config } = usePublicConfig();
  return (
    <>
      <SeoHead title={t('contact.title')} description={t('contact.subtitle')} />
      <PublicPageHero eyebrow={t('contact.eyebrow', t('nav.contact'))} title={t('contact.title')} subtitle={t('contact.subtitle')} />
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-6 lg:grid-cols-[.8fr_1.2fr] lg:gap-10">
          <div className="rounded-3xl bg-navy-950 p-6 text-white shadow-xl sm:p-8">
            <h2 className="text-xl font-bold">{t('contact.reach_us')}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-300">{t('contact.reach_us_hint')}</p>
            <div className="mt-7 space-y-5">
            <div className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
              <Mail className="mt-0.5 text-brand-300" />
              <div>
                <div className="font-semibold text-white">{t('contact.email')}</div>
                <a className="mt-1 block text-sm text-slate-300 underline-offset-4 hover:underline" href={`mailto:${config?.contact_email || 'hello@catchyfinote.com'}`}>{config?.contact_email || 'hello@catchyfinote.com'}</a>
              </div>
            </div>
            {config?.contact_phone && (
              <div className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
                <Phone className="mt-0.5 text-brand-300" />
                <div>
                  <div className="font-semibold text-white">{t('contact.phone')}</div>
                  <a className="mt-1 block text-sm text-slate-300 underline-offset-4 hover:underline" href={`tel:${config.contact_phone}`}>{config.contact_phone}</a>
                </div>
              </div>
            )}
            {config?.address && (
              <div className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
                <MapPin className="mt-0.5 text-brand-300" />
                <div>
                  <div className="font-semibold text-white">{t('contact.office')}</div>
                  <div className="mt-1 text-sm text-slate-300">{config.address}</div>
                </div>
              </div>
            )}
            <div>
              <div className="mb-2 font-semibold text-white">{t('contact.follow')}</div>
              <SocialLinks config={config} />
            </div>
            </div>
          </div>
          <div className="rounded-3xl border border-ink-100 bg-white p-5 shadow-sm sm:p-8"><ContactForm /></div>
        </div>
      </section>
    </>
  );
}
