import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useOrganization } from '../contexts/OrganizationContext';
import { useAuth } from '../contexts/AuthContext';

interface TrialGuardProps {
    children: ReactNode;
}

export function TrialGuard({ children }: TrialGuardProps) {
    const { currentOrganization, loading: orgLoading } = useOrganization();
    const { loading: authLoading, logout } = useAuth();
    const location = useLocation();

    // Show loading state while checking auth or organization
    if (authLoading || orgLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
                    <p className="text-slate-600">Loading...</p>
                </div>
            </div>
        );
    }

    // If no organization after loading is complete, redirect to login
    // If no organization after loading is complete
    if (!currentOrganization) {
        // If user is authenticated but has no org, something is wrong (data integrity or permissions)
        // Don't redirect to login loop. Show error.
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
                <div className="bg-white p-8 rounded-lg shadow-xl max-w-md w-full text-center">
                    <div className="text-red-500 mb-4">
                        <svg className="h-16 w-16 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                    </div>
                    <h1 className="text-xl font-bold text-slate-800 mb-2">Organization Not Found</h1>
                    <p className="text-slate-600 mb-6 text-sm">
                        We couldn't load your organization profile. This might be a permission issue or a missing record.
                    </p>
                    <button
                        onClick={() => window.location.reload()}
                        className="text-primary hover:underline text-sm"
                    >
                        Try Reloading
                    </button>
                    <div className="mt-4 pt-4 border-t border-slate-100">
                        <button
                            onClick={async () => {
                                await logout();
                                window.location.href = '/login';
                            }}
                            className="text-xs text-slate-400 hover:text-slate-600 font-medium"
                        >
                            Back to Login
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // Allow access to subscription page even if expired
    if (location.pathname === '/subscription') {
        return <>{children}</>;
    }

    const now = new Date();
    const trialEnds = currentOrganization.trialEndDate ? new Date(currentOrganization.trialEndDate) : null;
    const isTrialActive = trialEnds && trialEnds > now;
    const isSubscribed = currentOrganization.subscriptionStatus === 'active';

    if (isTrialActive || isSubscribed) {
        return <>{children}</>;
    }

    return <Navigate to="/subscription-required" replace />;
}
