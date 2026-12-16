import { useState, useEffect } from 'react';
import { Send, CheckCircle2, ExternalLink, Bell, Mail } from 'lucide-react';
import { useAuthStore } from '../../../store/authStore';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../../api/client';
import { Button } from '../../../shared/components/ui/Button';
import toast from 'react-hot-toast';

export default function NotificationSettings() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser); // Ensure you have a setter in Zustand
  
  const [isLinking, setIsLinking] = useState(false);

  // ★ Fetch fresh user data from the backend
  const { data: freshUser } = useQuery({
    queryKey: ['current-user'],
    queryFn: async () => {
      const res = await api.get('/users/me');
      return res.data.data;
    },
  });

  // Sync fresh user data into Zustand store
  useEffect(() => {
    if (freshUser && setUser) {
      setUser(freshUser);
    }
  }, [freshUser, setUser]);

  const currentUser = freshUser || user;
  const isConnected = !!currentUser?.telegram_chat_id;

  const handleConnect = async () => {
    setIsLinking(true);
    try {
      const res = await api.post('/telegram/link');
      const link = res.data.data.telegram_link;
      
      window.open(link, '_blank');
      toast.success('Please press "Start" in the Telegram app.');
      
      // ★ Auto-reload after 5 seconds to check if they linked it
      setTimeout(async () => {
        try {
          const check = await api.get('/users/me');
          if (check.data.data.telegram_chat_id) {
            // Update the store and reload the component
            setUser(check.data.data); 
            window.location.reload(); 
          }
        } catch(e) {}
      }, 5000);
      
    } catch (err) {
      toast.error('Failed to generate Telegram link.');
    } finally {
      setIsLinking(false);
    }
  };

  return (
    <div className="bg-slate-50 min-h-screen -m-4 sm:-m-6 p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1000px] mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 rounded-2xl bg-indigo-100 flex items-center justify-center">
          <Bell size={24} className="text-indigo-700" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Notification Settings</h1>
          <p className="text-sm text-slate-500 font-medium">Manage how you receive updates, reminders, and alerts.</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.05)] p-6 space-y-6">
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border border-slate-100 rounded-xl bg-slate-50 gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                <Mail size={20} />
              </div>
              <div>
                <div className="font-bold text-slate-900">Email Notifications</div>
                <div className="text-sm text-slate-500">{currentUser?.email}</div>
              </div>
            </div>
            <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-full flex items-center gap-1 self-start sm:self-auto border border-emerald-100">
              <CheckCircle2 size={14} /> Active
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border border-slate-100 rounded-xl gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-sky-100 flex items-center justify-center text-sky-600 shrink-0">
                <Send size={20} />
              </div>
              <div>
                <div className="font-bold text-slate-900">Telegram Alerts</div>
                <div className="text-sm text-slate-500">Receive instant messages directly to your phone.</div>
              </div>
            </div>
            
            {isConnected ? (
              <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-full flex items-center gap-1 self-start sm:self-auto border border-emerald-100">
                <CheckCircle2 size={14} /> Connected
              </span>
            ) : (
              <Button 
                onClick={handleConnect} 
                disabled={isLinking}
                className="bg-sky-500 hover:bg-sky-600 text-white self-start sm:self-auto shadow-sm"
              >
                {isLinking ? 'Linking...' : 'Connect Telegram'} <ExternalLink size={14} className="ml-1.5" />
              </Button>
            )}
          </div>
        </div>

        <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-sm text-blue-800">
          <strong>Note:</strong> Essential security and account updates will always be sent via email.
        </div>
      </div>
    </div>
  );
}