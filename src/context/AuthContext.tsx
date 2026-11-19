import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  isFirebaseConfigured,
  getFirebaseAuth
} from '../lib/firebase';

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  providerId: string;
  createdAt?: string;
}

interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  isRealFirebase: boolean;
  error: string | null;
  setError: (err: string | null) => void;
  signInWithGoogle: () => Promise<UserProfile>;
  signInWithApple: () => Promise<UserProfile>;
  signInWithEmailAndPassword: (email: string, password: string) => Promise<UserProfile>;
  signUpWithEmailAndPassword: (email: string, password: string, name?: string) => Promise<UserProfile>;
  sendPasswordResetEmail: (email: string) => Promise<void>;
  sendEmailVerification: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// LocalStorage keys for mock authentication persistence
const MOCK_USERS_KEY = 'trident_mock_registered_users';
const MOCK_ACTIVE_USER_KEY = 'trident_mock_active_user';

interface MockUserDB {
  email: string;
  passwordHash: string;
  displayName: string;
  photoURL: string | null;
  emailVerified: boolean;
  uid: string;
  providerId: string;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Translate Firebase Auth errors to user-friendly error messages
  const getFriendlyErrorMessage = (err: any): string => {
    const code = err?.code || err?.message || '';
    switch (code) {
      case 'auth/invalid-email':
        return 'The email address is invalid. Please enter a valid email.';
      case 'auth/user-disabled':
        return 'This account has been disabled. Please contact support.';
      case 'auth/user-not-found':
        return 'No user found with this email. Create an account instead!';
      case 'auth/wrong-password':
        return 'Incorrect password. Please try again.';
      case 'auth/email-already-in-use':
        return 'An account already exists with this email address.';
      case 'auth/weak-password':
        return 'Your password is too weak. Please use at least 6 characters.';
      case 'auth/popup-closed-by-user':
        return 'Authentication popup was closed. Please try again.';
      case 'auth/account-exists-with-different-credential':
        return 'An account already exists with the same email address using a different login method. We have securely linked them or you can sign in via that provider.';
      case 'auth/operation-not-allowed':
        return 'This authentication method is currently disabled in the console.';
      case 'auth/too-many-requests':
        return 'Too many login attempts. This account has been temporarily locked. Try again later.';
      default:
        return err?.message || 'Authentication encountered an unexpected issue. Please try again.';
    }
  };

  // Synchronize authentication state on initialization
  useEffect(() => {
    let isMounted = true;
    let unsubscribe: (() => void) | null = null;

    if (isFirebaseConfigured) {
      (async () => {
        try {
          const authInstance = await getFirebaseAuth();
          if (!authInstance || !isMounted) return;
          const { onAuthStateChanged } = await import('@firebase/auth');
          unsubscribe = onAuthStateChanged(authInstance, (firebaseUser) => {
            if (!isMounted) return;
            if (firebaseUser) {
              setUser({
                uid: firebaseUser.uid,
                email: firebaseUser.email,
                displayName: firebaseUser.displayName,
                photoURL: firebaseUser.photoURL,
                emailVerified: firebaseUser.emailVerified,
                providerId: firebaseUser.providerData[0]?.providerId || 'email',
              });
            } else {
              setUser(null);
            }
            setLoading(false);
          }, (err) => {
            if (!isMounted) return;
            console.error("Auth state listener error:", err);
            setError(getFriendlyErrorMessage(err));
            setLoading(false);
          });
        } catch {
          if (isMounted) setLoading(false);
        }
      })();
      return () => {
        isMounted = false;
        if (unsubscribe) unsubscribe();
      };
    } else {
      // Mock Authentication Flow
      try {
        const activeMockUser = localStorage.getItem(MOCK_ACTIVE_USER_KEY);
        if (activeMockUser) {
          setUser(JSON.parse(activeMockUser));
        } else {
          setUser(null);
        }
      } catch (e) {
        console.error("Failed to read mock active user", e);
      } finally {
        setLoading(false);
      }
    }
  }, []);

  // --- Real Firebase Handlers (Loaded dynamically on demand) ---

  const firebaseSignInWithGoogle = async (): Promise<UserProfile> => {
    setError(null);
    try {
      const authInstance = await getFirebaseAuth();
      const { signInWithPopup, GoogleAuthProvider } = await import('@firebase/auth');
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(authInstance, provider);
      const profile: UserProfile = {
        uid: result.user.uid,
        email: result.user.email,
        displayName: result.user.displayName,
        photoURL: result.user.photoURL,
        emailVerified: result.user.emailVerified,
        providerId: 'google.com',
      };
      setUser(profile);
      return profile;
    } catch (err: any) {
      const friendly = getFriendlyErrorMessage(err);
      setError(friendly);
      throw new Error(friendly);
    }
  };

