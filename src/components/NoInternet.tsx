import { WifiOff, RefreshCw } from 'lucide-react';
import { Button } from './ui/Button';

export const NoInternet = () => {
    const handleRetry = () => {
        window.location.reload();
    };

    return (
        <div className="fixed inset-0 bg-white z-[9999] flex flex-col items-center justify-center p-4 text-center">
            <div className="bg-slate-100 p-6 rounded-full mb-6">
                <WifiOff className="h-16 w-16 text-slate-400" />
            </div>
            <h1 className="text-2xl font-bold text-slate-800 mb-2">No Internet Connection</h1>
            <p className="text-slate-500 mb-8 max-w-md">
                Please check your network settings and try again. Point0 requires an active internet connection to function.
            </p>
            <Button onClick={handleRetry} className="gap-2">
                <RefreshCw className="h-4 w-4" />
                Retry Connection
            </Button>
        </div>
    );
};
