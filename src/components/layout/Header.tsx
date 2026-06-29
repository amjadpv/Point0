import { LogOut, CreditCard, ChevronDown, Menu } from "lucide-react";
import { Link } from "react-router-dom";
import { useState, useRef, useEffect } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useBranch } from "../../contexts/BranchContext";
import { Button } from "../ui/Button";
import { useOrganization } from "../../contexts/OrganizationContext";
import logo from "../../assets/logo.png";

interface HeaderProps {
    onMenuClick?: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
    const { userProfile, logout } = useAuth();
    const { currentBranch, branches, setCurrentBranch } = useBranch();
    const { currentOrganization } = useOrganization();
    const isAdmin = userProfile?.role === "admin";
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Close dropdown when clicking outside
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsDropdownOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    return (
        <header className="sticky top-0 z-50 w-full border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
            <div className="flex h-16 items-center px-4 max-w-md md:max-w-7xl mx-auto">
                <div className="flex items-center justify-between w-full">
                    <div className="flex items-center gap-2">
                        {onMenuClick && (
                            <Button variant="ghost" size="icon" onClick={onMenuClick} className="md:hidden mr-1">
                                <Menu className="h-6 w-6 text-slate-700" />
                            </Button>
                        )}
                        <div className="flex items-center gap-3">
                            <img src={logo} alt="Point0" className="h-12 w-auto object-contain md:hidden" />
                            {userProfile && (
                                <div className="flex flex-col">
                                    {isAdmin && currentOrganization && (
                                        <p className="text-sm font-bold text-primary leading-tight">
                                            {currentOrganization.name}
                                        </p>
                                    )}
                                    <p className={`${isAdmin ? 'text-[10px] text-slate-500' : 'text-xs font-medium text-slate-900'} leading-tight`}>
                                        {userProfile.displayName}
                                    </p>
                                    {!isAdmin && (
                                        <p className="text-[10px] text-slate-500 leading-tight">
                                            {userProfile.role === 'stockkeeper' ? 'Stock Keeper' : 'Salesperson'}
                                        </p>
                                    )}
                                    {(isAdmin || userProfile?.role === 'stockkeeper') ? (
                                        <div className="relative mt-0.5" ref={dropdownRef}>
                                            <button
                                                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                                                className="flex items-center gap-1 text-[10px] text-primary font-medium hover:bg-slate-50 rounded px-1 -ml-1 transition-colors"
                                            >
                                                <span>📍 {currentBranch ? currentBranch.name : "All Branches"}</span>
                                                <ChevronDown className="h-3 w-3 opacity-50" />
                                            </button>

                                            {isDropdownOpen && (
                                                <div className="absolute top-full left-0 mt-1 w-48 bg-white rounded-lg shadow-lg border border-slate-100 py-1 z-50">
                                                    <button
                                                        className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 flex items-center gap-2"
                                                        onClick={() => {
                                                            setCurrentBranch(null);
                                                            setIsDropdownOpen(false);
                                                        }}
                                                    >
                                                        <div className={`w-3 h-3 rounded-full border flex items-center justify-center ${!currentBranch ? 'border-primary bg-primary' : 'border-slate-300'}`}>
                                                            {!currentBranch && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                                                        </div>
                                                        <span className={!currentBranch ? 'font-medium text-slate-900' : 'text-slate-600'}>
                                                            All Branches
                                                        </span>
                                                    </button>

                                                    <div className="h-px bg-slate-50 my-1" />

                                                    {branches.map(branch => (
                                                        <button
                                                            key={branch.id}
                                                            className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 flex items-center gap-2"
                                                            onClick={() => {
                                                                setCurrentBranch(branch.id);
                                                                setIsDropdownOpen(false);
                                                            }}
                                                        >
                                                            <div className={`w-3 h-3 rounded-full border flex items-center justify-center ${currentBranch?.id === branch.id ? 'border-primary bg-primary' : 'border-slate-300'}`}>
                                                                {currentBranch?.id === branch.id && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                                                            </div>
                                                            <span className={currentBranch?.id === branch.id ? 'font-medium text-slate-900' : 'text-slate-600'}>
                                                                {branch.name}
                                                            </span>
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        currentBranch && (
                                            <p className="text-[9px] text-primary font-medium leading-tight mt-0.5">
                                                📍 {currentBranch.name}
                                            </p>
                                        )
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        {isAdmin && (
                            <Link to="/subscription">
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="text-slate-600 hover:text-slate-900"
                                    title="Subscription"
                                >
                                    <CreditCard className="h-5 w-5" />
                                </Button>
                            </Link>
                        )}

                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={logout}
                            className="text-slate-600 hover:text-slate-900"
                        >
                            <LogOut className="h-5 w-5" />
                        </Button>
                    </div>
                </div>
            </div>
        </header>
    );
}