  const firebaseSignInWithApple = async (): Promise<UserProfile> => {
    setError(null);
    try {
      const authInstance = await getFirebaseAuth();
      const { signInWithPopup, OAuthProvider } = await import('@firebase/auth');
      const provider = new OAuthProvider('apple.com');
      const result = await signInWithPopup(authInstance, provider);
      const profile: UserProfile = {
        uid: result.user.uid,
        email: result.user.email,
        displayName: result.user.displayName,
        photoURL: result.user.photoURL,
        emailVerified: result.user.emailVerified,
        providerId: 'apple.com',
      };
      setUser(profile);
      return profile;
    } catch (err: any) {
      const friendly = getFriendlyErrorMessage(err);
      setError(friendly);
      throw new Error(friendly);
    }
  };

  const firebaseSignInWithEmail = async (email: string, password: string): Promise<UserProfile> => {
    setError(null);
    try {
      const authInstance = await getFirebaseAuth();
      const { signInWithEmailAndPassword } = await import('@firebase/auth');
      const result = await signInWithEmailAndPassword(authInstance, email, password);
      const profile: UserProfile = {
        uid: result.user.uid,
        email: result.user.email,
        displayName: result.user.displayName,
        photoURL: result.user.photoURL,
        emailVerified: result.user.emailVerified,
        providerId: 'password',
      };
      setUser(profile);
      return profile;
    } catch (err: any) {
      const friendly = getFriendlyErrorMessage(err);
      setError(friendly);
      throw new Error(friendly);
    }
  };

  const firebaseSignUpWithEmail = async (email: string, password: string, name?: string): Promise<UserProfile> => {
    setError(null);
    try {
      const authInstance = await getFirebaseAuth();
      const { createUserWithEmailAndPassword, updateProfile } = await import('@firebase/auth');
      const result = await createUserWithEmailAndPassword(authInstance, email, password);
      if (name) {
        await updateProfile(result.user, { displayName: name });
      }
      const profile: UserProfile = {
        uid: result.user.uid,
        email: result.user.email,
        displayName: name || result.user.displayName,
        photoURL: result.user.photoURL,
        emailVerified: result.user.emailVerified,
        providerId: 'password',
      };
      setUser(profile);
      return profile;
    } catch (err: any) {
      const friendly = getFriendlyErrorMessage(err);
      setError(friendly);
      throw new Error(friendly);
    }
  };

  const firebaseResetPassword = async (email: string): Promise<void> => {
    setError(null);
    try {
      const authInstance = await getFirebaseAuth();
      const { sendPasswordResetEmail } = await import('@firebase/auth');
      await sendPasswordResetEmail(authInstance, email);
    } catch (err: any) {
      const friendly = getFriendlyErrorMessage(err);
      setError(friendly);
      throw new Error(friendly);
    }
  };

  const firebaseVerifyEmail = async (): Promise<void> => {
    setError(null);
    const authInstance = await getFirebaseAuth();
    if (!authInstance?.currentUser) return;
    try {
      const { sendEmailVerification } = await import('@firebase/auth');
      await sendEmailVerification(authInstance.currentUser);
    } catch (err: any) {
      const friendly = getFriendlyErrorMessage(err);
      setError(friendly);
      throw new Error(friendly);
    }
  };

  const firebaseSignOut = async (): Promise<void> => {
    setError(null);
    try {
      const authInstance = await getFirebaseAuth();
      const { signOut } = await import('@firebase/auth');
      await signOut(authInstance);
      setUser(null);
    } catch (err: any) {
      const friendly = getFriendlyErrorMessage(err);
      setError(friendly);
      throw new Error(friendly);
    }
  };

  // --- Mock System Handlers (Matches Firebase behavior precisely) ---

  const getMockUsers = (): MockUserDB[] => {
    try {
      const list = localStorage.getItem(MOCK_USERS_KEY);
      return list ? JSON.parse(list) : [];
    } catch {
      return [];
    }
  };

  const saveMockUsers = (users: MockUserDB[]) => {
    localStorage.setItem(MOCK_USERS_KEY, JSON.stringify(users));
  };

  const mockSignInWithGoogle = async (): Promise<UserProfile> => {
    setError(null);
    // Simulate user choosing google account
    const profile: UserProfile = {
      uid: 'google-user-' + Math.random().toString(36).substring(2, 9),
      email: 'user.google@gmail.com',
      displayName: 'Google Partner User',
      photoURL: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80',
      emailVerified: true,
      providerId: 'google.com',
    };
    setUser(profile);
    localStorage.setItem(MOCK_ACTIVE_USER_KEY, JSON.stringify(profile));
    return profile;
  };

