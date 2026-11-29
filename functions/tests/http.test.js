import test from 'node:test';
import assert from 'node:assert/strict';
import { createFakeDb } from './fakeDb.js';
import { createCommandHandler } from '../src/server/http.js';
import { parseServiceAccount } from '../src/server/credentials.js';
import * as E from '../src/game/engine.js';

const TOKENS = {
  tA: { uid: 'u1', email: 'a@x.uz', name: 'Ali' },
  tB: { uid: 'u2', email: 'b@x.uz' },
  tC: { uid: 'u3', email: 'c@x.uz' },
  tX: { uid: 'x/../hack', email: 'x@x.uz' },
};

function setup(opts = {}) {
  const clock = { now: 1_000_000 };
  const fake = createFakeDb(clock);
  const errors = [];
  const handler = createCommandHandler({
    db: fake.db, FieldValue: fake.FieldValue, now: () => clock.now, rng: () => 0.5,
    verifyIdToken: async (t) => { if (!TOKENS[t]) throw new Error('bad token'); return TOKENS[t]; },
    log: { error: (...a) => errors.push(a.join(' ')) },
    ...opts,
  });
  const call = (token, command, payload, extra = {}) =>
    handler({ method: 'POST', headers: token ? { authorization: `Bearer ${token}`, ...(extra.headers || {}) } : { ...(extra.headers || {}) }, body: { command, payload } });
  const ok = async (token, command, payload) => { const r = await call(token, command, payload); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body.result; };
  return { clock, fake, handler, call, ok, errors };
}
async function startedGame(t) {
  await t.ok('tA', 'ensureProfile', {}); await t.ok('tB', 'ensureProfile', {});
  const { gameId, roomCode } = await t.ok('tA', 'createRoom', { roomName: 'HTTP xona', maxPlayers: 2, settings: { startDelay: 0, turnTime: 20 } });
  await t.ok('tB', 'joinRoom', { roomCode }); await t.ok('tB', 'setReady', { gameId, ready: true });
  await t.ok('tA', 'startGame', { gameId });
  return gameId;
}

test('HTTP: token yo\'q yoki yaroqsiz bo\'lsa 401, hech narsa bajarilmaydi', async () => {
  const t = setup();
  assert.equal((await t.call(null, 'time', {})).status, 401);
  const bad = await t.call('nope', 'time', {});
  assert.equal(bad.status, 401); assert.equal(bad.body.code, 'unauthenticated');
  assert.equal((await t.call('tX', 'time', {})).status, 401); // uid formati noto'g'ri
  assert.equal(t.fake.store.size, 0);
});

test('HTTP: OPTIONS (CORS) va noto\'g\'ri metod', async () => {
  const t = setup();
  const o = await t.handler({ method: 'OPTIONS', headers: { origin: 'https://x.web.app' } });
  assert.equal(o.status, 204); assert.equal(o.headers['Access-Control-Allow-Origin'], '*');
  assert.equal((await t.handler({ method: 'GET', headers: {} })).status, 405);
  const strict = setup({ allowedOrigins: ['https://my-uno.web.app'] });
  assert.equal((await strict.handler({ method: 'OPTIONS', headers: { origin: 'https://my-uno.web.app' } })).headers['Access-Control-Allow-Origin'], 'https://my-uno.web.app');
  assert.equal((await strict.handler({ method: 'OPTIONS', headers: { origin: 'https://evil.com' } })).headers['Access-Control-Allow-Origin'], undefined);
});

