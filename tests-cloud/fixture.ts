import { auth } from '../src/lib/firebase';
import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';

export async function signInMock(name: string) {
  if (!import.meta.env.DEV || import.meta.env.VITE_FIREBASE_EMULATORS !== 'true' || location.hostname !== '127.0.0.1') throw new Error('Test only');
  const token = JSON.stringify({sub:name,email:name+'@example.invalid',email_verified:true,name});
  const result = await signInWithCredential(auth, GoogleAuthProvider.credential(token));
  return result.user.uid;
}
