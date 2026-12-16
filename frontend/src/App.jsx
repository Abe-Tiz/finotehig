import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

import { AppRoutes } from './routes';
import { useAuthStore } from './store/authStore';
import { useUiStore } from './store/uiStore';
import { useSocketLifecycle } from './hooks/useSocket';
import { usePaymentToggleState } from './hooks/usePaymentToggle';
import { ErrorBoundary } from './shared/components/feedback/ErrorBoundary';
import { GlobalTooltipLayer } from './shared/components/ui/GlobalTooltipLayer';
import './lib/i18n';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000, refetchOnWindowFocus: false } },
});

function InnerApp() {
  const token = useAuthStore((s) => s.accessToken);
  const { language, theme } = useUiStore();
  const { i18n } = useTranslation();

  useSocketLifecycle();
  usePaymentToggleState();

  useEffect(() => {
    if (language && i18n.language !== language) i18n.changeLanguage(language);
    localStorage.setItem('cfh-lang', language || 'en');
    document.documentElement.lang = language || 'en';
  }, [language, i18n]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  return (
    <ErrorBoundary>
      <AppRoutes />
      <GlobalTooltipLayer />
      <Toaster position="top-right" toastOptions={{ duration: 4000 }} />
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <InnerApp />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
