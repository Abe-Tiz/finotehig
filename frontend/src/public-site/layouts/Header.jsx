import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X, Globe, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../store/authStore';
import { useUiStore } from '../../store/uiStore';
import { Button } from '../../shared/components/ui/Button';
import { usePublicConfig } from '../../hooks/queries/usePublicQuery';

const NAV = [
  { to: '/', labelKey: 'nav.home', end: true },
  { to: '/find-lawyer', labelKey: 'nav.findLawyer' },
  { to: '/services', labelKey: 'nav.services' },
  { to: '/how-it-works', labelKey: 'nav.howItWorks' },
  { to: '/for-lawyers', labelKey: 'nav.forLawyers' },
  {
    labelKey: 'nav.learn',
    children: [
      { to: '/learn',        labelKey: 'nav.learn' },
      { to: '/events',       labelKey: 'nav.events' },
      // ✅ FIXED: Separated Media and Podcasts
      { to: '/media',        labelKey: 'nav.media' }, 
      { to: '/podcasts',     labelKey: 'nav.podcasts' }, 
      { to: '/courses',      labelKey: 'nav.courses' },
    ],
  },
  { to: '/about',   labelKey: 'nav.about' },
  { to: '/contact', labelKey: 'nav.contact' },
];

export function Header() {
  const [open, setOpen] = useState(false);
  const [learnOpen, setLearnOpen] = useState(false);
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const { language, setLanguage } = useUiStore();
  const { data: publicConfig } = usePublicConfig();
  const supportedLanguages = Array.isArray(publicConfig?.supported_languages) && publicConfig.supported_languages.length
    ? publicConfig.supported_languages
    : ['en', 'am'];

  useEffect(() => {
    const defaultLanguage = publicConfig?.default_language;
    if (!localStorage.getItem('cfh-lang') && supportedLanguages.includes(defaultLanguage) && language !== defaultLanguage) {
      setLanguage(defaultLanguage);
      i18n.changeLanguage(defaultLanguage);
    }
  }, [publicConfig?.default_language, supportedLanguages, language, setLanguage, i18n]);

  const switchLanguage = () => {
    if (supportedLanguages.length < 2) return;
    const currentIndex = supportedLanguages.indexOf(language);
    const next = supportedLanguages[(currentIndex + 1 + supportedLanguages.length) % supportedLanguages.length];
    setLanguage(next);
    localStorage.setItem('cfh-lang', next);
    i18n.changeLanguage(next);
  };

  return (
    <header className="bg-white border-b border-ink-200 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded bg-navy-900 flex items-center justify-center">
              <span className="text-brand-700 font-bold">C</span>
            </div>
            <span className="font-semibold text-navy-900 hidden sm:inline">{publicConfig?.app_name || t('app.name')}</span>
          </Link>

          <nav className="hidden lg:flex items-center gap-6">
            {NAV.map((item) =>
              item.children ? (
                <div key={item.labelKey} className="relative"
                     onMouseEnter={() => setLearnOpen(true)}
                     onMouseLeave={() => setLearnOpen(false)}>
                  <button type="button" aria-expanded={learnOpen} aria-controls="public-learn-menu" onClick={() => setLearnOpen((value) => !value)} className="flex items-center gap-1 text-sm text-ink-700 hover:text-brand-700">
                    {t(item.labelKey)} <ChevronDown size={14} aria-hidden="true" />
                  </button>
                  {learnOpen && (
                    <div id="public-learn-menu" className="absolute top-full left-0 mt-1 bg-white border border-ink-200 rounded-md shadow-popover py-2 min-w-[180px]">
                      {item.children.map((c) => (
                        <NavLink key={c.to} to={c.to}
                          className="block px-4 py-2 text-sm text-ink-700 hover:bg-ink-100 hover:text-brand-700">
                          {t(c.labelKey)}
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <NavLink key={item.to} to={item.to} end={item.end}
                  className={({ isActive }) =>
                    `text-sm transition-colors ${isActive ? 'text-brand-700 font-medium' : 'text-ink-700 hover:text-brand-700'}`}>
                  {t(item.labelKey)}
                </NavLink>
              )
            )}
          </nav>

          <div className="hidden lg:flex items-center gap-3">
            {supportedLanguages.length > 1 && <button type="button" onClick={switchLanguage} aria-label={t('common.switch_language')}
              className="flex items-center gap-1 text-sm text-ink-700 hover:text-brand-700">
              <Globe size={16} aria-hidden="true" /> {language === 'am' ? t('auth.language_amharic') : t('auth.language_english')}
            </button>}
            {accessToken ? (
              <Button size="sm" onClick={() => navigate('/app/dashboard')}>
                {user?.full_name?.split(' ')[0] || t('nav.dashboard')}
              </Button>
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={() => navigate('/login')}>{t('nav.login')}</Button>
                <Button size="sm" onClick={() => navigate('/register')}>{t('nav.signup')}</Button>
              </>
            )}
          </div>

          <button type="button" className="lg:hidden p-2 text-navy-900" onClick={() => setOpen(!open)} aria-label={t('common.menu')} aria-expanded={open} aria-controls="public-mobile-menu">
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {open && (
        <div id="public-mobile-menu" className="lg:hidden border-t border-ink-200 bg-white px-4 py-3 space-y-2">
          {NAV.flatMap((item) => (item.children ? item.children : [item])).map((item) => (
            <NavLink key={item.to} to={item.to} onClick={() => setOpen(false)}
              className="block text-sm text-ink-700 hover:text-brand-700 py-2">
              {t(item.labelKey)}
            </NavLink>
          ))}
          <div className="pt-2 border-t border-ink-200 flex flex-col gap-2">
            {supportedLanguages.length > 1 && <button type="button" onClick={switchLanguage} aria-label={t('common.switch_language')} className="text-left text-sm text-ink-700 py-2">
              <Globe size={14} className="inline mr-1" aria-hidden="true" /> {language === 'am' ? t('auth.language_amharic') : t('auth.language_english')}
            </button>}
            {accessToken ? (
              <Button size="sm" onClick={() => { setOpen(false); navigate('/app/dashboard'); }}>
                {t('nav.dashboard')}
              </Button>
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={() => { setOpen(false); navigate('/login'); }}>{t('nav.login')}</Button>
                <Button size="sm" onClick={() => { setOpen(false); navigate('/register'); }}>{t('nav.signup')}</Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}



// import { useState } from 'react';
// import { Link, NavLink, useNavigate } from 'react-router-dom';
// import { Menu, X, Globe, ChevronDown } from 'lucide-react';
// import { useTranslation } from 'react-i18next';
// import { useAuthStore } from '../../store/authStore';
// import { useUiStore } from '../../store/uiStore';
// import { Button } from '../../shared/components/ui/Button';

// const NAV = [
//   { to: '/', labelKey: 'nav.home', end: true },
//   { to: '/find-lawyer', labelKey: 'nav.findLawyer' },
//   { to: '/services', labelKey: 'nav.services' },
//   { to: '/how-it-works', labelKey: 'nav.howItWorks' },
//   { to: '/for-lawyers', labelKey: 'nav.forLawyers' },
//   {
//     labelKey: 'nav.learn',
//     children: [
//       { to: '/learn',        labelKey: 'nav.learn' },
//       // { to: '/learn/guides', labelKey: 'nav.guides' },
//       { to: '/events',       labelKey: 'nav.events' },
//       { to: '/media',        labelKey: 'nav.podcasts' },
//       { to: '/courses',      labelKey: 'nav.courses' },
//     ],
//   },
//   { to: '/about',   labelKey: 'nav.about' },
//   { to: '/contact', labelKey: 'nav.contact' },
// ];

// export function Header() {
//   const [open, setOpen] = useState(false);
//   const [learnOpen, setLearnOpen] = useState(false);
//   const { t, i18n } = useTranslation();
//   const navigate = useNavigate();
//   const accessToken = useAuthStore((s) => s.accessToken);
//   const user = useAuthStore((s) => s.user);
//   const { language, setLanguage } = useUiStore();

//   const switchLanguage = () => {
//     const next = language === 'am' ? 'en' : 'am';
//     setLanguage(next);
//     localStorage.setItem('cfh-lang', next);
//     i18n.changeLanguage(next);
//   };

//   return (
//     <header className="bg-white border-b border-ink-200 sticky top-0 z-40">
//       <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
//         <div className="flex items-center justify-between h-16">
//           <Link to="/" className="flex items-center gap-2">
//             <div className="w-8 h-8 rounded bg-navy-900 flex items-center justify-center">
//               <span className="text-brand-700 font-bold">C</span>
//             </div>
//             <span className="font-semibold text-navy-900 hidden sm:inline">{t('app.name')}</span>
//           </Link>

//           <nav className="hidden lg:flex items-center gap-6">
//             {NAV.map((item) =>
//               item.children ? (
//                 <div key={item.labelKey} className="relative"
//                      onMouseEnter={() => setLearnOpen(true)}
//                      onMouseLeave={() => setLearnOpen(false)}>
//                   <button className="flex items-center gap-1 text-sm text-ink-700 hover:text-brand-700">
//                     {t(item.labelKey)} <ChevronDown size={14} />
//                   </button>
//                   {learnOpen && (
//                     <div className="absolute top-full left-0 mt-1 bg-white border border-ink-200 rounded-md shadow-popover py-2 min-w-[180px]">
//                       {item.children.map((c) => (
//                         <NavLink key={c.to} to={c.to}
//                           className="block px-4 py-2 text-sm text-ink-700 hover:bg-ink-100 hover:text-brand-700">
//                           {t(c.labelKey)}
//                         </NavLink>
//                       ))}
//                     </div>
//                   )}
//                 </div>
//               ) : (
//                 <NavLink key={item.to} to={item.to} end={item.end}
//                   className={({ isActive }) =>
//                     `text-sm transition-colors ${isActive ? 'text-brand-700 font-medium' : 'text-ink-700 hover:text-brand-700'}`}>
//                   {t(item.labelKey)}
//                 </NavLink>
//               )
//             )}
//           </nav>

//           <div className="hidden lg:flex items-center gap-3">
//             <button onClick={switchLanguage}
//               className="flex items-center gap-1 text-sm text-ink-700 hover:text-brand-700">
//               <Globe size={16} /> {language === 'am' ? 'አማርኛ' : 'English'}
//             </button>
//             {accessToken ? (
//               <Button size="sm" onClick={() => navigate('/app/dashboard')}>
//                 {user?.full_name?.split(' ')[0] || t('nav.dashboard')}
//               </Button>
//             ) : (
//               <>
//                 <Button variant="ghost" size="sm" onClick={() => navigate('/login')}>{t('nav.login')}</Button>
//                 <Button size="sm" onClick={() => navigate('/register')}>{t('nav.signup')}</Button>
//               </>
//             )}
//           </div>

//           <button className="lg:hidden p-2 text-navy-900" onClick={() => setOpen(!open)} aria-label="Menu">
//             {open ? <X size={22} /> : <Menu size={22} />}
//           </button>
//         </div>
//       </div>

//       {open && (
//         <div className="lg:hidden border-t border-ink-200 bg-white px-4 py-3 space-y-2">
//           {NAV.flatMap((item) => (item.children ? item.children : [item])).map((item) => (
//             <NavLink key={item.to} to={item.to} onClick={() => setOpen(false)}
//               className="block text-sm text-ink-700 hover:text-brand-700 py-2">
//               {t(item.labelKey)}
//             </NavLink>
//           ))}
//           <div className="pt-2 border-t border-ink-200 flex flex-col gap-2">
//             <button onClick={switchLanguage} className="text-left text-sm text-ink-700 py-2">
//               <Globe size={14} className="inline mr-1" /> {language === 'am' ? 'አማርኛ' : 'English'}
//             </button>
//             {accessToken ? (
//               <Button size="sm" onClick={() => { setOpen(false); navigate('/app/dashboard'); }}>
//                 {t('nav.dashboard')}
//               </Button>
//             ) : (
//               <>
//                 <Button variant="ghost" size="sm" onClick={() => { setOpen(false); navigate('/login'); }}>{t('nav.login')}</Button>
//                 <Button size="sm" onClick={() => { setOpen(false); navigate('/register'); }}>{t('nav.signup')}</Button>
//               </>
//             )}
//           </div>
//         </div>
//       )}
//     </header>
//   );
// }
