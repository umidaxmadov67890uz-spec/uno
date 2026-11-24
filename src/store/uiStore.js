import { create } from 'zustand';

let id = 0;

/** Toast xabarlari. (Tema endi themeStore.js da.) */
export const useUi = create((set) => ({
  toasts: [],
  toast: (message, type = 'info') => {
    const t = { id: ++id, message, type };
    set((s) => ({ toasts: [...s.toasts.slice(-3), t] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== t.id) })), 4200);
  },
}));
export const toast = {
  error: (m) => useUi.getState().toast(m, 'error'),
  success: (m) => useUi.getState().toast(m, 'success'),
  info: (m) => useUi.getState().toast(m, 'info'),
};
