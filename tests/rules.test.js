// Ishga tushirish: npm run test:rules  (Java va Firebase Emulator kerak)
import test, { before, after } from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

let env;
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'uno-rules-test', firestore: { rules: fs.readFileSync('firebase/firestore.rules', 'utf8') } });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users/alice'), { uid: 'alice', username: 'alice', displayName: 'alice', photoURL: '', gamesWon: 0, totalPoints: 0 });
    await setDoc(doc(db, 'users/bob'), { uid: 'bob', username: 'bob', displayName: 'bob', photoURL: '', gamesWon: 0 });
    await setDoc(doc(db, 'games/g1'), { visibility: 'private', playerIds: ['alice', 'bob'], status: 'playing' });
    await setDoc(doc(db, 'games/g1/hands/alice'), { cards: [{ id: 1 }] });
    await setDoc(doc(db, 'games/g1/hands/bob'), { cards: [{ id: 2 }] });
    await setDoc(doc(db, 'games/g1/secret/engine'), { json: '{}' });
    await setDoc(doc(db, 'games/pub'), { visibility: 'public', playerIds: ['bob'], status: 'waiting' });
  });
});
after(() => env.cleanup());

const as = (uid) => env.authenticatedContext(uid).firestore();

test('foydalanuvchi faqat o\'z profilini o\'qiydi', async () => {
  await assertSucceeds(getDoc(doc(as('alice'), 'users/alice')));
  await assertFails(getDoc(doc(as('alice'), 'users/bob')));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'users/alice')));
});
test('statistikani o\'zgartirib bo\'lmaydi, username mumkin', async () => {
  await assertFails(updateDoc(doc(as('alice'), 'users/alice'), { gamesWon: 999 }));
  await assertFails(updateDoc(doc(as('alice'), 'users/alice'), { totalPoints: 1e6 }));
  await assertFails(updateDoc(doc(as('alice'), 'users/bob'), { username: 'hack' }));
  await assertSucceeds(updateDoc(doc(as('alice'), 'users/alice'), { username: 'alice2', displayName: 'alice2' }));
});
test("boshqa o'yinchining qo'lini o'qib bo'lmaydi", async () => {
  await assertSucceeds(getDoc(doc(as('alice'), 'games/g1/hands/alice')));
  await assertFails(getDoc(doc(as('alice'), 'games/g1/hands/bob')));
  await assertFails(getDoc(doc(as('carol'), 'games/g1/hands/alice')));
});
test('deste (secret) hech kimga ochiq emas', async () => {
  await assertFails(getDoc(doc(as('alice'), 'games/g1/secret/engine')));
});
test("yopiq xonani faqat a'zolar o'qiydi; ochiq xonani hamma", async () => {
  await assertSucceeds(getDoc(doc(as('alice'), 'games/g1')));
  await assertFails(getDoc(doc(as('carol'), 'games/g1')));
  await assertSucceeds(getDoc(doc(as('carol'), 'games/pub')));
});
test("klient o'yin holatini yoza olmaydi", async () => {
  await assertFails(updateDoc(doc(as('alice'), 'games/g1'), { currentTurn: 'alice' }));
  await assertFails(setDoc(doc(as('alice'), 'games/g1/hands/alice'), { cards: [] }));
  await assertFails(setDoc(doc(as('alice'), 'gameHistory/x'), { playerIds: ['alice'] }));
  await assertFails(setDoc(doc(as('alice'), 'users/new'), { uid: 'new' }));
});

test("avatarColor: ro'yxatdagi rang o'zgartiriladi, noma'lum rang rad etiladi", async () => {
  await assertSucceeds(updateDoc(doc(as('alice'), 'users/alice'), { avatarColor: 'emerald' }));
  await assertFails(updateDoc(doc(as('alice'), 'users/alice'), { avatarColor: 'hotpink' }));
  await assertFails(updateDoc(doc(as('alice'), 'users/bob'), { avatarColor: 'rose' }));
});
test("settings: faqat ruxsat etilgan kalitlar va qiymatlar", async () => {
  const ok = { themeMode: 'system', customTheme: { primary: '#ff0066' }, favoriteCards: ['swap', 'lock'] };
  await assertSucceeds(updateDoc(doc(as('alice'), 'users/alice'), { settings: ok }));
  await assertSucceeds(updateDoc(doc(as('alice'), 'users/alice'), { settings: { themeMode: 'dark', customTheme: null, favoriteCards: [] } }));
  await assertFails(updateDoc(doc(as('alice'), 'users/alice'), { settings: { themeMode: 'neon' } }));
  await assertFails(updateDoc(doc(as('alice'), 'users/alice'), { settings: { themeMode: 'dark', isAdmin: true } }));
  await assertFails(updateDoc(doc(as('alice'), 'users/alice'), { settings: 'x' }));
  await assertFails(updateDoc(doc(as('alice'), 'users/alice'), { settings: { favoriteCards: Array(11).fill('swap') } }));
});
test("statistika va avatarColor/settings bilan birga yashirincha o'zgartirib bo'lmaydi", async () => {
  await assertFails(updateDoc(doc(as('alice'), 'users/alice'), { avatarColor: 'blue', gamesWon: 999 }));
});

test("'actions' navbati yopiq: hech kim yoza ham, o'qiy ham olmaydi (soxta buyruq va kvotani suiiste'mol qilish oldi olinadi)", async () => {
  await assertFails(setDoc(doc(as('alice'), 'actions/a1'), { uid: 'alice', command: 'createRoom', status: 'pending' }));
  await assertFails(getDoc(doc(as('alice'), 'actions/a1')));
  await assertFails(setDoc(doc(env.unauthenticatedContext().firestore(), 'actions/a2'), { uid: 'x', status: 'pending' }));
});
