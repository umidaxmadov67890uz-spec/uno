// Barcha buyruqlar mantiqi (api/command.js, ya'ni serverless HTTP funksiya shu modulni ishlatadi).
// `db` va `FieldValue` tashqaridan beriladi (Admin SDK yoki test uchun xotiradagi soxta baza).
import { randomInt } from 'node:crypto';
import * as E from '../game/engine.js';
import { AVATAR_COLOR_IDS, fallbackAvatarColor, randomAvatarColor } from '../shared/avatar.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const int = (v, min, max, def) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Math.trunc(Number(v)))) : def);

export const DEFAULT_SETTINGS = { turnTime: 30, handSize: 7, startDelay: 3, challengeWild4: true, customCards: [] };

/** Xona sozlamalarini tozalaydi (noto'g'ri qiymatlar chegaralanadi, noma'lum kartalar tashlab yuboriladi). */
export function cleanSettings(raw = {}, base = DEFAULT_SETTINGS) {
  const out = { ...DEFAULT_SETTINGS, ...base };
  if (raw.turnTime !== undefined) out.turnTime = int(raw.turnTime, 0, 120, out.turnTime);
  if (raw.handSize !== undefined) out.handSize = int(raw.handSize, 5, 10, out.handSize);
  if (raw.startDelay !== undefined) out.startDelay = int(raw.startDelay, 0, 10, out.startDelay);
  if (raw.challengeWild4 !== undefined) out.challengeWild4 = !!raw.challengeWild4;
  if (raw.customCards !== undefined) out.customCards = E.sanitizeCustom(raw.customCards);
  out.customCards = E.sanitizeCustom(out.customCards);
  return out;
}

