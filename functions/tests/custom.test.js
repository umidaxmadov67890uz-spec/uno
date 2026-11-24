import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../src/game/engine.js';

const c = (id, color, value) => ({ id, color, value });
const code = (fn) => { try { fn(); } catch (e) { return e.code; } };
/** 3 kishilik tayyor holat: a, b, c. Yuqori karta: qizil 0, faol rang: qizil. */
function mk(over = {}) {
  return {
    order: ['a', 'b', 'c'],
    hands: {
      a: [c(1, 'red', '5'), c(2, 'blue', '3'), c(3, 'green', '8')],
      b: [c(4, 'red', '7'), c(5, 'green', '1'), c(6, 'blue', '2')],
      c: [c(7, 'yellow', '2'), c(8, 'yellow', '9')],
    },
    drawPile: Array.from({ length: 20 }, (_, i) => c(100 + i, i % 2 ? 'blue' : 'yellow', String(i % 10))),
    discardPile: [c(10, 'red', '0')],
    currentColor: 'red', direction: 1, turnIdx: 0, drewCardId: null, pendingChallenge: null,
    unoPending: null, unoCalled: {}, winner: null, rules: { challenge: true },
    custom: [], shields: {}, lock: null, extra: null, pendingDiscard: null, event: null, ...over,
  };
}
const give = (s, uid, ...cards) => { s.hands[uid].push(...cards); return s; };
const cur = E.currentPlayer;

// ---------------------------------------------------------------- deste
test("maxsus kartalar standart holatda o'chirilgan", () => {
  assert.equal(E.buildDeck().length, 108);
  assert.equal(E.buildDeck([]).length, 108);
  const g = E.createGame(['a', 'b']);
  assert.deepEqual(g.custom, []);
  assert.equal([...g.drawPile, ...Object.values(g.hands).flat(), ...g.discardPile].some(E.isCustom), false);
});
test("yoqilgan karta turlari destaga qo'shiladi, id lar noyob", () => {
  const all = E.buildDeck(E.CUSTOM_KEYS);
  const extra = Object.values(E.CUSTOM_CARDS).reduce((a, d) => a + d.copies, 0);
  assert.equal(all.length, 108 + extra);
  assert.equal(new Set(all.map((x) => x.id)).size, all.length);
  assert.equal(E.buildDeck(['swap']).filter((x) => x.value === 'swap').length, 2);
  assert.equal(E.buildDeck(['shield', 'bogus']).length, 108 + 4);
  assert.ok(E.buildDeck(['roulette']).filter((x) => x.value === 'roulette').every((x) => x.color === 'wild'));
});
test("boshlang'ich karta maxsus bo'lmaydi", () => {
  for (let i = 0; i < 30; i++) assert.equal(E.isCustom(E.topCard(E.createGame(['a', 'b'], { custom: E.CUSTOM_KEYS }))), false);
});

// ---------------------------------------------------------------- SWAP
test('SWAP: qo\'llar almashadi, navbat keyingiga', () => {
  const s = give(mk(), 'a', c(20, 'red', 'swap'));
  const r = E.playCard(s, 'a', 20, undefined, { targetUid: 'c' });
  assert.deepEqual(r.hands.a.map((x) => x.id), [7, 8]);
  assert.deepEqual(r.hands.c.map((x) => x.id), [1, 2, 3]);
  assert.equal(cur(r), 'b');
  assert.deepEqual(E.publicView(r).counts, { a: 2, b: 3, c: 3 });
  assert.equal(r.event.kind, 'swap');
});
test('SWAP: o\'zini yoki noto\'g\'ri o\'yinchini tanlab bo\'lmaydi; oxirgi karta bo\'la olmaydi', () => {
  const s = give(mk(), 'a', c(20, 'red', 'swap'));
  assert.equal(code(() => E.playCard(s, 'a', 20, undefined, { targetUid: 'a' })), 'BAD_TARGET');
  assert.equal(code(() => E.playCard(s, 'a', 20, undefined, { targetUid: 'zzz' })), 'BAD_TARGET');
  assert.equal(code(() => E.playCard(s, 'a', 20)), 'BAD_TARGET');
  const last = mk(); last.hands.a = [c(20, 'red', 'swap')];
  assert.equal(code(() => E.playCard(last, 'a', 20, undefined, { targetUid: 'b' })), 'CANNOT_FINISH_WITH');
});
test('SWAP: karta rang/qiymat bo\'yicha tashlanadi', () => {
  const s = give(mk(), 'a', c(20, 'blue', 'swap'));
  assert.equal(code(() => E.playCard(s, 'a', 20, undefined, { targetUid: 'b' })), 'ILLEGAL_CARD');
});

