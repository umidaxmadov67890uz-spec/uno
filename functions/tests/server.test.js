import test from 'node:test';
import assert from 'node:assert/strict';
import { createFakeDb } from './fakeDb.js';
import { createCommands } from '../src/server/commands.js';
import * as E from '../src/game/engine.js';
import { AVATAR_COLOR_IDS, fallbackAvatarColor } from '../src/shared/avatar.js';

function setup() {
  const clock = { now: 1_000_000 };
  const fake = createFakeDb(clock);
  const cmds = createCommands({ db: fake.db, FieldValue: fake.FieldValue, now: () => clock.now, rng: () => 0.5 });
  const run = (uid, command, payload = {}) => cmds.executeAction({ uid, command, payload });
  const fail = async (uid, command, payload) => { try { await run(uid, command, payload); } catch (e) { return e.code || e.message; } return 'NO_ERROR'; };
  return { clock, fake, cmds, run, fail };
}
async function profiles(t, ...ids) { for (const id of ids) await t.run(id, 'ensureProfile', { username: id, email: `${id}@x.uz` }); }
async function lobby(t, { settings = {}, ids = ['u1', 'u2', 'u3'], visibility = 'public' } = {}) {
  await profiles(t, ...ids);
  const { gameId, roomCode } = await t.run(ids[0], 'createRoom', { roomName: 'Test xona', maxPlayers: 4, visibility, settings: { startDelay: 0, ...settings } });
  for (const id of ids.slice(1)) { await t.run(id, 'joinRoom', { roomCode }); await t.run(id, 'setReady', { gameId, ready: true }); }
  return { gameId, roomCode };
}
const pubGame = (t, id) => t.fake.peek(`games/${id}`);
const secret = (t, id) => JSON.parse(t.fake.peek(`games/${id}/secret/engine`).json);
const putSecret = (t, id, st) => t.fake.store.set(`games/${id}/secret/engine`, { json: JSON.stringify(st) });

test('ensureProfile: yangi akkauntga tasodifiy rang beriladi va saqlanadi (o\'zgarmaydi)', async () => {
  const t = setup();
  const r1 = await t.run('u1', 'ensureProfile', { username: 'Umid', email: 'a@b.c' });
  assert.equal(r1.created, true);
  assert.ok(AVATAR_COLOR_IDS.includes(r1.avatarColor));
  const saved = t.fake.peek('users/u1');
  assert.equal(saved.avatarColor, r1.avatarColor);
  for (let i = 0; i < 5; i++) assert.equal((await t.run('u1', 'ensureProfile', {})).avatarColor, r1.avatarColor);
  const colors = new Set();
  for (let i = 0; i < 60; i++) {
    const tt = setup(); tt.cmds = createCommands({ db: tt.fake.db, FieldValue: tt.fake.FieldValue, now: () => 0, rng: Math.random });
    colors.add((await tt.cmds.executeAction({ uid: `x${i}`, command: 'ensureProfile', payload: {} })).avatarColor);
  }
  assert.ok(colors.size >= 6, 'ranglar turlicha bo\'lishi kerak');
});
test('ensureProfile: eski profil (rangsiz) xavfsiz migratsiya qilinadi, ma\'lumotlar saqlanadi', async () => {
  const t = setup();
  t.fake.store.set('users/old', { uid: 'old', username: 'eski', displayName: 'eski', gamesPlayed: 7, gamesWon: 3, gamesLost: 4, totalPoints: 120 });
  const r = await t.run('old', 'ensureProfile', {});
  assert.equal(r.avatarColor, fallbackAvatarColor('old'));
  const u = t.fake.peek('users/old');
  assert.deepEqual([u.gamesPlayed, u.gamesWon, u.totalPoints, u.username], [7, 3, 120, 'eski']);
  assert.equal((await t.run('old', 'ensureProfile', {})).avatarColor, r.avatarColor);
});

