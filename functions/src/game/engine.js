// UNO Game Engine — sof (pure) funksiyalar. Frontend ham, Cloud Functions ham shu faylni ishlatadi.
export const COLORS = ['red', 'blue', 'green', 'yellow'];
export const ACTIONS = ['skip', 'reverse', 'draw2'];

/**
 * 10 ta maxsus karta. Standart holatda o'chirilgan: xona sozlamasida (settings.customCards) yoqiladi.
 * kind: 'colored' — rangli karta (rang/qiymat bo'yicha tashlanadi); 'wild' — istalgan paytda tashlanadi.
 * copies: destedagi nusxalar soni. needs: karta tashlashda qo'shimcha tanlov.
 */
export const CUSTOM_CARDS = {
  swap: { kind: 'colored', copies: 2, needs: 'player' },
  rotate: { kind: 'colored', copies: 2 },
  shield: { kind: 'colored', copies: 4 },
  double: { kind: 'colored', copies: 4 },
  drawall: { kind: 'colored', copies: 2 },
  steal: { kind: 'colored', copies: 2, needs: 'player' },
  lock: { kind: 'colored', copies: 4, needs: 'lockColor' },
  discard2: { kind: 'colored', copies: 4 },
  revskip: { kind: 'colored', copies: 4 },
  roulette: { kind: 'wild', copies: 2, needs: 'color' },
};
export const CUSTOM_KEYS = Object.keys(CUSTOM_CARDS);
export const isCustom = (c) => Object.prototype.hasOwnProperty.call(CUSTOM_CARDS, c.value);
export const sanitizeCustom = (list) => (Array.isArray(list) ? CUSTOM_KEYS.filter((k) => list.includes(k)) : []);

export class GameError extends Error {
  constructor(code, message) {
    super(message || code);
    this.code = code;
  }
}

export function buildDeck(custom = []) {
  const deck = [];
  let id = 0;
  for (const color of COLORS) {
    deck.push({ id: id++, color, value: '0' });
    for (const v of ['1', '2', '3', '4', '5', '6', '7', '8', '9', ...ACTIONS]) {
      deck.push({ id: id++, color, value: v });
      deck.push({ id: id++, color, value: v });
    }
  }
  for (let i = 0; i < 4; i++) {
    deck.push({ id: id++, color: 'wild', value: 'wild' });
    deck.push({ id: id++, color: 'wild', value: 'wild4' });
  }
  // Maxsus kartalar (id lar 108 dan boshlanadi — standart deste o'zgarmaydi)
  sanitizeCustom(custom).forEach((key, ti) => {
    const def = CUSTOM_CARDS[key];
    for (let k = 0; k < def.copies; k++) {
      const color = def.kind === 'wild' ? 'wild' : COLORS[(ti + k) % COLORS.length];
      deck.push({ id: id++, color, value: key });
    }
  });
  return deck; // 108 karta (+ yoqilgan maxsus kartalar)
}

/**
 * Kriptografik xavfsiz [0, 1) tasodifiy son (brauzer va Node 20+ da `globalThis.crypto`).
 * Math.random o'rniga: deste aralashtirish oldindan aytib bo'ladigan bo'lmasligi uchun. Testlarda `rng` parametri bilan almashtiriladi.
 */
export function secureRandom() {
  const b = new Uint32Array(2);
  globalThis.crypto.getRandomValues(b);
  return (b[0] * 2 ** 21 + (b[1] >>> 11)) / 2 ** 53;
}

export function shuffle(arr, rng = secureRandom) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const isWild = (c) => c.color === 'wild';
export const topCard = (s) => s.discardPile[s.discardPile.length - 1];
export const currentPlayer = (s) => s.order[s.turnIdx];

export function canPlayOn(card, top, currentColor, lockedColor = null) {
  if (lockedColor && card.color === lockedColor) return false; // COLOR LOCK
  if (isWild(card)) return true;
  return card.color === currentColor || card.value === top.value;
}

