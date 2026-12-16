import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mail, Phone, MapPin } from 'lucide-react';
import { usePublicConfig } from '../../hooks/queries/usePublicQuery';

export function Footer() {
  const { t } = useTranslation();
  const { data: config } = usePublicConfig();
  const year = new Date().getFullYear();

  return (
    <footer className="bg-navy-900 text-ink-100 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid gap-8 md:grid-cols-4">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded bg-brand-500 flex items-center justify-center">
                <span className="text-white font-bold">C</span>
              </div>
              <span className="font-semibold text-white">{config?.app_name || t('app.name')}</span>
            </div>
            <p className="text-sm text-ink-300 leading-relaxed">{t('footer.tagline')}</p>
          </div>

          <div>
            <h4 className="text-white font-semibold mb-3 text-sm">{t('footer.platform')}</h4>
            <ul className="space-y-2 text-sm text-ink-300">
              <li><Link to="/find-lawyer"  className="hover:text-brand-400">{t('nav.findLawyer')}</Link></li>
              <li><Link to="/services"     className="hover:text-brand-400">{t('nav.services')}</Link></li>
              <li><Link to="/pricing"      className="hover:text-brand-400">{t('nav.pricing')}</Link></li>
              <li><Link to="/how-it-works" className="hover:text-brand-400">{t('nav.howItWorks')}</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-white font-semibold mb-3 text-sm">{t('footer.company')}</h4>
            <ul className="space-y-2 text-sm text-ink-300">
              <li><Link to="/about"   className="hover:text-brand-400">{t('nav.about')}</Link></li>
              <li><Link to="/trust"   className="hover:text-brand-400">{t('nav.trust')}</Link></li>
              <li><Link to="/contact" className="hover:text-brand-400">{t('nav.contact')}</Link></li>
              <li><Link to="/faq"     className="hover:text-brand-400">{t('nav.faq')}</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-white font-semibold mb-3 text-sm">{t('footer.contact')}</h4>
            <ul className="space-y-2 text-sm text-ink-300">
              <li className="flex items-center gap-2"><Mail size={14} /> {config?.contact_email || 'hello@catchyfinote.com'}</li>
              {config?.contact_phone && <li className="flex items-center gap-2"><Phone size={14} /> {config.contact_phone}</li>}
              {config?.address && <li className="flex items-center gap-2"><MapPin size={14} /> {config.address}</li>}
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-navy-700">
          <p className="text-xs text-ink-500 leading-relaxed">{t('footer.legal_disclaimer')}</p>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-4 text-xs text-ink-500">
            <div className="flex flex-wrap gap-4">
              <Link to="/terms"   className="hover:text-brand-400">{t('footer.terms')}</Link>
              <Link to="/privacy" className="hover:text-brand-400">{t('footer.privacy')}</Link>
              <Link to="/contact" className="hover:text-brand-400">{t('footer.complaints')}</Link>
            </div>
            <div>{t('footer.copyright', { year })}</div>
          </div>
        </div>
      </div>
    </footer>
  );
}