test('createRoom: maxsus kartalar standart holatda o\'chiq; noma\'lum kartalar tashlanadi; sozlamalar chegaralanadi', async () => {
  const t = setup(); await profiles(t, 'u1');
  const a = await t.run('u1', 'createRoom', { roomName: 'Standart', maxPlayers: 4 });
  assert.deepEqual(pubGame(t, a.gameId).settings.customCards, []);
  const b = await t.run('u1', 'createRoom', { roomName: 'Maxsus', maxPlayers: 3, settings: { customCards: ['swap', 'hack', 'shield'], handSize: 99, turnTime: -5 } });
  const g = pubGame(t, b.gameId);
  assert.deepEqual(g.settings.customCards, ['swap', 'shield']);
  assert.equal(g.settings.handSize, 10); assert.equal(g.settings.turnTime, 0);
  assert.equal(await t.fail('u1', 'createRoom', { roomName: 'ab' }), 'INVALID_INPUT');
});
test('lobby: xona kodi noyob, tekshiruvlar (to\'lgan/yopiq/boshlangan/o\'zi)', async () => {
  const t = setup();
  const { gameId, roomCode } = await lobby(t, { ids: ['u1', 'u2'] });
  assert.equal(await t.fail('zz', 'joinRoom', { roomCode: 'NOPE00' }), 'ROOM_NOT_FOUND');
  assert.equal((await t.run('u2', 'joinRoom', { roomCode })).alreadyIn, true);
  await profiles(t, 'u3', 'u4', 'u5');
  await t.run('u3', 'joinRoom', { gameId }); await t.run('u4', 'joinRoom', { gameId });
  assert.equal(await t.fail('u5', 'joinRoom', { gameId }), 'ROOM_FULL');
  assert.equal(await t.fail('u2', 'kickPlayer', { gameId, targetUid: 'u3' }), 'NOT_HOST');
  await t.run('u1', 'kickPlayer', { gameId, targetUid: 'u4' });
  assert.deepEqual(pubGame(t, gameId).playerIds, ['u1', 'u2', 'u3']);
  const c = await t.run('u1', 'createRoom', { roomName: 'Yopiladi', maxPlayers: 2 });
  await t.run('u1', 'closeRoom', { gameId: c.gameId });
  assert.equal(await t.fail('u2', 'joinRoom', { gameId: c.gameId }), 'ROOM_CLOSED');
});
test("startGame: faqat ega, hamma tayyor bo'lishi kerak; o'yin boshlangach kartalar maxfiy", async () => {
  const t = setup(); await profiles(t, 'u1', 'u2');
  const { gameId, roomCode } = await t.run('u1', 'createRoom', { roomName: 'Xona', maxPlayers: 2, settings: { startDelay: 0, customCards: ['swap'] } });
  assert.equal(await t.fail('u1', 'startGame', { gameId }), 'NOT_ENOUGH_PLAYERS');
  await t.run('u2', 'joinRoom', { roomCode });
  assert.equal(await t.fail('u1', 'startGame', { gameId }), 'NOT_READY');
  await t.run('u2', 'setReady', { gameId, ready: true });
  assert.equal(await t.fail('u2', 'startGame', { gameId }), 'NOT_HOST');
  await t.run('u1', 'startGame', { gameId });
  const g = pubGame(t, gameId);
  assert.equal(g.status, 'playing');
  const txt = JSON.stringify(g);
  for (const k of ['"hands"', '"drawPile"', '"discardPile"']) assert.equal(txt.includes(k), false, `public hujjatda ${k} bo'lmasligi kerak`);
  assert.equal(t.fake.peek(`games/${gameId}/hands/u1`).cards.length, 7);
  assert.equal(secret(t, gameId).drawPile.some((c) => c.value === 'swap') || Object.values(secret(t, gameId).hands).flat().some((c) => c.value === 'swap'), true);
  assert.deepEqual(g.customCards, ['swap']);
});
test("eski xona hujjati (customCards/paused maydonlarisiz) bilan ham o'yin boshlanadi", async () => {
  const t = setup(); await profiles(t, 'u1', 'u2');
  t.fake.store.set('games/old', {
    gameId: 'old', roomCode: 'OLD123', roomName: 'Eski', hostId: 'u1', status: 'waiting', visibility: 'public', maxPlayers: 2,
    players: [{ uid: 'u1', name: 'u1', ready: true, cardCount: 0 }, { uid: 'u2', name: 'u2', ready: true, cardCount: 0 }], playerIds: ['u1', 'u2'],
    settings: { turnTime: 30, handSize: 7, startDelay: 0, challengeWild4: true },
  });
  await t.run('u1', 'startGame', { gameId: 'old' });
  const g = pubGame(t, 'old');
  assert.equal(g.status, 'playing'); assert.deepEqual(secret(t, 'old').custom, []);
  assert.equal(g.players[0].avatarColor, undefined); // eski o'yinchilarda rang yo'q — frontend zaxira rangni ishlatadi
});

