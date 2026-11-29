// O'yin buyruqlari: brauzer -> serverless backend (api/command.js, Vercel) -> Firestore.
// Foydalanuvchining kompyuteri/lokal serveri KERAK EMAS. Shaxs Firebase ID token orqali serverda tasdiqlanadi.
// Sayt Vercel'da bo'lsa manzil nisbiy (/api/command). Sayt boshqa joyda (masalan Firebase Hosting) bo'lsa,
// .env da VITE_API_URL=https://<vercel-loyiha>.vercel.app deb ko'rsating.
import { auth } from '../firebase/firebase';

const API_URL = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const ENDPOINT = `${API_URL}/api/command`;
const TIMEOUT_MS = 20000; // sovuq ishga tushish (cold start) uchun zaxira bilan

function apiError(message, code, gameCode) {
  const err = new Error(message);
  err.code = code;
  if (gameCode) err.details = { code: gameCode };
  return err;
}

const call = (command) => async (data = {}) => {
  const user = auth.currentUser;
  if (!user) throw apiError('Avval tizimga kiring', 'unauthenticated');

  const token = await user.getIdToken(); // muddati o'tgan bo'lsa avtomatik yangilanadi
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);

  let res;
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      // Faqat ko'rinish ma'lumotlari yuboriladi; uid/email serverda tasdiqlangan token'dan olinadi
      body: JSON.stringify({ command, payload: { ...data, name: user.displayName || '', photoURL: user.photoURL || '' } }),
      signal: ctrl.signal,
    });
  } catch (e) {
    throw apiError(e?.name === 'AbortError' ? 'Server javob bermadi (vaqt tugadi)' : "Server bilan aloqa o'rnatib bo'lmadi", 'unavailable');
  } finally {
    clearTimeout(timer);
  }

  let body = null;
  try { body = await res.json(); } catch { /* JSON emas: backend joylashtirilmagan bo'lishi mumkin */ }

  if (res.ok && body?.ok) return body.result ?? { ok: true };
  if (!body || typeof body !== 'object') throw apiError("Server noto'g'ri javob qaytardi (backend joylashtirilganini tekshiring)", 'unavailable');
  throw apiError(body.error || 'Server xatosi', body.code === 'unauthenticated' ? 'unauthenticated' : 'failed-precondition', body.code);
};

export const ensureProfile = call('ensureProfile');
export const createRoom = call('createRoom');
export const joinRoom = call('joinRoom');
export const leaveRoom = call('leaveRoom');
export const kickPlayer = call('kickPlayer');
export const closeRoom = call('closeRoom');
export const updateRoom = call('updateRoom');
export const setReady = call('setReady');
export const startGame = call('startGame');
export const gameAction = call('gameAction');

// Xona egasi boshqaruvi, server soati va navbat muddati (functions/src/server/commands.js da bajariladi)
export const pauseGame = call('pauseGame');
export const resumeGame = call('resumeGame');
export const endGame = call('endGame');
export const fetchServerTime = call('time');
/** Navbat muddati tugaganda yuboriladi; server muddatni o'z soati bilan tekshiradi. -> { fired: boolean } */
export const expireTurn = call('expire');