test('HTTP: so\'rov validatsiyasi (noma\'lum buyruq, timeout, yo\'l-injeksiya, hajm, JSON)', async () => {
  const t = setup();
  assert.equal((await t.call('tA', 'dropDatabase', {})).status, 400);
  assert.equal((await t.call('tA', 'gameAction', { gameId: 'abc', type: 'timeout' })).status, 400); // erta o'tkazib yuborish yo'q
  assert.equal((await t.call('tA', 'gameAction', { gameId: 'abc', type: 'hack' })).status, 400);
  assert.equal((await t.call('tA', 'joinRoom', { gameId: 'a/secret/engine' })).status, 400);
  assert.equal((await t.call('tA', 'kickPlayer', { gameId: 'abc', targetUid: '../users/u2' })).status, 400);
  assert.equal((await t.call('tA', 'joinRoom', { roomCode: 'AB/CD' })).status, 400);
  assert.equal((await t.call('tA', 'createRoom', { roomName: 'x'.repeat(20_000) })).status, 413);
  assert.equal((await t.handler({ method: 'POST', headers: { authorization: 'Bearer tA' }, body: '{bad json' })).status, 400);
  assert.equal((await t.handler({ method: 'POST', headers: { authorization: 'Bearer tA' }, body: [1, 2] })).status, 400);
  assert.equal((await t.handler({ method: 'POST', headers: { authorization: 'Bearer tA' }, body: JSON.stringify({ command: 'time' }) })).status, 200); // satr ko'rinishidagi body ham
});

test('HTTP: shaxs faqat token\'dan olinadi (mijoz yuborgan uid/email e\'tiborga olinmaydi)', async () => {
  const t = setup();
  await t.ok('tA', 'ensureProfile', { uid: 'u2', email: 'evil@x.uz', username: 'Ali' });
  assert.equal(t.fake.peek('users/u2'), undefined);
  assert.equal(t.fake.peek('users/u1').email, 'a@x.uz');
});

test('HTTP: GameError -> 400 + kod; kutilmagan xato -> 500 va ichki matn oshkor bo\'lmaydi', async () => {
  const t = setup();
  await t.ok('tA', 'ensureProfile', {}); await t.ok('tB', 'ensureProfile', {});
  const { gameId } = await t.ok('tA', 'createRoom', { roomName: 'Xona', maxPlayers: 2 });
  const r = await t.call('tB', 'startGame', { gameId });
  assert.equal(r.status, 400); assert.equal(r.body.code, 'NOT_HOST'); assert.equal(r.body.ok, false);
  t.fake.store.set('games/broken', {}); // buzilgan hujjat -> TypeError
  const e = await t.call('tB', 'joinRoom', { gameId: 'broken' });
  assert.equal(e.status, 500); assert.equal(e.body.code, 'SERVER_ERROR');
  assert.equal(/playerIds|undefined|TypeError/.test(e.body.error), false);
  assert.ok(t.errors.length >= 1);
});

test('HTTP: tezlik cheklovi har bir foydalanuvchi uchun alohida', async () => {
  const t = setup({ rateLimit: { max: 3, windowMs: 10_000 } });
  for (let i = 0; i < 3; i++) assert.equal((await t.call('tA', 'time', {})).status, 200);
  const r = await t.call('tA', 'time', {});
  assert.equal(r.status, 429); assert.equal(r.body.code, 'RATE_LIMITED');
  assert.equal((await t.call('tB', 'time', {})).status, 200);
  t.clock.now += 10_001;
  assert.equal((await t.call('tA', 'time', {})).status, 200);
});

test('HTTP: to\'liq oqim — xona, o\'yin, karta olish; boshqa o\'yinchining qo\'li maxfiy qoladi', async () => {
  const t = setup();
  const gameId = await startedGame(t);
  const pub = t.fake.peek(`games/${gameId}`);
  assert.equal(pub.status, 'playing'); assert.equal(pub.currentTurn, 'u1');
  const before = t.fake.peek(`games/${gameId}/hands/u1`).cards.length;
  const wrong = await t.call('tB', 'gameAction', { gameId, type: 'draw' });
  assert.equal(wrong.status, 400); assert.equal(wrong.body.code, 'NOT_YOUR_TURN');
  await t.ok('tA', 'gameAction', { gameId, type: 'draw' });
  assert.equal(t.fake.peek(`games/${gameId}/hands/u1`).cards.length, before + 1);
  assert.equal(JSON.stringify(t.fake.peek(`games/${gameId}`)).includes('"drawPile"'), false);
  assert.equal(typeof (await t.ok('tA', 'time', {})).now, 'number');
});

