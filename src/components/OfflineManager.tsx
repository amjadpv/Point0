import { useEffect } from 'react';
import { enableNetwork, disableNetwork } from 'firebase/firestore';
import { db } from '../config/firebase';

export function OfflineManager() {
    useEffect(() => {
        const handleOnline = async () => {
            console.log('🌐 App is online. Enabling Firestore network...');
            try {
                await enableNetwork(db);
                console.log('✅ Firestore network enabled');
            } catch (err) {
                console.error('❌ Error enabling Firestore network:', err);
            }
        };

        const handleOffline = async () => {
            console.log('🔌 App is offline. Disabling Firestore network...');
            try {
                await disableNetwork(db);
                console.log('✅ Firestore network disabled');
            } catch (err) {
                console.error('❌ Error disabling Firestore network:', err);
            }
        };

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);

        // Initial check
        if (!navigator.onLine) {
            handleOffline();
        }

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, []);

    return null;
}
