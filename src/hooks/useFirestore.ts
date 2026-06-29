import { useState, useEffect, useMemo } from 'react';
import { firestore, type Customer, type Product, type Sale, type Category, type StockTransaction, type Branch, type Kitchen } from '../db/firestore';
import { useAuth } from '../contexts/AuthContext';

// Hook to replace useLiveQuery for customers
import { useData } from '../contexts/DataContext';

export function useCustomers(branchId?: string | null) {
    const { customers, loadingCustomers } = useData();
    const { userProfile } = useAuth();

    // Derived state, memoized by React? 
    // Actually, in a hook, we just filter.
    // If branchId is null (All Branches), return all.
    // If branchId is set, return filtered.

    if (loadingCustomers || !userProfile?.organizationId) return undefined;

    if (branchId === null) return []; // Explicit null means "no branch selected" or similar logic? 
    // Wait, in the original hook: "if (branchId === null) { setCustomers([]); ... return; }"
    // This implies branchId===null means "Don't show anything".
    // Yet "undefined" (optional) usually meant "All branches" or "Default"?
    // Original: 
    // if branchId passed: subscribeByBranch
    // if branchId undefined: subscribe (all)
    // if branchId === null: clear list.

    if (branchId === null) return [];

    if (branchId) {
        return customers.filter(c => c.branchId === branchId);
    }

    return customers;
}

// Hook for active customers only
export function useActiveCustomers(branchId?: string | null) {
    const { activeCustomers, loadingCustomers } = useData();
    const { userProfile } = useAuth();

    if (loadingCustomers || !userProfile?.organizationId) return undefined;

    if (branchId === null) return [];

    if (branchId) {
        return activeCustomers.filter(c => c.branchId === branchId);
    }

    return activeCustomers;
}

// Hook for products with Pagination
// Hook for products with Pagination (React Query)
import { useQuery } from '@tanstack/react-query';

export function useCategoryCounts(branchId?: string | null, categories: string[] = []) {
    const { userProfile } = useAuth();

    // Create a stable key for categories to avoid unnecessary refetching
    const categoriesKey = categories.sort().join(',');

    return useQuery({
        queryKey: ['categoryCounts', userProfile?.organizationId, branchId, categoriesKey],
        queryFn: async () => {
            if (!userProfile?.organizationId) return {};
            return await firestore.products.getCategoryCounts(
                userProfile.organizationId,
                branchId || null,
                categories
            );
        },
        enabled: !!userProfile?.organizationId && categories.length > 0,
        staleTime: 5 * 60 * 1000, // 5 minutes
    });
}

export function useProducts(branchId?: string | null, _limitCount: number = 20, filters: { category?: string | null; searchTerm?: string } = {}) {
    const { userProfile } = useAuth();
    const [allProducts, setAllProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<Error | null>(null);

    // Fetch all products (Real-time)
    useEffect(() => {
        if (!userProfile?.organizationId) {
            setLoading(false);
            return;
        }

        setLoading(true);
        let unsubscribe: () => void;

        const handleUpdate = (data: Product[]) => {
            setAllProducts(data);
            setLoading(false);
            setError(null);
        };

        try {
            if (branchId) {
                unsubscribe = firestore.products.subscribeByBranch(branchId, userProfile.organizationId, handleUpdate);
            } else {
                unsubscribe = firestore.products.subscribe(userProfile.organizationId, handleUpdate);
            }
        } catch (err) {
            console.error("Failed to subscribe to products:", err);
            setError(err as Error);
            setLoading(false);
            unsubscribe = () => { };
        }

        return () => unsubscribe();
    }, [userProfile?.organizationId, branchId]);

    // Client-side Filtering
    const products = useMemo(() => {
        let result = allProducts;

        if (filters.category) {
            result = result.filter(p => p.category === filters.category);
        }

        if (filters.searchTerm) {
            const term = filters.searchTerm.toLowerCase();
            result = result.filter(p =>
                p.name.toLowerCase().includes(term) ||
                (p.category && p.category.toLowerCase().includes(term))
            );
        }

        return result;
    }, [allProducts, filters.category, filters.searchTerm]);

    return {
        products,
        loading,
        loadMore: () => { }, // No-op
        hasMore: false,     // Always false
        refresh: () => { },  // Real-time updates handle this
        error,
        isError: !!error
    };
}

export function useRealtimeProducts(branchId: string | null, category: string | null, onlyActive: boolean = true) {
    const { userProfile } = useAuth();
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<Error | null>(null);

    useEffect(() => {
        if (!userProfile?.organizationId || !category) {
            setProducts([]);
            setLoading(false);
            return;
        }

        setLoading(true);
        const unsubscribe = firestore.products.subscribeByCategory(
            userProfile.organizationId,
            branchId,
            category,
            (data) => {
                // Client-side filtering for backward compatibility (products without isActive are checking as !== false)
                const filtered = onlyActive
                    ? data.filter(p => p.isActive !== false)
                    : data;
                setProducts(filtered);
                setLoading(false);
                setError(null);
            }
        );

        return () => unsubscribe();
    }, [userProfile?.organizationId, branchId, category]);

    return { products, loading, error };
}

// Hook for sales
export function useSales(options: { startDate?: Date | null, endDate?: Date | null, limit?: number, branchId?: string | null } = {}) {
    const { userProfile } = useAuth();
    const [sales, setSales] = useState<Sale[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!userProfile?.organizationId) {
            setLoading(true);
            return;
        }

        // Convert nulls to undefined for the firestore call
        const queryOptions: { limit?: number, startDate?: Date, endDate?: Date, branchId?: string } = {
            limit: options.limit
        };

        if (options.startDate) queryOptions.startDate = options.startDate;
        if (options.endDate) queryOptions.endDate = options.endDate;
        if (options.branchId) queryOptions.branchId = options.branchId;

        const unsubscribe = firestore.sales.subscribe(userProfile.organizationId, (data) => {
            setSales(data);
            setLoading(false);
        }, queryOptions);

        return () => unsubscribe();
    }, [userProfile?.organizationId, options.startDate, options.endDate, options.limit, options.branchId]);

    return loading ? undefined : sales;
}

