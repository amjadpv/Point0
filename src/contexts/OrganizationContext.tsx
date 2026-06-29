import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { firestore } from '../db/firestore';
import type { Organization } from '../db/firestore';

interface OrganizationContextType {
    currentOrganization: Organization | null;
    loading: boolean;
    updateOrganization: (id: string, data: Partial<Organization>) => Promise<void>;
}

const OrganizationContext = createContext<OrganizationContextType | undefined>(undefined);

/**
 * OrganizationProvider Component
 * 
 * Manages the data state for the currently active organization.
 * Subscribes to real-time updates from Firestore for the organization document.
 */
export function OrganizationProvider({ children }: { children: ReactNode }) {
    const { userProfile, loading: authLoading } = useAuth();
    const [currentOrganization, setCurrentOrganization] = useState<Organization | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // If auth is still loading, keep org loading too to prevent premature null states
        if (authLoading) {
            return;
        }

        // Keep loading true while setting up listener
        setLoading(true);

        if (userProfile?.organizationId) {
            // Set up real-time listener for organization changes (e.g., subscription status, settings)
            const unsubscribe = firestore.organizations.subscribe(
                userProfile.organizationId,
                (org) => {
                    setCurrentOrganization(org || null);
                    setLoading(false);
                }
            );

            // Cleanup listener on unmount
            return () => unsubscribe();
        } else {
            setCurrentOrganization(null);
            setLoading(false);
        }
    }, [userProfile?.organizationId, authLoading]);



    const updateOrganization = async (id: string, data: Partial<Organization>) => {
        try {
            await firestore.organizations.update(id, data);
        } catch (error) {
            console.error("Error updating organization:", error);
            throw error;
        }
    };

    const value: OrganizationContextType = {
        currentOrganization,
        loading,
        updateOrganization,
    };

    return <OrganizationContext.Provider value={value}>{children}</OrganizationContext.Provider>;
}

/**
 * Hook to access the Organization Context.
 * @returns {OrganizationContextType} The organization context value.
 * @throws Will throw an error if used outside of an OrganizationProvider.
 */
export function useOrganization() {
    const context = useContext(OrganizationContext);
    if (context === undefined) {
        throw new Error('useOrganization must be used within an OrganizationProvider');
    }
    return context;
}
