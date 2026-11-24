import { create } from 'zustand';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../services/firebase/firebase';
import { paletteFromColor, isHex, THEME_KEYS, onColor } from '../utils/color';

const LS = 'uno-theme-v2';
const DEFAULT_BASE = '#8b5cf6';
const MODES = ['light', 'dark', 'system'];

const read = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch { return {}; } };
const write = (v) => { try { localStorage.setItem(LS, JSON.stringify(v)); } catch { /* ignore */ } };
const sysDark = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches;
const resolve = (mode) => (mode === 'system' ? (sysDark() ? 'dark' : 'light') : mode);

const cleanCustom = (c) => {
  if (!c || typeof c !== 'object') return null;
  const out = {};
  for (const k of THEME_KEYS) if (isHex(c[k])) out[k] = c[k];
  return Object.keys(out).length ? out : null;
};

/** Tokenlarni <html> ga yozadi: butun interfeys shu CSS o'zgaruvchilaridan foydalanadi. */
export function applyTheme({ mode, custom, base }) {
  const dark = resolve(mode) === 'dark';
  const pal = { ...paletteFromColor(base, dark), ...(custom || {}) };
  const root = document.documentElement;
  root.classList.toggle('dark', dark);
  root.style.colorScheme = dark ? 'dark' : 'light';
  const map = { primary: '--c-primary', secondary: '--c-secondary', accent: '--c-accent', button: '--c-button', buttonHover: '--c-button-hover', border: '--c-border', text: '--c-text', shadow: '--c-shadow' };
  for (const k of THEME_KEYS) root.style.setProperty(map[k], pal[k]);
  root.style.setProperty('--c-on-button', onColor(pal.button));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#0a0912' : '#f4f2fb');
  return pal;
}

let saveTimer = null;
let lastLocal = 0;
const stored = read();

export const useTheme = create((set, get) => ({
  mode: MODES.includes(stored.mode) ? stored.mode : 'dark',
  custom: cleanCustom(stored.custom),
  base: isHex(stored.base) ? stored.base : DEFAULT_BASE, // avatar rangidan olingan asosiy rang
  favoriteCards: Array.isArray(stored.favoriteCards) ? stored.favoriteCards : [],
  uid: null,
  palette: null,

  _commit(patch, { save = true } = {}) {
    set(patch);
    const s = get();
    const pal = applyTheme(s);
    set({ palette: pal });
    write({ mode: s.mode, custom: s.custom, base: s.base, favoriteCards: s.favoriteCards });
    if (save && s.uid) {
      lastLocal = Date.now();
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        const { mode, custom, favoriteCards, uid } = get();
        updateDoc(doc(db, 'users', uid), { settings: { themeMode: mode, customTheme: custom, favoriteCards } }).catch(() => {});
      }, 700);
    }
  },

  init() {
    get()._commit({}, { save: false });
    if (typeof matchMedia !== 'undefined') matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => get().mode === 'system' && get()._commit({}, { save: false }));
  },
  /** Profil o'qilganda: avatar rangi (asos) va profilda saqlangan sozlamalar qo'llanadi (boshqa qurilmada ham bir xil). */
  hydrate(uid, baseHex, settings) {
    const patch = { uid, base: isHex(baseHex) ? baseHex : DEFAULT_BASE };
    if (settings && Date.now() - lastLocal > 3000) { // yangi lokal o'zgarishni eski snapshot bosib ketmasin
      if (MODES.includes(settings.themeMode)) patch.mode = settings.themeMode;
      patch.custom = cleanCustom(settings.customTheme);
      if (Array.isArray(settings.favoriteCards)) patch.favoriteCards = settings.favoriteCards;
    }
    get()._commit(patch, { save: false });
  },
  setMode: (mode) => MODES.includes(mode) && get()._commit({ mode }),
  // Faqat foydalanuvchi o'zgartirgan kalitlar saqlanadi; qolganlari avatar rangidan avtomatik hosil bo'ladi (Light/Dark ga moslashadi)
  setColor: (key, hex) => isHex(hex) && THEME_KEYS.includes(key) && get()._commit({ custom: { ...(get().custom || {}), [key]: hex } }),
  resetCustom: () => get()._commit({ custom: null }),
  setFavoriteCards: (favoriteCards) => get()._commit({ favoriteCards }),
  toggleMode() { get().setMode(resolve(get().mode) === 'dark' ? 'light' : 'dark'); },
  reset() { get()._commit({ uid: null }, { save: false }); },
}));
