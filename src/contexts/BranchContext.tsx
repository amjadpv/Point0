import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { firestore } from '../db/firestore';
import type { Branch } from '../db/firestore';

interface BranchContextType {
    currentBranch: Branch | null;
    branches: Branch[];
    setCurrentBranch: (branchId: string | null) => void;
    canAccessBranch: (branchId: string) => boolean;
    loading: boolean;
}

const BranchContext = createContext<BranchContextType | undefined>(undefined);

/**
 * BranchProvider Component
 * 
 * Manages the state of available branches and the currently selected branch.
 * Handles role-based access control:
 * - Admins/Stockkeepers: Can switch between any branch or view "All Branches" (null).
 * - Salespersons: Locked to their assigned branchId.
 */
export function BranchProvider({ children }: { children: ReactNode }) {
    const { userProfile } = useAuth();
    const [branches, setBranches] = useState<Branch[]>([]);
    const [currentBranch, setCurrentBranchState] = useState<Branch | null>(null);
    const [loading, setLoading] = useState(true);

    // Load branches from Firestore
    useEffect(() => {
        if (!userProfile?.organizationId) {
            setBranches([]);
            setLoading(false);
            return;
        }

        const unsubscribe = firestore.branches.subscribe(
            userProfile.organizationId,
            (data) => {
                setBranches(data.filter(b => b.isActive));
                setLoading(false);
            },
            (err) => {
                console.error("Failed to load branches:", err);
                setBranches([]);
                setLoading(false);
            }
        );
        return () => unsubscribe();
    }, [userProfile?.organizationId]);

    // Set or Validate Current Branch based on User Role and available branches
    useEffect(() => {
        if (!userProfile || branches.length === 0) return;

        const savedBranchId = localStorage.getItem('currentBranchId');

        if (userProfile.role === 'admin' || userProfile.role === 'stockkeeper') {
            // Admin and Stockkeeper determine their branch from LocalStorage or default
            if (savedBranchId) {
                const savedBranch = branches.find(b => b.id === savedBranchId);
                if (savedBranch) {
                    // Security Check: Ensure the saved branch belongs to the current organization
                    if (savedBranch.organizationId === userProfile.organizationId) {
                        setCurrentBranchState(savedBranch);
                        return;
                    }
                    // If org mismatch (e.g. stale local storage from another account), clear it
                    localStorage.removeItem('currentBranchId');
                }
            }
            // Default to first available branch if no valid selection found
            setCurrentBranchState(branches[0] || null);
        } else {
            // Salesperson is strictly locked to their assigned branch
            const userBranch = branches.find(b => b.id === userProfile?.branchId);
            setCurrentBranchState(userBranch || null);
        }
    }, [userProfile, branches]);

    const setCurrentBranch = (branchId: string | null) => {
        if (branchId === null) {
            // Admin viewing all branches (Global View)
            setCurrentBranchState(null);
            localStorage.setItem('currentBranchId', 'all');
            return;
        }

        const branch = branches.find(b => b.id === branchId);
        if (branch && canAccessBranch(branchId)) {
            setCurrentBranchState(branch);
            localStorage.setItem('currentBranchId', branchId);
        }
    };

    /**
     * Checks if the current user has permission to access a specific branch.
     */
    const canAccessBranch = (branchId: string): boolean => {
        if (!userProfile) return false;
        // Admins and stockkeepers have global access
        if (userProfile.role === 'admin' || userProfile.role === 'stockkeeper') return true;
        // Others must match their assigned branch
        return userProfile?.branchId === branchId;
    };

    const value: BranchContextType = {
        currentBranch,
        branches,
        setCurrentBranch,
        canAccessBranch,
        loading,
    };

    return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>;
}

/**
 * Hook to access the Branch Context.
 * @returns {BranchContextType} The branch context value.
 * @throws Will throw an error if used outside of a BranchProvider.
 */
export function useBranch() {
    const context = useContext(BranchContext);
    if (context === undefined) {
        throw new Error('useBranch must be used within a BranchProvider');
    }
    return context;
}
