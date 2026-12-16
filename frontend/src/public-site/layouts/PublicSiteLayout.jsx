import { Outlet } from 'react-router-dom';
import { Header } from './Header';
import { Footer } from './Footer';
import { PilotModeBanner } from '../../platform/layouts/components/PilotModeBanner';
import { usePaymentToggleState } from '../../hooks/usePaymentToggle';

export function PublicSiteLayout() {
  usePaymentToggleState();
  return (
    <div className="min-h-screen flex flex-col bg-ink-50">
      <PilotModeBanner variant="public" />
      <Header />
      <main className="public-site flex-1"><Outlet /></main>
      <Footer />
    </div>
  );
}
