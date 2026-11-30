/**
 * Xona sahifasida nima ko'rsatilishini belgilaydi (Room.jsx ishlatadi).
 *
 * Muhim: `closed` holatidagi xona (ayniqsa hech qachon boshlanmagan lobbi) o'yin maydonida (Board) ko'rsatilmasligi kerak:
 * bunday hujjatda `topCard` null, Board esa uni render paytida o'qiydi. Bosh sahifaga yo'naltirish effekti render'dan KEYIN
 * ishlagani uchun, `closed` uchun alohida "yopilmoqda" ko'rinishi qaytariladi.
 *
 * @param {'loading'|'ready'|'denied'|'missing'|'error'} state  useRoom holati
 * @param {{ status: string }|null} game                         xona hujjati
 * @param {boolean} inGame                                       foydalanuvchi shu xona a'zosimi
 * @returns {'loading'|'closing'|'unavailable'|'lobby'|'board'}
 */
export function roomView(state, game, inGame) {
  if (state === 'loading') return 'loading';
  if (state !== 'ready' || !game) return 'unavailable';
  if (game.status === 'closed') return 'closing';
  if (!inGame) return 'unavailable';
  return game.status === 'waiting' ? 'lobby' : 'board';
}