// ---------------------------------------------------------------- ROTATE
test('ROTATE: qo\'llar o\'yin yo\'nalishi bo\'yicha uzatiladi (3 kishi, soat yo\'nalishi)', () => {
  const s = give(mk(), 'a', c(20, 'red', 'rotate'));
  const before = structuredClone(s.hands);
  const r = E.playCard(s, 'a', 20);
  const ids = (u) => r.hands[u].map((x) => x.id);
  // a (bo'sh qoldi: 3 karta) -> b; b -> c; c -> a
  assert.deepEqual(ids('b'), before.a.filter((x) => x.id !== 20).map((x) => x.id));
  assert.deepEqual(ids('c'), before.b.map((x) => x.id));
  assert.deepEqual(ids('a'), before.c.map((x) => x.id));
  assert.equal(cur(r), 'b');
});
test('ROTATE: teskari yo\'nalishda va 2 kishida', () => {
  const s = give(mk({ direction: -1 }), 'a', c(20, 'red', 'rotate'));
  const r = E.playCard(s, 'a', 20);
  assert.deepEqual(r.hands.c.map((x) => x.id), [1, 2, 3]);
  assert.deepEqual(r.hands.a.map((x) => x.id), [4, 5, 6]);
  const two = mk({ order: ['a', 'b'], hands: { a: [c(1, 'red', '5'), c(20, 'red', 'rotate')], b: [c(4, 'red', '7'), c(5, 'red', '1'), c(6, 'red', '2')] } });
  const r2 = E.playCard(two, 'a', 20);
  assert.equal(r2.hands.a.length, 3); assert.equal(r2.hands.b.length, 1);
});
test('ROTATE: jami kartalar soni o\'zgarmaydi', () => {
  const s = give(mk(), 'a', c(20, 'red', 'rotate'));
  const r = E.playCard(s, 'a', 20);
  const total = (st) => Object.values(st.hands).flat().length;
  assert.equal(total(r), total(s) - 1);
});

// ---------------------------------------------------------------- SHIELD
test('SHIELD: himoya beradi (hammaga ko\'rinadi), navbat keyingiga o\'tadi', () => {
  const r = E.playCard(give(mk(), 'a', c(20, 'red', 'shield')), 'a', 20);
  assert.deepEqual(E.publicView(r).shields, ['a']);
  assert.equal(cur(r), 'b');
});
test('SHIELD: ikkinchi shield — ALREADY_SHIELDED', () => {
  const s = give(mk({ shields: { a: true } }), 'a', c(20, 'red', 'shield'));
  assert.equal(code(() => E.playCard(s, 'a', 20)), 'ALREADY_SHIELDED');
});
test('SHIELD: +2 ni bekor qiladi (karta olmaydi, navbatini yo\'qotadi, himoya sarflanadi)', () => {
  const s = give(mk({ shields: { b: true } }), 'a', c(20, 'red', 'draw2'));
  const r = E.playCard(s, 'a', 20);
  assert.equal(r.hands.b.length, 3); assert.equal(r.shields.b, undefined);
  assert.equal(cur(r), 'c'); assert.equal(r.event.kind, 'shield');
});
test('SHIELD: Wild +4 ni e\'tiroz bosqichisiz bekor qiladi', () => {
  const s = give(mk({ shields: { b: true } }), 'a', c(20, 'wild', 'wild4'));
  const r = E.playCard(s, 'a', 20, 'green');
  assert.equal(r.pendingChallenge, null); assert.equal(r.hands.b.length, 3);
  assert.equal(cur(r), 'c'); assert.equal(r.currentColor, 'green');
});
test('SHIELD: Hammaga bittadan, Steal, Roulette ga qarshi ishlaydi', () => {
  let r = E.playCard(give(mk({ shields: { b: true } }), 'a', c(20, 'red', 'drawall')), 'a', 20);
  assert.deepEqual([r.hands.b.length, r.hands.c.length], [3, 3]); assert.deepEqual(r.event.blocked, ['b']);
  r = E.playCard(give(mk({ shields: { c: true } }), 'a', c(21, 'red', 'steal')), 'a', 21, undefined, { targetUid: 'c' });
  assert.equal(r.hands.c.length, 2); assert.equal(r.hands.a.length, 3); assert.equal(r.shields.c, undefined);
  r = E.playCard(give(mk({ shields: { b: true } }), 'a', c(22, 'wild', 'roulette')), 'a', 22, 'blue', { rng: () => 0.99 });
  assert.equal(r.hands.b.length, 3); assert.equal(cur(r), 'c');
});
test('SHIELD: UNO jarimasiga qarshi ishlamaydi', () => {
  const s = mk({ shields: { a: true } }); s.hands.a = [c(1, 'red', '5'), c(2, 'red', '6')];
  const r = E.playCard(s, 'a', 1);
  const caught = E.catchUno(r, 'b', 'a');
  assert.equal(caught.hands.a.length, 3);
});

