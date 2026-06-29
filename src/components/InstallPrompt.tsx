import { useState, useEffect } from 'react';
import { Button } from './ui/Button';
import { Share, PlusSquare, X, Download } from 'lucide-react';

export const InstallPrompt = () => {
    const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
    const [showIOSPrompt, setShowIOSPrompt] = useState(false);
    const [isDismissed, setIsDismissed] = useState(false);

    useEffect(() => {
        // Check if already dismissed in this session
        if (sessionStorage.getItem('installPromptDismissed')) {
            setIsDismissed(true);
            return;
        }

        // Android: Listen for beforeinstallprompt
        const handleBeforeInstallPrompt = (e: any) => {
            e.preventDefault();
            setDeferredPrompt(e);
        };

        window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

        // iOS Detection
        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
        const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone;

        if (isIOS && !isStandalone) {
            // Show iOS prompt after a small delay
            const timer = setTimeout(() => setShowIOSPrompt(true), 3000);
            return () => clearTimeout(timer);
        }

        return () => {
            window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
        };
    }, []);

    const handleInstallClick = async () => {
        if (!deferredPrompt) return;

        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;

        if (outcome === 'accepted') {
            setDeferredPrompt(null);
        }
    };

    const handleDismiss = () => {
        setIsDismissed(true);
        sessionStorage.setItem('installPromptDismissed', 'true');
        setShowIOSPrompt(false);
    };

    if (isDismissed) return null;

    // Android Prompt
    if (deferredPrompt) {
        return (
            <div className="fixed bottom-4 left-4 right-4 bg-white p-4 rounded-xl shadow-2xl border border-slate-200 z-50 animate-in slide-in-from-bottom-10">
                <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                        <h3 className="font-semibold text-slate-900 mb-1">Install Point0 POS</h3>
                        <p className="text-sm text-slate-600 mb-3">
                            Install the app for a better experience and quick access.
                        </p>
                        <Button onClick={handleInstallClick} className="w-full sm:w-auto gap-2">
                            <Download className="h-4 w-4" />
                            Install App
                        </Button>
                    </div>
                    <button onClick={handleDismiss} className="text-slate-400 hover:text-slate-600">
                        <X className="h-5 w-5" />
                    </button>
                </div>
            </div>
        );
    }

    // iOS Prompt
    if (showIOSPrompt) {
        return (
            <div className="fixed bottom-4 left-4 right-4 bg-white p-4 rounded-xl shadow-2xl border border-slate-200 z-50 animate-in slide-in-from-bottom-10">
                <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                        <h3 className="font-semibold text-slate-900 mb-2">Install Point0 POS</h3>
                        <p className="text-sm text-slate-600 mb-4">
                            Install this app on your iPhone for the best experience:
                        </p>
                        <div className="space-y-2 text-sm text-slate-700">
                            <div className="flex items-center gap-2">
                                <span className="flex items-center justify-center w-6 h-6 bg-slate-100 rounded-full text-xs font-medium">1</span>
                                <span>Tap the <Share className="h-4 w-4 inline mx-1" /> Share button below</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="flex items-center justify-center w-6 h-6 bg-slate-100 rounded-full text-xs font-medium">2</span>
                                <span>Select <PlusSquare className="h-4 w-4 inline mx-1" /> Add to Home Screen</span>
                            </div>
                        </div>
                    </div>
                    <button onClick={handleDismiss} className="text-slate-400 hover:text-slate-600">
                        <X className="h-5 w-5" />
                    </button>
                </div>
                {/* Pointer arrow for iOS Safari bottom bar */}
                <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 bg-white rotate-45 border-b border-r border-slate-200"></div>
            </div>
        );
    }

    return null;
};
