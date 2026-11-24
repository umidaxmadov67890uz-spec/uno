// UNO "Hakam" serveri (lokal). Brauzer "actions" kolleksiyasiga buyruq yozadi, bu skript uni
// Firebase Admin SDK bilan bajaradi va natijani o'sha hujjatga qaytaradi.
// Ishga tushirish (o'zgarmagan): node functions/local-server.js   yoki   cd functions; node local-server.js
// Barcha buyruqlar mantiqi: src/server/commands.js, o'yin qoidalari: src/game/engine.js
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { createCommands } from './src/server/commands.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const serviceAccountPath = resolve(__dirname, '../serviceAccountKey.json');
const serviceAccount = JSON.parse(readFileSync(serviceAccountPath, 'utf-8'));

initializeApp({
  credential: cert(serviceAccount),
});

const db = getFirestore();
const { executeAction, expireTurn, cleanupActions } = createCommands({ db, FieldValue });

process.on('unhandledRejection', (e) => console.error('⚠️ Kutilmagan xato:', e?.message || e));

console.log('🟢 UNO Hakam serveri to‘liq ishga tushdi!');
console.log('📡 "actions" kolleksiyasidan buyruqlar kutilmoqda...\n');

// ---------------------------------------------------------------- buyruqlar navbati
db.collection('actions')
  .where('status', '==', 'pending')
  .onSnapshot((snapshot) => {
    snapshot.docChanges().forEach(async (change) => {
      if (change.type !== 'added') return;

      const docSnap = change.doc;
      const action = docSnap.data();

      if (action.command !== 'time') console.log(`📩 Buyruq: [${action.command}] (uid: ${action.uid})`);

      try {
        const result = await executeAction(action);
        await docSnap.ref.update({
          status: 'done',
          result: result ?? { ok: true },
          error: null,
          processedAt: FieldValue.serverTimestamp(),
        });
        if (action.command !== 'time') console.log(`✅ Bajarildi: [${action.command}]`);
      } catch (err) {
        console.error(`❌ Xato [${action.command}]:`, err.message);
        await docSnap.ref.update({
          status: 'error',
          error: err.message || 'Xatolik yuz berdi',
          code: typeof err.code === 'string' ? err.code : 'SERVER_ERROR',
          processedAt: FieldValue.serverTimestamp(),
        });
      }
    });
  });

// ---------------------------------------------------------------- navbat vaqtini server nazorat qiladi
// Faqat o'zgarishlar tinglanadi (o'qish kvotasini tejaydi); muddatlar xotirada saqlanadi.
const deadlines = new Map(); // gameId -> turnDeadline (ms)
db.collection('games')
  .where('status', '==', 'playing')
  .onSnapshot((snap) => {
    snap.docChanges().forEach((ch) => {
      const g = ch.doc.data();
      if (ch.type === 'removed' || g.paused || !g.turnDeadline) deadlines.delete(ch.doc.id);
      else deadlines.set(ch.doc.id, g.turnDeadline);
    });
  }, (e) => console.error('⚠️ games tinglovchisi:', e.message));

const busy = new Set();
setInterval(() => {
  const t = Date.now();
  for (const [gameId, dl] of deadlines) {
    if (t < dl || busy.has(gameId)) continue;
    busy.add(gameId);
    expireTurn(gameId)
      .then((fired) => fired && console.log(`⏱️ Vaqt tugadi, avtomatik harakat: ${gameId}`))
      .catch((e) => console.error('❌ Timeout xatosi:', e.message))
      .finally(() => busy.delete(gameId));
  }
}, 500);

// Eski "actions" hujjatlarini har 5 daqiqada tozalash
setInterval(() => {
  cleanupActions().then((n) => n && console.log(`🧹 ${n} ta eski buyruq tozalandi`)).catch(() => {});
}, 5 * 60 * 1000);
