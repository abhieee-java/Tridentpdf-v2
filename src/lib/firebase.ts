const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || ""
};

// Determine if Firebase environment variables are populated
export const isFirebaseConfigured = !!(
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.projectId &&
  !firebaseConfig.apiKey.includes("YOUR_")
);

let app: any = null;
let auth: any = null;

export async function getFirebaseAuth(): Promise<any> {
  if (!isFirebaseConfigured) return null;
  if (!auth) {
    try {
      const { initializeApp, getApps, getApp } = await import('@firebase/app');
      const { getAuth } = await import('@firebase/auth');
      app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
      auth = getAuth(app);
    } catch (err) {
      console.error("Firebase SDK failed to initialize with provided config:", err);
    }
  }
  return auth;
}

export { auth, firebaseConfig };
