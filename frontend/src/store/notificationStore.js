import { create } from 'zustand';

export const useNotificationStore = create((set) => ({
  unread: 0,
  latest: [],

  setUnread: (n) => set({ unread: n }),
  incrementUnread: () => set((s) => ({ unread: s.unread + 1 })),
  pushLatest: (n) =>
    set((s) => ({ latest: [n, ...s.latest].slice(0, 20) })),
  clear: () => set({ unread: 0, latest: [] }),
}));