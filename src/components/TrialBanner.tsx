import { useOrganization } from '../contexts/OrganizationContext';
import { useNavigate, useLocation } from 'react-router-dom';
import { Clock, X } from 'lucide-react';
import { useState } from 'react';

export function TrialBanner() {
    const { currentOrganization } = useOrganization();
    const navigate = useNavigate();
    const location = useLocation();
    const [isVisible, setIsVisible] = useState(true);

    if (!isVisible || !currentOrganization || location.pathname === '/subscription') {
        return null;
    }

    const { subscriptionStatus, trialEndDate } = currentOrganization;
    const isTrial = subscriptionStatus === 'trialing';
    const isActive = subscriptionStatus === 'active';

    // Show only if trialing OR active
    if (!isTrial && !isActive) return null;

    const endDate = trialEndDate instanceof Date
        ? trialEndDate
        : new Date(trialEndDate || '');

    const now = new Date();
    const diffTime = endDate.getTime() - now.getTime();

    // If expired, TrialGuard/SubscriptionGuard handles it (or we don't show "days left")
    if (diffTime < 0) return null;

    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    // Logic:
    // - Trial: Always show (Amber/Red based on urgency)
    // - Active: Show ONLY if <= 7 days (Red)

    let shouldShow = false;
    let isUrgent = false;
    let message = "";

    if (isTrial) {
        shouldShow = true;
        isUrgent = diffDays <= 5;
        message = `${diffDays} Days Left in Free Trial`;
    } else if (isActive) {
        // Active plan warning
        if (diffDays <= 7) {
            shouldShow = true;
            isUrgent = true; // Always red for expiration warning
            message = `Plan Expiring in ${diffDays} Days`;
        }
    }

    if (!shouldShow) return null;

    return (
        <div className={`relative z-50 transition-all duration-300 ease-in-out ${isUrgent ? 'bg-red-500' : 'bg-amber-500'} text-white shadow-md`}>
            <div className="max-w-7xl mx-auto px-4 py-2 pr-12 flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-6 text-center sm:text-left">
                <div className="flex items-center gap-2 text-sm font-medium">
                    <Clock className="h-4 w-4 animate-pulse" />
                    <span>
                        <span className="font-bold">{message}</span>
                    </span>
                </div>
                <button
                    onClick={() => navigate('/subscription')}
                    className="bg-white text-amber-600 hover:bg-amber-50 px-4 py-1 rounded-full text-xs font-bold uppercase tracking-wide transition-colors shadow-sm whitespace-nowrap"
                    style={{ color: isUrgent ? '#ef4444' : '#d97706' }}
                >
                    {isActive ? 'Renew Now' : 'Subscribe Now'}
                </button>
            </div>

            <button
                onClick={() => setIsVisible(false)}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 hover:bg-white/20 rounded-full transition-colors"
                aria-label="Close banner"
            >
                <X className="h-4 w-4" />
            </button>
        </div>
    );
}