// ---------------------------------------------------------------- DOUBLE
test('DOUBLE: yana bir navbat, zanjir yo\'q', () => {
  const s = give(mk(), 'a', c(20, 'red', 'double'), c(21, 'red', 'double'));
  let r = E.playCard(s, 'a', 20);
  assert.equal(cur(r), 'a'); assert.equal(r.extra, 'a');
  r = E.playCard(r, 'a', 21); // qo'shimcha navbatda yana double: yangi navbat bermaydi
  assert.equal(cur(r), 'b'); assert.equal(r.extra, null); assert.equal(r.event.kind, 'doubleNone');
});
test('DOUBLE: qo\'shimcha navbatda oddiy karta tashlansa navbat o\'tadi; keyingi double yana ishlaydi', () => {
  let r = E.playCard(give(mk(), 'a', c(20, 'red', 'double')), 'a', 20);
  r = E.playCard(r, 'a', 1);
  assert.equal(cur(r), 'b'); assert.equal(r.extra, null);
  // navbat aylanib kelganda yana double ishlaydi
  const s = give(mk(), 'a', c(22, 'red', 'double'));
  assert.equal(cur(E.playCard(s, 'a', 22)), 'a');
});
test('DOUBLE: qo\'shimcha navbatda karta olish ham navbatni yakunlaydi', () => {
  let r = E.playCard(give(mk({ drawPile: [c(50, 'blue', '9')] }), 'a', c(20, 'red', 'double')), 'a', 20);
  r = E.drawCard(r, 'a');
  assert.equal(cur(r), 'b'); assert.equal(r.extra, null);
});

// ---------------------------------------------------------------- DRAW ALL
test('EVERYONE DRAW ONE: hamma raqib bittadan oladi, navbat odatdagidek', () => {
  const r = E.playCard(give(mk(), 'a', c(20, 'red', 'drawall')), 'a', 20);
  assert.deepEqual([r.hands.a.length, r.hands.b.length, r.hands.c.length], [3, 4, 3]);
  assert.equal(cur(r), 'b');
});

// ---------------------------------------------------------------- STEAL
test('CARD STEAL: server tasodifiy karta oladi, o\'g\'irlangan karta boshqalarga ochilmaydi', () => {
  const s = give(mk(), 'a', c(20, 'red', 'steal'));
  const r = E.playCard(s, 'a', 20, undefined, { targetUid: 'b', rng: () => 0.5 }); // 3 ta ichida indeks 1
  assert.equal(r.hands.a.length, 4); assert.equal(r.hands.b.length, 2);
  assert.ok(r.hands.a.some((x) => x.id === 5));
  assert.equal(JSON.stringify(E.publicView(r)).includes('"id":5'), false);
  assert.deepEqual(r.event, { kind: 'steal', from: 'b', to: 'a' });
  assert.equal(cur(r), 'b');
});
test('CARD STEAL: noto\'g\'ri nishon', () => {
  const s = give(mk(), 'a', c(20, 'red', 'steal'));
  assert.equal(code(() => E.playCard(s, 'a', 20)), 'BAD_TARGET');
  assert.equal(code(() => E.playCard(s, 'a', 20, undefined, { targetUid: 'a' })), 'BAD_TARGET');
  s.hands.b = [];
  assert.equal(code(() => E.playCard(s, 'a', 20, undefined, { targetUid: 'b' })), 'TARGET_EMPTY');
});
test('CARD STEAL: o\'yinchi qaysi karta olinishini tanlay olmaydi (rng server beradi)', () => {
  const picks = new Set();
  for (let i = 0; i < 3; i++) {
    const s = give(mk(), 'a', c(20, 'red', 'steal'));
    const r = E.playCard(s, 'a', 20, undefined, { targetUid: 'b', rng: () => i / 3 + 0.01 });
    picks.add(r.hands.a.find((x) => [4, 5, 6].includes(x.id)).id);
  }
  assert.equal(picks.size, 3);
});