test('EXPIRE: muddat server soati bo\'yicha; faqat a\'zo; ikki marta ishlamaydi; pauzada ishlamaydi', async () => {
  const t = setup();
  const gameId = await startedGame(t);
  const dl = t.fake.peek(`games/${gameId}`).turnDeadline;
  assert.deepEqual(await t.ok('tB', 'expire', { gameId }), { fired: false }); // erta
  t.clock.now = dl - 1;
  assert.deepEqual(await t.ok('tB', 'expire', { gameId }), { fired: false });
  const outsider = await t.call('tC', 'expire', { gameId });
  assert.equal(outsider.status, 400); assert.equal(outsider.body.code, 'NOT_IN_GAME');
  assert.equal((await t.call('tA', 'expire', { gameId: 'yoq' })).body.code, 'ROOM_NOT_FOUND');
  t.clock.now = dl + 5;
  assert.deepEqual(await t.ok('tB', 'expire', { gameId }), { fired: true });
  const g = t.fake.peek(`games/${gameId}`);
  assert.equal(g.lastAction.type, 'timeout'); assert.equal(g.lastAction.uid, 'u1'); assert.ok(g.turnDeadline > dl);
  assert.deepEqual(await t.ok('tA', 'expire', { gameId }), { fired: false }); // ikkinchi mijoz — hech narsa o'zgarmaydi
  await t.ok('tA', 'pauseGame', { gameId }).catch(() => {}); // navbat o'zgargan; ega u1 — pauza mumkin
  t.clock.now += 999_999;
  assert.deepEqual(await t.ok('tB', 'expire', { gameId }), { fired: false });
});

test('YOZUVLAR: faqat o\'zgargan qo\'l hujjati qayta yoziladi (Firestore kvotasi tejaladi)', async () => {
  const t = setup();
  const gameId = await startedGame(t);
  t.fake.store.set(`games/${gameId}/hands/u2`, { cards: 'SENTINEL' }); // agar qayta yozilsa, yo'qoladi
  await t.ok('tA', 'gameAction', { gameId, type: 'draw' });
  assert.equal(t.fake.peek(`games/${gameId}/hands/u2`).cards, 'SENTINEL');
  assert.ok(Array.isArray(t.fake.peek(`games/${gameId}/hands/u1`).cards));
});

test('CREDENTIALS: JSON, base64 va \\n bilan yozilgan kalit; noto\'g\'ri qiymatlar rad etiladi', () => {
  const sa = { project_id: 'p', client_email: 'a@p.iam.gserviceaccount.com', private_key: '-----BEGIN-----\nABC\n-----END-----\n' };
  assert.equal(parseServiceAccount(JSON.stringify(sa)).project_id, 'p');
  assert.equal(parseServiceAccount(Buffer.from(JSON.stringify(sa)).toString('base64')).client_email, sa.client_email);
  const escaped = JSON.stringify({ ...sa, private_key: '-----BEGIN-----\\nABC\\n-----END-----' });
  assert.equal(parseServiceAccount(escaped).private_key.includes('\n'), true);
  assert.throws(() => parseServiceAccount(''), /o'rnatilmagan/);
  assert.throws(() => parseServiceAccount('{bad'), /yaroqsiz/);
  assert.throws(() => parseServiceAccount(JSON.stringify({ project_id: 'p' })), /client_email/);
});

test('RNG: secureRandom [0,1) oralig\'ida; shuffle — almashtirish (permutatsiya), rng berilsa deterministik', () => {
  for (let i = 0; i < 1000; i++) { const r = E.secureRandom(); assert.ok(r >= 0 && r < 1); }
  const deck = E.buildDeck(['swap']);
  const s = E.shuffle(deck);
  assert.equal(s.length, deck.length);
  assert.deepEqual(s.map((c) => c.id).sort((a, b) => a - b), deck.map((c) => c.id).sort((a, b) => a - b));
  assert.notDeepEqual(s.map((c) => c.id), deck.map((c) => c.id));
  assert.deepEqual(E.shuffle([1, 2, 3, 4], () => 0), E.shuffle([1, 2, 3, 4], () => 0));
});
