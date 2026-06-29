import { Suspense, useState, useEffect } from "react";
import { Outlet } from "react-router-dom";
import { LoadingSpinner } from "../ui/LoadingSpinner";
import { Header } from "./Header";
import { BottomNav } from "./BottomNav";
import { TrialBanner } from "../TrialBanner";
import { Sidebar } from "./Sidebar";
import { cn } from "../../utils/cn";
import { useAuth } from "../../contexts/AuthContext";

export function MobileLayout() {
    const { userProfile } = useAuth();
    const isAdmin = userProfile?.role === "admin" || userProfile?.role === "super_admin";

    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
        // Persist state
        if (typeof window !== 'undefined') {
            const stored = localStorage.getItem('sidebarCollapsed');
            return stored === 'true';
        }
        return false;
    });

    useEffect(() => {
        localStorage.setItem('sidebarCollapsed', String(isSidebarCollapsed));
    }, [isSidebarCollapsed]);

    const toggleSidebar = () => setIsSidebarCollapsed(!isSidebarCollapsed);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const toggleMobileMenu = () => setIsMobileMenuOpen(!isMobileMenuOpen);

    return (
        <div className="flex h-[100dvh] overflow-hidden bg-slate-50">
            {/* Sidebar - Desktop & Off-Canvas Mobile */}
            <Sidebar
                isCollapsed={isSidebarCollapsed}
                toggleCollapse={toggleSidebar}
                isMobileMenuOpen={isMobileMenuOpen}
                closeMobileMenu={() => setIsMobileMenuOpen(false)}
            />

            {/* Main Content Area */}
            <div className={cn(
                "flex flex-col flex-1 min-w-0 h-full transition-all duration-300 ease-in-out relative",
                isSidebarCollapsed ? "md:pl-16" : "md:pl-64"
            )}>
                {/* Header - Fixed at top of flex column */}
                <div className="flex-none z-50 shadow-sm no-print">
                    <Header onMenuClick={isAdmin ? toggleMobileMenu : undefined} />
                </div>

                <TrialBanner />

                {/* Scrollable Content Area */}
                <main className="flex-1 overflow-y-auto overflow-x-hidden pb-20 md:pb-8 scroll-smooth">
                    <Suspense fallback={<LoadingSpinner />}>
                        <Outlet />
                    </Suspense>
                </main>

                {/* Bottom Nav - Fixed by position in BottomNav component (z-50) */}
                {!isAdmin && (
                    <div className="no-print md:hidden">
                        <BottomNav />
                    </div>
                )}
            </div>
        </div>
    );
}