async function started(t, opts = {}) {
  const r = await lobby(t, { ids: ['u1', 'u2', 'u3'], ...opts });
  await t.run('u1', 'startGame', { gameId: r.gameId });
  return r;
}
test('gameAction: navbat va boshlanish vaqti tekshiriladi', async () => {
  const t = setup();
  const { gameId } = await started(t, { settings: { startDelay: 3 } });
  assert.equal(await t.fail('u1', 'gameAction', { gameId, type: 'draw' }), 'NOT_STARTED');
  t.clock.now += 3500;
  assert.equal(await t.fail('u2', 'gameAction', { gameId, type: 'draw' }), 'NOT_YOUR_TURN');
  assert.equal(await t.fail('zz', 'gameAction', { gameId, type: 'draw' }), 'NOT_IN_GAME');
  assert.equal(await t.fail('u1', 'gameAction', { gameId, type: 'qayta' }), "Noma'lum o'yin harakati: qayta");
  await t.run('u1', 'gameAction', { gameId, type: 'draw' });
});
test("PAUZA: faqat ega; harakatlar va taymer to'xtaydi; davom ettirilganda qolgan vaqt tiklanadi", async () => {
  const t = setup();
  const { gameId } = await started(t, { settings: { turnTime: 30 } });
  assert.equal(await t.fail('u2', 'pauseGame', { gameId }), 'NOT_HOST');
  t.clock.now += 10_000; // 10s o'tdi, 20s qoldi
  await t.run('u1', 'pauseGame', { gameId });
  let g = pubGame(t, gameId);
  assert.equal(g.paused, true); assert.equal(g.turnDeadline, null); assert.equal(g.pausedRemaining, 20_000);
  assert.equal(await t.fail('u1', 'gameAction', { gameId, type: 'draw' }), 'PAUSED');
  t.clock.now += 120_000; // uzoq vaqt o'tdi — server avtomatik harakat qilmasligi kerak
  assert.equal(await t.cmds.expireTurn(gameId), false);
  assert.equal(pubGame(t, gameId).currentTurn, 'u1');
  await t.run('u1', 'resumeGame', { gameId });
  g = pubGame(t, gameId);
  assert.equal(g.paused, false); assert.equal(g.turnDeadline, t.clock.now + 20_000);
  await t.run('u1', 'gameAction', { gameId, type: 'draw' });
});
test('TAYMER: muddat server soati bo\'yicha tugaydi va avtomatik harakat bajariladi', async () => {
  const t = setup();
  const { gameId } = await started(t, { settings: { turnTime: 15 } });
  const dl = pubGame(t, gameId).turnDeadline;
  assert.equal(await t.cmds.expireTurn(gameId), false);
  t.clock.now = dl - 1; assert.equal(await t.cmds.expireTurn(gameId), false);
  t.clock.now = dl + 1;
  assert.equal(await t.cmds.expireTurn(gameId), true);
  const g = pubGame(t, gameId);
  assert.equal(g.lastAction.type, 'timeout'); assert.equal(g.lastAction.uid, 'u1');
  assert.notEqual(g.currentTurn, 'u1');
  assert.ok(g.turnDeadline > dl);
  assert.equal(await t.cmds.expireTurn(gameId), false); // ikki marta ishlamaydi
});
test("TAYMER: cheksiz vaqtli xonada muddat yo'q", async () => {
  const t = setup();
  const { gameId } = await started(t, { settings: { turnTime: 0 } });
  assert.equal(pubGame(t, gameId).turnDeadline, null);
  t.clock.now += 1e9; assert.equal(await t.cmds.expireTurn(gameId), false);
});
test("O'YINNI TUGATISH: faqat ega; g'olib yo'q, statistika o'zgarmaydi, tarixga 'muddatidan oldin' deb yoziladi", async () => {
  const t = setup();
  const { gameId, roomCode } = await started(t);
  assert.equal(await t.fail('u2', 'endGame', { gameId }), 'NOT_HOST');
  await t.run('u1', 'endGame', { gameId });
  const g = pubGame(t, gameId);
  assert.equal(g.status, 'ended'); assert.equal(g.winnerId, null); assert.equal(g.endedBy, 'u1');
  const h = t.fake.peek(`gameHistory/${gameId}`);
  assert.equal(h.endedEarly, true); assert.equal(h.winnerId, null);
  for (const u of ['u1', 'u2', 'u3']) { const p = t.fake.peek(`users/${u}`); assert.deepEqual([p.gamesPlayed, p.gamesWon, p.gamesLost, p.totalPoints], [0, 0, 0, 0]); }
  assert.equal(t.fake.peek(`roomCodes/${roomCode}`), undefined);
  assert.equal(await t.fail('u1', 'gameAction', { gameId, type: 'draw' }), 'GAME_OVER');
  assert.equal(await t.fail('u1', 'pauseGame', { gameId }), 'GAME_OVER');
});
test('PAUZA/TUGATISH: kutish xonasida mumkin emas', async () => {
  const t = setup(); const { gameId } = await lobby(t, { ids: ['u1', 'u2'] });
  assert.equal(await t.fail('u1', 'pauseGame', { gameId }), 'GAME_OVER');
  assert.equal(await t.fail('u1', 'endGame', { gameId }), 'GAME_OVER');
});
test("g'olib: statistika va tarix yoziladi, g'olib bo'lmaganlarga mag'lubiyat", async () => {
  const t = setup(); const { gameId } = await started(t);
  const st = secret(t, gameId);
  st.currentColor = 'red'; st.discardPile = [{ id: 900, color: 'red', value: '0' }];
  st.hands.u1 = [{ id: 901, color: 'red', value: '5' }];
  putSecret(t, gameId, st);
  await t.run('u1', 'gameAction', { gameId, type: 'play', cardId: 901 });
  const g = pubGame(t, gameId);
  assert.equal(g.status, 'finished'); assert.equal(g.winnerId, 'u1');
  const u1 = t.fake.peek('users/u1'); const u2 = t.fake.peek('users/u2');
  assert.deepEqual([u1.gamesPlayed, u1.gamesWon, u1.gamesLost], [1, 1, 0]);
  assert.deepEqual([u2.gamesPlayed, u2.gamesWon, u2.gamesLost], [1, 0, 1]);
  assert.ok(u1.totalPoints > 0 && u2.totalPoints === 0);
  assert.equal(t.fake.peek(`gameHistory/${gameId}`).winnerId, 'u1');
});

