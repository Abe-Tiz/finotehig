import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Search, Shield, MapPin, Languages, MessageCircle, FileText } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { Button } from '../../shared/components/ui/Button';

const ICONS = { search: Search, verified: Shield, nearby: MapPin,
                language: Languages, chat: MessageCircle, documents: FileText };

export default function ForCustomersPage() {
  const { t } = useTranslation();
  const keys = ['search','verified','nearby','language','chat','documents'];

  return (
    <>
      <SeoHead title={t('forCustomers.title')} description={t('forCustomers.subtitle')} />
      <section className="bg-gradient-warm text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <h1 className="text-3xl md:text-5xl font-bold text-white max-w-3xl leading-tight">{t('forCustomers.title')}</h1>
          <p className="mt-4 text-white/90 max-w-2xl">{t('forCustomers.subtitle')}</p>
          <div className="mt-8">
            <Link to="/find-lawyer"><Button size="lg" variant="secondary">{t('forCustomers.find')}</Button></Link>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {keys.map((k) => {
            const Icon = ICONS[k];
            return (
              <div key={k} className="card card-body">
                <div className="w-10 h-10 rounded-md bg-accent-50 flex items-center justify-center mb-3">
                  <Icon size={20} className="text-accent-700" />
                </div>
                <h3 className="font-semibold text-navy-900">{t(`forCustomers.features.${k}_title`)}</h3>
                <p className="text-sm text-ink-500 mt-1">{t(`forCustomers.features.${k}_text`)}</p>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}