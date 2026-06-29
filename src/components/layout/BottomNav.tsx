import { NavLink } from "react-router-dom";
import { useNavItems } from "../../hooks/useNavItems";

export function BottomNav() {
    const navItems = useNavItems();

    return (
        <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 pb-safe z-50 md:hidden print:hidden">
            <div className="flex justify-around items-center h-16 max-w-md mx-auto px-2">
                {navItems.map((item) => (
                    <NavLink
                        key={item.to}
                        to={item.to}
                        className={({ isActive }) =>
                            `flex flex-col items-center justify-center flex-1 h-full transition-colors ${isActive
                                ? "text-primary"
                                : "text-slate-500 hover:text-slate-700"
                            }`
                        }
                    >
                        <item.icon className="h-5 w-5" />
                        <span className="text-[10px] mt-1 font-medium">{item.label}</span>
                    </NavLink>
                ))}
            </div>
        </nav>
    );
}