test("MAXSUS KARTALAR (server): CARD STEAL tasodifiy kartani serverda tanlaydi va maxfiylik saqlanadi", async () => {
  const t = setup(); const { gameId } = await started(t, { settings: { customCards: ['steal'] } });
  const st = secret(t, gameId);
  st.currentColor = 'red'; st.discardPile = [{ id: 900, color: 'red', value: '0' }];
  st.hands.u1 = [{ id: 910, color: 'red', value: 'steal' }, { id: 911, color: 'blue', value: '1' }];
  st.hands.u2 = [{ id: 920, color: 'green', value: '1' }, { id: 921, color: 'green', value: '2' }, { id: 922, color: 'green', value: '3' }];
  putSecret(t, gameId, st);
  assert.equal(await t.fail('u1', 'gameAction', { gameId, type: 'play', cardId: 910 }), 'BAD_TARGET');
  await t.run('u1', 'gameAction', { gameId, type: 'play', cardId: 910, targetUid: 'u2' });
  const mine = t.fake.peek(`games/${gameId}/hands/u1`).cards; const theirs = t.fake.peek(`games/${gameId}/hands/u2`).cards;
  assert.equal(mine.length, 2); assert.equal(theirs.length, 2);
  const stolen = mine.find((c) => [920, 921, 922].includes(c.id)); assert.ok(stolen);
  const pub = JSON.stringify(pubGame(t, gameId));
  assert.equal(pub.includes(`"id":${stolen.id},`), false, "o'g'irlangan karta public hujjatda ko'rinmasligi kerak");
  assert.equal(pubGame(t, gameId).lastAction.event.kind, 'steal');
  assert.equal(pubGame(t, gameId).counts.u1, 2);
});
test("MAXSUS KARTALAR (server): DISCARD TWO — 'extra' va 'finish' harakatlari", async () => {
  const t = setup(); const { gameId } = await started(t, { settings: { customCards: ['discard2'] } });
  const st = secret(t, gameId);
  st.currentColor = 'red'; st.discardPile = [{ id: 900, color: 'red', value: '0' }];
  st.hands.u1 = [{ id: 930, color: 'red', value: 'discard2' }, { id: 931, color: 'red', value: '4' }, { id: 932, color: 'blue', value: '4' }];
  putSecret(t, gameId, st);
  await t.run('u1', 'gameAction', { gameId, type: 'play', cardId: 930 });
  assert.deepEqual(pubGame(t, gameId).pendingDiscard, { uid: 'u1', left: 2 });
  assert.equal(await t.fail('u1', 'gameAction', { gameId, type: 'draw' }), 'MUST_FINISH_DISCARD');
  await t.run('u1', 'gameAction', { gameId, type: 'extra', cardId: 931 });
  const g = pubGame(t, gameId);
  assert.equal(g.pendingDiscard, null); assert.equal(g.currentTurn, 'u2'); assert.equal(g.counts.u1, 1);
});
test("MAXSUS KARTALAR (server): COLOR LOCK va WILD ROULETTE parametrlari (lockColor / color) qabul qilinadi", async () => {
  const t = setup(); const { gameId } = await started(t, { settings: { customCards: ['lock', 'roulette'] } });
  const st = secret(t, gameId);
  st.currentColor = 'red'; st.discardPile = [{ id: 900, color: 'red', value: '0' }];
  st.hands.u1 = [{ id: 940, color: 'red', value: 'lock' }, { id: 941, color: 'wild', value: 'roulette' }, { id: 942, color: 'red', value: '9' }];
  putSecret(t, gameId, st);
  assert.equal(await t.fail('u1', 'gameAction', { gameId, type: 'play', cardId: 940 }), 'LOCK_COLOR_REQUIRED');
  await t.run('u1', 'gameAction', { gameId, type: 'play', cardId: 940, lockColor: 'blue' });
  assert.deepEqual(pubGame(t, gameId).lock, { color: 'blue', target: 'u2' });
  const st2 = secret(t, gameId); st2.turnIdx = 0; st2.lock = null; putSecret(t, gameId, st2);
  await t.run('u1', 'gameAction', { gameId, type: 'play', cardId: 941, color: 'green' });
  const g = pubGame(t, gameId);
  assert.equal(g.currentColor, 'green'); assert.ok(g.lastAction.event.amount >= 1 && g.lastAction.event.amount <= 4);
});
test("MAXSUS KARTALAR (server): SHIELD hamma ko'rishi uchun public hujjatga yoziladi", async () => {
  const t = setup(); const { gameId } = await started(t, { settings: { customCards: ['shield'] } });
  const st = secret(t, gameId);
  st.currentColor = 'red'; st.discardPile = [{ id: 900, color: 'red', value: '0' }];
  st.hands.u1 = [{ id: 950, color: 'red', value: 'shield' }, { id: 951, color: 'red', value: '1' }];
  putSecret(t, gameId, st);
  await t.run('u1', 'gameAction', { gameId, type: 'play', cardId: 950 });
  assert.deepEqual(pubGame(t, gameId).shields, ['u1']);
});

