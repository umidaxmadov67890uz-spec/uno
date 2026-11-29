// To'liq integratsiya sinovi: HAQIQIY firebase-admin + HAQIQIY HTTP handler, Firestore va Auth EMULATORIDA.
// Ishga tushirish: npm run test:e2e   (production ma'lumotlarga tegmaydi: emulator muhiti bo'lmasa to'xtaydi)
import assert from 'node:assert/strict';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { createCommandHandler } from '../src/server/http.js';

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  console.error('To\'xtatildi: Firestore/Auth emulator muhiti yo\'q (production\'ga ulanmaslik uchun).');
  process.exit(2);
}
initializeApp({ projectId: 'demo-uno-e2e' });
const db = getFirestore();
const handler = createCommandHandler({ db, FieldValue, verifyIdToken: (t) => getAuth().verifyIdToken(t), log: { error: (...a) => console.log('  [server xato]', ...a) } });

async function signUp(email) {
  const r = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'secret123', returnSecureToken: true }),
  });
  const j = await r.json();
  return { uid: j.localId, token: j.idToken };
}
const call = (u, command, payload = {}) => handler({ method: 'POST', headers: { authorization: `Bearer ${u.token}` }, body: { command, payload } });
const ok = async (u, command, payload) => { const r = await call(u, command, payload); assert.equal(r.status, 200, `${command}: ${JSON.stringify(r.body)}`); return r.body.result; };

let passed = 0;
const step = (name) => { passed++; console.log(`  ✔ ${name}`); };

const users = await Promise.all(['a', 'b', 'c'].map((n) => signUp(`${n}@e2e.uz`)));
const [A, B, C] = users;
for (const u of users) await ok(u, 'ensureProfile', {});
step('3 ta foydalanuvchi: haqiqiy ID token bilan ensureProfile');

assert.equal((await handler({ method: 'POST', headers: { authorization: 'Bearer soxta.token.qiymat' }, body: { command: 'time' } })).status, 401);
step('soxta token rad etildi (401)');

const { gameId, roomCode } = await ok(A, 'createRoom', { roomName: 'E2E', maxPlayers: 3, settings: { turnTime: 10, startDelay: 0 } });
await ok(B, 'joinRoom', { roomCode }); await ok(C, 'joinRoom', { roomCode });
await ok(B, 'setReady', { gameId, ready: true }); await ok(C, 'setReady', { gameId, ready: true });
await ok(A, 'startGame', { gameId });
step('xona yaratildi, 3 kishi qo\'shildi, o\'yin boshlandi (haqiqiy Firestore tranzaksiyalari)');

const pub = async () => (await db.doc(`games/${gameId}`).get()).data();
const handOf = async (u) => (await db.doc(`games/${gameId}/hands/${u.uid}`).get()).data().cards;
const byUid = Object.fromEntries(users.map((u) => [u.uid, u]));

async function invariants() {
  const g = await pub();
  assert.equal(JSON.stringify(g).includes('"drawPile"') || JSON.stringify(g).includes('"hands"'), false, 'public hujjatda deste va qo\'llar yo\'q (drawPileCount — faqat son)');
  for (const u of users) assert.equal((await handOf(u)).length, g.counts[u.uid], `qo'l soni == counts (${u.uid})`);
  return g;
}
await invariants();
step('invariant: qo\'llar soni public counts bilan mos, deste public hujjatda yo\'q');

// Aqlli bo'lmagan bot: o'ynab ko'radi, bo'lmasa karta oladi
let turns = 0, drawsOK = 0, playsOK = 0;
for (let i = 0; i < 60; i++) {
  const g = await invariants();
  assert.equal(g.status, 'playing', "o'yin hali tugamagan bo'lishi kerak");
  if (playsOK >= 5 && drawsOK >= 1 && !g.pendingChallenge && !g.drewCard) break; // taymer/parallel sinovlari uchun o'yinni tirik qoldiramiz
  if (g.pendingChallenge) { await ok(byUid[g.pendingChallenge.target], 'gameAction', { gameId, type: 'respond', challenge: false }); continue; }
  const cur = byUid[g.currentTurn];
  let played = false;
  if (!g.drewCard) for (const c of await handOf(cur)) {
    const r = await call(cur, 'gameAction', { gameId, type: 'play', cardId: c.id, color: 'red' });
    if (r.status === 200) { played = true; playsOK++; break; }
  }
  if (played) { turns++; continue; }
  if (!g.drewCard) { await ok(cur, 'gameAction', { gameId, type: 'draw' }); drawsOK++; continue; }
  // olingan kartani tashlab ko'rish, bo'lmasa o'tkazish
  let again = false;
  for (const c of await handOf(cur)) { const r = await call(cur, 'gameAction', { gameId, type: 'play', cardId: c.id, color: 'red' }); if (r.status === 200) { again = true; playsOK++; break; } }
  if (!again) await ok(cur, 'gameAction', { gameId, type: 'pass' });
}
assert.ok(playsOK > 3 && drawsOK >= 1, `o'yin oqimi ishladi (o'ynalgan: ${playsOK}, olingan: ${drawsOK})`);
step(`bot o'yini: ${playsOK} ta karta tashlandi, ${drawsOK} marta karta olindi, har qadamda invariantlar saqlandi`);

// Navbat tashqarisida va a'zo bo'lmagan foydalanuvchi
const g1 = await pub();
assert.equal(g1.status, 'playing');
{
  const other = users.find((u) => u.uid !== g1.currentTurn);
  const r = await call(other, 'gameAction', { gameId, type: 'draw' });
  assert.equal(r.status, 400); assert.equal(r.body.code, 'NOT_YOUR_TURN');
  const D = await signUp('d@e2e.uz');
  const r2 = await call(D, 'expire', { gameId });
  assert.equal(r2.status, 400); assert.equal(r2.body.code, 'NOT_IN_GAME');
  step('navbat tashqarisida harakat va begona foydalanuvchining expire\'i rad etildi');

  // Taymer: turnTime=2s. Muddat tugagach istalgan a'zo expire yuborsa avtomatik harakat bajariladi (faqat 1 marta)
  let g = await pub();
  const wait = Math.max(0, g.turnDeadline - Date.now()) + 300;
  assert.deepEqual(await ok(other, 'expire', { gameId }), { fired: false }, 'muddatdan oldin ishlamasligi kerak');
  await new Promise((r) => setTimeout(r, wait));
  const results = await Promise.all(users.map((u) => ok(u, 'expire', { gameId })));
  assert.equal(results.filter((x) => x.fired).length, 1, 'bir vaqtda 3 ta expire — faqat bittasi ishlaydi');
  assert.equal((await pub()).lastAction.type, 'timeout');
  await invariants();
  step('taymer: muddat serverda tekshirildi; 3 ta parallel expire dan faqat 1 tasi ishladi');
}

// Parallel harakatlar (race condition): hamma bir vaqtda 'draw' yuborsa faqat navbatdagisi muvaffaqiyatli
const g2 = await pub();
assert.equal(g2.status, 'playing');
assert.equal(!!g2.pendingChallenge, false);
{
  const rs = await Promise.all(users.map((u) => call(u, 'gameAction', { gameId, type: 'draw' })));
  assert.ok(rs.filter((r) => r.status === 200).length <= 1, 'bir vaqtda faqat bitta draw');
  await invariants();
  step('parallel draw: ko\'pi bilan bittasi o\'tdi, holat izchil');
}

// Tozalash: faqat shu emulator ma'lumotlari
await ok(A, 'closeRoom', { gameId }).catch(() => {});
console.log(`\nE2E: ${passed} bosqich o'tdi`);
process.exit(0);
