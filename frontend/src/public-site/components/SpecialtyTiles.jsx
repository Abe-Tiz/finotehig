import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Users, Briefcase, Home, FileBadge, FileText, Gavel, ScrollText, Handshake } from 'lucide-react';
import { useLawyerSpecialties } from '../../hooks/queries/useSearchQuery';

const ICONS = [Users, Briefcase, Home, FileBadge, FileText, Gavel, ScrollText, Handshake];

const FALLBACK = [
  'Family & Marriage',
  'Labor & Employment',
  'Property & Land',
  'Business Registration',
  'Contracts',
  'Criminal Defense',
  'Inheritance',
  'Civil Disputes',
];

export function SpecialtyTiles() {
  const { t } = useTranslation();
  const { data: apiSpecialties = [] } = useLawyerSpecialties();
  const items = apiSpecialties.length > 0 ? apiSpecialties : FALLBACK;

  return (
    <section className="py-16 bg-ink-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-2xl md:text-3xl font-bold text-navy-900 text-center">
          {t('home.specialties_title')}
        </h2>
        <p className="text-center text-ink-500 mt-2">{t('home.specialties_subtitle')}</p>
        <div className="mt-10 grid grid-cols-2 md:grid-cols-4 gap-4">
          {items.slice(0, 8).map((label, i) => {
            const Icon = ICONS[i % ICONS.length];
            const key = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
            return (
              <Link
                key={label}
                to={`/find-lawyer?specialty=${encodeURIComponent(label)}`}
                className="card card-body hover:shadow-popover transition-shadow text-center"
              >
                <div className="w-10 h-10 mx-auto rounded-md bg-brand-50 flex items-center justify-center mb-3">
                  <Icon size={20} className="text-brand-700" />
                </div>
                <div className="text-sm font-medium text-navy-900">{t(`findLawyer.specialties.${key}`, { defaultValue: label })}</div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
