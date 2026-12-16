import { Calendar, MessageSquare, Bookmark, Briefcase } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../../shared/components/ui/Button';
import { useAuthStore } from '../../../../store/authStore';

export function LawyerProfileActions({ onBook, onConsult, onSave, onRequestService }) {
  const { t } = useTranslation();
  const user = useAuthStore(s => s.user);
  const isLawyer = user?.user_type === 'lawyer';

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-ink-200 p-5 space-y-3">
      <Button 
        className="w-full h-12 text-base font-semibold shadow-md" 
        onClick={onBook}
        disabled={isLawyer}
        title={isLawyer ? t('publicLawyer.actions_for_clients') : undefined}
      >
        <Calendar size={18} className="mr-2" /> {t('publicLawyer.book_appointment')}
      </Button>
      
      <Button 
        variant="ghost" 
        className="w-full h-11 justify-start border border-ink-200 bg-white hover:bg-ink-50 text-navy-900"
        onClick={onConsult}
        disabled={isLawyer}
        title={isLawyer ? t('publicLawyer.actions_for_clients') : undefined}
      >
        <MessageSquare size={18} className="mr-3 text-brand-700" /> {t('publicLawyer.request_consultation')}
      </Button>

      <Button 
        variant="ghost" 
        className="w-full h-11 justify-start border border-ink-200 bg-white hover:bg-ink-50 text-navy-900"
        onClick={onRequestService}
        disabled={isLawyer}
        title={isLawyer ? t('publicLawyer.actions_for_clients') : undefined}
      >
        <Briefcase size={18} className="mr-3 text-brand-700" /> {t('publicLawyer.view_services')}
      </Button>

      <Button 
        variant="ghost" 
        className="w-full h-11 justify-start text-ink-600 hover:text-navy-900 hover:bg-ink-50"
        onClick={onSave}
      >
        <Bookmark size={18} className="mr-3" /> {t('publicLawyer.save_profile')}
      </Button>
      {isLawyer && <p role="note" className="text-xs text-ink-500">{t('publicLawyer.actions_for_clients')}</p>}
    </div>
  );
}
