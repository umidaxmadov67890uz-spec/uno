// Qo'lga yangi tushgan kartalar animatsiyasi uchun sof (React'siz) yordamchilar. Hand.jsx va testlar ishlatadi.

/**
 * Qo'lga YANGI kelgan kartalarni aniqlaydi.
 * @param {Set<number>|null} known  oldingi renderda qo'lda bo'lgan karta id'lari.
 *   null = qo'l hali hech qachon to'lmagan (o'yin boshi / sahifa yuklanishi): bu "tarqatish" bo'lib, yangi kelish hisoblanmaydi.
 * @param {{ id: number }[]} cards joriy qo'l
 * @returns {Map<number, number>} yangi karta id -> kelish tartibi (0, 1, 2 ...)
 */
export function findArrivals(known, cards) {
  const out = new Map();
  if (known === null) return out;
  for (const c of cards) if (!known.has(c.id)) out.set(c.id, out.size);
  return out;
}

/** Keyingi renderda "ma'lum" kartalar: bo'sh qo'l hali tarqatish kutilayotganini bildiradi (null saqlanadi). */
export function nextKnown(known, cards) {
  return cards.length ? new Set(cards.map((c) => c.id)) : known;
}

/**
 * Yangi karta uchishni qayerdan boshlashi kerakligi (o'z joyiga nisbatan siljish).
 * @param origin  karta kelib chiqadigan nuqta, ekran koordinatalarida: { x, y, w? } (w — o'sha joydagi karta kengligi)
 * @param box     Hand konteynerining ekrandagi to'rtburchagi: { left, bottom, width }
 * @param cw      qo'ldagi karta kengligi; lift — qo'l pastki chekkasidan (bottom) farqi uchun Hand'dagi qiymat
 */
export function arrivalStart({ origin, box, cw, lift }) {
  const cx = box.left + box.width / 2; // karta asosiy joylashuvining markazi (left: 50%)
  const cy = box.bottom - (lift + 6) - (cw * 1.5) / 2; // bottom: lift + 6, balandligi cw * 1.5
  const ratio = (origin.w || cw) / cw;
  return { x: origin.x - cx, y: origin.y - cy, scale: Math.max(0.5, Math.min(1.4, ratio)) };
}

/** Bir vaqtda kelgan bir nechta karta ketma-ket uchishi uchun kechikish (soniya). */
export const arrivalDelay = (order) => Math.min(order, 4) * 0.12;