// ---------------------------------------------------------------- LOCK
test('COLOR LOCK: rang tanlash shart, keyingi o\'yinchi bloklangan rangni tashlay olmaydi', () => {
  const s = give(mk(), 'a', c(20, 'red', 'lock'));
  assert.equal(code(() => E.playCard(s, 'a', 20)), 'LOCK_COLOR_REQUIRED');
  const r = E.playCard(s, 'a', 20, undefined, { lockColor: 'red' });
  assert.deepEqual(r.lock, { color: 'red', target: 'b' });
  assert.equal(cur(r), 'b');
  assert.equal(code(() => E.playCard(r, 'b', 4)), 'COLOR_LOCKED'); // qizil 7 — faol rang bo'yicha mos, lekin bloklangan
  // boshqa rangdagi mos karta (qiymat bo'yicha) tashlanadi? top = qizil lock; b da lock yo'q -> faqat wild yoki boshqa rangli lock
  const r2 = E.playCard(give(structuredClone(r), 'b', c(30, 'blue', 'lock')), 'b', 30, undefined, { lockColor: 'green' });
  assert.equal(cur(r2), 'c'); assert.equal(r2.currentColor, 'blue');
});
test('COLOR LOCK: bloklangan rang kartasi olinganda avtomatik o\'tadi; blok keyingi navbatdan keyin tugaydi', () => {
  const r = E.playCard(give(mk({ drawPile: [c(60, 'red', '9')] }), 'a', c(20, 'red', 'lock')), 'a', 20, undefined, { lockColor: 'red' });
  const d = E.drawCard(r, 'b'); // qizil 9 olindi — bloklangan, tashlab bo'lmaydi
  assert.equal(d.drewCardId, null); assert.equal(cur(d), 'c'); assert.equal(d.lock, null);
});
test('COLOR LOCK: wild kartani bloklangan rangda ham tashlash mumkin', () => {
  const r = E.playCard(give(mk(), 'a', c(20, 'red', 'lock')), 'a', 20, undefined, { lockColor: 'red' });
  const w = E.playCard(give(r, 'b', c(31, 'wild', 'wild')), 'b', 31, 'green');
  assert.equal(w.currentColor, 'green'); assert.equal(w.lock, null);
});

// ---------------------------------------------------------------- DISCARD TWO
test('DISCARD TWO: ko\'pi bilan 2 ta mos (faol rang) karta, so\'ng navbat o\'tadi', () => {
  const s = mk(); s.hands.a = [c(20, 'red', 'discard2'), c(1, 'red', '5'), c(11, 'red', '6'), c(12, 'red', '7'), c(2, 'blue', '3')];
  let r = E.playCard(s, 'a', 20);
  assert.deepEqual(r.pendingDiscard, { uid: 'a', left: 2 }); assert.equal(cur(r), 'a');
  assert.equal(code(() => E.drawCard(r, 'a')), 'MUST_FINISH_DISCARD');
  assert.equal(code(() => E.playCard(r, 'a', 1)), 'MUST_FINISH_DISCARD');
  assert.equal(code(() => E.discardExtra(r, 'a', 2)), 'ILLEGAL_CARD'); // ko'k — mos emas
  r = E.discardExtra(r, 'a', 1);
  assert.equal(cur(r), 'a'); assert.equal(r.pendingDiscard.left, 1);
  r = E.discardExtra(r, 'a', 11);
  assert.equal(cur(r), 'b'); assert.equal(r.pendingDiscard, null);
  assert.equal(r.hands.a.length, 2); assert.equal(E.topCard(r).id, 11);
});
test('DISCARD TWO: mos karta bo\'lmasa darhol navbat o\'tadi; ixtiyoriy yakunlash', () => {
  const s = give(mk(), 'a', c(20, 'red', 'discard2')); s.hands.a = s.hands.a.filter((x) => x.color !== 'red' || x.id === 20);
  const r = E.playCard(s, 'a', 20);
  assert.equal(r.pendingDiscard, null); assert.equal(cur(r), 'b');
  const s2 = give(mk(), 'a', c(20, 'red', 'discard2'));
  let r2 = E.playCard(s2, 'a', 20);
  assert.ok(r2.pendingDiscard);
  r2 = E.finishDiscard(r2, 'a');
  assert.equal(cur(r2), 'b'); assert.equal(r2.hands.a.length, 3);
  assert.equal(code(() => E.finishDiscard(r2, 'b')), 'NO_DISCARD_PENDING');
});
test("DISCARD TWO: g'alaba barcha effektlardan keyin aniqlanadi", () => {
  const s = mk(); s.hands.a = [c(20, 'red', 'discard2'), c(1, 'red', '5'), c(11, 'red', '6')];
  let r = E.playCard(s, 'a', 20);
  assert.equal(r.winner, null);
  r = E.discardExtra(r, 'a', 1);
  assert.equal(r.winner, null);
  r = E.discardExtra(r, 'a', 11);
  assert.equal(r.winner, 'a');
  // oxirgi karta discard2 bo'lsa — darhol g'olib
  const last = mk(); last.hands.a = [c(20, 'red', 'discard2')];
  assert.equal(E.playCard(last, 'a', 20).winner, 'a');
});
test('DISCARD TWO: vaqt tugasa avtomatik yakunlanadi', () => {
  const r = E.autoMove(E.playCard(give(mk(), 'a', c(20, 'red', 'discard2')), 'a', 20));
  assert.equal(cur(r), 'b'); assert.equal(r.pendingDiscard, null);
});

