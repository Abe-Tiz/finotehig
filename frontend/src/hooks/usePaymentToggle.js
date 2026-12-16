import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  usePaymentToggle as usePaymentToggleStore,
} from '../store/paymentToggleStore';
import { api } from '../api/client';
import { unwrap } from '../api/types';
import { getSocket } from '../socket/socket';
import { SERVER_EVENTS } from '../socket/events';
import { useAuthStore } from '../store/authStore';

async function fetchToggle(isAuthed) {
  // Public metadata returns the full current toggle state, including the
  // wallet switch. The legacy settings endpoint below only returns the global
  // payment setting and would otherwise mask a wallet-specific OFF state.
  try {
    const res = await api.get('/public/payment-toggle');
    const data = unwrap(res);
    if (data) return { wallet_enabled: true, ...data };
  } catch { /* fall through */ }

  try {
    const res = await api.get('/settings/payment_toggle:global');
    const data = unwrap(res);
    if (data) {
      const globalEnabled = typeof data.value === 'boolean' ? data.value : Boolean(data.global);
      return {
        global: globalEnabled,
        consultation: true,
        appointment: true,
        case_service: true,
        pilot_mode: typeof data.pilot_mode === 'boolean' ? data.pilot_mode : !globalEnabled,
        wallet_enabled: true,
      };
    }
  } catch { /* fall through */ }

  try {
    const res = await api.get('/public/payment-toggle');
    const data = unwrap(res);
    if (data) return data;
  } catch { /* fall through */ }

  if (isAuthed) {
    try {
      const res = await api.get('/settings/system/toggle');
      const data = unwrap(res);
      if (data) return data;
    } catch { /* fall through */ }

    try {
      const res = await api.get('/admin/payment-toggle');
      const data = unwrap(res);
      if (data) return data;
    } catch { /* fall through */ }
  }

  return {
    global: false,
    consultation: true,
    appointment: true,
    case_service: true,
    pilot_mode: true,
    wallet_enabled: true,
  };
}

export function usePaymentToggleState() {
  const { setState } = usePaymentToggleStore();
  const token = useAuthStore((s) => s.accessToken);

  const q = useQuery({
    queryKey: ['payment-toggle', Boolean(token)],
    queryFn: () => fetchToggle(Boolean(token)),
    staleTime: 5 * 60_000,
    retry: false,
  });

  useEffect(() => {
    if (q.data) setState(q.data);
  }, [q.data, setState]);

  useEffect(() => {
    if (!token) return;
    const s = getSocket();
    if (!s) return;

    const onChanged = (d) => {
      setState({
        ...(d.scope === 'global' ? { global: d.enabled, pilot_mode: !d.enabled } : {}),
        ...(d.scope === 'wallet' ? { wallet_enabled: d.enabled } : {}),
        ...(d.scope && d.scope !== 'global' && d.scope !== 'wallet' ? { [d.scope]: d.enabled } : {}),
      });
    };
    s.on(SERVER_EVENTS.TOGGLE_CHANGED, onChanged);
    return () => s.off(SERVER_EVENTS.TOGGLE_CHANGED, onChanged);
  }, [token, setState]);

  return usePaymentToggleStore();
}

// ★ Backwards-compatible alias — pages import { usePaymentToggle }
export const usePaymentToggle = usePaymentToggleState;
