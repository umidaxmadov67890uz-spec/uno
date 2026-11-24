import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../src/game/engine.js';

const c = (id, color, value) => ({ id, color, value });
function mk(over = {}) {
  return {
    order: ['a', 'b', 'c'],
    hands: { a: [c(1, 'red', '5'), c(2, 'blue', '3')], b: [c(3, 'red', '7'), c(4, 'green', '1')], c: [c(5, 'yellow', '2'), c(6, 'yellow', '9')] },
    drawPile: [c(20, 'blue', '1'), c(21, 'green', '4'), c(22, 'red', '8'), c(23, 'yellow', '6'), c(24, 'blue', '9'), c(25, 'green', '9'), c(26, 'red', '2'), c(27, 'blue', '2')],
    discardPile: [c(10, 'red', '0')],
    currentColor: 'red', direction: 1, turnIdx: 0, drewCardId: null, pendingChallenge: null,
    unoPending: null, unoCalled: {}, winner: null, rules: { challenge: true }, ...over,
  };
}
const code = (fn) => { try { fn(); } catch (e) { return e.code; } };

test('deste 108 karta', () => {
  const d = E.buildDeck();
  assert.equal(d.length, 108);
  assert.equal(new Set(d.map((x) => x.id)).size, 108);
  assert.equal(d.filter((x) => x.value === 'wild4').length, 4);
});
test("o'yin boshlanishi: 7 tadan karta, raqamli birinchi karta", () => {
  const s = E.createGame(['a', 'b', 'c', 'd']);
  assert.ok(s.order.every((u) => s.hands[u].length === 7));
  assert.equal(s.drawPile.length, 108 - 28 - 1);
  assert.match(E.topCard(s).value, /^[0-9]$/);
});
test("mos kelmaydigan kartani tashlab bo'lmaydi", () => {
  assert.equal(code(() => E.playCard(mk(), 'a', 2)), 'ILLEGAL_CARD');
});
test('navbat boshqaniki', () => assert.equal(code(() => E.playCard(mk(), 'b', 3)), 'NOT_YOUR_TURN'));
test('rang bo\'yicha tashlash', () => {
  const s = E.playCard(mk(), 'a', 1);
  assert.equal(E.currentPlayer(s), 'b');
  assert.equal(E.topCard(s).id, 1);
  assert.equal(s.hands.a.length, 1);
});
test('skip', () => {
  const s = mk(); s.hands.a.push(c(30, 'red', 'skip'));
  assert.equal(E.currentPlayer(E.playCard(s, 'a', 30)), 'c');
});
test('reverse (3 kishi) va 2 kishi', () => {
  const s = mk(); s.hands.a.push(c(30, 'red', 'reverse'));
  const r = E.playCard(s, 'a', 30);
  assert.equal(r.direction, -1); assert.equal(E.currentPlayer(r), 'c');
  const two = mk({ order: ['a', 'b'], hands: { a: [c(1, 'red', 'reverse'), c(2, 'red', '1')], b: [c(3, 'red', '7')] } });
  assert.equal(E.currentPlayer(E.playCard(two, 'a', 1)), 'a');
});
test('draw2: keyingi 2 ta oladi va navbatini yo\'qotadi', () => {
  const s = mk(); s.hands.a.push(c(30, 'red', 'draw2'));
  const r = E.playCard(s, 'a', 30);
  assert.equal(r.hands.b.length, 4); assert.equal(E.currentPlayer(r), 'c');
});
test('wild rang tanlashni talab qiladi', () => {
  const s = mk(); s.hands.a.push(c(30, 'wild', 'wild'));
  assert.equal(code(() => E.playCard(s, 'a', 30)), 'COLOR_REQUIRED');
  const r = E.playCard(s, 'a', 30, 'blue');
  assert.equal(r.currentColor, 'blue'); assert.equal(E.currentPlayer(r), 'b');
});
test('wild4: qabul qilish', () => {
  const s = mk(); s.hands.a = [c(30, 'wild', 'wild4'), c(2, 'blue', '3')];
  let r = E.playCard(s, 'a', 30, 'green');
  assert.ok(r.pendingChallenge); assert.equal(r.pendingChallenge.legal, true);
  assert.equal(code(() => E.drawCard(r, 'b')), 'MUST_RESPOND');
  r = E.respondWild4(r, 'b', false);
  assert.equal(r.hands.b.length, 6); assert.equal(E.currentPlayer(r), 'c');
});
test("wild4: noqonuniy bo'lsa e'tiroz o'rinli", () => {
  const s = mk(); s.hands.a = [c(30, 'wild', 'wild4'), c(1, 'red', '5')];
  let r = E.playCard(s, 'a', 30, 'green');
  assert.equal(r.pendingChallenge.legal, false);
  r = E.respondWild4(r, 'b', true);
  assert.equal(r.hands.a.length, 5); assert.equal(E.currentPlayer(r), 'b');
});
test("wild4: qonuniy bo'lsa e'tiroz 6 ta karta", () => {
  const s = mk(); s.hands.a = [c(30, 'wild', 'wild4'), c(2, 'blue', '3')];
  let r = E.playCard(s, 'a', 30, 'green');
  r = E.respondWild4(r, 'b', true);
  assert.equal(r.hands.b.length, 8); assert.equal(E.currentPlayer(r), 'c');
});
test('karta olish: mos kelsa tashlash, bo\'lmasa navbat o\'tadi', () => {
  let r = E.drawCard(mk(), 'a'); // 27: blue 2 -> mos emas
  assert.equal(E.currentPlayer(r), 'b');
  const s = mk({ drawPile: [c(40, 'red', '9')] });
  r = E.drawCard(s, 'a');
  assert.equal(r.drewCardId, 40);
  assert.equal(code(() => E.playCard(r, 'a', 1)), 'PLAY_DRAWN_OR_PASS');
  assert.equal(E.currentPlayer(E.passTurn(r, 'a')), 'b');
  assert.equal(E.topCard(E.playCard(r, 'a', 40)).id, 40);
  assert.equal(code(() => E.drawCard(r, 'a')), 'ALREADY_DREW');
});
test('draw pile tugaganda discard aralashtiriladi', () => {
  const s = mk({ drawPile: [], discardPile: [c(10, 'blue', '0'), c(11, 'blue', '1'), c(12, 'red', '4')] });
  const r = E.drawCard(s, 'a');
  assert.equal(r.discardPile.length, 1);
  assert.equal(r.hands.a.length, 3);
});
test('UNO: demasa jarima, desa jarima yo\'q', () => {
  let r = E.playCard(mk(), 'a', 1);
  assert.equal(r.unoPending, 'a');
  const caught = E.catchUno(r, 'b', 'a');
  assert.equal(caught.hands.a.length, 3);
  r = E.callUno(r, 'a');
  assert.equal(r.unoPending, null);
  assert.equal(code(() => E.catchUno(r, 'b', 'a')), 'NOTHING_TO_CATCH');
  let pre = E.callUno(mk(), 'a'); // 2 ta karta + navbati
  pre = E.playCard(pre, 'a', 1);
  assert.equal(pre.unoPending, null);
  assert.equal(code(() => E.callUno(mk(), 'b')), 'UNO_NOT_ALLOWED');
});
test('keyingi o\'yinchi harakat qilsa UNO oynasi yopiladi', () => {
  let r = E.playCard(mk(), 'a', 1);
  r = E.drawCard(r, 'b');
  assert.equal(r.unoPending, null);
});
test("g'olib aniqlanadi", () => {
  const s = mk(); s.hands.a = [c(1, 'red', '5')];
  const r = E.playCard(s, 'a', 1);
  assert.equal(r.winner, 'a');
  assert.equal(code(() => E.drawCard(r, 'b')), 'GAME_OVER');
  assert.equal(E.scoreWinner(r), 7 + 1 + 2 + 9);
});
test('autoMove va removePlayer', () => {
  const r = E.autoMove(mk());
  assert.equal(E.currentPlayer(r), 'b');
  const p = E.removePlayer(mk(), 'a');
  assert.equal(p.order.length, 2); assert.equal(E.currentPlayer(p), 'b');
  assert.equal(E.removePlayer(p, 'b').winner, 'c');
});
test("publicView qo'llarni oshkor qilmaydi", () => {
  const v = E.publicView(mk());
  assert.equal(JSON.stringify(v).includes('"hands"'), false);
  assert.deepEqual(v.counts, { a: 2, b: 2, c: 2 });
});
