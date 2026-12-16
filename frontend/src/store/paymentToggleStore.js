import { create } from 'zustand';

const initial = {
  global: false,
  consultation: false,
  appointment: false,
  case_service: false,
  pilot_mode: false,
  wallet_enabled: true,
};

export const usePaymentToggle = create((set) => ({
  ...initial,
  setState: (s) => set((prev) => ({ ...prev, ...s })),
  reset: () => set(initial),
}));
