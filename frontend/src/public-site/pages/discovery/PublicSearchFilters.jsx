import { useTranslation } from 'react-i18next';
import { useLawyerSpecialties } from '../../../hooks/queries/useSearchQuery';

const LANGUAGES = [['en', 'findLawyer.language_english'], ['am', 'findLawyer.language_amharic']];
const MODES = [
  ['in_person', 'findLawyer.in_person'],
  ['remote',    'findLawyer.remote'],
  ['hybrid',    'findLawyer.hybrid'],
];

// Fallback list — only used while the API is loading or if it returns nothing
const FALLBACK_SPECIALTIES = [
  ['Corporate & Commercial', 'corporate_commercial'], ['Contract & Agreement', 'contract_agreement'], ['Family & Marriage', 'family_marriage'],
  ['Labor & Employment', 'labor_employment'], ['Property & Land', 'property_land'], ['Criminal Defense', 'criminal_defense'],
  ['Inheritance', 'inheritance'], ['Civil Disputes', 'civil_disputes'], ['Business Registration', 'business_registration'],
];

export function PublicSearchFilters({ filters, onChange }) {
  const { t } = useTranslation();
  const { data: specialties = [], isLoading } = useLawyerSpecialties();

  const set = (k, v) => {
    const next = { ...filters, [k]: v };
    onChange(next);
  };

  const list = (specialties && specialties.length > 0)
    ? specialties.map((value) => ({ value, label: value }))
    : FALLBACK_SPECIALTIES.map(([value, key]) => ({ value, label: t(`findLawyer.specialties.${key}`) }));

  return (
    <aside className="card card-body space-y-5 sticky top-24">
      <h3 className="font-semibold text-navy-900">{t('findLawyer.filters')}</h3>

      <div>
        <label className="label">{t('findLawyer.specialty')}</label>
        <select
          className="input"
          value={filters.specialty || ''}
          onChange={(e) => set('specialty', e.target.value)}
          disabled={isLoading && specialties.length === 0}
        >
          <option value="">{t('findLawyer.any')}</option>
          {list.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select>
        {isLoading && specialties.length === 0 && (
          <p className="helper-text">{t('common.loading')}</p>
        )}
      </div>

      <div>
        <label className="label">{t('findLawyer.city')}</label>
        <input
          className="input"
          value={filters.city || ''}
          onChange={(e) => set('city', e.target.value)}
          placeholder={t('findLawyer.city_placeholder')}
        />
      </div>

      <div>
        <label className="label">{t('findLawyer.language')}</label>
        <select
          className="input"
          value={filters.language || ''}
          onChange={(e) => set('language', e.target.value)}
        >
          <option value="">{t('findLawyer.any')}</option>
          {LANGUAGES.map(([v, key]) => <option key={v} value={v}>{t(key)}</option>)}
        </select>
      </div>

      <div>
        <label className="label">{t('findLawyer.mode')}</label>
        <select
          className="input"
          value={filters.mode || ''}
          onChange={(e) => set('mode', e.target.value)}
        >
          <option value="">{t('findLawyer.any')}</option>
          {MODES.map(([v, key]) => <option key={v} value={v}>{t(key)}</option>)}
        </select>
      </div>

      <div>
        <label className="label">{t('findLawyer.min_rating')}</label>
        <select
          className="input"
          value={filters.min_rating ?? ''}
          onChange={(e) => set('min_rating', e.target.value)}
        >
          <option value="">{t('findLawyer.any')}</option>
          <option value="3">3+</option>
          <option value="4">4+</option>
          <option value="4.5">4.5+</option>
        </select>
      </div>

      <div>
        <label className="label">{t('findLawyer.availability')}</label>
        <select
          className="input"
          value={filters.available || ''}
          onChange={(e) => set('available', e.target.value)}
        >
          <option value="">{t('findLawyer.any')}</option>
          <option value="true">{t('findLawyer.available_now')}</option>
        </select>
      </div>

      <button
        onClick={() => onChange({})}
        className="btn btn-ghost btn-md w-full"
      >
        {t('findLawyer.clear')}
      </button>
    </aside>
  );
}
