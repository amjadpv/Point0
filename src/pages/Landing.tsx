import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import Welcome from './Welcome';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';

/**
 * Landing Page Component
 * Shows Welcome page for unauthenticated users
 * Redirects to Home for authenticated users
 */
export default function Landing() {
    const { user, loading } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        if (!loading && user) {
            // User is authenticated, redirect to home
            console.log("Landing: User authenticated, diverting to home.");
            navigate('/home', { replace: true });
        }
    }, [user, loading, navigate]);

    if (loading) {
        return <LoadingSpinner />;
    }

    // User is not authenticated, show Welcome page
    return <Welcome />;
}
