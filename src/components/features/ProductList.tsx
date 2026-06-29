import { firestore, type Product } from "../../db/firestore";
import { useMemo } from "react";
import { Card, CardContent } from "../ui/Card";
import { useActiveCustomers, useRealtimeProducts } from "../../hooks/useFirestore";
import { useBranch } from "../../contexts/BranchContext";

interface ProductListProps {
    customerId: string;
    branchId: string | null;
    selectedCategory?: string | null;
}

export function ProductList({ customerId, branchId, selectedCategory = null }: ProductListProps) {
    const { currentBranch } = useBranch();
    const activeCustomers = useActiveCustomers(currentBranch?.id ?? null);
    const { products, loading } = useRealtimeProducts(branchId, selectedCategory, true);




    // Optimize: Calculate held stock map once
    const heldStockMap = useMemo(() => {
        const map = new Map<string, number>();
        activeCustomers?.forEach(c => {
            c.currentOrder?.forEach(item => {
                if (item.productId) {
                    map.set(item.productId, (map.get(item.productId) || 0) + item.quantity);
                }
            });
        });
        return map;
    }, [activeCustomers]);

    // Calculate quantity of products selected by the current customer
    const currentCustomerCartMap = useMemo(() => {
        const map = new Map<string, number>();
        const currentCust = activeCustomers?.find(c => c.id === customerId);
        currentCust?.currentOrder?.forEach(item => {
            if (item.productId) {
                map.set(item.productId, (map.get(item.productId) || 0) + item.quantity);
            }
        });
        return map;
    }, [activeCustomers, customerId]);


    const handleAddProduct = async (product: Product) => {
        if (!customerId) return;

        const customer = await firestore.customers.get(customerId);
        if (!customer) return;

        // Calculate currently held stock for this product across all active carts
        const heldStock = heldStockMap.get(product.id || '') || 0;

        const availableStock = product.stock - heldStock;

        const currentOrder = customer.currentOrder || [];

        // Find existing item that has NOT been sent to kitchen
        const existingItemIndex = currentOrder.findIndex(item =>
            item.productId === product.id &&
            (!item.kitchenOrderId || item.status === 'pending')
        );

        const isService = currentBranch?.businessType === 'service';
        const shouldTrackStock = product.trackStock !== undefined ? product.trackStock : !isService;

        const newOrder = [...currentOrder];
        if (existingItemIndex >= 0) {
            // Check if we have enough stock to add more (only if tracking stock)
            const currentQtyInThisCart = newOrder[existingItemIndex].quantity;
            if (shouldTrackStock && heldStock - currentQtyInThisCart + (currentQtyInThisCart + 1) > product.stock) {
                alert("Not enough stock available!");
                return;
            }
            newOrder[existingItemIndex].quantity += 1;
        } else {
            if (shouldTrackStock && availableStock < 1) {
                alert("Out of stock!");
                return;
            }
            newOrder.push({
                id: crypto.randomUUID(), // Unique ID for this line item
                productId: product.id!,
                productName: product.name,
                price: product.price,
                quantity: 1,
                gstPercentage: product.gstPercentage || 0,
                kitchenId: product.kitchenId || "", // NEW: Carry kitchen routing info
                status: 'pending'
            });
        }

        await firestore.customers.update(customerId, { currentOrder: newOrder });
    };

    if (loading && products.length === 0) return <div>Loading menu...</div>;

    // Products are already filtered by category via the hook
    const filteredProducts = products;



    return (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 select-none">
            {filteredProducts.map((product) => {
                // Calculate effective stock for display
                const heldStock = heldStockMap.get(product.id || '') || 0;
                const availableStock = Math.max(0, product.stock - heldStock);

                const isService = currentBranch?.businessType === 'service';
                const shouldTrackStock = product.trackStock !== undefined ? product.trackStock : !isService;
                const selectedCount = currentCustomerCartMap.get(product.id || '') || 0;

                return (
                    <Card
                        key={product.id}
                        className={`relative cursor-pointer transition-all hover:shadow-md active:scale-95 select-none ${
                            shouldTrackStock && availableStock === 0 ? 'opacity-50 grayscale' : ''
                        } ${
                            selectedCount > 0 
                                ? 'ring-2 ring-primary bg-white shadow-sm border-transparent' 
                                : 'border-transparent bg-white/60'
                        }`}
                        onClick={() => (!shouldTrackStock || availableStock > 0) && handleAddProduct(product)}
                    >
                        {selectedCount > 0 && (
                            <div className="absolute -top-1.5 -right-1.5 bg-primary text-white text-[10px] font-bold h-5 min-w-5 px-1.5 rounded-full flex items-center justify-center shadow-lg border border-white">
                                {selectedCount}
                            </div>
                        )}
                        <CardContent className="p-3">
                            <div className="flex justify-between items-start mb-1">
                                <h4 className="font-semibold text-sm text-slate-800 line-clamp-2 leading-tight" title={product.name}>{product.name}</h4>
                                <span className="font-bold text-primary text-sm">₹{product.price.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <p className="text-xs text-slate-500">{product.category}</p>
                                {shouldTrackStock && (
                                    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${availableStock <= 0
                                        ? 'bg-red-100 text-red-700'
                                        : availableStock < 15
                                            ? 'bg-amber-100 text-amber-700'
                                            : 'bg-green-100 text-green-700'
                                        }`}>
                                        {availableStock > 0 ? `${availableStock} left` : 'Out of Stock'}
                                    </span>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                );
            })}
        </div>
    );
}
