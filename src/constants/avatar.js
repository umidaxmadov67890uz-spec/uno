import { AVATAR_COLOR_IDS, fallbackAvatarColor } from '@shared/avatar.js';

export { AVATAR_COLOR_IDS, fallbackAvatarColor };

/** 12 ta avatar rangi: gradient (from -> to) va asosiy (solid) rang. */
export const AVATAR_COLORS = {
  violet: { label: 'Violet', from: '#a78bfa', to: '#6d28d9', solid: '#8b5cf6' },
  blue: { label: "Ko'k", from: '#60a5fa', to: '#1d4ed8', solid: '#3b82f6' },
  emerald: { label: 'Emerald', from: '#34d399', to: '#047857', solid: '#10b981' },
  orange: { label: 'Orange', from: '#fdba74', to: '#ea580c', solid: '#fb923c' },
  pink: { label: 'Pink', from: '#f9a8d4', to: '#db2777', solid: '#f472b6' },
  cyan: { label: 'Cyan', from: '#67e8f9', to: '#0e7490', solid: '#22d3ee' },
  rose: { label: 'Rose', from: '#fda4af', to: '#be123c', solid: '#fb7185' },
  indigo: { label: 'Indigo', from: '#a5b4fc', to: '#3730a3', solid: '#6366f1' },
  teal: { label: 'Teal', from: '#5eead4', to: '#0f766e', solid: '#14b8a6' },
  amber: { label: 'Amber', from: '#fde68a', to: '#b45309', solid: '#f59e0b' },
  purple: { label: 'Purple', from: '#d8b4fe', to: '#7e22ce', solid: '#a855f7' },
  green: { label: 'Green', from: '#86efac', to: '#15803d', solid: '#22c55e' },
};

/** Profil/o'yinchi ob'ektidan rang identifikatori (eski profillar uchun uid ga bog'liq barqaror zaxira). */
export const avatarColorOf = (p) => (p && AVATAR_COLORS[p.avatarColor] ? p.avatarColor : fallbackAvatarColor(p?.uid || ''));
export const avatarSolid = (p) => AVATAR_COLORS[avatarColorOf(p)].solid;
