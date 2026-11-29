import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  sanitizeText,
  SCHEMA_LIMITS,
} from '../firebase';
import type { UserSession } from '../types/product';

interface FirebaseContextValue {
  authReady: boolean;
  profileReady: boolean;
  firebaseUser: User | null;
  user: UserSession | null;
  authLoading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

async function ensureUserProfileDocument(fbUser: User): Promise<void> {
  if (!fbUser.email || !fbUser.emailVerified) {
    return;
  }

  const userPath = `users/${fbUser.uid}`;
  const userRef = doc(db, 'users', fbUser.uid);

  const safeDisplayName = sanitizeText(
    fbUser.displayName || fbUser.email.split('@')[0] || 'KOVA Member',
    SCHEMA_LIMITS.displayNameMaxLength
  );
  const safeEmail = sanitizeText(fbUser.email, SCHEMA_LIMITS.emailMaxLength);
  const safePhoto = sanitizeText(fbUser.photoURL ?? '', SCHEMA_LIMITS.photoURLMaxLength);

  let exists = false;
  try {
    const snap = await getDoc(userRef);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (!exists) {
    try {
      await setDoc(userRef, {
        uid: fbUser.uid,
        displayName: safeDisplayName,
        email: safeEmail,
        photoURL: safePhoto,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
  } else {
    try {
      await updateDoc(userRef, {
        displayName: safeDisplayName,
        email: safeEmail,
        photoURL: safePhoto,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    }
  }
}

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return;

      setFirebaseUser(nextUser);
      setProfileReady(false);

      if (nextUser && nextUser.emailVerified && nextUser.email) {
        try {
          await ensureUserProfileDocument(nextUser);
          if (active) {
            setProfileReady(true);
          }
        } catch (err) {
          console.error('Failed to sync user profile:', err);
          if (active) {
            setAuthError(
              err instanceof Error
                ? 'Unable to sync your profile with Firestore.'
                : 'Unable to sync your profile.'
            );
          }
        }
      }

      if (active) {
        setAuthReady(true);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(null);
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Sign-in popup was blocked by your browser. Please allow popups and try again.');
      } else {
        setAuthError('Unable to complete Google sign-in right now. Please try again.');
      }
      return false;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const user: UserSession | null = useMemo(() => {
    if (!firebaseUser || !firebaseUser.email) return null;
    return {
      uid: firebaseUser.uid,
      email: firebaseUser.email,
      name: firebaseUser.displayName || firebaseUser.email.split('@')[0] || 'KOVA Member',
      photoURL: firebaseUser.photoURL ?? undefined,
      signedInAt: firebaseUser.metadata.lastSignInTime ?? new Date().toISOString(),
    };
  }, [firebaseUser]);

  const value = useMemo<FirebaseContextValue>(
    () => ({
      authReady,
      profileReady,
      firebaseUser,
      user,
      authLoading,
      authError,
      signInWithGoogle,
      signOutUser,
      clearAuthError: () => setAuthError(null),
    }),
    [authReady, profileReady, firebaseUser, user, authLoading, authError, signInWithGoogle, signOutUser]
  );

  return <FirebaseContext.Provider value={value}>{children}</FirebaseContext.Provider>;
}

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used inside FirebaseProvider');
  }
  return ctx;
}
