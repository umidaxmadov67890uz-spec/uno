// Vercel serverless funksiyasi: UNO backend ("Hakam"). Endi foydalanuvchining kompyuteri kerak EMAS.
// Brauzer: POST /api/command  { command, payload }  +  Authorization: Bearer <Firebase ID token>
// Buyruqlar mantiqi: functions/src/server/commands.js, HTTP/xavfsizlik qatlami: functions/src/server/http.js
//
// Kerakli muhit o'zgaruvchilari (Vercel -> Project -> Settings -> Environment Variables):
//   FIREBASE_SERVICE_ACCOUNT  serviceAccountKey.json faylining MATNI (JSON) yoki base64(JSON)  [majburiy]
//   ALLOWED_ORIGINS           vergul bilan ajratilgan sayt manzillari (CORS). Bo'sh bo'lsa "*"   [ixtiyoriy]
import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { createCommandHandler } from '../functions/src/server/http.js';
import { parseServiceAccount } from '../functions/src/server/credentials.js';

let handle; // issiq instansiyada qayta ishlatiladi (har so'rovda qayta ulanmaydi)

function getHandler() {
  if (!handle) {
    if (!getApps().length) initializeApp({ credential: cert(parseServiceAccount(process.env.FIREBASE_SERVICE_ACCOUNT)) });
    const allowedOrigins = (process.env.ALLOWED_ORIGINS || '*').split(',').map((s) => s.trim()).filter(Boolean);
    handle = createCommandHandler({
      db: getFirestore(),
      FieldValue,
      verifyIdToken: (token) => getAuth().verifyIdToken(token),
      allowedOrigins,
    });
  }
  return handle;
}

export default async function handler(req, res) {
  let out;
  try {
    out = await getHandler()({ method: req.method, headers: req.headers, body: req.body });
  } catch (err) {
    console.error('[api] sozlash xatosi:', err?.message || err); // maxfiy kalit matni log'ga chiqmaydi
    // Faqat sozlama xabarlari (kalit qiymati emas, maydon nomlari) mijozga ko'rsatiladi: tashxis uchun
    const detail = typeof err?.message === 'string' && err.message.startsWith('FIREBASE_SERVICE_ACCOUNT') ? err.message : undefined;
    out = {
      status: 500,
      headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
      body: { ok: false, code: 'SERVER_MISCONFIGURED', error: "Server sozlanmagan: Vercel'da FIREBASE_SERVICE_ACCOUNT o'rnatilganini tekshiring", ...(detail ? { detail } : { detail: 'initialization failed' }) },
    };
  }
  for (const [k, v] of Object.entries(out.headers || {})) res.setHeader(k, v);
  res.status(out.status);
  if (out.body == null) res.end();
  else res.json(out.body);
}
