import { useNavigate, Outlet, useLocation } from 'react-router-dom';
import { LayoutDashboard, List, Award } from 'lucide-react';

export default function LoyaltyPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const tabs = [
    { label: 'Dashboard', path: '/app/loyalty', icon: LayoutDashboard },
    { label: 'History', path: '/app/loyalty/history', icon: List },
    { label: 'Available Tiers', path: '/app/loyalty/tiers', icon: Award },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 flex gap-6 overflow-x-auto">
          {tabs.map((tab) => {
            const isActive = location.pathname === tab.path;
            return (
              <button
                key={tab.path}
                onClick={() => navigate(tab.path)}
                className={`flex items-center gap-2 py-4 px-1 border-b-2 text-sm font-bold transition-colors whitespace-nowrap ${
                  isActive 
                    ? 'border-brand-500 text-brand-700' 
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
                }`}
              >
                <tab.icon size={16} /> {tab.label}
              </button>
            );
          })}
        </div>
      </div>
      
      <div className="max-w-5xl mx-auto p-4 sm:p-6 lg:p-8">
        <Outlet />
      </div>
    </div>
  );
}