/** Wild Draw Four faqat qo'lda joriy rangdagi karta bo'lmaganda qonuniy. */
export function isWild4Legal(hand, cardId, currentColor) {
  return !hand.some((c) => c.id !== cardId && c.color === currentColor);
}

export function cardPoints(c) {
  if (/^[0-9]$/.test(c.value)) return Number(c.value);
  return isWild(c) ? 50 : 20;
}

export function createGame(playerIds, { handSize = 7, rng = secureRandom, challenge = true, custom = [] } = {}) {
  if (playerIds.length < 2 || playerIds.length > 4) throw new GameError('BAD_PLAYERS', "O'yinchilar soni 2-4 bo'lishi kerak");
  const deck = shuffle(buildDeck(custom), rng);
  const hands = {};
  for (const uid of playerIds) hands[uid] = deck.splice(0, handSize);
  const idx = deck.findIndex((c) => /^[0-9]$/.test(c.value)); // boshlang'ich karta har doim raqamli
  const first = deck.splice(idx, 1)[0];
  return {
    order: [...playerIds],
    hands,
    drawPile: deck,
    discardPile: [first],
    currentColor: first.color,
    direction: 1,
    turnIdx: 0,
    drewCardId: null,
    pendingChallenge: null,
    unoPending: null,
    unoCalled: {},
    winner: null,
    rules: { challenge },
    custom: sanitizeCustom(custom),
    shields: {},
    lock: null,
    extra: null,
    pendingDiscard: null,
    event: null,
  };
}


// Eski (maxsus kartalar qo'shilmagan) o'yin hujjatlari bilan moslik: yetishmayotgan maydonlar to'ldiriladi.
const clone = (s) => {
  const c = structuredClone(s);
  c.shields ||= {};
  c.lock ??= null;
  c.extra ??= null;
  c.pendingDiscard ??= null;
  c.custom ||= [];
  c.event = null;
  return c;
};
const nextIdx = (s, steps = 1) => {
  const n = s.order.length;
  return (((s.turnIdx + s.direction * steps) % n) + n) % n;
};
const lockedFor = (s, uid) => (s.lock && s.lock.target === uid ? s.lock.color : null);

function reshuffle(s) {
  const top = s.discardPile.pop();
  s.drawPile = shuffle(s.discardPile);
  s.discardPile = [top];
}

function draw(s, uid, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    if (!s.drawPile.length) reshuffle(s);
    if (!s.drawPile.length) break;
    out.push(s.drawPile.pop());
  }
  s.hands[uid].push(...out);
  s.unoCalled[uid] = false;
  if (s.unoPending === uid) s.unoPending = null;
  return out;
}

/**
 * Jarima (maxsus kartalar hujumi). SHIELD ustuvorligi: himoyalangan o'yinchi karta olmaydi,
 * himoya sarflanadi. Shield FAQAT +2, +4, Hammaga bittadan, Roulette, Card Steal ga qarshi ishlaydi;
 * UNO jarimasi, o'z xohishi bilan karta olish va +4 e'tiroz jarimasiga qarshi ishlamaydi.
 */
function penalize(s, victim, n) {
  if (s.shields[victim]) {
    delete s.shields[victim];
    s.event = { kind: 'shield', target: victim };
    return false;
  }
  draw(s, victim, n);
  return true;
}

function unoUpdate(s, uid) {
  const n = s.hands[uid].length;
  if (n !== 1) s.unoCalled[uid] = false;
  s.unoPending = n === 1 && !s.unoCalled[uid] ? uid : null;
}

/** Tur tugagach: bir martalik holatlar (lock, qo'shimcha navbat) tozalanadi. */
function settle(s) {
  if (s.lock && currentPlayer(s) !== s.lock.target) s.lock = null;
  if (s.extra && currentPlayer(s) !== s.extra) s.extra = null;
  return s;
}