export function createCommands({ db, FieldValue, now = () => Date.now(), rng = E.secureRandom }) {
  const gameRef = (id) => db.doc(`games/${id}`);
  const secretRef = (id) => db.doc(`games/${id}/secret/engine`);
  const handRef = (id, uid) => db.doc(`games/${id}/hands/${uid}`);
  const NOT_FOUND = () => new E.GameError('ROOM_NOT_FOUND', 'Bunday xona topilmadi');

  async function playerInfo(uid, tx) {
    const snap = tx ? await tx.get(db.doc(`users/${uid}`)) : await db.doc(`users/${uid}`).get();
    const u = snap.exists ? snap.data() : {};
    return {
      uid,
      name: u.displayName || u.username || 'Mehmon',
      photoURL: u.photoURL || '',
      avatarColor: AVATAR_COLOR_IDS.includes(u.avatarColor) ? u.avatarColor : fallbackAvatarColor(uid),
      ready: false,
      cardCount: 0,
    };
  }

  /**
   * Yangi holatni yozadi: public hujjat, o'yinchilarning yopiq qo'li, g'olib bo'lsa statistika.
   * `prev` berilsa, faqat QO'LI O'ZGARGAN o'yinchilarning qo'l hujjati yoziladi (Firestore bepul kvotasini tejaydi
   * va boshqa o'yinchilarning mijozlariga keraksiz yangilanish yuborilmaydi).
   */
  function commit(tx, gameId, g, state, { type, uid, card, color, resetTimer, startsAt, target, prev }) {
    const t = now();
    const { event, ...pub } = E.publicView(state);
    const players = (g.players || [])
      .filter((p) => state.order.includes(p.uid))
      .map((p) => ({ ...p, cardCount: state.hands[p.uid]?.length ?? 0 }));
    const turnTime = g.settings?.turnTime ?? 30;

    const upd = {
      ...pub,
      players,
      playerIds: state.order,
      hostId: g.hostId,
      status: state.winner ? 'finished' : type === 'start' ? 'playing' : g.status,
      lastAction: { type, uid, value: card?.value ?? null, color: color ?? null, target: target ?? null, event: event ?? null, at: t },
      serverTime: t,
      version: FieldValue.increment(1),
    };
    if (type === 'start') {
      upd.startedAt = FieldValue.serverTimestamp();
      upd.startsAt = startsAt;
      upd.paused = false;
      upd.pausedRemaining = null;
    }
    if (resetTimer) {
      const dl = !state.winner && turnTime ? (startsAt ?? t) + turnTime * 1000 : null;
      if (g.paused) {
        upd.turnDeadline = null; // pauza vaqtida soat to'xtab turadi
        upd.pausedRemaining = dl ? turnTime * 1000 : null;
      } else upd.turnDeadline = dl;
    }

    tx.set(secretRef(gameId), { json: JSON.stringify(state) });
    for (const p of state.order) {
      if (prev && JSON.stringify(prev.hands?.[p]) === JSON.stringify(state.hands[p])) continue; // qo'l o'zgarmagan
      tx.set(handRef(gameId, p), { cards: state.hands[p] });
    }

    if (state.winner) {
      const points = E.scoreWinner(state);
      const results = players.map((p) => ({
        uid: p.uid, name: p.name, photoURL: p.photoURL, avatarColor: p.avatarColor ?? null,
        cards: state.hands[p.uid].length, points: p.uid === state.winner ? points : 0,
      }));
      upd.finishedAt = FieldValue.serverTimestamp();
      upd.turnDeadline = null;
      upd.paused = false;
      upd.pausedRemaining = null;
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
      if (g.roomCode) tx.delete(db.doc(`roomCodes/${g.roomCode}`));
    }
    tx.update(gameRef(gameId), upd);
  }

  async function removeFromRoom(tx, gameId, uid, { kicked = false } = {}) {
    const gs = await tx.get(gameRef(gameId));
    if (!gs.exists) throw NOT_FOUND();
    const g = gs.data();
    if (!g.playerIds.includes(uid)) return;

    const players = g.players.filter((p) => p.uid !== uid);
    const playerIds = g.playerIds.filter((x) => x !== uid);
    const base = { players, playerIds, version: FieldValue.increment(1) };

    if (g.status === 'waiting') {
      if (!playerIds.length) {
        tx.update(gameRef(gameId), { ...base, status: 'closed' });
        if (g.roomCode) tx.delete(db.doc(`roomCodes/${g.roomCode}`));
      } else if (g.hostId === uid) {
        tx.update(gameRef(gameId), { ...base, hostId: playerIds[0], hostName: players[0].name, players: players.map((p, i) => (i === 0 ? { ...p, ready: true } : p)) });
      } else tx.update(gameRef(gameId), base);
      return;
    }
    if (g.status !== 'playing') return;
    const ss = await tx.get(secretRef(gameId));
    const before = JSON.parse(ss.data().json);
    const state = E.removePlayer(before, uid);
    tx.delete(handRef(gameId, uid));
    tx.set(db.doc(`users/${uid}`), { gamesPlayed: FieldValue.increment(1), gamesLost: FieldValue.increment(1) }, { merge: true });
    const newHost = g.hostId === uid ? playerIds[0] : g.hostId;
    commit(tx, gameId, { ...g, ...base, hostId: newHost }, state, { type: kicked ? 'kick' : 'leave', uid, resetTimer: true, prev: before });
  }

  async function hostOnly(tx, gameId, uid, needWaiting = true) {
    const snap = await tx.get(gameRef(gameId));
    if (!snap.exists) throw NOT_FOUND();
    const g = snap.data();
    if (g.hostId !== uid) throw new E.GameError('NOT_HOST', 'Bu amalni faqat xona egasi bajara oladi');
    if (needWaiting && g.status !== 'waiting') throw new E.GameError('GAME_STARTED', "O'yin allaqachon boshlangan");
    return g;
  }

  /** Xona egasi boshqaruvlari (pauza/davom/tugatish) uchun: o'yin davom etayotgan bo'lishi shart. */
  async function hostPlaying(tx, gameId, uid) {
    const g = await hostOnly(tx, gameId, uid, false);
    if (g.status !== 'playing') throw new E.GameError('GAME_OVER', "O'yin davom etmayapti");
    return g;
  }

  async function executeAction(action) {
    const { uid, command, payload = {} } = action;
    if (!uid) throw new Error('Foydalanuvchi aniqlanmadi (uid yo‘q)');

    switch (command) {
      case 'time':
        return { now: now() }; // mijoz soatini server soatiga moslash uchun

      case 'expire':
        // Navbat muddati tugaganda o'yinchilarning mijozlari shu buyruqni yuboradi (serverda doimiy taymer yo'q).
        // Muddat server soati bo'yicha tekshiriladi: erta yuborilsa hech narsa o'zgarmaydi ({ fired: false }).
        if (!payload.gameId) throw NOT_FOUND();
        return { fired: await expireTurn(payload.gameId, { byUid: uid }) };

      case 'ensureProfile': {
        const ref = db.doc(`users/${uid}`);
        const requested = typeof payload.username === 'string' ? payload.username.trim().slice(0, 24) : '';
        const base = requested.length >= 2 ? requested : payload.name || (payload.email || 'player').split('@')[0];
        return db.runTransaction(async (tx) => {
          const ts = FieldValue.serverTimestamp();
          const snap = await tx.get(ref);
          if (snap.exists) {
            const d = snap.data();
            const upd = { lastLoginAt: ts };
            // Migratsiya: avatar rangi yo'q eski profillarga barqaror (uid ga bog'liq) rang beriladi
            if (!AVATAR_COLOR_IDS.includes(d.avatarColor)) upd.avatarColor = fallbackAvatarColor(uid);
            tx.update(ref, upd);
            return { created: false, avatarColor: upd.avatarColor ?? d.avatarColor };
          }
          const avatarColor = randomAvatarColor(rng); // yangi akkaunt: tasodifiy rang, profilda saqlanadi
          tx.set(ref, {
            uid, username: base, displayName: base, email: payload.email || '', photoURL: payload.photoURL || '',
            avatarColor, createdAt: ts, lastLoginAt: ts, gamesPlayed: 0, gamesWon: 0, gamesLost: 0, totalPoints: 0,
          });
          return { created: true, avatarColor };
        });
      }

      case 'createRoom': {
        const roomName = String(payload.roomName || '').trim().slice(0, 30);
        if (roomName.length < 3) throw new E.GameError('INVALID_INPUT', "Xona nomi kamida 3 ta belgi bo'lsin");
        const host = await playerInfo(uid);
        const settings = cleanSettings(payload.settings);
        for (let attempt = 0; attempt < 10; attempt++) {
          const code = Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
          const res = await db.runTransaction(async (tx) => {
            const codeRef = db.doc(`roomCodes/${code}`);
            if ((await tx.get(codeRef)).exists) return null;
            const ref = db.collection('games').doc();
            tx.set(codeRef, { gameId: ref.id });
            tx.set(ref, {
              gameId: ref.id, roomCode: code, roomName, hostId: uid, hostName: host.name,
              status: 'waiting', visibility: payload.visibility === 'private' ? 'private' : 'public',
              maxPlayers: int(payload.maxPlayers, 2, 4, 4),
              players: [{ ...host, ready: true }], playerIds: [uid], settings,
              createdAt: FieldValue.serverTimestamp(), startedAt: null, finishedAt: null,
              currentTurn: null, currentColor: null, direction: 1, topCard: null, drawPileCount: 0, discardCount: 0,
              counts: {}, pendingChallenge: null, unoPending: null, winnerId: null, turnDeadline: null, startsAt: null,
              paused: false, pausedRemaining: null, shields: [], lock: null, pendingDiscard: null, extraTurn: null, customCards: settings.customCards,
              serverTime: now(), lastAction: null, version: 0,
            });
            return { gameId: ref.id, roomCode: code };
          });
          if (res) return res;
        }
        throw new Error("Xona kodi yaratib bo'lmadi");
      }

      case 'joinRoom': {
        let gameId = payload.gameId;
        if (payload.roomCode) {
          const c = await db.doc(`roomCodes/${String(payload.roomCode).trim().toUpperCase()}`).get();
          if (!c.exists) throw NOT_FOUND();
          gameId = c.data().gameId;
        }
        if (!gameId) throw NOT_FOUND();
        return db.runTransaction(async (tx) => {
          const snap = await tx.get(gameRef(gameId));
          const me = await playerInfo(uid, tx);
          if (!snap.exists) throw NOT_FOUND();
          const g = snap.data();
          if (g.playerIds.includes(uid)) return { gameId, alreadyIn: true };
          if (g.status === 'closed') throw new E.GameError('ROOM_CLOSED', 'Xona egasi xonani yopgan');
          if (g.status !== 'waiting') throw new E.GameError('GAME_STARTED', "O'yin allaqachon boshlangan");
          if (g.players.length >= g.maxPlayers) throw new E.GameError('ROOM_FULL', "Xona to'lib qolgan");
          tx.update(gameRef(gameId), { players: [...g.players, me], playerIds: [...g.playerIds, uid], version: FieldValue.increment(1) });
          return { gameId, alreadyIn: false };
        });
      }

      case 'leaveRoom':
        await db.runTransaction((tx) => removeFromRoom(tx, payload.gameId, uid));
        return { ok: true };

      case 'kickPlayer':
        await db.runTransaction(async (tx) => {
          const g = await hostOnly(tx, payload.gameId, uid);
          if (payload.targetUid === uid) throw new E.GameError('BAD_TARGET', "O'zingizni chiqara olmaysiz");
          if (!g.playerIds.includes(payload.targetUid)) return;
          await removeFromRoom(tx, payload.gameId, payload.targetUid, { kicked: true });
        });
        return { ok: true };

      case 'closeRoom':
        await db.runTransaction(async (tx) => {
          const g = await hostOnly(tx, payload.gameId, uid, false);
          if (g.status === 'closed' || g.status === 'finished' || g.status === 'ended') return;
          if (g.status === 'playing') throw new E.GameError('GAME_STARTED', "O'yin davomida xonani yopib bo'lmaydi");
          tx.update(gameRef(payload.gameId), { status: 'closed', version: FieldValue.increment(1) });
          if (g.roomCode) tx.delete(db.doc(`roomCodes/${g.roomCode}`));
        });
        return { ok: true };

      case 'updateRoom':
        await db.runTransaction(async (tx) => {
          const g = await hostOnly(tx, payload.gameId, uid);
          if (payload.maxPlayers && int(payload.maxPlayers, 2, 4, 4) < g.players.length) {
            throw new E.GameError('TOO_MANY_PLAYERS', "Xonada hozirgi o'yinchilardan kam joy belgilab bo'lmaydi");
          }
          const upd = { version: FieldValue.increment(1) };
          if (payload.roomName !== undefined) {
            const n = String(payload.roomName).trim().slice(0, 30);
            if (n.length < 3) throw new E.GameError('INVALID_INPUT', "Xona nomi kamida 3 ta belgi bo'lsin");
            upd.roomName = n;
          }
          if (payload.maxPlayers !== undefined) upd.maxPlayers = int(payload.maxPlayers, 2, 4, g.maxPlayers);
          if (payload.visibility !== undefined) upd.visibility = payload.visibility === 'private' ? 'private' : 'public';
          if (payload.settings) {
            upd.settings = cleanSettings(payload.settings, g.settings);
            upd.customCards = upd.settings.customCards;
          }
          tx.update(gameRef(payload.gameId), upd);
        });
        return { ok: true };

      case 'setReady':
        await db.runTransaction(async (tx) => {
          const snap = await tx.get(gameRef(payload.gameId));
          if (!snap.exists) throw NOT_FOUND();
          const g = snap.data();
          if (g.status !== 'waiting' || !g.playerIds.includes(uid)) throw new E.GameError('GAME_STARTED', "O'yin allaqachon boshlangan");
          tx.update(gameRef(payload.gameId), {
            players: g.players.map((p) => (p.uid === uid ? { ...p, ready: !!payload.ready } : p)),
            version: FieldValue.increment(1),
          });
        });
        return { ok: true };

      case 'startGame':
        await db.runTransaction(async (tx) => {
          const g = await hostOnly(tx, payload.gameId, uid);
          if (g.players.length < 2) throw new E.GameError('NOT_ENOUGH_PLAYERS', "Boshlash uchun kamida 2 ta o'yinchi kerak");
          if (!g.players.every((p) => p.uid === g.hostId || p.ready)) throw new E.GameError('NOT_READY', "Hamma o'yinchi tayyor bo'lishi kerak");
          const settings = cleanSettings(g.settings || {}, g.settings || DEFAULT_SETTINGS); // eski xonalarda customCards yo'q => []
          const state = E.createGame(g.playerIds, { handSize: settings.handSize, challenge: settings.challengeWild4, custom: settings.customCards });
          const startsAt = now() + settings.startDelay * 1000;
          commit(tx, payload.gameId, { ...g, settings, status: 'playing', startsAt }, state, { type: 'start', uid, resetTimer: true, startsAt });
        });
        return { ok: true };

      case 'pauseGame':
        await db.runTransaction(async (tx) => {
          const g = await hostPlaying(tx, payload.gameId, uid);
          const t = now();
          if (g.paused) return;
          if (g.startsAt && t < g.startsAt) throw new E.GameError('NOT_STARTED', "O'yin hali boshlanmadi");
          tx.update(gameRef(payload.gameId), {
            paused: true,
            pausedRemaining: g.turnDeadline ? Math.max(0, g.turnDeadline - t) : null,
            turnDeadline: null,
            serverTime: t,
            lastAction: { type: 'pause', uid, value: null, color: null, target: null, event: null, at: t },
            version: FieldValue.increment(1),
          });
        });
        return { ok: true };

      case 'resumeGame':
        await db.runTransaction(async (tx) => {
          const g = await hostPlaying(tx, payload.gameId, uid);
          const t = now();
          if (!g.paused) return;
          tx.update(gameRef(payload.gameId), {
            paused: false,
            turnDeadline: g.pausedRemaining != null ? t + g.pausedRemaining : null,
            pausedRemaining: null,
            serverTime: t,
            lastAction: { type: 'resume', uid, value: null, color: null, target: null, event: null, at: t },
            version: FieldValue.increment(1),
          });
        });
        return { ok: true };

      case 'endGame':
        await db.runTransaction(async (tx) => {
          const g = await hostPlaying(tx, payload.gameId, uid);
          const ss = await tx.get(secretRef(payload.gameId));
          const state = JSON.parse(ss.data().json);
          const t = now();
          // Muddatidan oldin tugatildi: g'olib yo'q, statistika (g'alaba/mag'lubiyat/ochko) O'ZGARMAYDI.
          const results = g.players.map((p) => ({
            uid: p.uid, name: p.name, photoURL: p.photoURL || '', avatarColor: p.avatarColor ?? null, cards: state.hands[p.uid]?.length ?? 0, points: 0,
          }));
          tx.update(gameRef(payload.gameId), {
            status: 'ended', endedBy: uid, endedEarly: true, winnerId: null, results,
            paused: false, pausedRemaining: null, turnDeadline: null, currentTurn: null, pendingChallenge: null, unoPending: null,
            finishedAt: FieldValue.serverTimestamp(), serverTime: t,
            lastAction: { type: 'end', uid, value: null, color: null, target: null, event: null, at: t },
            version: FieldValue.increment(1),
          });
          tx.set(db.doc(`gameHistory/${payload.gameId}`), {
            gameId: payload.gameId, roomName: g.roomName, roomCode: g.roomCode, playerIds: g.playerIds, players: results,
            winnerId: null, endedEarly: true, endedBy: uid, finishedAt: FieldValue.serverTimestamp(),
          });
          if (g.roomCode) tx.delete(db.doc(`roomCodes/${g.roomCode}`));
        });
        return { ok: true };

      case 'gameAction': {
        const d = payload;
        await db.runTransaction(async (tx) => {
          const [gs, ss] = await Promise.all([tx.get(gameRef(d.gameId)), tx.get(secretRef(d.gameId))]);
          if (!gs.exists || !ss.exists) throw NOT_FOUND();
          const g = gs.data();
          if (!g.playerIds.includes(uid)) throw new E.GameError('NOT_IN_GAME', "Siz bu o'yinda qatnashmayapsiz");
          if (g.status !== 'playing') throw new E.GameError('GAME_OVER', "O'yin tugagan");
          const t = now();
          if (g.startsAt && t < g.startsAt) throw new E.GameError('NOT_STARTED', "O'yin hali boshlanmadi");
          if (g.paused) throw new E.GameError('PAUSED', "O'yin pauzada");

          const state = JSON.parse(ss.data().json);
          let next;
          let card;
          let reset = true;
          switch (d.type) {
            case 'play':
              if (d.cardId === undefined) throw new E.GameError('NO_SUCH_CARD', 'Karta tanlanmadi');
              card = state.hands[uid]?.find((c) => c.id === d.cardId);
              next = E.playCard(state, uid, d.cardId, d.color, { targetUid: d.targetUid, lockColor: d.lockColor, rng });
              break;
            case 'extra':
              card = state.hands[uid]?.find((c) => c.id === d.cardId);
              next = E.discardExtra(state, uid, d.cardId);
              break;
            case 'finish': next = E.finishDiscard(state, uid); break;
            case 'draw': next = E.drawCard(state, uid); break;
            case 'pass': next = E.passTurn(state, uid); break;
            case 'respond': next = E.respondWild4(state, uid, !!d.challenge); break;
            case 'uno': next = E.callUno(state, uid); reset = false; break;
            case 'catch': next = E.catchUno(state, uid, d.targetUid); reset = false; break;
            case 'timeout':
              if (!g.turnDeadline || t < g.turnDeadline - 1000) throw new E.GameError('NOT_EXPIRED', 'Vaqt hali tugamagan');
              next = E.autoMove(state);
              break;
            default:
              throw new Error(`Noma'lum o'yin harakati: ${d.type}`);
          }
          commit(tx, d.gameId, g, next, {
            type: d.type === 'respond' ? (d.challenge ? 'challenge' : 'accept') : d.type,
            uid, card, color: d.color ?? d.lockColor, target: d.targetUid, resetTimer: reset, prev: state,
          });
        });
        return { ok: true };
      }

      default:
        throw new Error(`Noma'lum buyruq: ${command}`);
    }
  }

  /**
   * Navbat vaqti SERVER soati bo'yicha nazorat qilinadi: muddat o'tgan bo'lsa avtomatik harakat bajariladi.
   * Brauzer soatiga ishonilmaydi. Pauzadagi o'yinlarga tegilmaydi.
   * `byUid` berilsa, so'rovchi shu o'yinning a'zosi bo'lishi shart (begonalar o'yinga aralasha olmaydi).
   * Hech qachon muddatidan oldin ishlamaydi va ikki marta ishlamaydi (muddat tranzaksiya ichida tekshiriladi).
   */
  async function expireTurn(gameId, { byUid } = {}) {
    let fired = false;
    await db.runTransaction(async (tx) => {
      fired = false; // tranzaksiya qayta urinsa (qarama-qarshilik), oldingi urinish natijasi qolib ketmasin
      const gs = await tx.get(gameRef(gameId));
      if (!gs.exists) {
        if (byUid) throw NOT_FOUND();
        return;
      }
      const g = gs.data();
      if (byUid && !g.playerIds.includes(byUid)) throw new E.GameError('NOT_IN_GAME', "Siz bu o'yinda qatnashmayapsiz");
      if (g.status !== 'playing' || g.paused || !g.turnDeadline || now() < g.turnDeadline) return; // maxfiy hujjat o'qilmaydi
      const ss = await tx.get(secretRef(gameId));
      if (!ss.exists) return;
      const state = JSON.parse(ss.data().json);
      const who = E.currentPlayer(state);
      commit(tx, gameId, g, E.autoMove(state), { type: 'timeout', uid: who, resetTimer: true, prev: state });
      fired = true;
    });
    return fired;
  }

  /** Qayta ishlangan `actions` hujjatlarini (eski) tozalaydi — kolleksiya cheksiz o'smasligi uchun. */
  async function cleanupActions(maxAgeMs = 10 * 60 * 1000) {
    const snap = await db.collection('actions').where('status', 'in', ['done', 'error']).limit(300).get();
    const limit = now() - maxAgeMs;
    let n = 0;
    for (const d of snap.docs) {
      const ms = d.data().processedAt?.toMillis?.() ?? 0;
      if (ms && ms < limit) { await d.ref.delete(); n++; }
    }
    return n;
  }

  return { executeAction, expireTurn, cleanupActions };
}