// Hook for a single customer
export function useCustomer(id: string | undefined) {
    const { userProfile } = useAuth();
    const [customer, setCustomer] = useState<Customer | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!id || !userProfile?.organizationId) {
            setCustomer(null);
            setLoading(false);
            return;
        }

        const unsubscribe = firestore.customers.subscribeToOne(id, userProfile.organizationId, (data) => {
            setCustomer(data);
            setLoading(false);
        });

        return () => unsubscribe();
    }, [id, userProfile?.organizationId]);

    return loading ? undefined : customer;
}

// Hook for categories
export function useCategories(branchId?: string | null) {
    const { userProfile } = useAuth();
    const [categories, setCategories] = useState<Category[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let unsubscribe: (() => void) | undefined;

        if (!userProfile?.organizationId) {
            setLoading(true);
            return;
        }

        const handleUpdate = (data: Category[]) => {
            setCategories(data);
            setLoading(false);
        };

        if (branchId === null) {
            // For All Branches view, don't show categories (they're branch-specific)
            setCategories([]);
            setLoading(false);
        } else if (branchId) {
            // Fetch categories for specific branch
            unsubscribe = firestore.categories.subscribeByBranch(branchId, userProfile.organizationId, handleUpdate);
        } else {
            // branchId is undefined, still loading
            setCategories([]);
            setLoading(true);
        }

        return () => unsubscribe?.();
    }, [branchId, userProfile?.organizationId]);

    return loading ? undefined : categories;
}

// Hook for stock transactions
// Hook for stock transactions
export function useStockTransactions(branchId?: string | null, options: { startDate?: Date | null, endDate?: Date | null, limit?: number } = {}) {
    const { userProfile } = useAuth();
    const [transactions, setTransactions] = useState<StockTransaction[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<Error | null>(null);

    useEffect(() => {
        setTransactions([]);
        setLoading(true);
        let unsubscribe: (() => void) | undefined;

        if (!userProfile?.organizationId) {
            setLoading(true);
            return;
        }

        const handleUpdate = (data: StockTransaction[]) => {
            setTransactions(data);
            setLoading(false);
            setError(null);
        };

        // Convert nulls to undefined for the firestore call
        const queryOptions: { limit?: number, startDate?: Date, endDate?: Date } = {
            limit: options.limit
        };

        if (options.startDate) queryOptions.startDate = options.startDate;
        if (options.endDate) queryOptions.endDate = options.endDate;

        unsubscribe = firestore.stockTransactions.subscribe(
            userProfile.organizationId,
            branchId || null,
            handleUpdate,
            (err) => {
                console.error("Subscription error:", err);
                setError(err);
                setLoading(false);
            },
            queryOptions
        );

        return () => unsubscribe?.();
    }, [branchId, userProfile?.organizationId, options.startDate, options.endDate, options.limit]);

    return { transactions, loading, error };
}

// Hook for branches
export function useBranches() {
    const { userProfile } = useAuth();
    const [branches, setBranches] = useState<Branch[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let unsubscribe: (() => void) | undefined;

        if (!userProfile?.organizationId) {
            setLoading(true);
            return;
        }

        const handleUpdate = (data: Branch[]) => {
            setBranches(data);
            setLoading(false);
        };

        unsubscribe = firestore.branches.subscribe(userProfile.organizationId, handleUpdate);

        return () => unsubscribe?.();
    }, [userProfile?.organizationId]);

    return loading ? undefined : branches;
}
// Hook for kitchens
export function useKitchens(branchId: string | null) {
    const { userProfile } = useAuth();
    const [kitchens, setKitchens] = useState<Kitchen[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!userProfile?.organizationId || !branchId) {
            setKitchens([]);
            setLoading(false);
            return;
        }

        const unsubscribe = firestore.kitchens.subscribe(
            userProfile.organizationId,
            branchId,
            (data) => {
                setKitchens(data);
                setLoading(false);
            }
        );

        return () => unsubscribe();
    }, [userProfile?.organizationId, branchId]);

    return { kitchens, loading };
}
