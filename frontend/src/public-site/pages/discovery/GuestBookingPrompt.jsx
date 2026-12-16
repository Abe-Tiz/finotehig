import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LogIn, UserPlus, Lock } from 'lucide-react';
import { Modal } from '../../../shared/components/ui/Modal';
import { Button } from '../../../shared/components/ui/Button';

export function GuestBookingPrompt({ open, onClose, nextPath }) {
  const { t } = useTranslation();
  
  // Safely encode the destination path (defaults to dashboard if missing)
  const destination = encodeURIComponent(nextPath || '/app/dashboard');
  
  const loginTo = `/login?next=${destination}`;
  const registerTo = `/register?next=${destination}`;

  return (
    <Modal open={open} onClose={onClose} title={t('findLawyer.book_login_prompt_title')}>
      <div className="text-center space-y-4 py-2">
        <div className="w-12 h-12 bg-brand-50 text-brand-700 rounded-full flex items-center justify-center mx-auto">
          <Lock size={24} />
        </div>
        
        <p className="text-sm text-ink-600">
          {t('findLawyer.book_login_prompt_text')}
        </p>
      </div>

      <div className="mt-6 flex flex-col gap-2">
        <Link to={loginTo} onClick={onClose}>
          <Button className="w-full">
            <LogIn size={16} className="mr-2" /> 
            {t('auth.login_button')}
          </Button>
        </Link>
        
        <Link to={registerTo} onClick={onClose}>
          <Button variant="ghost" className="w-full">
            <UserPlus size={16} className="mr-2" /> 
            {t('auth.create_account')}
          </Button>
        </Link>
      </div>

      <div className="mt-4 flex justify-center">
        <button 
          type="button" 
          onClick={onClose} 
          className="text-xs text-ink-500 hover:text-ink-700 underline"
        >
          {t('common.cancel')}
        </button>
      </div>
    </Modal>
  );
}
