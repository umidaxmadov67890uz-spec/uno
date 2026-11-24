import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { randomInt } from 'node:crypto';
import { z } from 'zod';
import * as E from './game/engine.js';

initializeApp();
const db = getFirestore();
const REGION = 'us-central1';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const gameRef = (id) => db.doc(`games/${id}`);
const secretRef = (id) => db.doc(`games/${id}/secret/engine`);
const handRef = (id, uid) => db.doc(`games/${id}/hands/${uid}`);

/** Callable o'rami: autentifikatsiya + zod validatsiya + xato xaritasi. */
function endpoint(schema, fn) {
  return onCall({ region: REGION, cors: true }, async (req) => {
    if (!req.auth) throw new HttpsError('unauthenticated', 'Avval tizimga kiring');
    const parsed = schema.safeParse(req.data ?? {});
    if (!parsed.success) throw new HttpsError('invalid-argument', "Ma'lumotlar noto'g'ri", { code: 'INVALID_INPUT' });
    try {
      return await fn(req.auth.uid, parsed.data, req);
    } catch (e) {
      if (e instanceof E.GameError) {
        const nf = e.code === 'ROOM_NOT_FOUND';
        throw new HttpsError(nf ? 'not-found' : 'failed-precondition', e.message, { code: e.code });
      }
      if (e instanceof HttpsError) throw e;
      console.error(e);
      throw new HttpsError('internal', 'Server xatosi', { code: 'SERVER_ERROR' });
    }
  });
}

const settingsSchema = z.object({
  turnTime: z.number().int().min(0).max(120).default(30), // 0 = cheksiz
  handSize: z.number().int().min(5).max(10).default(7),
  startDelay: z.number().int().min(0).max(10).default(3),
  challengeWild4: z.boolean().default(true),
});
const roomSchema = z.object({
  roomName: z.string().trim().min(3).max(30),
  maxPlayers: z.number().int().min(2).max(4),
  visibility: z.enum(['public', 'private']),
  settings: settingsSchema.default({}),
});

async function playerInfo(uid, tx) {
  const snap = tx ? await tx.get(db.doc(`users/${uid}`)) : await db.doc(`users/${uid}`).get();
  const u = snap.exists ? snap.data() : {};
  return { uid, name: u.displayName || u.username || 'Mehmon', photoURL: u.photoURL || '', ready: false, cardCount: 0 };
}

// ---------------------------------------------------------------- profil
export const ensureProfile = onCall({ region: REGION, cors: true }, async (req) => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Avval tizimga kiring');
  const { uid, token } = req.auth;
  const ref = db.doc(`users/${uid}`);
  const requested = typeof req.data?.username === 'string' ? req.data.username.trim().slice(0, 24) : '';
  const base = requested.length >= 2 ? requested : token.name || (token.email || 'player').split('@')[0];
  return db.runTransaction(async (tx) => {
    const now = FieldValue.serverTimestamp();
    if ((await tx.get(ref)).exists) {
      tx.update(ref, { lastLoginAt: now });
      return { created: false };
    }
    tx.set(ref, {
      uid, username: base, displayName: base, email: token.email || '', photoURL: token.picture || '',
      createdAt: now, lastLoginAt: now, gamesPlayed: 0, gamesWon: 0, gamesLost: 0, totalPoints: 0,
    });
    return { created: true };
  });
});

// ---------------------------------------------------------------- xona
export const createRoom = endpoint(roomSchema, async (uid, data) => {
  const host = await playerInfo(uid);
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
    const id = await db.runTransaction(async (tx) => {
      const codeRef = db.doc(`roomCodes/${code}`);
      if ((await tx.get(codeRef)).exists) return null; // kod band — qayta urinamiz
      const ref = db.collection('games').doc();
      tx.set(codeRef, { gameId: ref.id });
      tx.set(ref, {
        gameId: ref.id, roomCode: code, roomName: data.roomName, hostId: uid, hostName: host.name,
        status: 'waiting', visibility: data.visibility, maxPlayers: data.maxPlayers,
        players: [{ ...host, ready: true }], playerIds: [uid], settings: data.settings,
        createdAt: FieldValue.serverTimestamp(), startedAt: null, finishedAt: null,
        currentTurn: null, currentColor: null, direction: 1, topCard: null, drawPileCount: 0, discardCount: 0,
        counts: {}, pendingChallenge: null, unoPending: null, winnerId: null, turnDeadline: null, startsAt: null,
        lastAction: null, version: 0,
      });
      return ref.id;
    });
    if (id) return { gameId: id, roomCode: code };
  }
  throw new HttpsError('resource-exhausted', 'Xona kodi yaratib bo\'lmadi, qayta urinib ko\'ring', { code: 'SERVER_ERROR' });
});

