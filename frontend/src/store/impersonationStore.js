import { create } from 'zustand';

export const useImpersonationStore = create((set) => ({
  target: null,
  setTarget: (target) => set({ target }),
  stopImpersonating: () => set({ target: null }),
}));