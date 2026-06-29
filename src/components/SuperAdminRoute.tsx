import { Navigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { LoadingSpinner } from "./ui/LoadingSpinner";

export function SuperAdminRoute({ children }: { children: React.ReactNode }) {
    const { user, userProfile, loading } = useAuth();

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-950">
                <LoadingSpinner />
            </div>
        );
    }

    if (!user || !userProfile) {
        return <Navigate to="/login" replace />;
    }

    if (userProfile.role !== 'super_admin') {
        // Redirect regular users back to their home
        return <Navigate to="/home" replace />;
    }

    return <>{children}</>;
}