export const joinRoom = endpoint(z.object({ roomCode: z.string().trim().toUpperCase().max(8).optional(), gameId: z.string().max(40).optional() }), async (uid, d) => {
  let gameId = d.gameId;
  if (d.roomCode) {
    const c = await db.doc(`roomCodes/${d.roomCode}`).get();
    if (!c.exists) throw new E.GameError('ROOM_NOT_FOUND', 'Bunday xona topilmadi');
    gameId = c.data().gameId;
  }
  if (!gameId) throw new E.GameError('ROOM_NOT_FOUND', 'Bunday xona topilmadi');
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(gameRef(gameId));
    const me = await playerInfo(uid, tx);
    if (!snap.exists) throw new E.GameError('ROOM_NOT_FOUND', 'Bunday xona topilmadi');
    const g = snap.data();
    if (g.playerIds.includes(uid)) return { gameId, alreadyIn: true };
    if (g.status === 'closed') throw new E.GameError('ROOM_CLOSED', 'Xona egasi xonani yopgan');
    if (g.status !== 'waiting') throw new E.GameError('GAME_STARTED', "O'yin allaqachon boshlangan");
    if (g.players.length >= g.maxPlayers) throw new E.GameError('ROOM_FULL', "Xona to'lib qolgan");
    tx.update(gameRef(gameId), { players: [...g.players, me], playerIds: [...g.playerIds, uid], version: FieldValue.increment(1) });
    return { gameId, alreadyIn: false };
  });
});

async function removeFromRoom(tx, gameId, uid, { kicked = false } = {}) {
  const gs = await tx.get(gameRef(gameId));
  if (!gs.exists) throw new E.GameError('ROOM_NOT_FOUND', 'Bunday xona topilmadi');
  const g = gs.data();
  if (!g.playerIds.includes(uid)) return;
  const players = g.players.filter((p) => p.uid !== uid);
  const playerIds = g.playerIds.filter((x) => x !== uid);
  const base = { players, playerIds, version: FieldValue.increment(1) };

  if (g.status === 'waiting') {
    if (!playerIds.length) {
      tx.update(gameRef(gameId), { ...base, status: 'closed' });
      tx.delete(db.doc(`roomCodes/${g.roomCode}`));
    } else if (g.hostId === uid) {
      tx.update(gameRef(gameId), { ...base, hostId: playerIds[0], hostName: players[0].name, players: players.map((p, i) => (i === 0 ? { ...p, ready: true } : p)) });
    } else tx.update(gameRef(gameId), base);
    return;
  }
  if (g.status !== 'playing') return;
  const ss = await tx.get(secretRef(gameId));
  const state = E.removePlayer(JSON.parse(ss.data().json), uid);
  tx.delete(handRef(gameId, uid));
  tx.set(db.doc(`users/${uid}`), { gamesPlayed: FieldValue.increment(1), gamesLost: FieldValue.increment(1) }, { merge: true });
  commit(tx, gameId, { ...g, ...base, hostId: g.hostId === uid ? playerIds[0] : g.hostId }, state, { type: kicked ? 'kick' : 'leave', uid, resetTimer: true });
}

export const leaveRoom = endpoint(z.object({ gameId: z.string() }), (uid, d) => db.runTransaction((tx) => removeFromRoom(tx, d.gameId, uid)).then(() => ({ ok: true })));

async function hostOnly(tx, gameId, uid, needWaiting = true) {
  const snap = await tx.get(gameRef(gameId));
  if (!snap.exists) throw new E.GameError('ROOM_NOT_FOUND', 'Bunday xona topilmadi');
  const g = snap.data();
  if (g.hostId !== uid) throw new E.GameError('NOT_HOST', 'Bu amalni faqat xona egasi bajara oladi');
  if (needWaiting && g.status !== 'waiting') throw new E.GameError('GAME_STARTED', "O'yin allaqachon boshlangan");
  return g;
}