test('chiqish: o\'yin davomida chiqqan mag\'lubiyat oladi; 1 kishi qolsa g\'olib bo\'ladi', async () => {
  const t = setup(); const { gameId } = await started(t, { ids: ['u1', 'u2'] });
  await t.run('u2', 'leaveRoom', { gameId });
  const g = pubGame(t, gameId);
  assert.equal(g.status, 'finished'); assert.equal(g.winnerId, 'u1');
  assert.equal(t.fake.peek('users/u2').gamesLost, 1); assert.equal(t.fake.peek('users/u1').gamesWon, 1);
});
test('chiqish: pauzadagi o\'yinda ega chiqsa pauza saqlanadi, yangi ega tayinlanadi', async () => {
  const t = setup(); const { gameId } = await started(t);
  await t.run('u1', 'pauseGame', { gameId });
  await t.run('u1', 'leaveRoom', { gameId });
  const g = pubGame(t, gameId);
  assert.equal(g.paused, true); assert.equal(g.turnDeadline, null); assert.equal(g.hostId, 'u2');
  assert.equal(await t.fail('u1', 'resumeGame', { gameId }), 'NOT_HOST');
  await t.run('u2', 'resumeGame', { gameId });
  assert.ok(pubGame(t, gameId).turnDeadline > t.clock.now);
});
test('vaqt sinxronlash: "time" buyrug\'i server soatini qaytaradi', async () => {
  const t = setup(); assert.deepEqual(await t.run('u1', 'time'), { now: t.clock.now });
});
test("eski 'actions' hujjatlari tozalanadi, yangilari qoladi", async () => {
  const t = setup();
  const old = { __ts: t.clock.now - 20 * 60 * 1000 }; const fresh = { __ts: t.clock.now - 1000 };
  t.fake.store.set('actions/a1', { status: 'done', processedAt: old });
  t.fake.store.set('actions/a2', { status: 'error', processedAt: old });
  t.fake.store.set('actions/a3', { status: 'done', processedAt: fresh });
  t.fake.store.set('actions/a4', { status: 'pending' });
  assert.equal(await t.cmds.cleanupActions(), 2);
  assert.deepEqual([...t.fake.store.keys()].filter((k) => k.startsWith('actions/')).sort(), ['actions/a3', 'actions/a4']);
});
test("ruxsatsiz: boshqa o'yin hujjatiga harakat qilib bo'lmaydi; noma'lum buyruq rad etiladi", async () => {
  const t = setup(); const { gameId } = await started(t);
  assert.equal(await t.fail('intruder', 'gameAction', { gameId, type: 'draw' }), 'NOT_IN_GAME');
  assert.equal(await t.fail('intruder', 'pauseGame', { gameId }), 'NOT_HOST');
  assert.equal(await t.fail('intruder', 'endGame', { gameId }), 'NOT_HOST');
  assert.match(await t.fail('u1', 'dropDatabase', {}), /Noma'lum buyruq/);
  assert.equal(await t.fail('', 'time', {}), 'Foydalanuvchi aniqlanmadi (uid yo‘q)');
});
