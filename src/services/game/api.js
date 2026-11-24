// import { httpsCallable } from 'firebase/functions';
// import { functions } from '../firebase/firebase';

// const call = (name) => async (data) => (await httpsCallable(functions, name)(data)).data;

// export const ensureProfile = call('ensureProfile');
// export const createRoom = call('createRoom');
// export const joinRoom = call('joinRoom');
// export const leaveRoom = call('leaveRoom');
// export const kickPlayer = call('kickPlayer');
// export const closeRoom = call('closeRoom');
// export const updateRoom = call('updateRoom');
// export const setReady = call('setReady');
// export const startGame = call('startGame');
// export const gameAction = call('gameAction');



import { collection, addDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase/firebase';

const call = (command) => async (data = {}) => {
  const user = auth.currentUser;
  if (!user) {
    const err = new Error('Avval tizimga kiring');
    err.code = 'unauthenticated';
    throw err;
  }

  // Buyruqni Firestore'dagi "actions" kolleksiyasiga yuboramiz
  const docRef = await addDoc(collection(db, 'actions'), {
    uid: user.uid,
    command,
    payload: {
      ...data,
      email: user.email || '',
      name: user.displayName || '',
      photoURL: user.photoURL || '',
    },
    status: 'pending',
    createdAt: serverTimestamp(),
  });

  // Kompyuterdagi hakam javob berishini kutamiz (maksimum 15 soniya)
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      unsub();
      const err = new Error("Hakam serveri javob bermadi (kompyuter o'chiq yoki skript ishlamayapti)");
      err.code = 'unavailable';
      reject(err);
    }, 15000);

    const unsub = onSnapshot(
      docRef,
      (snap) => {
        const res = snap.data();
        if (!res || res.status === 'pending') return;

        clearTimeout(timeout);
        unsub();

        if (res.status === 'done') {
          resolve(res.result ?? { ok: true });
        } else {
          const err = new Error(res.error || 'Server xatosi');
          err.code = res.code || 'failed-precondition';
          err.details = { code: res.code };
          reject(err);
        }
      },
      (err) => {
        clearTimeout(timeout);
        unsub();
        reject(err);
      }
    );
  });
};

export const ensureProfile = call('ensureProfile');
export const createRoom = call('createRoom');
export const joinRoom = call('joinRoom');
export const leaveRoom = call('leaveRoom');
export const kickPlayer = call('kickPlayer');
export const closeRoom = call('closeRoom');
export const updateRoom = call('updateRoom');
export const setReady = call('setReady');
export const startGame = call('startGame');
export const gameAction = call('gameAction');

// ---- Yangi buyruqlar (mavjud "actions" navbati orqali; functions/src/server/commands.js da bajariladi) ----
export const pauseGame = call('pauseGame');
export const resumeGame = call('resumeGame');
export const endGame = call('endGame');
export const fetchServerTime = call('time');
