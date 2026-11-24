import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup, GoogleAuthProvider,
  sendPasswordResetEmail, signOut, updateProfile, browserLocalPersistence, setPersistence,
} from 'firebase/auth';
import { auth } from '../firebase/firebase';

export const pending = { username: '' }; // ro'yxatdan o'tishda tanlangan username (profil yaratilguncha)

export const initPersistence = () => setPersistence(auth, browserLocalPersistence);

export async function register({ username, email, password }) {
  pending.username = username;
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(cred.user, { displayName: username });
  return cred.user;
}
export const login = ({ email, password }) => signInWithEmailAndPassword(auth, email, password);
export const loginWithGoogle = () => signInWithPopup(auth, new GoogleAuthProvider());
export const resetPassword = (email) => sendPasswordResetEmail(auth, email);
export const logout = () => signOut(auth);