export const kickPlayer = endpoint(z.object({ gameId: z.string(), targetUid: z.string() }), async (uid, d) => {
  await db.runTransaction(async (tx) => {
    const g = await hostOnly(tx, d.gameId, uid);
    if (d.targetUid === uid) throw new E.GameError('BAD_TARGET', "O'zingizni chiqara olmaysiz");
    if (!g.playerIds.includes(d.targetUid)) return;
    await removeFromRoom(tx, d.gameId, d.targetUid, { kicked: true });
  });
  return { ok: true };
});

export const closeRoom = endpoint(z.object({ gameId: z.string() }), async (uid, d) => {
  await db.runTransaction(async (tx) => {
    const g = await hostOnly(tx, d.gameId, uid, false);
    if (g.status === 'closed' || g.status === 'finished') return;
    if (g.status === 'playing') throw new E.GameError('GAME_STARTED', "O'yin davomida xonani yopib bo'lmaydi, xonadan chiqing");
    tx.update(gameRef(d.gameId), { status: 'closed', version: FieldValue.increment(1) });
    tx.delete(db.doc(`roomCodes/${g.roomCode}`));
  });
  return { ok: true };
});

export const updateRoom = endpoint(roomSchema.partial(), async (uid, d, req) => {
  const gameId = req.data.gameId;
  if (!gameId) throw new HttpsError('invalid-argument', 'gameId kerak', { code: 'INVALID_INPUT' });
  await db.runTransaction(async (tx) => {
    const g = await hostOnly(tx, gameId, uid);
    if (d.maxPlayers && d.maxPlayers < g.players.length) throw new E.GameError('TOO_MANY_PLAYERS', "Xonada hozirgi o'yinchilardan kam joy belgilab bo'lmaydi");
    const upd = { version: FieldValue.increment(1) };
    for (const k of ['roomName', 'maxPlayers', 'visibility']) if (d[k] !== undefined) upd[k] = d[k];
    if (d.settings) upd.settings = { ...g.settings, ...d.settings };
    tx.update(gameRef(gameId), upd);
  });
  return { ok: true };
});

export const setReady = endpoint(z.object({ gameId: z.string(), ready: z.boolean() }), async (uid, d) => {
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(gameRef(d.gameId));
    if (!snap.exists) throw new E.GameError('ROOM_NOT_FOUND', 'Bunday xona topilmadi');
    const g = snap.data();
    if (g.status !== 'waiting' || !g.playerIds.includes(uid)) throw new E.GameError('GAME_STARTED', "O'yin allaqachon boshlangan");
    tx.update(gameRef(d.gameId), { players: g.players.map((p) => (p.uid === uid ? { ...p, ready: d.ready } : p)), version: FieldValue.increment(1) });
  });
  return { ok: true };
});

export const startGame = endpoint(z.object({ gameId: z.string() }), async (uid, d) => {
  await db.runTransaction(async (tx) => {
    const g = await hostOnly(tx, d.gameId, uid);
    if (g.players.length < 2) throw new E.GameError('NOT_ENOUGH_PLAYERS', "Boshlash uchun kamida 2 ta o'yinchi kerak");
    if (!g.players.every((p) => p.uid === g.hostId || p.ready)) throw new E.GameError('NOT_READY', "Hamma o'yinchi tayyor bo'lishi kerak");
    const state = E.createGame(g.playerIds, { handSize: g.settings.handSize, challenge: g.settings.challengeWild4 });
    const now = Date.now();
    const startsAt = now + g.settings.startDelay * 1000;
    tx.set(secretRef(d.gameId), { json: JSON.stringify(state) });
    commit(tx, d.gameId, { ...g, status: 'playing', startedAt: FieldValue.serverTimestamp(), startsAt }, state, { type: 'start', uid, resetTimer: true, startsAt });
  });
  return { ok: true };
});

