import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useOrganization } from '../contexts/OrganizationContext';
import { useBranch } from '../contexts/BranchContext';

export function DebugOverlay() {
    const location = useLocation();
    const { user, userProfile, loading: authLoading } = useAuth();
    const { currentOrganization, loading: orgLoading } = useOrganization();
    const { currentBranch, loading: branchLoading } = useBranch();
    const [isVisible, setIsVisible] = useState(true);
    const [errorLog, setErrorLog] = useState<string | null>(null);

    // Capture global errors
    useEffect(() => {
        const handleError = (event: ErrorEvent) => {
            setErrorLog(`${event.message} at ${event.filename}:${event.lineno}`);
        };
        const handleRejection = (event: PromiseRejectionEvent) => {
            setErrorLog(`Promise Rejection: ${event.reason?.message || event.reason}`);
        };

        window.addEventListener('error', handleError);
        window.addEventListener('unhandledrejection', handleRejection);

        return () => {
            window.removeEventListener('error', handleError);
            window.removeEventListener('unhandledrejection', handleRejection);
        };
    }, []);

    const isAdmin = userProfile?.role === 'admin';
    if (import.meta.env.PROD && !isAdmin) return null;

    if (!isVisible) return <button onClick={() => setIsVisible(true)} className="fixed bottom-0 right-0 bg-red-500 text-white p-2 z-[9999]">Show Debug</button>;

    return (
        <div className="fixed bottom-20 right-4 z-[9999] bg-slate-900/95 text-white p-4 rounded-lg text-xs leading-relaxed max-w-sm shadow-2xl backdrop-blur border border-slate-700 font-mono">
            <div className="flex justify-between items-center mb-2 border-b border-green-500/30 pb-1">
                <span className="font-bold text-white">Debug Info</span>
                <button onClick={() => setIsVisible(false)} className="text-red-400 hover:text-red-300">Close</button>
            </div>

            {errorLog && (
                <div className="mb-3 p-2 bg-red-900/50 border border-red-500 rounded text-red-100 break-words">
                    <strong>CRITICAL ERROR:</strong><br />
                    {errorLog}
                </div>
            )}

            <div className="space-y-1">
                <div><span className="text-white">Path:</span> {location.pathname}</div>

                <div className="mt-2 text-white font-bold border-t border-gray-700 pt-1">Auth</div>
                <div>Loading: {String(authLoading)}</div>
                <div>User: {user ? user.email : 'null'}</div>
                <div>Profile: {userProfile ? `${userProfile.role} (${userProfile.id})` : 'null'}</div>

                <div className="mt-2 text-white font-bold border-t border-gray-700 pt-1">Organization</div>
                <div>Loading: {String(orgLoading)}</div>
                <div>Org: {currentOrganization ? currentOrganization.name : 'null'}</div>

                <div className="mt-2 text-white font-bold border-t border-gray-700 pt-1">Branch</div>
                <div>Loading: {String(branchLoading)}</div>
                <div>Current: {currentBranch ? currentBranch.name : 'null'}</div>
            </div>
        </div>
    );
}