/** G'alaba barcha effektlar bajarilgandan KEYIN tekshiriladi (avval harakat qilgan o'yinchi). */
function checkWinner(s, actor) {
  const w = s.hands[actor]?.length === 0 ? actor : s.order.find((u) => s.hands[u].length === 0);
  if (w) {
    s.winner = w;
    s.unoPending = null;
    s.pendingChallenge = null;
    s.pendingDiscard = null;
    s.lock = null;
    s.extra = null;
  }
  return s;
}

function assertTurn(s, uid, { allowDiscard = false } = {}) {
  if (s.winner) throw new GameError('GAME_OVER', "O'yin tugagan");
  if (currentPlayer(s) !== uid) throw new GameError('NOT_YOUR_TURN', 'Hozir sizning navbatingiz emas');
  if (s.pendingChallenge) throw new GameError('MUST_RESPOND', 'Avval Wild +4 ga javob bering');
  if (s.pendingDiscard && !allowDiscard) throw new GameError('MUST_FINISH_DISCARD', "Avval qo'shimcha tashlashni yakunlang");
}

function pickTarget(s, uid, targetUid) {
  if (!targetUid || targetUid === uid || !s.order.includes(targetUid)) throw new GameError('BAD_TARGET', "O'yinchini to'g'ri tanlang");
  return targetUid;
}

