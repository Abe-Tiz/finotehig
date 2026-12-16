import { Shield, Star, MapPin, Languages, Lock, CreditCard } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const ICONS = { verified: Shield, reviews: Star, nearby: MapPin,
                language: Languages, privacy: Lock, payments: CreditCard };

export function WhyChooseGrid() {
  const { t } = useTranslation();
  const keys = ['verified','reviews','nearby','language','privacy','payments'];
  return (
    <section className="py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-2xl md:text-3xl font-bold text-navy-900 text-center">{t('home.why_title')}</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {keys.map((k) => {
            const Icon = ICONS[k];
            return (
              <div key={k} className="card card-body">
                <div className="w-10 h-10 rounded-md bg-brand-50 flex items-center justify-center mb-4">
                  <Icon size={20} className="text-brand-700" />
                </div>
                <h3 className="font-semibold text-navy-900">{t(`home.why.${k}_title`)}</h3>
                <p className="text-sm text-ink-500 mt-1 leading-relaxed">{t(`home.why.${k}_text`)}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}