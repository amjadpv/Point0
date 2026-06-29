import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { firestore, type Customer } from '../db/firestore';
import { useAuth } from './AuthContext';

interface DataContextType {
    customers: Customer[];
    /** Customers who are not marked as inactive (isActive !== false) */
    activeCustomers: Customer[];
    loadingCustomers: boolean;
    refreshCustomers: () => void;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

/**
 * DataProvider Component
 * 
 * Manages global application data that isn't specific to a single page but widely used.
 * Currently primarily handles Customer data to avoid re-fetching on every page.
 */
export function DataProvider({ children }: { children: ReactNode }) {
    const { userProfile } = useAuth();
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [activeCustomers, setActiveCustomers] = useState<Customer[]>([]);
    const [loadingCustomers, setLoadingCustomers] = useState(true);

    useEffect(() => {
        let unsubscribe: (() => void) | undefined;

        if (!userProfile?.organizationId) {
            setCustomers([]);
            setActiveCustomers([]);
            setLoadingCustomers(true);
            return;
        }

        const handleUpdate = (data: Customer[]) => {
            setCustomers(data);
            // Filter on client side just in case, but subscribeActive guarantees true
            setActiveCustomers(data.filter(c => c.isActive !== false));
            setLoadingCustomers(false);
        };

        // Subscribe to ACTIVE customers only to ensure current sessions are always loaded 
        // without being truncated by a query limit
        unsubscribe = firestore.customers.subscribeActive(userProfile.organizationId, handleUpdate);

        return () => unsubscribe?.();
    }, [userProfile?.organizationId]);

    const refreshCustomers = () => {
        // Realtime subscription doesn't really need manual refresh, 
        // but this could potentially re-establish connection if needed?
        // keeping empty for now or implementation logic to resubscribe.
    };

    return (
        <DataContext.Provider value={{ customers, activeCustomers, loadingCustomers, refreshCustomers }}>
            {children}
        </DataContext.Provider>
    );
}

/**
 * Hook to access the Data Context.
 * @returns {DataContextType} The data context value.
 * @throws Will throw an error if used outside of a DataProvider.
 */
export function useData() {
    const context = useContext(DataContext);
    if (context === undefined) {
        throw new Error('useData must be used within a DataProvider');
    }
    return context;
}
