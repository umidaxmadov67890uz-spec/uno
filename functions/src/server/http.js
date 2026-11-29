// UNO serverless backend: HTTP so'rovni xavfsiz tarzda o'yin buyrug'iga aylantiradi.
// Framework'ga bog'liq emas (Vercel, test, boshqa hostda ham ishlaydi): { method, headers, body } -> { status, headers, body }.
//
// Xavfsizlik:
//  - foydalanuvchi shaxsi FAQAT tasdiqlangan Firebase ID token'dan olinadi (uid va email mijozdan qabul qilinmaydi);
//  - faqat ruxsat etilgan buyruqlar va harakat turlari; id maydonlari qat'iy formatda (Firestore yo'l-injeksiyasidan himoya);
//  - so'rov hajmi cheklangan, har bir foydalanuvchi uchun yengil tezlik cheklovi (bitta instansiya doirasida);
//  - kutilmagan xatolarning ichki matni mijozga chiqmaydi.
import { createCommands } from './commands.js';
import { GameError } from '../game/engine.js';

export const COMMANDS = new Set([
  'time', 'expire', 'ensureProfile', 'createRoom', 'joinRoom', 'leaveRoom', 'kickPlayer', 'closeRoom', 'updateRoom',
  'setReady', 'startGame', 'pauseGame', 'resumeGame', 'endGame', 'gameAction',
]);
// 'timeout' ataylab yo'q: muddat tugashi `expire` buyrug'i orqali (server soati bo'yicha qat'iy) bajariladi.
export const GAME_ACTION_TYPES = new Set(['play', 'extra', 'finish', 'draw', 'pass', 'respond', 'uno', 'catch']);

const ID_RE = /^[A-Za-z0-9_-]{1,128}$/; // Firestore avtomatik id'lari va Firebase uid'lari
const CODE_RE = /^[A-Za-z0-9]{1,16}$/; // xona kodi
const MAX_PAYLOAD_CHARS = 16_000;
const cap = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');

export function createCommandHandler({
  db, FieldValue, verifyIdToken,
  now = () => Date.now(), rng,
  allowedOrigins = ['*'],
  rateLimit = { max: 60, windowMs: 10_000 },
  log = console,
}) {
  const cmds = createCommands({ db, FieldValue, now, ...(rng ? { rng } : {}) });
  const hits = new Map(); // uid -> so'nggi so'rovlar vaqti

  function allow(uid) {
    const t = now();
    const recent = (hits.get(uid) || []).filter((x) => t - x < rateLimit.windowMs);
    if (recent.length >= rateLimit.max) { hits.set(uid, recent); return false; }
    recent.push(t);
    hits.set(uid, recent);
    if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((x) => t - x < rateLimit.windowMs)) hits.delete(k);
    return true;
  }

  function corsFor(origin) {
    const any = allowedOrigins.includes('*');
    const h = {
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };
    if (any) h['Access-Control-Allow-Origin'] = '*';
    else if (origin && allowedOrigins.includes(origin)) h['Access-Control-Allow-Origin'] = origin;
    return h;
  }

  return async function handle({ method = 'POST', headers = {}, body } = {}) {
    const cors = corsFor(headers.origin);
    const reply = (status, payload) => ({
      status,
      headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
      body: payload,
    });
    const fail = (status, code, error) => reply(status, { ok: false, code, error });

    if (method === 'OPTIONS') return { status: 204, headers: cors, body: null };
    if (method !== 'POST') return fail(405, 'METHOD_NOT_ALLOWED', "Faqat POST so'rov qabul qilinadi");

    // ---- 1) shaxsni tasdiqlash
    const authz = String(headers.authorization || '');
    const token = authz.startsWith('Bearer ') ? authz.slice(7).trim() : '';
    if (!token) return fail(401, 'unauthenticated', 'Avval tizimga kiring');
    let decoded;
    try {
      decoded = await verifyIdToken(token);
    } catch {
      return fail(401, 'unauthenticated', 'Sessiya tugagan. Qayta kiring');
    }
    const uid = decoded?.uid;
    if (!uid || !ID_RE.test(uid)) return fail(401, 'unauthenticated', 'Foydalanuvchi aniqlanmadi');

    // ---- 2) so'rovni tekshirish
    let req = body;
    if (typeof req === 'string') {
      try { req = JSON.parse(req); } catch { return fail(400, 'INVALID_INPUT', "So'rov JSON emas"); }
    }
    if (!req || typeof req !== 'object' || Array.isArray(req)) return fail(400, 'INVALID_INPUT', "So'rov noto'g'ri");
    const { command } = req;
    if (typeof command !== 'string' || !COMMANDS.has(command)) return fail(400, 'UNKNOWN_COMMAND', "Noma'lum buyruq");
    const payload = req.payload ?? {};
    if (typeof payload !== 'object' || Array.isArray(payload)) return fail(400, 'INVALID_INPUT', "So'rov noto'g'ri");
    if (JSON.stringify(payload).length > MAX_PAYLOAD_CHARS) return fail(413, 'INVALID_INPUT', "So'rov juda katta");
    for (const k of ['gameId', 'targetUid']) {
      if (payload[k] !== undefined && (typeof payload[k] !== 'string' || !ID_RE.test(payload[k]))) return fail(400, 'INVALID_INPUT', `"${k}" noto'g'ri`);
    }
    if (payload.roomCode !== undefined && (typeof payload.roomCode !== 'string' || !CODE_RE.test(payload.roomCode.trim()))) return fail(400, 'INVALID_INPUT', "Xona kodi noto'g'ri");
    if (command === 'gameAction' && !GAME_ACTION_TYPES.has(payload.type)) return fail(400, 'INVALID_INPUT', "Noma'lum o'yin harakati");
    if (!allow(uid)) return fail(429, 'RATE_LIMITED', "Juda ko'p so'rov yuborildi. Bir necha soniya kuting");

    // ---- 3) bajarish. Shaxs ma'lumotlari tasdiqlangan token'dan; ism/rasm token'da bo'lmasa (yangi akkaunt) mijozdan olinadi
    const safePayload = {
      ...payload,
      email: decoded.email || '',
      name: decoded.name || cap(payload.name, 60),
      photoURL: decoded.picture || cap(payload.photoURL, 500),
    };
    try {
      const result = await cmds.executeAction({ uid, command, payload: safePayload });
      return reply(200, { ok: true, result: result ?? { ok: true } });
    } catch (err) {
      if (err instanceof GameError) return fail(400, err.code, err.message);
      log.error(`[api] ${command} xatosi:`, err?.message || err);
      return fail(500, 'SERVER_ERROR', "Server xatosi. Birozdan keyin qayta urinib ko'ring");
    }
  };
}
