// Server va frontend uchun umumiy: avatar rang identifikatorlari.
export const AVATAR_COLOR_IDS = ['violet', 'blue', 'emerald', 'orange', 'pink', 'cyan', 'rose', 'indigo', 'teal', 'amber', 'purple', 'green'];

/** uid dan barqaror (har safar bir xil) rang tanlaydi. Eski profillar uchun zaxira. */
export function fallbackAvatarColor(uid = '') {
  let h = 0;
  for (let i = 0; i < uid.length; i++) h = (h * 31 + uid.charCodeAt(i)) >>> 0;
  return AVATAR_COLOR_IDS[h % AVATAR_COLOR_IDS.length];
}
export const randomAvatarColor = (rng = Math.random) => AVATAR_COLOR_IDS[Math.floor(rng() * AVATAR_COLOR_IDS.length)];