export function playCard(state, uid, cardId, chosenColor, extra = {}) {
  const s = clone(state);
  assertTurn(s, uid);
  const hand = s.hands[uid];
  const card = hand.find((c) => c.id === cardId);
  if (!card) throw new GameError('NO_SUCH_CARD', "Sizda bunday karta yo'q");
  if (s.drewCardId !== null && s.drewCardId !== cardId) throw new GameError('PLAY_DRAWN_OR_PASS', "Faqat olingan kartani tashlang yoki navbatni o'tkazing");
  if (lockedFor(s, uid) && card.color === lockedFor(s, uid)) throw new GameError('COLOR_LOCKED', 'Bu rang bloklangan');
  if (!canPlayOn(card, topCard(s), s.currentColor)) throw new GameError('ILLEGAL_CARD', "Bu kartani hozir tashlab bo'lmaydi");
  if (isWild(card) && !COLORS.includes(chosenColor)) throw new GameError('COLOR_REQUIRED', 'Rang tanlang');

  const custom = isCustom(card);
  const rng = extra.rng || secureRandom;
  let targetUid = null;
  if (custom) {
    // Barcha tekshiruvlar holatni o'zgartirishdan OLDIN bajariladi
    if (card.value === 'swap') {
      targetUid = pickTarget(s, uid, extra.targetUid);
      if (hand.length === 1) throw new GameError('CANNOT_FINISH_WITH', "Swap Hands ni oxirgi karta sifatida tashlab bo'lmaydi");
    }
    if (card.value === 'steal') {
      targetUid = pickTarget(s, uid, extra.targetUid);
      if (s.hands[targetUid].length < 1) throw new GameError('TARGET_EMPTY', "Tanlangan o'yinchida karta yo'q");
    }
    if (card.value === 'lock' && !COLORS.includes(extra.lockColor)) throw new GameError('LOCK_COLOR_REQUIRED', 'Bloklanadigan rangni tanlang');
    if (card.value === 'shield' && s.shields[uid]) throw new GameError('ALREADY_SHIELDED', 'Sizda allaqachon himoya bor');
  }

  const prevColor = s.currentColor;
  const legal4 = card.value === 'wild4' ? isWild4Legal(hand, cardId, prevColor) : true;
  s.hands[uid] = hand.filter((c) => c.id !== cardId);
  s.discardPile.push(card);
  s.currentColor = isWild(card) ? chosenColor : card.color;
  s.drewCardId = null;
  s.lock = null; // oldingi bloklash shu navbat bilan tugadi
  unoUpdate(s, uid);

  if (s.hands[uid].length === 0 && !custom) {
    s.winner = uid;
    s.unoPending = null;
    s.extra = null;
    return s;
  }

  const n = s.order.length;
  switch (card.value) {
    case 'skip':
      s.turnIdx = nextIdx(s, 2);
      break;
    case 'reverse':
      if (n === 2) s.turnIdx = nextIdx(s, 2);
      else {
        s.direction *= -1;
        s.turnIdx = nextIdx(s, 1);
      }
      break;
    case 'draw2': {
      const v = nextIdx(s, 1);
      penalize(s, s.order[v], 2);
      s.turnIdx = nextIdx(s, 2);
      break;
    }
    case 'wild4': {
      const v = nextIdx(s, 1);
      if (s.rules?.challenge === false) {
        penalize(s, s.order[v], 4);
        s.turnIdx = nextIdx(s, 2);
      } else if (s.shields[s.order[v]]) {
        penalize(s, s.order[v], 4); // himoya e'tiroz bosqichisiz bekor qiladi
        s.turnIdx = nextIdx(s, 2);
      } else {
        s.pendingChallenge = { by: uid, target: s.order[v], prevColor, legal: legal4 };
        s.turnIdx = v;
      }
      break;
    }

    // ---------------------------------------------------------------- maxsus kartalar
    case 'swap': {
      [s.hands[uid], s.hands[targetUid]] = [s.hands[targetUid], s.hands[uid]];
      s.unoCalled[uid] = false;
      s.unoCalled[targetUid] = false;
      s.event = { kind: 'swap', a: uid, b: targetUid };
      s.turnIdx = nextIdx(s, 1);
      break;
    }
    case 'rotate': {
      const next = {};
      s.order.forEach((u, i) => {
        next[s.order[(((i + s.direction) % n) + n) % n]] = s.hands[u];
      });
      s.hands = next;
      for (const u of s.order) s.unoCalled[u] = false;
      s.event = { kind: 'rotate', dir: s.direction };
      s.turnIdx = nextIdx(s, 1);
      break;
    }
    case 'shield':
      s.shields[uid] = true;
      s.event = { kind: 'shieldUp', target: uid };
      s.turnIdx = nextIdx(s, 1);
      break;
    case 'double':
      if (s.extra === uid) {
        s.turnIdx = nextIdx(s, 1); // qo'shimcha navbat davomida zanjir yo'q
        s.event = { kind: 'doubleNone', target: uid };
      } else {
        s.extra = uid; // navbat o'zida qoladi
        s.event = { kind: 'double', target: uid };
      }
      break;
    case 'drawall': {
      const blocked = [];
      for (const u of s.order) if (u !== uid && !penalize(s, u, 1)) blocked.push(u);
      s.event = { kind: 'drawall', blocked };
      s.turnIdx = nextIdx(s, 1);
      break;
    }
    case 'steal': {
      if (s.shields[targetUid]) {
        delete s.shields[targetUid];
        s.event = { kind: 'shield', target: targetUid, from: 'steal' };
      } else {
        const src = s.hands[targetUid];
        const [stolen] = src.splice(Math.floor(rng() * src.length), 1);
        s.hands[uid].push(stolen);
        s.unoCalled[uid] = false;
        s.unoCalled[targetUid] = false;
        s.event = { kind: 'steal', from: targetUid, to: uid };
      }
      s.turnIdx = nextIdx(s, 1);
      break;
    }
    case 'lock': {
      const v = nextIdx(s, 1);
      s.lock = { color: extra.lockColor, target: s.order[v] };
      s.event = { kind: 'lock', color: extra.lockColor, target: s.order[v] };
      s.turnIdx = v;
      break;
    }
    case 'discard2': {
      const more = s.hands[uid].some((c) => !isWild(c) && c.color === s.currentColor);
      if (more && s.hands[uid].length > 0) s.pendingDiscard = { uid, left: 2 }; // navbat shu o'yinchida qoladi
      else s.turnIdx = nextIdx(s, 1);
      break;
    }
    case 'revskip':
      s.direction *= -1;
      s.turnIdx = nextIdx(s, 2); // yangi yo'nalishdagi keyingi o'yinchi o'tkazib yuboriladi (2 kishida o'ziga qaytadi)
      s.event = { kind: 'revskip' };
      break;
    case 'roulette': {
      const v = nextIdx(s, 1);
      const amount = 1 + Math.floor(rng() * 4);
      const applied = penalize(s, s.order[v], amount);
      s.event = applied ? { kind: 'roulette', target: s.order[v], amount } : { kind: 'shield', target: s.order[v], from: 'roulette' };
      s.turnIdx = nextIdx(s, 2);
      break;
    }
    default:
      s.turnIdx = nextIdx(s, 1);
  }

  if (custom) {
    unoUpdate(s, uid);
    checkWinner(s, uid);
  }
  return settle(s);
}

