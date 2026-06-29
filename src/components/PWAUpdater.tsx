import { useRegisterSW } from 'virtual:pwa-register/react'
import { useEffect } from 'react'

export function PWAUpdater() {
    const {
        offlineReady: [offlineReady],
        needRefresh: [needRefresh],
        updateServiceWorker,
    } = useRegisterSW({
        onRegisteredSW(swUrl, r) {
            console.log(`Service Worker at: ${swUrl} registered`);

            // Check for updates every hour
            if (r) {
                setInterval(() => {
                    console.log('Checking for sw update')
                    r.update()
                }, 60 * 60 * 1000)
            }
        },
        onRegisterError(error: unknown) {
            console.log('SW registration error', error)
        },
    })

    // If autoUpdate is enabled in vite.config, we can just log
    // But if we want to FORCE updates when they are "waiting", we do it here.
    useEffect(() => {
        if (needRefresh) {
            console.log("New content available, updating...");
            updateServiceWorker(true);
        }
    }, [needRefresh, updateServiceWorker]);

    // Cleanup simply to avoid linter warnings regarding unused vars if we don't use them
    useEffect(() => {
        if (offlineReady) {
            console.log("App is ready to work offline");
        }
    }, [offlineReady]);

    return null; // Headless component
}

// Add global listener component (can be part of PWAUpdater or separate)
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../config/firebase";

import { useAuth } from "../contexts/AuthContext";

export function ForceUpdateListener() {
    const { user } = useAuth();

    useEffect(() => {
        // Only run in browser and if user is authenticated
        if (typeof window === 'undefined' || !user) return;

        let isInitialized = false;

        console.log("System: Listening for force update signals...");

        const unsubscribe = onSnapshot(
            doc(db, "system", "commands"),
            (docSnap) => {
                const data = docSnap.data();

                // If it's the very first time this listener runs, just mark it initialized and do nothing
                if (!isInitialized) {
                    isInitialized = true;
                    return;
                }

                // If we receive a signal AND it actually has a trigger value
                if (data?.forceReloadTrigger) {

                    // Optional: Avoid reloading the admin who just clicked the button by checking hasPendingWrites
                    // But it's usually fine if they reload too, so we'll just check if it's a real server update or local.
                    // Actually, let's just trigger for everyone if the doc changes.
                    console.warn("Force update signal received. Reloading...");

                    // Show UI warning
                    const toast = document.createElement('div');
                    toast.style.cssText = `
                        position: fixed; top: 20px; right: 20px; z-index: 9999;
                        background: #ef4444; color: white; padding: 16px;
                        border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.2);
                        font-family: system-ui; font-weight: 500;
                    `;
                    toast.innerText = "Critical Update Received. App will reload in 5s...";
                    document.body.appendChild(toast);

                    setTimeout(() => {
                        // Force hard reload
                        if ('serviceWorker' in navigator) {
                            navigator.serviceWorker.getRegistrations().then(registrations => {
                                for (let registration of registrations) {
                                    registration.update();
                                }
                            });
                        }

                        setTimeout(() => {
                            window.location.reload();
                        }, 1000);

                    }, 5000);
                }
            },
            (error) => {
                console.error("System: Force update listener failed:", error);
            }
        );

        return () => unsubscribe();
    }, [user]);

    return null;
}
