import test from 'node:test';
import assert from 'node:assert/strict';
import { createFakeDb } from './fakeDb.js';
import { createCommands } from '../src/server/commands.js';
import { roomView } from '../../src/utils/roomView.js';

function setup() {
  const clock = { now: 1_000_000 };
  const fake = createFakeDb(clock);
  const cmds = createCommands({ db: fake.db, FieldValue: fake.FieldValue, now: () => clock.now, rng: () => 0.5 });
  const run = (uid, command, payload = {}) => cmds.executeAction({ uid, command, payload: { email: `${uid}@x.uz`, name: uid, ...payload } });
  return { fake, run };
}

test('XONA YOPISH: boshlanmagan lobbi yopilganda topCard null — Board ko\'rsatilmasligi kerak (TypeError: reading \'id\' xatosi)', async () => {
  const { fake, run } = setup();
  await run('host', 'ensureProfile'); await run('guest', 'ensureProfile');
  const { gameId, roomCode } = await run('host', 'createRoom', { roomName: 'Yopiladigan', maxPlayers: 4 });
  await run('guest', 'joinRoom', { roomCode });

  const lobby = fake.peek(`games/${gameId}`);
  assert.equal(lobby.status, 'waiting');
  assert.equal(lobby.topCard, null, 'xatoning sharti: lobbi hujjatida topCard yo\'q');
  assert.equal(roomView('ready', lobby, true), 'lobby');

  await run('host', 'closeRoom', { gameId });
  const closed = fake.peek(`games/${gameId}`);
  assert.equal(closed.status, 'closed');
  assert.equal(closed.topCard, null);

  // Xona egasi ham, mehmon ham, begona ham yopilgan xonada Board ko'rmaydi
  for (const inGame of [true, false]) assert.equal(roomView('ready', closed, inGame), 'closing');
  assert.notEqual(roomView('ready', closed, true), 'board');
});

test('XONA YOPISH: o\'ynalayotgan xonani yopib bo\'lmaydi (closed faqat boshlanmagan lobbidan chiqadi), Board esa faqat boshlangan o\'yinda', async () => {
  const { fake, run } = setup();
  await run('a', 'ensureProfile'); await run('b', 'ensureProfile');
  const { gameId, roomCode } = await run('a', 'createRoom', { roomName: 'O\'yin', maxPlayers: 2, settings: { startDelay: 0 } });
  await run('b', 'joinRoom', { roomCode }); await run('b', 'setReady', { gameId, ready: true });
  await run('a', 'startGame', { gameId });
  const playing = fake.peek(`games/${gameId}`);
  assert.equal(roomView('ready', playing, true), 'board');
  assert.ok(playing.topCard, 'boshlangan o\'yinda topCard bor');
  await assert.rejects(() => run('a', 'closeRoom', { gameId }), (e) => e.code === 'GAME_STARTED');
  assert.equal(roomView('ready', fake.peek(`games/${gameId}`), true), 'board');
});

test('XONA KO\'RINISHI: boshqa holatlar avvalgidek ishlaydi', () => {
  const g = (status) => ({ status });
  assert.equal(roomView('loading', null, false), 'loading');
  for (const s of ['denied', 'missing', 'error']) assert.equal(roomView(s, null, false), 'unavailable');
  assert.equal(roomView('ready', g('waiting'), false), 'unavailable'); // a'zo emas
  assert.equal(roomView('ready', g('waiting'), true), 'lobby');
  assert.equal(roomView('ready', g('playing'), true), 'board');
  assert.equal(roomView('ready', g('finished'), true), 'board'); // natijalar oynasi Board ichida
  assert.equal(roomView('ready', g('ended'), true), 'board');
  assert.equal(roomView('ready', g('playing'), false), 'unavailable');
});
