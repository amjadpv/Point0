
import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../contexts/AuthContext";
import { useBranch } from "../contexts/BranchContext";
import { useCustomer, useCategories } from "../hooks/useFirestore";
import { firestore, type OrderItem, type Customer, type Sale } from "../db/firestore";
import { collection, query, where, limit, getDocs, doc, updateDoc, getDoc } from "firebase/firestore";
import { db } from "../config/firebase";
import { ProductList } from "../components/features/ProductList";
import { Button } from "../components/ui/Button";
import { ArrowLeft, Trash2, ShoppingCart, Plus, Printer, StickyNote } from "lucide-react";
import { Dialog } from "../components/ui/Dialog";
import { Input } from "../components/ui/Input";
import { ChefHat } from "lucide-react";
import { usePrinter } from "../contexts/PrinterContext";
import { ReceiptGenerator } from "../utils/ReceiptGenerator";
import { InvoicePrint } from "../components/features/InvoicePrint";
import { useOrganization } from "../contexts/OrganizationContext";


export default function CustomerDetails() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { userProfile } = useAuth();
    const { currentBranch } = useBranch();
    const { currentOrganization } = useOrganization();
    const { printText, deviceObject } = usePrinter();
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [isCompletingSale, setIsCompletingSale] = useState(false);

    // Search State for Checkout (Moved to top level)
    const [searchResults, setSearchResults] = useState<Customer[]>([]);
    const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

    const categoriesList = useCategories(currentBranch?.id ?? null);
    const categories = categoriesList?.map(c => c.name).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' })) || [];

    // Default to first category
    const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

    // Auto-select first category when products load
    useEffect(() => {
        if (categories.length > 0 && !selectedCategory) {
            setSelectedCategory(categories[0]);
        }
    }, [categories, selectedCategory]);
    const [isVoidingSession, setIsVoidingSession] = useState(false);
    const [isRemovingItem, setIsRemovingItem] = useState<string | null>(null);
    const [isDecreasingQty, setIsDecreasingQty] = useState<string | null>(null);
    const [isIncreasingQty, setIsIncreasingQty] = useState<string | null>(null);
    const [discountAmount, setDiscountAmount] = useState("");
    const [isEditingName, setIsEditingName] = useState(false);
    const [editedName, setEditedName] = useState("");
    const [isCheckoutDialogOpen, setIsCheckoutDialogOpen] = useState(false);
    const [checkoutName, setCheckoutName] = useState("");
    const [checkoutMobile, setCheckoutMobile] = useState("");
    const [isSendingToKitchen, setIsSendingToKitchen] = useState(false);
    const [editingNoteItem, setEditingNoteItem] = useState<OrderItem | null>(null);
    const [itemNoteText, setItemNoteText] = useState("");

    // Success Dialog State
    const [saleSuccessOpen, setSaleSuccessOpen] = useState(false);
    const [lastCompletedSale, setLastCompletedSale] = useState<Sale | null>(null);
    const [sendToKitchenSuccessOpen, setSendToKitchenSuccessOpen] = useState(false);

    // Custom Item State
    const [customItemDescription, setCustomItemDescription] = useState("");
    const [customItemPrice, setCustomItemPrice] = useState("");

    // Sale Date State
    const [saleDate, setSaleDate] = useState(() => new Date().toISOString().split('T')[0]);

    // Payment Method State
    const [paymentMethod, setPaymentMethod] = useState<'cash' | 'account'>('cash');

    const customer = useCustomer(id);

    // Load discount from customer data if available
    useEffect(() => {
        if (customer && customer.discountAmount !== undefined && discountAmount === "") {
            setDiscountAmount(customer.discountAmount.toString());
        }
    }, [customer]); // Only run when customer loads

    // Persist discount when it changes (debounced)
    useEffect(() => {
        if (!id) return;
        const handler = setTimeout(async () => {
            const val = parseFloat(discountAmount);
            if (!isNaN(val)) {
                try {
                    await firestore.customers.update(id, { discountAmount: val });
                } catch (e) {
                    console.error("Failed to save discount", e);
                }
            } else if (discountAmount === "") {
                // Clear discount if empty
                // We can set it to 0 or null. Let's set to 0.
                await firestore.customers.update(id, { discountAmount: 0 });
            }
        }, 800);
        return () => clearTimeout(handler);
    }, [discountAmount, id]);

    if (!customer) {
        if (saleSuccessOpen) {
            return (
                <Dialog
                    isOpen={saleSuccessOpen}
                    onClose={() => {
                        setSaleSuccessOpen(false);
                        navigate("/");
                    }}
                    title="Point0 says"
                >
                    <div className="space-y-4">
                        <p className="text-slate-600">Sale completed successfully!</p>
                        <div className="flex justify-end gap-2">
                            <Button variant="outline" onClick={async () => {
                                console.log("Print button clicked");
                                console.log("lastCompletedSale:", lastCompletedSale);
                                console.log("deviceObject:", deviceObject);

                                // Check for active Bluetooth connection directly
                                const isBluetoothConnected = deviceObject?.gatt?.connected;
                                console.log("isBluetoothConnected:", isBluetoothConnected);

                                if (isBluetoothConnected && lastCompletedSale) {
                                    console.log("Attempting Bluetooth print");
                                    try {
                                        const text = ReceiptGenerator.generateText(lastCompletedSale, {
                                            companyName: currentBranch?.name || currentOrganization?.name,
                                            address: currentBranch?.location || currentOrganization?.address,
                                            phone: currentOrganization?.contactNumbers?.[0]
                                        }, currentBranch?.invoiceTemplate || 'thermal');
                                        await printText(text);
                                    } catch (err) {
                                        console.error("BT Print Error", err);
                                        alert("Bluetooth Print Failed. Falling back to browser preview.");
                                        window.print();
                                    }
                                } else {
                                    console.log("Falling back to window.print()");
                                    // Fallback to browser print (which serves as preview)
                                    window.print();
                                }
                            }} className="gap-2">
                                <Printer className="h-4 w-4" />
                                Print Invoice
                            </Button>
                            <Button
                                onClick={() => {
                                    setSaleSuccessOpen(false);
                                    navigate("/");
                                }}
                            >
                                OK
                            </Button>
                        </div>
                    </div>
                </Dialog>
            );
        }
        return <div className="p-8 text-center text-slate-500">Loading customer details...</div>;
    }
    const orderItems = customer.currentOrder || [];
    const subtotalAmount = orderItems.reduce((sum: number, item: OrderItem) => sum + (item.price * item.quantity), 0);
    const totalItems = orderItems.reduce((sum: number, item: OrderItem) => sum + item.quantity, 0);

    // Calculate discount
    const discountValue = parseFloat(discountAmount);
    const validDiscount = !isNaN(discountValue) && discountValue > 0 ? discountValue : 0;

    // Ensure discount doesn't exceed subtotal
    const effectiveDiscount = Math.min(validDiscount, subtotalAmount);
    const activeSubtotal = Math.max(0, subtotalAmount - effectiveDiscount);

    // Calculate tax based on per-item GST
    const taxAmount = orderItems.reduce((sum: number, item: OrderItem) => {
        const itemTotal = item.price * item.quantity;
        // Discount is applied to subtotal, but how does it affect tax?
        // Usually tax is on the final value.
        // For simplicity, let's assume discount is applied proportionally or pre-tax?
        // Simpler approach: Tax is calculated on the Item Price. Discount reduces the Total Payable.
        // If we strictly follow "GST added to product", it means Price + GST.
        // Discount usually applies to the final sum or subtotal. 
        // Let's keep tax calculated on Price.
        return sum + (itemTotal * (item.gstPercentage || 0) / 100);
    }, 0);

    // Adjust tax if discount is applied? 
    // If discount reduces taxable value, we need complex logic.
    // Let's assume Discount is a generic deduction on the invoice value (post-tax or pre-tax).
    // Standard: Tax is on (Price - Discount).
    // Since we have a global discount on subtotal, we should proportionally reduce tax?
    // Let's stick to: Tax = Sum(ItemTax). Total = Subtotal + Tax - Discount.
    // Wait, line 135 was: finalTotalAmount = activeSubtotal + taxAmount;
    // where activeSubtotal = subtotal - discount.
    // If I change taxAmount to be Sum(ItemTax), then
    // finalTotalAmount = activeSubtotal + taxAmount? 
    // Yes, essentially: (Subtotal - Discount) + Tax.
    // Note: This means Tax is NOT reduced by discount. This is often correct for "Invoice Discount".

    // const taxValue = parseFloat(taxPercentage);
    // const taxAmount = !isNaN(taxValue) && taxValue > 0 ? (activeSubtotal * taxValue) / 100 : 0;

    const finalTotalAmount = activeSubtotal + taxAmount;

    const removeItemFromKitchen = async (item: OrderItem) => {
        if (!item.kitchenOrderId) return;

        try {
            const kitchenOrderRef = doc(db, 'kitchenOrders', item.kitchenOrderId);
            const kitchenOrderSnap = await getDoc(kitchenOrderRef);
            
            if (kitchenOrderSnap.exists()) {
                const kitchenOrder = kitchenOrderSnap.data();
                const currentItems = kitchenOrder.items || [];
                
                // Set status to cancelled for the deleted item rather than filtering it out
                const updatedItems = currentItems.map((i: any) => {
                    const matches = item.id && i.id ? i.id === item.id : i.productId === item.productId;
                    if (matches) {
                        return { ...i, status: 'cancelled' };
                    }
                    return i;
                });
                
                const allCancelled = updatedItems.every((i: any) => i.status === 'cancelled');
                
                if (allCancelled) {
                    // If all items are cancelled, cancel the entire kitchen order too
                    await updateDoc(kitchenOrderRef, { 
                        items: updatedItems,
                        status: 'cancelled'
                    });
                } else {
                    // Update the kitchen order with the cancelled status for the item
                    await updateDoc(kitchenOrderRef, { 
                        items: updatedItems 
                    });
                }
            }
        } catch (error) {
            console.error("Failed to remove item from kitchen:", error);
        }
    };

    const handleDecreaseQuantity = async (item: OrderItem) => {
        if (!id) return;

        const loadingKey = item.id || item.productId;
        setIsDecreasingQty(loadingKey);
        try {
            const currentOrder = customer.currentOrder || [];
            let itemIndex = -1;

            if (item.id) {
                itemIndex = currentOrder.findIndex((i: OrderItem) => i.id === item.id);
            } else {
                itemIndex = currentOrder.findIndex((i: OrderItem) => i.productId === item.productId);
            }

            if (itemIndex === -1) return;

            const updatedOrder = [...currentOrder];
            if (updatedOrder[itemIndex].quantity > 1) {
                updatedOrder[itemIndex].quantity -= 1;
                await firestore.customers.update(id, { currentOrder: updatedOrder });
            } else {
                // Remove item if quantity becomes 0
                updatedOrder.splice(itemIndex, 1);
                await firestore.customers.update(id, { currentOrder: updatedOrder });
                
                if (item.kitchenOrderId) {
                    await removeItemFromKitchen(item);
                }
            }
        } catch (error) {
            console.error("Failed to decrease quantity:", error);
        } finally {
            setIsDecreasingQty(null);
        }
    };

    const handleIncreaseQuantity = async (item: OrderItem) => {
        if (!id) return;

        // Custom items do not have stock tracking, so we can just increase their quantity.
        if (item.isCustom) {
            try {
                const currentOrder = customer.currentOrder || [];
                const itemIndex = currentOrder.findIndex((i: OrderItem) => i.id === item.id);
                if (itemIndex >= 0) {
                    const updatedOrder = [...currentOrder];
                    updatedOrder[itemIndex].quantity += 1;
                    await firestore.customers.update(id, { currentOrder: updatedOrder });
                }
            } catch (error) {
                console.error("Failed to increase custom item quantity:", error);
            }
            return;
        }

        const loadingKey = item.id || item.productId;
        setIsIncreasingQty(loadingKey);
        try {
            // Fetch product to verify stock
            const product = await firestore.products.get(item.productId);
            if (!product) {
                alert("Product not found!");
                return;
            }

            const isService = currentBranch?.businessType === 'service';
            const shouldTrackStock = product.trackStock !== undefined ? product.trackStock : !isService;

            // Fetch active customers to calculate held stock across all tables
            if (shouldTrackStock && userProfile?.organizationId) {
                const allCustomers = await firestore.customers.toArray(userProfile.organizationId);
                let heldStock = 0;
                allCustomers.forEach(c => {
                    c.currentOrder?.forEach(orderItem => {
                        if (orderItem.productId === item.productId) {
                            heldStock += orderItem.quantity;
                        }
                    });
                });

                if (heldStock + 1 > product.stock) {
                    alert("Not enough stock available!");
                    return;
                }
            }

            // Update local order
            const currentOrder = customer.currentOrder || [];
            const itemIndex = item.id 
                ? currentOrder.findIndex((i: OrderItem) => i.id === item.id)
                : currentOrder.findIndex((i: OrderItem) => i.productId === item.productId);

            if (itemIndex >= 0) {
                const updatedOrder = [...currentOrder];
                updatedOrder[itemIndex].quantity += 1;
                await firestore.customers.update(id, { currentOrder: updatedOrder });
            }
        } catch (error) {
            console.error("Failed to increase quantity:", error);
        } finally {
            setIsIncreasingQty(null);
        }
    };

    const handleUpdateQuantity = async (item: OrderItem, newQty: number) => {
        if (!id || newQty === item.quantity || newQty < 1) return;

        // Custom items do not have stock tracking
        if (item.isCustom) {
            try {
                const currentOrder = customer.currentOrder || [];
                const itemIndex = currentOrder.findIndex((i: OrderItem) => i.id === item.id);
                if (itemIndex >= 0) {
                    const updatedOrder = [...currentOrder];
                    updatedOrder[itemIndex].quantity = newQty;
                    await firestore.customers.update(id, { currentOrder: updatedOrder });
                }
            } catch (error) {
                console.error("Failed to update custom item quantity:", error);
            }
            return;
        }

        const loadingKey = item.id || item.productId;
        setIsIncreasingQty(loadingKey);
        try {
            // Fetch product to verify stock
            const product = await firestore.products.get(item.productId);
            if (!product) {
                alert("Product not found!");
                return;
            }

            const isService = currentBranch?.businessType === 'service';
            const shouldTrackStock = product.trackStock !== undefined ? product.trackStock : !isService;

            // Fetch active customers to calculate held stock across all tables
            if (shouldTrackStock && userProfile?.organizationId) {
                const allCustomers = await firestore.customers.toArray(userProfile.organizationId);
                let heldStock = 0;
                allCustomers.forEach(c => {
                    c.currentOrder?.forEach(orderItem => {
                        if (orderItem.productId === item.productId) {
                            if (c.id === id) {
                                // Skip this customer's existing item, we'll validate against newQty instead
                            } else {
                                heldStock += orderItem.quantity;
                            }
                        }
                    });
                });

                if (heldStock + newQty > product.stock) {
                    alert(`Not enough stock available! Max available: ${product.stock - heldStock}`);
                    return;
                }
            }

            // Update local order
            const currentOrder = customer.currentOrder || [];
            const itemIndex = item.id 
                ? currentOrder.findIndex((i: OrderItem) => i.id === item.id)
                : currentOrder.findIndex((i: OrderItem) => i.productId === item.productId);

            if (itemIndex >= 0) {
                const updatedOrder = [...currentOrder];
                updatedOrder[itemIndex].quantity = newQty;
                await firestore.customers.update(id, { currentOrder: updatedOrder });
            }
        } catch (error) {
            console.error("Failed to update quantity:", error);
        } finally {
            setIsIncreasingQty(null);
        }
    };

    const handleAddCustomItem = async () => {
        if (!id || !customItemDescription.trim() || !customItemPrice) return;

        const price = parseFloat(customItemPrice);
        if (isNaN(price) || price < 0) {
            alert("Please enter a valid price");
            return;
        }

        try {
            const newItem: any = {
                productId: `custom-${Date.now()}`, // Generate unique ID
                productName: customItemDescription.trim(),
                price: price,
                quantity: 1,
                isCustom: true,
                gstPercentage: 0, // Default to 0 for custom items
                category: 'Custom',
                status: 'pending'
            };

            const currentOrder = customer.currentOrder || [];
            const updatedOrder = [...currentOrder, newItem];

            await firestore.customers.update(id, { currentOrder: updatedOrder });

            // Reset inputs
            setCustomItemDescription("");
            setCustomItemPrice("");
        } catch (error) {
            console.error("Failed to add custom item:", error);
            alert("Failed to add custom item");
        }
    };



    const handleSendToKitchen = async () => {
        if (!id || !userProfile || !currentBranch) return;

        const unsentItems = orderItems.filter((item: OrderItem) => !item.kitchenOrderId || item.status === 'pending');
        if (unsentItems.length === 0) return;

        setIsSendingToKitchen(true);
        setIsCartOpen(false);
        try {
            // Create Kitchen Order
            const kitchenOrderData = {
                customerId: id,
                tableNumber: customer.type === 'table' ? customer.name : `Walk-in: ${customer.name}`,
                items: unsentItems,
                status: 'new' as const,
                createdAt: new Date(),
                branchId: currentBranch.id,
                organizationId: userProfile.organizationId,
                salespersonId: userProfile.id
            };

            const idsMap = await firestore.kitchenOrders.add(kitchenOrderData as any);

            // Update items in customer order with kitchenOrderId and status
            const updatedOrder = orderItems.map((item: OrderItem) => {
                if (!item.kitchenOrderId || item.status === 'pending') {
                    const kId = item.kitchenId || 'default';
                    const kitchenOrderId = idsMap[kId];
                    return { ...item, kitchenOrderId, status: 'sent' as const };
                }
                return item;
            });

            await firestore.customers.update(id, { currentOrder: updatedOrder });
            setSendToKitchenSuccessOpen(true);

        } catch (error) {
            console.error("Failed to send to kitchen:", error);
            alert("Failed to send to kitchen.");
        } finally {
            setIsSendingToKitchen(false);
        }
    };

    const handleRemoveItem = async (item: OrderItem) => {
        if (!id) return;

        const loadingKey = item.id || item.productId;
        setIsRemovingItem(loadingKey);
        try {
            const currentOrder = customer.currentOrder || [];
            const updatedOrder = currentOrder.filter((i: OrderItem) => {
                if (item.id && i.id) return i.id !== item.id;
                return i.productId !== item.productId;
            });
            await firestore.customers.update(id, { currentOrder: updatedOrder });
            
            if (item.kitchenOrderId) {
                await removeItemFromKitchen(item);
            }
        } catch (error) {
            console.error("Failed to remove item:", error);
        } finally {
            setIsRemovingItem(null);
        }
    };

    const handleVoidSession = async () => {
        if (!id) return;

        const isTable = customer.type === 'table';
        const confirmMessage = isTable
            ? "Are you sure you want to clear this table? All items will be removed."
            : "Are you sure you want to cancel this session? The customer record will be preserved.";

        if (!confirm(confirmMessage)) return;

        setIsVoidingSession(true);
        try {
            if (!userProfile || !currentBranch) {
                alert('User or branch information not available');
                return;
            }

            // Record as voided sale (only if there were items)
            if (orderItems.length > 0) {
                const voidData: any = {
                    customerId: id,
                    customerName: customer.name,
                    items: orderItems,
                    subtotalAmount: subtotalAmount,
                    taxPercentage: 0,
                    taxAmount: 0,
                    totalAmount: 0,
                    timestamp: new Date(),
                    syncedToSheets: false,
                    status: 'voided',
                    salespersonId: userProfile.id,
                    salespersonName: userProfile.displayName,
                    branchId: currentBranch.id,
                    organizationId: userProfile.organizationId,
                };

                if (customer.mobile) {
                    voidData.mobile = customer.mobile;
                }

                await firestore.sales.add(voidData);
            }

            // Handle session: Mark inactive instead of deleting
            // Handle session: Mark inactive instead of deleting (unless it's a table, then just reset)
            await firestore.customers.update(id, {
                currentOrder: [],
                status: 'available',
                isActive: customer.type === 'table' // Keep tables active, others inactive
            });

            // Cancel kitchen orders if Restaurant/Cafe
            if ((currentBranch?.businessType === 'restaurant' || currentBranch?.businessType === 'cafe') && currentBranch?.enableKitchen && userProfile?.organizationId) {
                try {
                    await firestore.kitchenOrders.cancelByCustomer(id, userProfile.organizationId);
                } catch (err) {
                    console.error("Failed to cancel kitchen orders:", err);
                }
            }

            navigate("/");
        } catch (error) {
            console.error("Failed to void session:", error);
            alert("Failed to void session. Please try again.");
        } finally {
            setIsVoidingSession(false);
        }
    };

    const handleCompleteSale = async () => {
        if (!id) return;
        if (orderItems.length === 0) {
            alert("Cannot complete sale with empty cart!");
            return;
        }

        // If table, open checkout dialog
        if (customer.type === 'table') {
            setCheckoutName("");
            setCheckoutMobile(customer.mobile || "");
            setIsCheckoutDialogOpen(true);
            return;
        }

        // If walk-in, proceed directly
        await processSale(customer.name, customer.mobile);
    };

    const handleConfirmCheckout = async () => {
        setIsCheckoutDialogOpen(false);
        const finalName = checkoutName.trim() || customer.name;
        await processSale(finalName, checkoutMobile, selectedCustomer || undefined);
    };

    // Search State for Checkout (Moved to top)

    const handleSearch = async (term: string) => {
        // Clear results if empty
        if (!term.trim() || !userProfile?.organizationId) {
            setSearchResults([]);
            return;
        }

        if (term.length < 2) return;

        try {
            const isNumeric = /^\d+$/.test(term);
            const searchField = isNumeric ? 'mobile' : 'name';

            const q = query(
                collection(db, 'customers'),
                where('organizationId', '==', userProfile.organizationId),
                where(searchField, '>=', term),
                where(searchField, '<=', term + '\uf8ff'),
                limit(5)
            );

            const snapshot = await getDocs(q);
            const results = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            } as Customer));

            setSearchResults(results);
        } catch (error) {
            console.error("Search failed:", error);
        }
    };

    const processSale = async (finalCustomerName: string, finalMobile?: string, targetCustomer?: Customer) => {
        if (!id) return;
        setIsCompletingSale(true);

        try {
            // Check stock availability for all items (Fail Fast UI Check - Parallelized)
            const itemsToCheck = orderItems.filter(item => !item.isCustom);

            // Fetch all products in parallel
            const productPromises = itemsToCheck.map(item => firestore.products.get(item.productId));
            const products = await Promise.all(productPromises);

            for (let i = 0; i < itemsToCheck.length; i++) {
                const item = itemsToCheck[i];
                const product = products[i];

                if (!product) {
                    alert(`Product ${item.productName} not found!`);
                    setIsCompletingSale(false);
                    return;
                }
                const isService = currentBranch?.businessType === 'service';
                const shouldTrack = product.trackStock !== undefined ? product.trackStock : !isService;

                if (shouldTrack && (product.stock || 0) < item.quantity) {
                    alert(`Not enough stock for ${item.productName}. Available: ${product.stock || 0}`);
                    setIsCompletingSale(false);
                    return;
                }
            }

            if (!userProfile || !currentBranch) {
                alert('User or branch information not available');
                setIsCompletingSale(false);
                return;
            }

            // Determine effective customer ID for the sale record
            const saleCustomerId = targetCustomer?.id || id;

            const saleData: any = {
                customerId: saleCustomerId,
                customerName: finalCustomerName,
                items: orderItems,
                subtotalAmount: subtotalAmount,
                discountAmount: effectiveDiscount,
                taxPercentage: 0,
                taxAmount: taxAmount,
                totalAmount: finalTotalAmount,
                timestamp: (() => {
                    const selected = new Date(saleDate);
                    const now = new Date();
                    selected.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds());
                    return selected;
                })(),
                syncedToSheets: false,
                status: 'completed',
                salespersonId: userProfile.id,
                salespersonName: userProfile.displayName,
                branchId: currentBranch.id,
                organizationId: userProfile.organizationId,
                diningMode: customer.type === 'table' ? 'dine-in' : 'takeaway',
                paymentMethod: paymentMethod, // NEW: Include payment method
            };

            if (customer.type === 'table') {
                saleData.tableName = customer.name;
            }

            if (finalMobile) {
                saleData.mobile = finalMobile;
            }

            // Prepare Customer Updates
            // Stats updates are now handled by Cloud Function
            let mainUpdate: Partial<Customer> = {};

            // Logic: Just clear the session (Table/Walk-in)
            if (customer.type === 'table') {
                mainUpdate = {
                    currentOrder: [],
                    status: 'available'
                };
            } else {
                mainUpdate = {
                    currentOrder: [],
                    isActive: false
                };
            }

            // This handles Sale Creation and Stock Deduction. 
            // Stock Logs and Customer Stats are backgrounded.
            await firestore.sales.processTransaction(
                saleData,
                orderItems,
                id, // The current session ID (active table/walk-in doc)
                mainUpdate
            );


            // Invalidate React Query cache to refresh stock counts
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['categoryCounts'] });

            // Also mark kitchen orders as served (Best effort)
            if (currentBranch?.businessType === 'restaurant' && currentBranch?.enableKitchen && userProfile?.organizationId) {
                try {
                    await firestore.kitchenOrders.markAsServedByCustomer(id, userProfile.organizationId);
                } catch (err) {
                    console.error("Failed to update kitchen orders:", err);
                }
            }

            // Set the completed sale for printing (using the ID we just used for creating it? No, processTransaction creates an ID internaly?
            // Actually, `processTransaction` returns void in our interface, but usually `add` returns ref.
            // We can construct the object for printing purposes.
            // If we really need the ID for the receipt number, we might need to modify processTransaction to return it 
            // OR just use a placeholder or handle it gracefully in the printer.
            // For now, let's set the saleData.

            // Note: saleData as defined above doesn't have an ID.
            setLastCompletedSale({ ...saleData, id: "NEW" } as Sale); // "NEW" or similar will show in receipt if we want

            setSaleSuccessOpen(true);
        } catch (error: any) {
            console.error("Failed to complete sale:", error);
            // Show friendlier error if it's an Out of Stock error from the transaction
            if (error.message && error.message.includes("Out of Stock")) {
                alert(error.message);
            } else {
                alert("Failed to complete sale. Database transaction failed.");
            }
        } finally {
            setIsCompletingSale(false);
        }
    };

    // Handlers
    const handleUpdateName = async () => {
        if (!id || !editedName.trim()) return;
        try {
            await firestore.customers.update(id, { name: editedName.trim() });
            setIsEditingName(false);
        } catch (error) {
            console.error("Failed to update name:", error);
        }
    };

    const handleUpdateItemNote = async () => {
        if (!editingNoteItem || !id) return;

        try {
            const currentOrder = customer?.currentOrder || [];
            const updatedOrder = currentOrder.map((item: OrderItem) => {
                if (item.id === editingNoteItem.id) {
                    return { ...item, note: itemNoteText };
                }
                return item;
            });

            await firestore.customers.update(id, { currentOrder: updatedOrder });
            setEditingNoteItem(null);
            setItemNoteText("");
        } catch (error) {
            console.error("Failed to update item note:", error);
            alert("Failed to update note.");
        }
    };

    const handleDeleteTable = async () => {
        if (!id || !userProfile || userProfile.role !== 'admin') return;

        if (!confirm("Are you sure you want to PERMANENTLY delete this table? This action cannot be undone.")) {
            return;
        }

        try {
            // Delete customer session (which is the table document)
            await firestore.customers.delete(id);

            // Also cleanup kitchen orders
            if (currentBranch?.businessType === 'restaurant' && currentBranch?.enableKitchen && userProfile?.organizationId) {
                try {
                    // Start of update: use cancelByCustomer instead of markAsServedByCustomer for deletion
                    await firestore.kitchenOrders.cancelByCustomer(id, userProfile.organizationId);
                } catch (err) {
                    console.error("Failed to cleanup kitchen orders:", err);
                }
            }

            alert("Table deleted successfully.");
            navigate("/");
        } catch (error) {
            console.error("Failed to delete table:", error);
            alert("Failed to delete table. Please try again.");
        }
    };

    return (
        <>
            <div className="flex flex-col h-screen bg-transparent no-print">
                {/* Header */}
                <div className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-white/20 px-4 py-3 flex items-center justify-between shadow-sm select-none">
                    <div className="flex items-center gap-3">
                        <Button variant="ghost" size="icon" onClick={() => navigate("/")} className="-ml-2 hover:bg-white/50">
                            <ArrowLeft className="h-5 w-5" />
                        </Button>
                        <div>
                            {isEditingName ? (
                                <div className="flex items-center gap-2">
                                    <input
                                        value={editedName}
                                        onChange={(e) => setEditedName(e.target.value)}
                                        className="border rounded px-2 py-1 text-sm w-32 focus:outline-none focus:border-primary select-text"
                                        autoFocus
                                        onBlur={() => {
                                            if (editedName.trim() !== customer.name) {
                                                handleUpdateName();
                                            } else {
                                                setIsEditingName(false);
                                            }
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') handleUpdateName();
                                            if (e.key === 'Escape') setIsEditingName(false);
                                        }}
                                    />
                                </div>
                            ) : (
                                <div className={`flex items-center gap-2 group ${userProfile?.role === 'admin' ? 'cursor-pointer' : ''}`} onClick={() => {
                                    if (userProfile?.role === 'admin') {
                                        setEditedName(customer.name);
                                        setIsEditingName(true);
                                    }
                                }}>
                                    <h2 className="font-bold leading-tight text-slate-800">{customer.name}</h2>
                                    {userProfile?.role === 'admin' && (
                                        <span className="opacity-0 group-hover:opacity-100 text-xs text-blue-500 hover:text-red-500 font-medium transition-colors">Edit</span>
                                    )}
                                </div>
                            )}
                            {customer.mobile && (
                                <p className="text-xs text-slate-500">{customer.mobile}</p>
                            )}
                            <p className="text-xs text-slate-500 font-medium hidden sm:block">
                                Started {customer.createdAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        {userProfile?.role === 'admin' && customer.type === 'table' && (
                            <Button
                                variant="ghost"
                                size="sm"
                                className="text-red-500 hover:text-red-600 hover:bg-red-50 h-8 px-2 mr-2"
                                onClick={handleDeleteTable}
                            >
                                <Trash2 className="h-4 w-4 mr-1" />
                                <span className="hidden sm:inline">Delete Table</span>
                            </Button>
                        )}
                        <Button
                            variant="ghost"
                            size="sm"
                            className="text-slate-500 hover:text-red-600 hover:bg-slate-100 h-8 px-2"
                            onClick={handleVoidSession}
                            disabled={isVoidingSession}
                        >
                            {customer.type === 'table' ? 'Clear' : <Trash2 className="h-4 w-4 mr-1" />}
                            <span className="hidden sm:inline">{customer.type === 'table' ? ' Table' : 'Delete Customer'}</span>
                        </Button>
                        <div className="text-right bg-white/50 px-3 py-1 rounded-lg border border-white/40">
                            <p className="font-bold text-lg text-primary">₹{finalTotalAmount.toFixed(2)}</p>
                            <p className="text-[10px] text-slate-500 uppercase tracking-wide">Total</p>
                        </div>
                    </div>
                </div>

                {/* Product Menu */}
                <div className="flex-1 overflow-y-auto p-4 pb-40">
                    <h3 className="text-sm font-semibold text-slate-600 mb-3 uppercase tracking-wide select-none">Menu</h3>

                    {/* Category Filter */}
                    <div className="flex gap-2 overflow-x-auto pb-3 mb-4 no-scrollbar">
                        {categories.map(cat => (
                            <Button
                                key={cat}
                                variant={selectedCategory === cat ? "default" : "outline"}
                                size="sm"
                                onClick={() => setSelectedCategory(cat)}
                                className="whitespace-nowrap gap-2"
                            >
                                {cat}
                            </Button>
                        ))}
                    </div>

                    <ProductList customerId={id!} branchId={currentBranch?.id ?? null} selectedCategory={selectedCategory} />
                </div>

                {/* Bottom Cart Button */}
                {totalItems > 0 && (
                    <div className="fixed bottom-20 left-0 right-0 p-4 bg-gradient-to-t from-slate-50 to-transparent pointer-events-none">
                        <Button
                            onClick={() => setIsCartOpen(true)}
                            className="w-full max-w-md mx-auto shadow-2xl shadow-primary/30 pointer-events-auto h-14 text-base"
                        >
                            <ShoppingCart className="h-5 w-5 mr-2" />
                            View Order ({totalItems} {totalItems === 1 ? 'item' : 'items'})
                        </Button>
                    </div>
                )}

                {/* Cart Dialog */}
                <Dialog
                    isOpen={isCartOpen}
                    onClose={() => setIsCartOpen(false)}
                    title="Current Order"
                >
                    <div className="space-y-4">
                        {/* Custom Item Input Section */}
                        <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 mb-4">
                            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2 block">Add Custom Item</label>
                            <div className="flex gap-2 items-end">
                                <div className="flex-1">
                                    <label className="text-[10px] text-slate-400 mb-1 block">Description</label>
                                    <Input
                                        value={customItemDescription}
                                        onChange={(e) => setCustomItemDescription(e.target.value)}
                                        placeholder="Item name..."
                                        className="h-9 text-sm"
                                    />
                                </div>
                                <div className="w-24">
                                    <label className="text-[10px] text-slate-400 mb-1 block">Price</label>
                                    <Input
                                        type="number"
                                        value={customItemPrice}
                                        onChange={(e) => setCustomItemPrice(e.target.value)}
                                        placeholder="0.00"
                                        className="h-9 text-sm"
                                        min="0"
                                    />
                                </div>
                                <Button
                                    onClick={handleAddCustomItem}
                                    disabled={!customItemDescription.trim() || !customItemPrice}
                                    className="h-9 w-9 p-0 shrink-0"
                                    title="Add Custom Item"
                                >
                                    <Plus className="h-5 w-5" />
                                </Button>
                            </div>
                        </div>
                        {orderItems.length === 0 ? (
                            <p className="text-center text-slate-500 py-8">Cart is empty</p>
                        ) : (
                            <>
                                <div className="space-y-2 max-h-96 overflow-y-auto">
                                    {orderItems.map((item: OrderItem, index: number) => (
                                        <div key={item.id || `${item.productId}-${index}`} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                                            <div className="flex-1">
                                                <h4 className="font-semibold text-slate-800">{item.productName}</h4>
                                                <p className="text-xs text-slate-500">₹{item.price.toFixed(2)} each</p>
                                                {item.status && item.status !== 'pending' && (
                                                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full uppercase font-bold tracking-wide mt-1 inline-block ${item.status === 'sent' ? 'bg-blue-100 text-blue-700' :
                                                        item.status === 'cooking' ? 'bg-amber-100 text-amber-700' :
                                                            item.status === 'ready' ? 'bg-green-100 text-green-700' :
                                                                'bg-slate-100 text-slate-700'
                                                        }`}>
                                                        {item.status}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <div className="flex items-center gap-2 bg-white rounded-lg px-2 py-1">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className={`h-8 w-8 ${item.note ? 'text-blue-500' : 'text-slate-400'}`}
                                                        onClick={() => {
                                                            setEditingNoteItem(item);
                                                            setItemNoteText(item.note || "");
                                                        }}
                                                        title="Add instructions"
                                                    >
                                                        <StickyNote className="h-4 w-4" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-6 w-6"
                                                        onClick={() => handleDecreaseQuantity(item)}
                                                        disabled={isDecreasingQty === (item.id || item.productId)}
                                                    >
                                                        -
                                                    </Button>
                                                    <QuantityInput
                                                        item={item}
                                                        disabled={isDecreasingQty === (item.id || item.productId) || isIncreasingQty === (item.id || item.productId)}
                                                        onUpdate={(qty) => handleUpdateQuantity(item, qty)}
                                                    />
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-6 w-6"
                                                        onClick={() => handleIncreaseQuantity(item)}
                                                        disabled={isIncreasingQty === (item.id || item.productId)}
                                                    >
                                                        +
                                                    </Button>
                                                </div>
                                                <span className="font-bold text-slate-800 w-16 text-right">
                                                    ₹{(item.price * item.quantity).toFixed(2)}
                                                </span>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="text-red-400 hover:text-red-600 h-8 w-8"
                                                    onClick={() => handleRemoveItem(item)}
                                                    disabled={isRemovingItem === (item.id || item.productId)}
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                <div className="border-t pt-4 space-y-3">
                                    {/* Total Quantity */}
                                    <div className="flex justify-between items-center text-sm text-slate-500">
                                        <span className="font-medium">Total Quantity</span>
                                        <span className="font-semibold">{totalItems}</span>
                                    </div>

                                    {/* Subtotal */}
                                    <div className="flex justify-between items-center text-sm">
                                        <span className="font-medium text-slate-500">Subtotal</span>
                                        <span className="font-semibold text-slate-700">₹{subtotalAmount.toFixed(2)}</span>
                                    </div>

                                    {/* Discount Input */}
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium text-slate-700">Discount (₹)</span>
                                            <input
                                                type="number"
                                                value={discountAmount}
                                                onChange={(e) => setDiscountAmount(e.target.value)}
                                                placeholder="0"
                                                className="w-20 px-2 py-1 text-sm border border-slate-300 rounded focus:border-primary focus:ring-1 focus:ring-primary outline-none"
                                                min="0"
                                                max={subtotalAmount}
                                            />
                                        </div>
                                        <span className="font-medium text-red-600">
                                            {effectiveDiscount > 0 ? `- ₹${effectiveDiscount.toFixed(2)}` : '-'}
                                        </span>
                                    </div>

                                    {/* GST / Tax Display (Calculated from Items) */}
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium text-slate-700">Total GST</span>
                                        </div>
                                        <span className="font-medium text-slate-700">
                                            {taxAmount > 0 ? `+ ₹${taxAmount.toFixed(2)}` : '-'}
                                        </span>
                                    </div>

                                    <Input
                                        type="date"
                                        value={saleDate}
                                        onChange={(e) => setSaleDate(e.target.value)}
                                        className="w-36 h-8 text-sm"
                                        max={new Date().toISOString().split('T')[0]} // Optional: prevent future dates? user didn't specify.
                                    />
                                </div>

                                {/* Payment Method Selection (For Walk-ins) */}
                                {/* Show if type is explicitly 'customer' OR type is undefined/null (legacy/default) AND it's not a table */}
                                {(customer?.type === 'customer' || !customer?.type || customer?.type !== 'table') && (
                                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-dashed border-slate-200">
                                        <span className="font-medium text-slate-700">Payment Method</span>
                                        <div className="flex bg-slate-100 rounded-lg p-1">
                                            <button
                                                className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${paymentMethod === 'cash'
                                                    ? 'bg-green-600 text-white shadow-sm'
                                                    : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200'
                                                    }`}
                                                onClick={() => setPaymentMethod('cash')}
                                            >
                                                Cash
                                            </button>
                                            <button
                                                className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${paymentMethod === 'account'
                                                    ? 'bg-blue-600 text-white shadow-sm'
                                                    : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200'
                                                    }`}
                                                onClick={() => setPaymentMethod('account')}
                                            >
                                                Account
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {/* Final Total */}
                                <div className="flex justify-between items-center pt-2 border-t border-dashed">
                                    <span className="text-lg font-bold text-slate-800">Total</span>
                                    <span className="text-2xl font-bold text-primary">₹{finalTotalAmount.toFixed(2)}</span>
                                </div>

                                {/* Send to Kitchen Button (Restaurant Only) */}
                                {currentBranch?.businessType === 'restaurant' && currentBranch?.enableKitchen && orderItems.some((i: OrderItem) => !i.kitchenOrderId) && (
                                    <div className="pt-2">
                                        <Button
                                            variant="outline"
                                            onClick={handleSendToKitchen}
                                            className="w-full h-12 text-base border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100 mb-3"
                                            disabled={isSendingToKitchen}
                                        >
                                            <ChefHat className="h-5 w-5 mr-2" />
                                            {isSendingToKitchen ? "Sending..." : "Send to Kitchen"}
                                        </Button>
                                    </div>
                                )}

                                <Button
                                    onClick={handleCompleteSale}
                                    className="w-full h-12 text-base"
                                    disabled={isCompletingSale}
                                >
                                    {isCompletingSale ? "Processing..." : "Complete Sale"}
                                </Button>
                            </>
                        )}
                    </div>
                </Dialog>

                {/* Checkout Dialog for Tables */}
                <Dialog
                    isOpen={isCheckoutDialogOpen}
                    onClose={() => setIsCheckoutDialogOpen(false)}
                    title="Complete Table Sale"
                >
                    <div className="space-y-4">
                        <div className="relative">
                            <label className="text-sm font-medium text-slate-700">Customer Name (Optional)</label>
                            {selectedCustomer ? (
                                <div className="flex items-center justify-between p-2 mt-1 bg-primary/5 border border-primary/20 rounded-md">
                                    <span className="font-medium text-slate-900">{selectedCustomer.name}</span>
                                    <button
                                        onClick={() => {
                                            setSelectedCustomer(null);
                                            setCheckoutName("");
                                            setCheckoutMobile("");
                                        }}
                                        className="text-xs text-red-500 hover:text-red-600 font-medium"
                                    >
                                        Change
                                    </button>
                                </div>
                            ) : (
                                <>
                                    <Input
                                        value={checkoutName}
                                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                                            setCheckoutName(e.target.value);
                                            handleSearch(e.target.value);
                                        }}
                                        placeholder="Search or enter customer name (optional)"
                                        className="mt-1"
                                        autoComplete="off"
                                    />
                                    {/* Search Results Dropdown */}
                                    {searchResults.length > 0 && !selectedCustomer && (
                                        <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                                            {searchResults.map(result => (
                                                <button
                                                    key={result.id}
                                                    onClick={() => {
                                                        setSelectedCustomer(result);
                                                        setCheckoutName(result.name);
                                                        setCheckoutMobile(result.mobile || "");
                                                        setSearchResults([]);
                                                    }}
                                                    className="w-full text-left px-4 py-2 hover:bg-slate-50 flex items-center justify-between group border-b border-slate-50 last:border-0"
                                                >
                                                    <div>
                                                        <span className="font-medium text-slate-800">{result.name}</span>
                                                        {result.mobile && <span className="text-xs text-slate-500 ml-2">({result.mobile})</span>}
                                                    </div>
                                                    <span className="text-xs text-primary opacity-0 group-hover:opacity-100 font-medium">Select</span>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </>
                            )}
                        </div>

                        <div>
                            <label className="text-sm font-medium text-slate-700">Mobile Number (Optional)</label>
                            <Input
                                value={checkoutMobile}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCheckoutMobile(e.target.value)}
                                placeholder="Enter mobile number"
                                className="mt-1"
                                type="tel"
                                disabled={!!selectedCustomer}
                            />
                        </div>

                        {/* Payment Method Selection (For Tables) */}
                        <div>
                            <label className="text-sm font-medium text-slate-700 mb-2 block">Payment Method</label>
                            <div className="flex bg-slate-100 rounded-lg p-1 w-full">
                                <button
                                    className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${paymentMethod === 'cash'
                                        ? 'bg-green-600 text-white shadow-sm'
                                        : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200'
                                        }`}
                                    onClick={() => setPaymentMethod('cash')}
                                >
                                    Cash
                                </button>
                                <button
                                    className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${paymentMethod === 'account'
                                        ? 'bg-blue-600 text-white shadow-sm'
                                        : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200'
                                        }`}
                                    onClick={() => setPaymentMethod('account')}
                                >
                                    Account
                                </button>
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 mt-6">
                            <Button
                                variant="outline"
                                onClick={() => {
                                    setIsCheckoutDialogOpen(false);
                                    setSearchResults([]);
                                }}
                                disabled={isCompletingSale}
                            >
                                Cancel
                            </Button>
                            <Button
                                onClick={handleConfirmCheckout}
                                disabled={isCompletingSale}
                            >
                                {isCompletingSale ? "Completing..." : "Complete Sale"}
                            </Button>
                        </div>
                    </div>
                </Dialog>

                {/* Send to Kitchen Success Dialog */}
                <Dialog
                    isOpen={sendToKitchenSuccessOpen}
                    onClose={() => setSendToKitchenSuccessOpen(false)}
                    title="Point0 says"
                >
                    <div className="space-y-4">
                        <p className="text-slate-600">Order sent to kitchen successfully!</p>
                        <div className="flex justify-end">
                            <Button
                                onClick={() => setSendToKitchenSuccessOpen(false)}
                            >
                                OK
                            </Button>
                        </div>
                    </div>
                </Dialog>

                {/* Sale Success Dialog */}
                <Dialog
                    isOpen={saleSuccessOpen}
                    onClose={() => {
                        setSaleSuccessOpen(false);
                        navigate("/");
                    }}
                    title="Point0 says"
                >
                    <div className="space-y-4">
                        <p className="text-slate-600">Sale completed successfully!</p>
                        <div className="flex justify-end gap-2">
                            <Button variant="outline" onClick={async () => {
                                // Check for active Bluetooth connection directly
                                const isBluetoothConnected = deviceObject?.gatt?.connected;

                                if (isBluetoothConnected && lastCompletedSale) {
                                    try {
                                        const text = ReceiptGenerator.generateText(lastCompletedSale, {
                                            companyName: currentBranch?.name || currentOrganization?.name,
                                            address: currentBranch?.location || currentOrganization?.address,
                                            phone: currentOrganization?.contactNumbers?.[0]
                                        }, currentBranch?.invoiceTemplate || 'thermal');
                                        await printText(text);
                                    } catch (err) {
                                        console.error("BT Print Error", err);
                                        alert("Bluetooth Print Failed. Falling back to browser preview.");
                                        window.print();
                                    }
                                } else {
                                    // Fallback to browser print (which serves as preview)
                                    window.print();
                                }
                            }} className="gap-2">
                                <Printer className="h-4 w-4" />
                                Print Invoice
                            </Button>
                            <Button
                                onClick={() => {
                                    setSaleSuccessOpen(false);
                                    navigate("/");
                                }}
                            >
                                OK
                            </Button>
                        </div>
                    </div>
                </Dialog>
                {/* Item Note Dialog */}
                <Dialog
                    isOpen={!!editingNoteItem}
                    onClose={() => setEditingNoteItem(null)}
                    title={`Notes: ${editingNoteItem?.productName}`}
                >
                    <div className="space-y-4 pt-2">
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-slate-700">Instructions for Kitchen</label>
                            <Input
                                placeholder="e.g. Extra spicy, No onions, well done..."
                                value={itemNoteText}
                                onChange={(e) => setItemNoteText(e.target.value)}
                                autoFocus
                            />
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                            <Button
                                variant="outline"
                                onClick={() => setEditingNoteItem(null)}
                            >
                                Cancel
                            </Button>
                            <Button
                                onClick={handleUpdateItemNote}
                            >
                                Save Note
                            </Button>
                        </div>
                    </div>
                </Dialog>
            </div>

            {/* Hidden Invoice Print Component - Outside no-print div */}
            {lastCompletedSale && <InvoicePrint sale={lastCompletedSale} />}
        </>
    );
}

interface QuantityInputProps {
    item: OrderItem;
    disabled: boolean;
    onUpdate: (qty: number) => Promise<void>;
}

function QuantityInput({ item, disabled, onUpdate }: QuantityInputProps) {
    const [val, setVal] = useState(item.quantity.toString());

    useEffect(() => {
        setVal(item.quantity.toString());
    }, [item.quantity]);

    const handleBlurOrEnter = () => {
        const parsed = parseInt(val, 10);
        if (isNaN(parsed) || parsed <= 0) {
            setVal(item.quantity.toString());
        } else if (parsed !== item.quantity) {
            onUpdate(parsed);
        }
    };

    return (
        <input
            type="number"
            value={val}
            onChange={(e) => setVal(e.target.value)}
            onBlur={handleBlurOrEnter}
            onKeyDown={(e) => {
                if (e.key === 'Enter') {
                    handleBlurOrEnter();
                    e.currentTarget.blur();
                }
                if (e.key === 'Escape') {
                    setVal(item.quantity.toString());
                    e.currentTarget.blur();
                }
            }}
            className="font-semibold text-sm w-12 text-center bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary rounded border border-transparent focus:border-slate-200 select-all [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            disabled={disabled}
            min="1"
        />
    );
}
