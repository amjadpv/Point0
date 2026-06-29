import { initializeApp } from "firebase/app";
import { initializeFirestore, persistentLocalCache, memoryLocalCache } from "firebase/firestore";
import { browserLocalPersistence, initializeAuth } from "firebase/auth";
import { getStorage } from "firebase/storage";


// Your web app's Firebase configuration
const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore with modern persistence
// Initialize Firestore with modern persistence and fallback
let firestoreDb;
try {
    firestoreDb = initializeFirestore(app, {
        localCache: persistentLocalCache()
    });
} catch (err) {
    console.error("Firestore persistence failed, falling back to memory cache:", err);
    firestoreDb = initializeFirestore(app, {
        localCache: memoryLocalCache()
    });
}
export const db = firestoreDb;

// Initialize Firebase Auth with persistence configured from the start
export const auth = initializeAuth(app, {
    persistence: browserLocalPersistence,
});

// Initialize Firebase Storage
export const storage = getStorage(app);

export default app;
