import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';

// History Filter Types
/** Filters for the Sales History page */
interface HistoryFilters {
    filter: 'all' | 'completed' | 'voided';
    diningFilter: 'all' | 'takeaway' | 'dine-in';
    tableFilter: string;
    paymentMethod: 'all' | 'cash' | 'account'; // NEW
    /** ISO date-time string (YYYY-MM-DDTHH:mm) for start of range */
    startDate: string;
    /** ISO date-time string (YYYY-MM-DDTHH:mm) for end of range */
    endDate: string;
    searchQuery: string;
}

const defaultHistoryFilters: HistoryFilters = {
    filter: 'all',
    diningFilter: 'all',
    tableFilter: 'all',
    paymentMethod: 'all', // NEW
    startDate: '',
    endDate: '',
    searchQuery: ''
};

// Customer Filter Types
/** Filters for the Customer Management page */
interface CustomerFilters {
    sortOrder: 'asc' | 'desc';
    sortBy: 'spent' | 'visits' | 'name' | 'date';
    listSortDirection: 'asc' | 'desc';
    startDate: string;
    endDate: string;
}

const defaultCustomerFilters: CustomerFilters = {
    sortOrder: 'desc',
    sortBy: 'spent',
    listSortDirection: 'desc',
    startDate: '',
    endDate: ''
};

// Stock Filter Types
/** Filters for the Stock/Inventory History page */
interface StockFilters {
    selectedProduct: string | null;
    selectedType: string | null;
    startDate: string;
    endDate: string;
}

const defaultStockFilters: StockFilters = {
    selectedProduct: null,
    selectedType: null,
    startDate: '',
    endDate: ''
};

// Attendance Filter Types
/** Filters for the Attendance History page */
interface AttendanceFilters {
    selectedUserId: string;
    selectedBranchId: string;
    startDate: string;
    endDate: string;
}

const defaultAttendanceFilters: AttendanceFilters = {
    selectedUserId: '',
    selectedBranchId: '',
    startDate: '',
    endDate: ''
};

interface FilterContextType {
    history: HistoryFilters;
    setHistory: (filters: Partial<HistoryFilters>) => void;
    customers: CustomerFilters;
    setCustomers: (filters: Partial<CustomerFilters>) => void;
    stock: StockFilters;
    setStock: (filters: Partial<StockFilters>) => void;
    attendance: AttendanceFilters;
    setAttendance: (filters: Partial<AttendanceFilters>) => void;
    resetFilters: () => void;
}

const FilterContext = createContext<FilterContextType | undefined>(undefined);

/**
 * FilterProvider Component
 * 
 * Manages persisted filter states across different sections of the application.
 * Allows filters to remain active when navigating between tabs, but resets on full reload 
 * (unless persisted to localStorage, though currently state-only).
 */
export function FilterProvider({ children }: { children: ReactNode }) {
    const [history, setHistoryState] = useState<HistoryFilters>(defaultHistoryFilters);
    const [customers, setCustomersState] = useState<CustomerFilters>(defaultCustomerFilters);
    const [stock, setStockState] = useState<StockFilters>(defaultStockFilters);
    const [attendance, setAttendanceState] = useState<AttendanceFilters>(defaultAttendanceFilters);

    const setHistory = (filters: Partial<HistoryFilters>) => {
        setHistoryState(prev => ({ ...prev, ...filters }));
    };

    const setCustomers = (filters: Partial<CustomerFilters>) => {
        setCustomersState(prev => ({ ...prev, ...filters }));
    };

    const setStock = (filters: Partial<StockFilters>) => {
        setStockState(prev => ({ ...prev, ...filters }));
    };

    const setAttendance = (filters: Partial<AttendanceFilters>) => {
        setAttendanceState(prev => ({ ...prev, ...filters }));
    };

    const resetFilters = () => {
        setHistoryState(defaultHistoryFilters);
        setCustomersState(defaultCustomerFilters);
        setStockState(defaultStockFilters);
        setAttendanceState(defaultAttendanceFilters);
    };

    return (
        <FilterContext.Provider value={{
            history,
            setHistory,
            customers,
            setCustomers,
            stock,
            setStock,
            attendance,
            setAttendance,
            resetFilters
        }}>
            {children}
        </FilterContext.Provider>
    );
}

/**
 * Hook to access the Filter Context.
 * @returns {FilterContextType} The filter context value.
 * @throws Will throw an error if used outside of a FilterProvider.
 */
export function useFilters() {
    const context = useContext(FilterContext);
    if (context === undefined) {
        throw new Error('useFilters must be used within a FilterProvider');
    }
    return context;
}