/** DISCARD TWO: faol rangdagi qo'shimcha kartani (effektsiz) tashlash. */
export function discardExtra(state, uid, cardId) {
  const s = clone(state);
  assertTurn(s, uid, { allowDiscard: true });
  if (!s.pendingDiscard || s.pendingDiscard.uid !== uid) throw new GameError('NO_DISCARD_PENDING', "Qo'shimcha tashlash faol emas");
  const card = s.hands[uid].find((c) => c.id === cardId);
  if (!card) throw new GameError('NO_SUCH_CARD', "Sizda bunday karta yo'q");
  if (isWild(card) || card.color !== s.currentColor) throw new GameError('ILLEGAL_CARD', 'Faqat faol rangdagi karta tashlanadi');
  s.hands[uid] = s.hands[uid].filter((c) => c.id !== cardId);
  s.discardPile.push(card);
  s.pendingDiscard.left -= 1;
  unoUpdate(s, uid);
  const more = s.hands[uid].some((c) => !isWild(c) && c.color === s.currentColor);
  if (s.pendingDiscard.left <= 0 || !more || s.hands[uid].length === 0) {
    s.pendingDiscard = null;
    s.turnIdx = nextIdx(s, 1);
  }
  checkWinner(s, uid);
  return settle(s);
}

export function finishDiscard(state, uid) {
  const s = clone(state);
  assertTurn(s, uid, { allowDiscard: true });
  if (!s.pendingDiscard || s.pendingDiscard.uid !== uid) throw new GameError('NO_DISCARD_PENDING', "Qo'shimcha tashlash faol emas");
  s.pendingDiscard = null;
  s.turnIdx = nextIdx(s, 1);
  return settle(s);
}

export function drawCard(state, uid) {
  const s = clone(state);
  assertTurn(s, uid);
  if (s.drewCardId !== null) throw new GameError('ALREADY_DREW', 'Siz allaqachon karta oldingiz');
  if (s.unoPending && s.unoPending !== uid) s.unoPending = null;
  const [card] = draw(s, uid, 1);
  if (card && canPlayOn(card, topCard(s), s.currentColor, lockedFor(s, uid))) s.drewCardId = card.id;
  else s.turnIdx = nextIdx(s, 1);
  return settle(s);
}

export function passTurn(state, uid) {
  const s = clone(state);
  assertTurn(s, uid);
  if (s.drewCardId === null) throw new GameError('MUST_DRAW_FIRST', "Navbatni o'tkazishdan oldin karta oling");
  s.drewCardId = null;
  s.turnIdx = nextIdx(s, 1);
  return settle(s);
}

/** Wild +4 ga javob: challenge=true -> e'tiroz, false -> 4 ta karta olish. */
export function respondWild4(state, uid, challenge) {
  const s = clone(state);
  const p = s.pendingChallenge;
  if (!p || p.target !== uid) throw new GameError('NOTHING_TO_RESPOND', "Javob beradigan narsa yo'q");
  s.pendingChallenge = null;
  s.unoPending = null;
  if (!challenge) {
    draw(s, uid, 4);
    s.turnIdx = nextIdx(s, 1);
  } else if (!p.legal) {
    draw(s, p.by, 4); // e'tiroz o'rinli: +4 tashlagan o'yinchi jazolanadi, navbat e'tiroz bildirgandan
  } else {
    draw(s, uid, 6); // e'tiroz noto'g'ri: 6 ta karta va navbat yo'qoladi
    s.turnIdx = nextIdx(s, 1);
  }
  return settle(s);
}

