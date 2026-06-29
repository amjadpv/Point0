// Quick script to check Firebase Auth state in browser console
// Paste this in browser console to debug auth issues

import { auth } from './src/config/firebase';
import { onAuthStateChanged } from 'firebase/auth';

console.log('🔍 Checking Firebase Auth State...');
console.log('Current user:', auth.currentUser);
console.log('Auth instance:', auth);

onAuthStateChanged(auth, (user) => {
    if (user) {
        console.log('✅ User is signed in:', {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName
        });
    } else {
        console.log('❌ No user signed in');
    }
});

// Check localStorage for Firebase auth
const authKeys = Object.keys(localStorage).filter(key => key.includes('firebase'));
console.log('Firebase keys in localStorage:', authKeys);
authKeys.forEach(key => {
    console.log(`${key}:`, localStorage.getItem(key));
});
