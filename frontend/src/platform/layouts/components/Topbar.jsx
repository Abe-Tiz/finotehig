// src/platform/layouts/components/Topbar.jsx
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Globe, LogOut, User as UserIcon, Menu, ChevronDown, Key } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';

import { useAuthStore } from '../../../store/authStore';
import { useUiStore } from '../../../store/uiStore';
import { useLogout } from '../../../hooks/queries/useAuthQuery';
import { disconnectSocket } from '../../../socket/socket';
import { NotificationsBell } from './NotificationsBell';


export function Topbar({ onToggleSidebar }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const clear = useAuthStore((s) => s.clear);
  const { language, setLanguage } = useUiStore();
  const logout = useLogout();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  /* ── Role-aware profile URL ── */
  const profileUrl =
    user?.user_type === 'lawyer'   ? '/app/profile/lawyer'   :
    user?.user_type === 'customer' ? '/app/profile/customer' :
    user?.user_type === 'admin'    ? '/app/admin/users/me'   :
    user?.user_type === 'support'  ? '/app/support/dashboard' :
                                     '/app/dashboard';

  // Close on outside click
  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('touchstart', onClick);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('touchstart', onClick);
    };
  }, [menuOpen]);

  // Close on ESC
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const switchLanguage = () => {
    const next = language === 'am' ? 'en' : 'am';
    setLanguage(next);
    localStorage.setItem('cfh-lang', next);
    i18n.changeLanguage(next);
  };

  const onLogout = async () => {
    try {
      await logout.mutateAsync();
    } catch {
      /* ignore — cleanup runs in finally */
    } finally {
      try { disconnectSocket(); } catch { /* socket may already be dead */ }
      clear();
      toast.success(t('appShell.signed_out', 'Signed out'));
      navigate('/login', { replace: true });
    }
  };

  return (
    <header className="bg-white border-b border-ink-200 sticky top-0 z-30 shrink-0">
      <div className="flex items-center justify-between h-14 px-3 sm:px-4 lg:px-6 gap-2">
        {/* Left — menu button + title */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            className="lg:hidden p-2 -ml-1 text-navy-900 rounded-md hover:bg-ink-100 active:bg-ink-200"
            onClick={onToggleSidebar}
            aria-label={t('appShell.open_menu', 'Open navigation menu')}
            title={t('appShell.open_menu', 'Open navigation menu')}
          >
            <Menu size={20} />
          </button>

          <span className="font-medium text-navy-900 truncate text-sm sm:text-base">
            {t('nav.dashboard')}
          </span>
        </div>

        {/* Right — actions */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <NotificationsBell />

          <button
            type="button"
            onClick={switchLanguage}
            className="flex items-center gap-1 text-sm text-ink-700 hover:text-brand-700 px-2 py-2 rounded-md hover:bg-ink-100"
            title={t('appShell.switch_language', 'Switch language')}
            aria-label={t('appShell.switch_language', 'Switch language')}
          >
            <Globe size={18} />
            <span className="hidden md:inline">
              {language === 'am' ? 'አማርኛ' : 'EN'}
            </span>
          </button>

          {/* User menu */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="flex items-center gap-2 px-1.5 sm:px-2 py-1 rounded-md hover:bg-ink-100 active:bg-ink-200"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
            >
              <div className="w-8 h-8 rounded-full bg-navy-900 text-white flex items-center justify-center text-xs font-semibold">
                {(user?.full_name || 'U').slice(0, 1).toUpperCase()}
              </div>
              <span className="text-sm text-navy-900 hidden sm:inline max-w-[120px] truncate">
                {user?.full_name || t('common.user', 'User')}
              </span>
              <ChevronDown
                size={14}
                className={`text-ink-500 hidden sm:inline transition-transform ${
                  menuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {menuOpen && (
              <div
                className="absolute right-0 mt-2 bg-white border border-ink-200 rounded-lg shadow-popover py-1 z-50
                           w-[calc(100vw-1.5rem)] max-w-[280px] sm:w-64"
                role="menu"
              >
                <div className="px-4 py-3 border-b border-ink-200">
                  <div className="text-sm font-medium text-navy-900 truncate">
                    {user?.full_name || t('common.user', 'User')}
                  </div>
                  <div className="text-xs text-ink-500 truncate">{user?.email}</div>
                  <div className="mt-1 flex items-center gap-2 flex-wrap">
                    <span className="chip chip-archived capitalize">
                      {user?.user_type || 'user'}
                    </span>
                    {user?.user_type === 'lawyer' && user?.kyc_status && (
                      <span
                        className={
                          user.kyc_status === 'approved'
                            ? 'chip chip-closed'
                            : user.kyc_status === 'pending'
                              ? 'chip chip-hold'
                              : user.kyc_status === 'rejected'
                                ? 'chip chip-danger'
                                : 'chip chip-archived'
                        }
                        title={`KYC: ${user.kyc_status}`}
                      >
                        KYC {user.kyc_status}
                      </span>
                    )}
                  </div>
                </div>

                <Link
                  to={profileUrl}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2 px-4 py-2.5 text-sm text-ink-700 hover:bg-ink-100"
                  role="menuitem"
                >
                  <UserIcon size={14} /> {t('appShell.profile', 'Profile')}
                </Link>

                <Link
                  to="/app/settings/password"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2 px-4 py-2.5 text-sm text-ink-700 hover:bg-ink-100"
                  role="menuitem"
                >
                  <Key size={14} /> {t('appShell.change_password', 'Change password')}
                </Link>

                <button
                  type="button"
                  onClick={onLogout}
                  disabled={logout.isPending}
                  className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-danger-600 hover:bg-danger-50 disabled:opacity-50 border-t border-ink-100"
                  role="menuitem"
                >
                  <LogOut size={14} />
                  {logout.isPending
                    ? t('appShell.logging_out', 'Signing out…')
                    : t('appShell.logout', 'Log out')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