export function callUno(state, uid) {
  const s = clone(state);
  if (s.winner) throw new GameError('GAME_OVER', "O'yin tugagan");
  const n = s.hands[uid]?.length;
  const ok = n === 1 || (n === 2 && currentPlayer(s) === uid);
  if (!ok) throw new GameError('UNO_NOT_ALLOWED', 'UNO deyish uchun 1 ta karta qolishi kerak');
  s.unoCalled[uid] = true;
  if (s.unoPending === uid) s.unoPending = null;
  return s;
}

export function catchUno(state, catcher, target) {
  const s = clone(state);
  if (catcher === target || s.unoPending !== target || s.unoCalled[target]) throw new GameError('NOTHING_TO_CATCH', "Ushlaydigan narsa yo'q");
  s.unoPending = null;
  draw(s, target, 2);
  return s;
}

/** Vaqt tugaganda yoki o'yinchi AFK bo'lsa: avtomatik harakat. */
export function autoMove(state) {
  const uid = currentPlayer(state);
  if (state.pendingChallenge) return respondWild4(state, uid, false);
  if (state.pendingDiscard) return finishDiscard(state, uid);
  let s = state;
  if (s.drewCardId === null) s = drawCard(s, uid);
  if (s.drewCardId !== null && currentPlayer(s) === uid) s = passTurn(s, uid);
  return s;
}

export function removePlayer(state, uid) {
  const s = clone(state);
  const idx = s.order.indexOf(uid);
  if (idx === -1) return s;
  s.drawPile = shuffle([...s.drawPile, ...s.hands[uid]]);
  delete s.hands[uid];
  delete s.unoCalled[uid];
  delete s.shields[uid];
  s.order.splice(idx, 1);
  if (s.pendingChallenge && (s.pendingChallenge.by === uid || s.pendingChallenge.target === uid)) s.pendingChallenge = null;
  if (s.pendingDiscard?.uid === uid) s.pendingDiscard = null;
  if (s.lock?.target === uid) s.lock = null;
  if (s.extra === uid) s.extra = null;
  if (s.unoPending === uid) s.unoPending = null;
  if (s.order.length === 1) {
    s.winner = s.order[0];
    return s;
  }
  const wasTurn = idx === s.turnIdx;
  if (idx < s.turnIdx) s.turnIdx -= 1;
  else if (wasTurn && s.direction === -1) s.turnIdx -= 1;
  s.turnIdx = ((s.turnIdx % s.order.length) + s.order.length) % s.order.length;
  if (wasTurn) s.drewCardId = null;
  return s;
}

export function scoreWinner(state) {
  return Object.entries(state.hands).reduce((sum, [, h]) => sum + h.reduce((a, c) => a + cardPoints(c), 0), 0);
}

/** Boshqa o'yinchilarga ko'rsatiladigan (maxfiy bo'lmagan) holat. */
export function publicView(s) {
  return {
    currentTurn: s.winner ? null : currentPlayer(s),
    currentColor: s.currentColor,
    direction: s.direction,
    topCard: topCard(s),
    drawPileCount: s.drawPile.length,
    discardCount: s.discardPile.length,
    pendingChallenge: s.pendingChallenge ? { by: s.pendingChallenge.by, target: s.pendingChallenge.target } : null,
    unoPending: s.unoPending,
    drewCard: s.drewCardId !== null,
    winnerId: s.winner,
    counts: Object.fromEntries(Object.entries(s.hands).map(([u, h]) => [u, h.length])),
    shields: Object.keys(s.shields || {}),
    lock: s.lock || null,
    pendingDiscard: s.pendingDiscard ? { uid: s.pendingDiscard.uid, left: s.pendingDiscard.left } : null,
    extraTurn: s.extra || null,
    customCards: s.custom || [],
    event: s.event || null,
  };
}