  const mockSignInWithApple = async (): Promise<UserProfile> => {
    setError(null);
    const profile: UserProfile = {
      uid: 'apple-user-' + Math.random().toString(36).substring(2, 9),
      email: 'user.apple@privaterelay.appleid.com',
      displayName: 'Apple User',
      photoURL: null,
      emailVerified: true,
      providerId: 'apple.com',
    };
    setUser(profile);
    localStorage.setItem(MOCK_ACTIVE_USER_KEY, JSON.stringify(profile));
    return profile;
  };

  const mockSignInWithEmail = async (email: string, password: string): Promise<UserProfile> => {
    setError(null);
    const cleanEmail = email.trim().toLowerCase();
    const users = getMockUsers();
    const existing = users.find(u => u.email === cleanEmail);

    if (!existing) {
      const err = 'No user found with this email. Create an account instead!';
      setError(err);
      throw new Error(err);
    }

    if (existing.passwordHash !== password) {
      const err = 'Incorrect password. Please try again.';
      setError(err);
      throw new Error(err);
    }

    const profile: UserProfile = {
      uid: existing.uid,
      email: existing.email,
      displayName: existing.displayName,
      photoURL: existing.photoURL,
      emailVerified: existing.emailVerified,
      providerId: existing.providerId,
    };

    setUser(profile);
    localStorage.setItem(MOCK_ACTIVE_USER_KEY, JSON.stringify(profile));
    return profile;
  };

  const mockSignUpWithEmail = async (email: string, password: string, name?: string): Promise<UserProfile> => {
    setError(null);
    const cleanEmail = email.trim().toLowerCase();
    const users = getMockUsers();
    
    if (users.some(u => u.email === cleanEmail)) {
      const err = 'An account already exists with this email address.';
      setError(err);
      throw new Error(err);
    }

    if (password.length < 6) {
      const err = 'Your password is too weak. Please use at least 6 characters.';
      setError(err);
      throw new Error(err);
    }

    const newUser: MockUserDB = {
      email: cleanEmail,
      passwordHash: password, // Simulated hashed password representation
      displayName: name || cleanEmail.split('@')[0],
      photoURL: null,
      emailVerified: false, // Starts as false to match production email verification workflow
      uid: 'email-user-' + Math.random().toString(36).substring(2, 9),
      providerId: 'password',
    };

    users.push(newUser);
    saveMockUsers(users);

    const profile: UserProfile = {
      uid: newUser.uid,
      email: newUser.email,
      displayName: newUser.displayName,
      photoURL: newUser.photoURL,
      emailVerified: newUser.emailVerified,
      providerId: newUser.providerId,
    };

    setUser(profile);
    localStorage.setItem(MOCK_ACTIVE_USER_KEY, JSON.stringify(profile));
    return profile;
  };

  const mockResetPassword = async (email: string): Promise<void> => {
    setError(null);
    const cleanEmail = email.trim().toLowerCase();
    const users = getMockUsers();
    if (!users.some(u => u.email === cleanEmail)) {
      const err = 'No user found with this email. Create an account instead!';
      setError(err);
      throw new Error(err);
    }
    // Simulation succeeded
  };

  const mockVerifyEmail = async (): Promise<void> => {
    setError(null);
    if (!user) return;
    const updated = { ...user, emailVerified: true };
    setUser(updated);
    localStorage.setItem(MOCK_ACTIVE_USER_KEY, JSON.stringify(updated));

    // Update in simulated DB too
    const users = getMockUsers();
    const targetIdx = users.findIndex(u => u.email === user.email);
    if (targetIdx !== -1) {
      users[targetIdx].emailVerified = true;
      saveMockUsers(users);
    }
  };

  const mockSignOut = async (): Promise<void> => {
    setError(null);
    setUser(null);
    localStorage.removeItem(MOCK_ACTIVE_USER_KEY);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isRealFirebase: isFirebaseConfigured,
        error,
        setError,
        signInWithGoogle: isFirebaseConfigured ? firebaseSignInWithGoogle : mockSignInWithGoogle,
        signInWithApple: isFirebaseConfigured ? firebaseSignInWithApple : mockSignInWithApple,
        signInWithEmailAndPassword: isFirebaseConfigured ? firebaseSignInWithEmail : mockSignInWithEmail,
        signUpWithEmailAndPassword: isFirebaseConfigured ? firebaseSignUpWithEmail : mockSignUpWithEmail,
        sendPasswordResetEmail: isFirebaseConfigured ? firebaseResetPassword : mockResetPassword,
        sendEmailVerification: isFirebaseConfigured ? firebaseVerifyEmail : mockVerifyEmail,
        signOut: isFirebaseConfigured ? firebaseSignOut : mockSignOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
