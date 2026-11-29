import test from 'node:test';
import assert from 'node:assert/strict';
import { findArrivals, nextKnown, arrivalStart, arrivalDelay } from '../../src/utils/handArrivals.js';

const hand = (...ids) => ids.map((id) => ({ id, color: 'red', value: '1' }));

test('ANIMATSIYA: boshlang\'ich tarqatish (known=null) yangi kelish hisoblanmaydi', () => {
  assert.equal(findArrivals(null, hand(1, 2, 3, 4, 5, 6, 7)).size, 0);
});

test('ANIMATSIYA: bitta karta olinsa FAQAT bitta karta "yangi" bo\'ladi (ikki karta ko\'rinmasligi uchun)', () => {
  const known = nextKnown(null, hand(1, 2, 3));
  const arrivals = findArrivals(known, hand(1, 2, 3, 9));
  assert.deepEqual([...arrivals], [[9, 0]]);
});

test('ANIMATSIYA: bir nechta karta (+2/+4) tartib bilan; o\'zgarmagan qo\'l — yangi karta yo\'q', () => {
  const known = nextKnown(null, hand(1, 2));
  assert.deepEqual([...findArrivals(known, hand(1, 2, 7, 8))], [[7, 0], [8, 1]]);
  assert.equal(findArrivals(known, hand(1, 2)).size, 0);
  assert.equal(findArrivals(known, hand(2, 1)).size, 0); // tartib o'zgarishi yangi kelish emas
});

test('ANIMATSIYA: karta tashlangach "known" yangilanadi, keyingi olingan karta yana bitta bo\'ladi', () => {
  let known = nextKnown(null, hand(1, 2, 3));
  known = nextKnown(known, hand(1, 3)); // 2 tashlandi
  assert.deepEqual([...findArrivals(known, hand(1, 3, 5))], [[5, 0]]);
});

test('ANIMATSIYA: qo\'l bo\'sh bo\'lsa "known" o\'zgarmaydi (hali tarqatilmagan holat saqlanadi)', () => {
  assert.equal(nextKnown(null, []), null);
  const known = new Set([1]);
  assert.equal(nextKnown(known, []), known);
});

test('ANIMATSIYA: boshlang\'ich siljish deste nuqtasiga to\'g\'ri hisoblanadi', () => {
  const box = { left: 100, bottom: 700, width: 400 };
  // karta markazi: x = 100 + 200 = 300; y = 700 - (20 + 6) - 60 = 614
  const s = arrivalStart({ origin: { x: 300, y: 300, w: 100 }, box, cw: 80, lift: 20 });
  assert.equal(s.x, 0); assert.equal(s.y, 300 - 614); assert.equal(s.scale, 1.25);
  const far = arrivalStart({ origin: { x: 500, y: 614, w: 10 }, box, cw: 80, lift: 20 });
  assert.equal(far.x, 200); assert.equal(far.y, 0); assert.equal(far.scale, 0.5); // chegaralangan
});

test('ANIMATSIYA: ketma-ket kelgan kartalar kechikishi chegaralangan', () => {
  assert.equal(arrivalDelay(0), 0);
  assert.ok(Math.abs(arrivalDelay(2) - 0.24) < 1e-9);
  assert.ok(Math.abs(arrivalDelay(9) - 0.48) < 1e-9);
});
