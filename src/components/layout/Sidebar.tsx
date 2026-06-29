import { NavLink } from "react-router-dom";
import { useNavItems } from "../../hooks/useNavItems";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "../../utils/cn";
import logo from '../../assets/logo.png';
import { Button } from "../ui/Button";

interface SidebarProps {
    isCollapsed: boolean;
    toggleCollapse: () => void;
    isMobileMenuOpen?: boolean;
    closeMobileMenu?: () => void;
}

export function Sidebar({ isCollapsed, toggleCollapse, isMobileMenuOpen, closeMobileMenu }: SidebarProps) {
    const navItems = useNavItems();

    return (
        <>
            {/* Mobile Overlay */}
            {isMobileMenuOpen && (
                <div
                    className="fixed inset-0 bg-slate-900/50 z-40 md:hidden transition-opacity"
                    onClick={closeMobileMenu}
                />
            )}
            <aside
                className={cn(
                    "flex flex-col fixed inset-y-0 left-0 z-50 bg-white border-r border-slate-200 shadow-sm transition-all duration-300 ease-in-out",
                    // Desktop styles
                    "md:translate-x-0",
                    isCollapsed ? "md:w-16" : "md:w-64",
                    // Mobile styles
                    "w-64 max-w-[80vw]",
                    isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
                )}
            >
                {/* Sidebar Header - Permanent Logo */}
                <div className={cn(
                    "h-16 flex items-center border-b border-slate-100 transition-all",
                    isCollapsed ? "justify-center px-0" : "justify-start px-4"
                )}>
                    <div className="flex items-center gap-3 overflow-hidden">
                        <img
                            src={logo}
                            alt="Point0"
                            className={cn(
                                "object-contain transition-all duration-300",
                                isCollapsed ? "h-14 w-14" : "h-12 w-auto"
                            )}
                        />
                        {/* Optional: Add text label if needed when expanded, but user asked for logo. */}
                    </div>
                </div>

                {/* Navigation Items */}
                <div className="flex-1 overflow-y-auto py-4 px-3 space-y-1 custom-scrollbar">
                    {navItems.map((item) => (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            onClick={closeMobileMenu}
                            className={({ isActive }) =>
                                cn(
                                    "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors group relative",
                                    isActive
                                        ? "bg-primary/10 text-primary font-medium"
                                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                                    isCollapsed ? "justify-center px-2" : ""
                                )
                            }
                            title={isCollapsed ? item.label : undefined}
                        >
                            <item.icon className={cn("h-5 w-5 flex-shrink-0 transition-all", isCollapsed ? "h-6 w-6" : "")} />
                            <span className={cn(
                                "truncate transition-all duration-300",
                                isCollapsed ? "w-0 opacity-0 overflow-hidden absolute" : "w-auto opacity-100 relative"
                            )}>
                                {item.label}
                            </span>
                        </NavLink>
                    ))}
                </div>

                {/* Collapse Toggle (Bottom) - Always Visible */}
                <div className="p-4 border-t border-slate-100 flex justify-end">
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={toggleCollapse}
                        className={cn(
                            "text-slate-400 hover:text-slate-600",
                            isCollapsed ? "w-full justify-center" : "ml-auto"
                        )}
                        title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
                    >
                        {isCollapsed ? (
                            <ChevronRight className="h-5 w-5" />
                        ) : (
                            <ChevronLeft className="h-5 w-5" />
                        )}
                    </Button>
                </div>
            </aside>
        </>
    );
}
