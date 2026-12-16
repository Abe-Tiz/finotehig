// src/shared/components/ui/LanguageSwitcher.jsx
import { Globe } from 'lucide-react';
import { useUiStore } from '../../../store/uiStore';
import { useTranslation } from 'react-i18next';

export function LanguageSwitcher({ className = '' }) {
  const { language, setLanguage } = useUiStore();
  const { i18n } = useTranslation();

  const toggle = () => {
    const next = language === 'am' ? 'en' : 'am';
    setLanguage(next);
    localStorage.setItem('cfh-lang', next);
    i18n.changeLanguage(next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className={`inline-flex items-center gap-1 text-sm text-ink-700 hover:text-brand-700 px-2 py-2 rounded-md hover:bg-ink-100 ${className}`}
      title={i18n.t('appShell.switch_language', 'Switch language')}
      aria-label={i18n.t('appShell.switch_language', 'Switch language')}
    >
      <Globe size={18} />
      <span className="hidden md:inline">{language === 'am' ? 'አማርኛ' : 'EN'}</span>
    </button>
  );
}

export default LanguageSwitcher;