// ---------------------------------------------------------------- o'yin
/** Yangi holatni yozadi: public hujjat, har bir o'yinchining yopiq qo'li, g'olib bo'lsa statistika. */
function commit(tx, gameId, g, state, { type, uid, card, color, resetTimer, startsAt }) {
  const now = Date.now();
  const pub = E.publicView(state);
  const players = (g.players || []).filter((p) => state.order.includes(p.uid)).map((p) => ({ ...p, cardCount: state.hands[p.uid]?.length ?? 0 }));
  const turnTime = g.settings.turnTime;
  const upd = {
    ...pub,
    players,
    playerIds: state.order,
    hostId: g.hostId,
    status: state.winner ? 'finished' : type === 'start' ? 'playing' : g.status,
    lastAction: { type, uid, value: card?.value ?? null, color: color ?? null, at: now },
    version: FieldValue.increment(1),
  };
  if (type === 'start') {
    upd.startedAt = FieldValue.serverTimestamp();
    upd.startsAt = startsAt;
  }
  if (resetTimer) upd.turnDeadline = !state.winner && turnTime ? (startsAt ?? now) + turnTime * 1000 : null;

  tx.set(secretRef(gameId), { json: JSON.stringify(state) });
  for (const p of state.order) tx.set(handRef(gameId, p), { cards: state.hands[p] });

  if (state.winner) {
    const points = E.scoreWinner(state);
    const results = players.map((p) => ({ uid: p.uid, name: p.name, photoURL: p.photoURL, cards: state.hands[p.uid].length, points: p.uid === state.winner ? points : 0 }));
    upd.finishedAt = FieldValue.serverTimestamp();
    upd.turnDeadline = null;
    upd.results = results;
    tx.set(db.doc(`gameHistory/${gameId}`), {
      gameId, roomName: g.roomName, roomCode: g.roomCode, playerIds: state.order, players: results,
      winnerId: state.winner, finishedAt: FieldValue.serverTimestamp(),
    });
    for (const p of results) {
      const won = p.uid === state.winner;
      tx.set(db.doc(`users/${p.uid}`), {
        gamesPlayed: FieldValue.increment(1), gamesWon: FieldValue.increment(won ? 1 : 0),
        gamesLost: FieldValue.increment(won ? 0 : 1), totalPoints: FieldValue.increment(p.points),
      }, { merge: true });
    }
    tx.delete(db.doc(`roomCodes/${g.roomCode}`));
  }
  tx.update(gameRef(gameId), upd);
}

const actionSchema = z.object({
  gameId: z.string(),
  type: z.enum(['play', 'draw', 'pass', 'respond', 'uno', 'catch', 'timeout']),
  cardId: z.number().int().optional(),
  color: z.enum(E.COLORS).optional(),
  challenge: z.boolean().optional(),
  targetUid: z.string().optional(),
});

export const gameAction = endpoint(actionSchema, async (uid, d) => {
  await db.runTransaction(async (tx) => {
    const [gs, ss] = await Promise.all([tx.get(gameRef(d.gameId)), tx.get(secretRef(d.gameId))]);
    if (!gs.exists || !ss.exists) throw new E.GameError('ROOM_NOT_FOUND', 'Bunday xona topilmadi');
    const g = gs.data();
    if (!g.playerIds.includes(uid)) throw new E.GameError('NOT_IN_GAME', "Siz bu o'yinda qatnashmayapsiz");
    if (g.status !== 'playing') throw new E.GameError('GAME_OVER', "O'yin tugagan");
    const now = Date.now();
    if (g.startsAt && now < g.startsAt) throw new E.GameError('NOT_STARTED', "O'yin hali boshlanmadi");
    const state = JSON.parse(ss.data().json);
    let next;
    let card;
    let reset = true;
    switch (d.type) {
      case 'play':
        if (d.cardId === undefined) throw new E.GameError('NO_SUCH_CARD', 'Karta tanlanmadi');
        card = state.hands[uid]?.find((c) => c.id === d.cardId);
        next = E.playCard(state, uid, d.cardId, d.color);
        break;
      case 'draw': next = E.drawCard(state, uid); break;
      case 'pass': next = E.passTurn(state, uid); break;
      case 'respond': next = E.respondWild4(state, uid, !!d.challenge); break;
      case 'uno': next = E.callUno(state, uid); reset = false; break;
      case 'catch': next = E.catchUno(state, uid, d.targetUid); reset = false; break;
      case 'timeout':
        if (!g.turnDeadline || now < g.turnDeadline - 1000) throw new E.GameError('NOT_EXPIRED', 'Vaqt hali tugamagan');
        next = E.autoMove(state);
        break;
    }
    commit(tx, d.gameId, g, next, { type: d.type === 'respond' ? (d.challenge ? 'challenge' : 'accept') : d.type, uid, card, color: d.color, resetTimer: reset });
  });
  return { ok: true };
});