// ---------------------------------------------------------------- REVERSE SKIP
test('REVERSE SKIP: 3 kishi — yo\'nalish o\'zgaradi va yangi yo\'nalishdagi keyingi o\'tkaziladi', () => {
  const r = E.playCard(give(mk(), 'a', c(20, 'red', 'revskip')), 'a', 20);
  assert.equal(r.direction, -1);
  // a dan teskari: c keyingi, b undan keyin; c o'tkaziladi => b
  assert.equal(cur(r), 'b');
});
test('REVERSE SKIP: 2 kishi — navbat o\'ziga qaytadi', () => {
  const two = mk({ order: ['a', 'b'], hands: { a: [c(20, 'red', 'revskip'), c(1, 'red', '5')], b: [c(4, 'red', '7')] } });
  const r = E.playCard(two, 'a', 20);
  assert.equal(r.direction, -1); assert.equal(cur(r), 'a');
});

// ---------------------------------------------------------------- ROULETTE
test('WILD ROULETTE: rang tanlanadi, jarima 1..4, navbat o\'tkaziladi', () => {
  const s = give(mk(), 'a', c(20, 'wild', 'roulette'));
  assert.equal(code(() => E.playCard(s, 'a', 20)), 'COLOR_REQUIRED');
  const seen = new Set();
  for (const x of [0, 0.3, 0.6, 0.99]) {
    const r = E.playCard(s, 'a', 20, 'yellow', { rng: () => x });
    seen.add(r.event.amount);
    assert.equal(r.hands.b.length, 3 + r.event.amount);
    assert.equal(r.currentColor, 'yellow'); assert.equal(cur(r), 'c'); assert.equal(r.event.target, 'b');
  }
  assert.deepEqual([...seen].sort(), [1, 2, 3, 4]);
});
test('WILD ROULETTE: standart (rng bermaganda) miqdor har doim 1..4', () => {
  for (let i = 0; i < 50; i++) {
    const r = E.playCard(give(mk(), 'a', c(20, 'wild', 'roulette')), 'a', 20, 'red');
    assert.ok(r.event.amount >= 1 && r.event.amount <= 4);
  }
});

// ---------------------------------------------------------------- umumiy
test("maxsus kartalar maxfiylikni buzmaydi: publicView da qo'llar yo'q", () => {
  const r = E.playCard(give(mk(), 'a', c(20, 'red', 'rotate')), 'a', 20);
  const pv = JSON.stringify(E.publicView(r));
  assert.equal(pv.includes('"hands"'), false);
  assert.equal(pv.includes('"drawPile"'), false);
});
test("eski o'yin holati (yangi maydonlarsiz) ham ishlaydi", () => {
  const old = mk(); for (const k of ['custom', 'shields', 'lock', 'extra', 'pendingDiscard', 'event']) delete old[k];
  const r = E.playCard(old, 'a', 1);
  assert.equal(cur(r), 'b');
  assert.ok(Array.isArray(E.publicView(r).shields));
});
test('removePlayer: shield va qo\'shimcha holatlar tozalanadi', () => {
  const s = mk({ shields: { b: true }, lock: { color: 'red', target: 'b' } });
  const r = E.removePlayer(s, 'b');
  assert.equal(r.shields.b, undefined); assert.equal(r.lock, null);
});
