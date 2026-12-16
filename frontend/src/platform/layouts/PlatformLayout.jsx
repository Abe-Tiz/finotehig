import { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { PilotModeBanner } from './components/PilotModeBanner';
import { ImpersonationBanner } from './components/ImpersonationBanner';
import { useSocketSubscription } from '../../hooks/useNotificationsListener';
import { useFreshPermissions } from '../../hooks/useFreshPermissions';
import { useAuthStore } from '../../store/authStore';
import { disconnectSocket } from '../../socket/socket';

export function PlatformLayout() {
  useSocketSubscription();
  useFreshPermissions();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const accessToken = useAuthStore((s) => s.accessToken);
  const clear = useAuthStore((s) => s.clear);

  /* ── 1. Boot check ─────────────────────────────────────── */
  useEffect(() => {
    const { validateSession } = useAuthStore.getState();
    if (!validateSession()) {
      try { disconnectSocket(); } catch { /* ignore */ }
      try {
        sessionStorage.setItem(
          'cfh-logout-reason',
          'Your session expired. Please sign in again.'
        );
      } catch { /* private mode */ }
      navigate('/login?expired=1', { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── 2. Idle expiry ────────────────────────────────────── */
  useEffect(() => {
    if (!accessToken) return;

    const { msUntilExpiry } = useAuthStore.getState();
    const msLeft = msUntilExpiry();
    if (msLeft <= 0) return;

    const MAX_DELAY = 2_147_483_647;
    const delay = Math.min(msLeft, MAX_DELAY);

    const timer = setTimeout(() => {
      const { msUntilExpiry: check, isAuthenticated } = useAuthStore.getState();
      if (!isAuthenticated() || check() > 0) return;

      try { disconnectSocket(); } catch { /* ignore */ }
      clear();
      try {
        sessionStorage.setItem(
          'cfh-logout-reason',
          'Your session expired. Please sign in again.'
        );
      } catch { /* private mode */ }
      navigate('/login?expired=1', { replace: true });
    }, delay);

    return () => clearTimeout(timer);
  }, [accessToken, clear, navigate]);

  /* ── 3. 5-min warning ─────────────────────────────────── */
  useEffect(() => {
    if (!accessToken) return;

    const { msUntilExpiry } = useAuthStore.getState();
    const msToWarn = msUntilExpiry() - 5 * 60_000;
    if (msToWarn <= 0) return;

    const timer = setTimeout(() => {
      toast('Your session ends in 5 minutes.', { icon: '⏳', duration: 8000 });
    }, msToWarn);

    return () => clearTimeout(timer);
  }, [accessToken]);

  /* ── 4. Sidebar behaviour ──────────────────────────────── */
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    if (sidebarOpen) setSidebarOpen(false);
  }

  useEffect(() => {
    if (!sidebarOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [sidebarOpen]);

  return (
    <div className="min-h-screen bg-ink-50 flex flex-col">
      <PilotModeBanner variant="platform" />
      <ImpersonationBanner />

      <div className="flex-1 flex min-w-0">
        {/* Desktop sidebar */}
        <Sidebar />

        {/* Mobile drawer */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
            <div
              className="absolute inset-0 bg-navy-900/50 backdrop-blur-sm"
              onClick={() => setSidebarOpen(false)}
            />
            <div className="absolute left-0 top-0 h-full w-72 max-w-[85vw] bg-navy-900 shadow-modal">
              <Sidebar variant="mobile" onNavigate={() => setSidebarOpen(false)} />
            </div>
          </div>
        )}

        <div className="flex-1 min-w-0 flex flex-col">
          <Topbar onToggleSidebar={() => setSidebarOpen((v) => !v)} />
          <main className="flex-1 p-3 sm:p-4 lg:p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}