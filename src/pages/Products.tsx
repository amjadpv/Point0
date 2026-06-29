import { useState, useMemo, useCallback } from "react";
import { useProducts, useCategories, useCategoryCounts, useKitchens } from "../hooks/useFirestore";
import { useDebounce } from "../hooks/useDebounce";
import { firestore, type Product } from "../db/firestore";
import { useAuth } from "../contexts/AuthContext";
import { useBranch } from "../contexts/BranchContext";
import { useOrganization } from "../contexts/OrganizationContext";
import { canEditProducts } from "../utils/permissions";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Card, CardContent } from "../components/ui/Card";
import {
    Plus, Trash2, Search, Edit, ListChecks, Settings, Tag,
    IndianRupee, Package, Layers, ArrowUpDown, ArrowUp, ArrowDown, ChefHat
} from "lucide-react";
import { Dialog } from "../components/ui/Dialog";
import { BulkStockEditor } from "../components/features/BulkStockEditor";
import { writeBatch, doc, collection } from "firebase/firestore";
import { db } from "../config/firebase";

export default function Products() {
    const { currentBranch } = useBranch();
    const { currentOrganization } = useOrganization();
    const { userProfile } = useAuth();
    const canEdit = canEditProducts(userProfile?.role);
    const isAdmin = userProfile?.role === "admin";
    const effectiveBranchId = currentBranch?.id ?? null;
    const isService = currentBranch?.businessType === 'service';
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [isAddCategoryOpen, setIsAddCategoryOpen] = useState(false);
    const [editingProduct, setEditingProduct] = useState<Product | null>(null);

    // Sorting state
    const [sortBy, setSortBy] = useState<'name' | 'stock' | 'price'>('name');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
    const [isSortMenuOpen, setIsSortMenuOpen] = useState(false);

    // Form state
    const [newName, setNewName] = useState("");
    const [newPrice, setNewPrice] = useState("");
    const [newGst, setNewGst] = useState(""); // NEW: GST state
    const [newCategory, setNewCategory] = useState("");
    const [newKitchenId, setNewKitchenId] = useState("");
    const [newCategoryName, setNewCategoryName] = useState("");
    const [newStock, setNewStock] = useState("10"); // Default stock even if hidden
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

    // Debounce search term for server-side filtering
    const debouncedSearchTerm = useDebounce(searchTerm, 500);

    const [isDeletingProduct, setIsDeletingProduct] = useState<string | null>(null);
    const [isAddingCategory, setIsAddingCategory] = useState(false);
    const [isAddingProduct, setIsAddingProduct] = useState(false);
    const [isUpdatingProduct, setIsUpdatingProduct] = useState(false);
    const [isBulkEditorOpen, setIsBulkEditorOpen] = useState(false);
    const [isBulkSaving, setIsBulkSaving] = useState(false);
    const [isManageCategoriesOpen, setIsManageCategoriesOpen] = useState(false);

    // New state for stock tracking
    const [trackStock, setTrackStock] = useState(!isService);

    // Pass filters to the hook
    const { products, loading, loadMore, hasMore, refresh, error, isError } = useProducts(effectiveBranchId, 20, {
        category: selectedCategory,
        searchTerm: debouncedSearchTerm
    });

    // Fetch categories
    const dbCategories = useCategories(currentBranch?.id ?? null);
    const { kitchens: branchKitchens } = useKitchens(currentBranch?.id ?? null);

    // Only use categories from database (admin-created)
    const availableCategories = dbCategories && dbCategories.length > 0
        ? dbCategories.map(c => c.name)
        : [];

    // ... [Handlers omitted for brevity] ...

    // ... [Handlers omitted for brevity] ...

    const handleAddCategory = useCallback(async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newCategoryName.trim() || !currentBranch) return;

        setIsAddingCategory(true);
        try {
            await firestore.categories.add({
                name: newCategoryName.trim(),
                branchId: currentBranch.id,
                location: currentBranch.location || "",
                organizationId: currentOrganization?.id || userProfile?.organizationId || "",
                createdAt: new Date(),
            });
            setNewCategory(newCategoryName.trim());
            setNewCategoryName("");
            setIsAddCategoryOpen(false);
        } catch (error) {
            console.error("Failed to add category:", error);
        } finally {
            setIsAddingCategory(false);
        }
    }, [newCategoryName, currentBranch, currentOrganization, userProfile]);

    const handleAddProduct = async (e: React.FormEvent) => {
        e.preventDefault();
        const stockValue = trackStock ? newStock : "9999"; // Infinite stock if not tracked

        if (!newName.trim() || !newPrice.trim()) return;

        if (!newCategory) {
            alert('Please select a category');
            return;
        }

        setIsAddingProduct(true);
        try {
            // Determine target branch
            const targetBranchId = currentBranch?.id;

            if (!targetBranchId || !userProfile) {
                alert('Please select a branch (in Settings or Header) to add items.');
                setIsAddingProduct(false);
                return;
            }

            // Check for duplicates
            const exists = await firestore.products.checkExists(
                currentOrganization?.id || "",
                targetBranchId,
                newName.trim()
            );

            if (exists) {
                alert(`A product named "${newName.trim()}" already exists in this branch.`);
                setIsAddingProduct(false);
                return;
            }

            const newProductData = {
                name: newName,
                price: parseFloat(newPrice),
                category: newCategory,
                kitchenId: newKitchenId,
                stock: parseInt(stockValue, 10),
                trackStock: trackStock,
                gstPercentage: newGst ? parseFloat(newGst) : 0, // NEW: Save GST
                branchId: targetBranchId,
                organizationId: currentOrganization?.id || "",
                createdBy: userProfile.id,
                createdAt: new Date(),
            };

            const productId = await firestore.products.add(newProductData);

            // Log stock transaction (skip for service logic visually, but backend needs it?)
            // We can just log it as "Service Setup" for service items
            await firestore.stockTransactions.add({
                productId: productId,
                productName: newName,
                transactionType: 'added',
                quantityChange: parseInt(stockValue, 10),
                previousStock: 0,
                newStock: parseInt(stockValue, 10),
                userId: userProfile.id,
                userName: userProfile.displayName,
                timestamp: new Date(),
                branchId: targetBranchId,
                organizationId: currentOrganization?.id || "",
                notes: !trackStock ? 'Service/Untracked item created' : 'Initial stock'
            });
            setNewName("");
            setNewPrice("");
            setNewGst(""); // Reset GST
            setNewStock("10");
            setNewCategory("");
            setNewKitchenId("");
            setTrackStock(!isService); // Reset based on business type logic
            refresh(); // Refresh list
            setIsAddOpen(false);
        } catch (error) {
            console.error("Failed to add item:", error);
        } finally {
            setIsAddingProduct(false);
        }
    };

    const handleEditProduct = async (e: React.FormEvent) => {
        e.preventDefault();
        const stockValue = trackStock ? newStock : "9999";

        if (!editingProduct || !newName.trim() || !newPrice.trim()) return;

        setIsUpdatingProduct(true);
        try {
            // For service, we keep updating stock to 9999 to ensure it stays "available"
            const updatedStock = parseInt(stockValue, 10);
            const previousStock = editingProduct.stock;
            const stockDifference = updatedStock - previousStock;

            await firestore.products.update(editingProduct.id!, {
                name: newName,
                price: parseFloat(newPrice),
                category: newCategory,
                kitchenId: newKitchenId,
                stock: updatedStock,
                trackStock: trackStock,
                gstPercentage: newGst ? parseFloat(newGst) : 0, // NEW: Update GST
            });

            // Log stock transaction only if significant change or not service (optional)
            // For simplicity, we log changes
            if (stockDifference !== 0 && currentBranch && userProfile) {
                await firestore.stockTransactions.add({
                    productId: editingProduct.id!,
                    productName: newName,
                    transactionType: 'updated',
                    quantityChange: stockDifference,
                    previousStock: previousStock,
                    newStock: updatedStock,
                    userId: userProfile.id,
                    userName: userProfile.displayName,
                    timestamp: new Date(),
                    branchId: currentBranch.id,
                    organizationId: currentOrganization?.id || "",
                    notes: !trackStock ? 'Service/Untracked updated' : 'Stock adjustment'
                });
            }

            refresh(); // Refresh list
            setIsEditOpen(false);
            setEditingProduct(null);
            setNewName("");
            setNewPrice("");
            setNewGst("");
            setNewStock("10");
            setNewCategory("");
            setNewKitchenId("");
        } catch (error) {
            console.error("Failed to update item:", error);
        } finally {
            setIsUpdatingProduct(false);
        }
    };

    const handleBulkUpdate = async (updates: { productId: string; newStock: number; productName: string; currentStock: number }[]) => {
        if (!userProfile || !currentBranch) return;

        setIsBulkSaving(true);
        try {
            const batch = writeBatch(db);

            updates.forEach(update => {
                // 1. Update Product
                const productRef = doc(db, 'products', update.productId);
                batch.update(productRef, { stock: update.newStock });

                // 2. Log Transaction
                const diff = update.newStock - update.currentStock;
                if (diff !== 0) {
                    const transRef = doc(collection(db, 'stockTransactions'));
                    batch.set(transRef, {
                        productId: update.productId,
                        productName: update.productName,
                        transactionType: 'updated',
                        quantityChange: diff,
                        previousStock: update.currentStock,
                        newStock: update.newStock,
                        userId: userProfile.id,
                        userName: userProfile.displayName,
                        timestamp: new Date(),
                        branchId: currentBranch.id,
                        organizationId: userProfile.organizationId,
                        notes: 'Bulk Update'
                    });
                }
            });

            await batch.commit();
            setIsBulkEditorOpen(false);
            refresh(); // Refresh list
            alert(`Successfully updated ${updates.length} items.`);
        } catch (error) {
            console.error("Bulk update failed:", error);
            alert("Failed to save bulk updates.");
        } finally {
            setIsBulkSaving(false);
        }
    };

    const openEditDialog = (product: Product) => {
        setEditingProduct(product);
        setNewName(product.name);
        setNewPrice(product.price.toString());
        setNewGst(product.gstPercentage ? product.gstPercentage.toString() : ""); // Pre-fill GST
        setNewStock(product.stock.toString());
        setNewCategory(product.category);
        setNewKitchenId(product.kitchenId || "");
        setTrackStock(product.trackStock !== undefined ? product.trackStock : !isService);
        setIsEditOpen(true);
    };

    const handleDeleteProduct = async (id: string) => {
        if (confirm("Are you sure you want to delete this item?")) {
            setIsDeletingProduct(id);
            try {
                await firestore.products.delete(id);
                refresh(); // Refresh list
            } catch (error) {
                console.error("Failed to delete item:", error);
                alert("Failed to delete item. Please try again.");
            } finally {
                setIsDeletingProduct(null);
            }
        }
    };

    const handleDeleteCategory = async (id: string) => {
        if (confirm("Are you sure you want to delete this category?")) {
            try {
                await firestore.categories.delete(id);
                // Try to remove from local state if needed, but dbCategories hook should update automatically
            } catch (error) {
                console.error("Failed to delete category:", error);
                alert("Failed to delete category.");
            }
        }
    };

    const filteredProducts = useMemo(() => {
        // We now rely on server-side filtering, so we take the products list as-is for the base
        let result = [...(products || [])];

        // Progressive Client-Side Filtering: apply the immediate search term on the 
        // current products while waiting for the debounced server hook to update.
        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            result = result.filter(p =>
                p.name.toLowerCase().includes(term) ||
                (p.category && p.category.toLowerCase().includes(term))
            );
        }

        // Apply sorting (client-side sorting of the fetched page(s))
        return result.sort((a, b) => {
            let comparison = 0;
            if (sortBy === 'name') {
                const nameA = a.name || "";
                const nameB = b.name || "";
                comparison = nameA.localeCompare(nameB, undefined, { sensitivity: 'base' });
            } else if (sortBy === 'price') {
                comparison = (a.price || 0) - (b.price || 0);
            } else if (sortBy === 'stock') {
                comparison = (a.stock || 0) - (b.stock || 0);
            }

            return sortOrder === 'asc' ? comparison : -comparison;
        });
    }, [products, sortBy, sortOrder, searchTerm]); // ensure searchTerm is added as a dependency

    const categories = useMemo(() => {
        return Array.from(new Set([
            ...availableCategories,
            ...(products?.map(p => p.category) || [])
        ]));
    }, [availableCategories, products]);


    // Server-side category counts
    // Optimized category counts with caching
    const { data: serverCategoryCounts = {} } = useCategoryCounts(effectiveBranchId, availableCategories);

    return (
        <div className="p-4 space-y-6 pb-24 max-w-md md:max-w-7xl mx-auto">
            <div className="flex items-center justify-between gap-4">
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-800">{isService ? "Services" : "Products"}</h2>
                <div className="flex items-center gap-2">
                    {canEdit && (
                        <Button
                            onClick={() => {
                                if (!currentBranch) {
                                    alert("Please select a specific branch first to add items.");
                                    return;
                                }
                                setIsAddOpen(true);
                                setTrackStock(!isService); // Reset to default
                            }}
                            size="sm"
                            className="gap-2 shadow-lg shadow-primary/20"
                            disabled={!currentBranch}
                        >
                            <Plus className="h-4 w-4" />
                            <span className="hidden sm:inline">{isService ? "Add Service" : "Add Product"}</span>
                            <span className="sm:hidden">Add</span>
                        </Button>
                    )}
                    {canEdit && !isService && (
                        <Button
                            onClick={() => {
                                if (!currentBranch) {
                                    alert("Please select a specific branch first.");
                                    return;
                                }
                                setIsBulkEditorOpen(true);
                            }}
                            size="sm"
                            variant="outline"
                            className="gap-2"
                            disabled={!currentBranch}
                        >
                            <ListChecks className="h-4 w-4" />
                            <span className="hidden sm:inline">Bulk Stock</span>
                            <span className="sm:hidden">Bulk</span>
                        </Button>
                    )}
                </div>
            </div>

            {!currentBranch && !isAdmin && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-700">
                    No branch assigned yet. Contact an administrator.
                </div>
            )}

            {currentBranch === null && isAdmin && (
                <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 text-sm text-blue-700">
                    Viewing products from all branches. Select a specific branch in Settings to manage inventory.
                </div>
            )}



            <div className="space-y-4">
                <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                    <Button
                        variant={selectedCategory === null ? "default" : "outline"}
                        size="sm"
                        onClick={() => setSelectedCategory(null)}
                        className="whitespace-nowrap gap-2"
                    >
                        All
                        <span className={`text-xs px-1.5 py-0.5 rounded-full ${selectedCategory === null
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-100 text-slate-600'
                            }`}>
                            {serverCategoryCounts['all'] || 0}
                        </span>
                    </Button>
                    {categories.map(cat => (
                        <Button
                            key={cat}
                            variant={selectedCategory === cat ? "default" : "outline"}
                            size="sm"
                            onClick={() => setSelectedCategory(cat)}
                            className="whitespace-nowrap gap-2"
                        >
                            {cat}
                            <span className={`text-xs px-1.5 py-0.5 rounded-full ${selectedCategory === cat
                                ? 'bg-white/20 text-white'
                                : 'bg-slate-100 text-slate-600'
                                }`}>
                                {serverCategoryCounts[cat] || 0}
                            </span>
                        </Button>
                    ))}
                    {canEdit && (
                        <>
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setIsAddCategoryOpen(true)}
                                title="Add Category"
                                className="shrink-0"
                            >
                                <Plus className="h-4 w-4 text-slate-400" />
                            </Button>
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setIsManageCategoriesOpen(true)}
                                title="Manage Categories"
                                className="shrink-0"
                            >
                                <Settings className="h-4 w-4 text-slate-400" />
                            </Button>


                        </>
                    )}
                </div>

                <div className="flex gap-2 relative">
                    <div className="flex-1 flex flex-col gap-1">
                        <div className="relative">
                            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                            <Input
                                placeholder="Search products..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="pl-9"
                            />
                        </div>
                        {isError && (
                            <div className="bg-red-50 text-red-600 p-2 rounded-md text-xs">
                                Error: {(error as Error)?.message}. Check console for index link.
                            </div>
                        )}
                    </div>

                    {/* Sort Button */}
                    <div className="relative">
                        <Button
                            variant="outline"
                            className="gap-2 min-w-[100px]"
                            onClick={() => setIsSortMenuOpen(!isSortMenuOpen)}
                        >
                            <ArrowUpDown className="h-4 w-4 text-slate-500" />
                            <span className="text-slate-600 font-medium">
                                {sortBy === 'stock' ? 'Stock' : sortBy === 'price' ? 'Price' : 'Name'}
                            </span>
                        </Button>

                        {isSortMenuOpen && (
                            <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-xl shadow-xl border border-slate-100 z-50 overflow-hidden">
                                <div className="p-1">
                                    <div className="text-xs font-semibold text-slate-400 px-3 py-2 uppercase tracking-wide">Sort By</div>
                                    <button
                                        onClick={() => { setSortBy('name'); setSortOrder('asc'); setIsSortMenuOpen(false); }}
                                        className={`w-full text-left px-3 py-2 text-sm rounded-lg flex items-center justify-between ${sortBy === 'name' ? 'bg-primary/5 text-primary' : 'text-slate-600 hover:bg-slate-50'}`}
                                    >
                                        Name (A-Z)
                                        {sortBy === 'name' && <ArrowDown className="h-3 w-3" />}
                                    </button>
                                    <button
                                        onClick={() => { setSortBy('stock'); setSortOrder('asc'); setIsSortMenuOpen(false); }}
                                        className={`w-full text-left px-3 py-2 text-sm rounded-lg flex items-center justify-between ${sortBy === 'stock' && sortOrder === 'asc' ? 'bg-primary/5 text-primary' : 'text-slate-600 hover:bg-slate-50'}`}
                                    >
                                        Stock (Low-High)
                                        {sortBy === 'stock' && sortOrder === 'asc' && <ArrowUp className="h-3 w-3" />}
                                    </button>
                                    <button
                                        onClick={() => { setSortBy('stock'); setSortOrder('desc'); setIsSortMenuOpen(false); }}
                                        className={`w-full text-left px-3 py-2 text-sm rounded-lg flex items-center justify-between ${sortBy === 'stock' && sortOrder === 'desc' ? 'bg-primary/5 text-primary' : 'text-slate-600 hover:bg-slate-50'}`}
                                    >
                                        Stock (High-Low)
                                        {sortBy === 'stock' && sortOrder === 'desc' && <ArrowDown className="h-3 w-3" />}
                                    </button>
                                    <button
                                        onClick={() => { setSortBy('price'); setSortOrder('asc'); setIsSortMenuOpen(false); }}
                                        className={`w-full text-left px-3 py-2 text-sm rounded-lg flex items-center justify-between ${sortBy === 'price' && sortOrder === 'asc' ? 'bg-primary/5 text-primary' : 'text-slate-600 hover:bg-slate-50'}`}
                                    >
                                        Price (Low-High)
                                        {sortBy === 'price' && sortOrder === 'asc' && <ArrowUp className="h-3 w-3" />}
                                    </button>
                                    <button
                                        onClick={() => { setSortBy('price'); setSortOrder('desc'); setIsSortMenuOpen(false); }}
                                        className={`w-full text-left px-3 py-2 text-sm rounded-lg flex items-center justify-between ${sortBy === 'price' && sortOrder === 'desc' ? 'bg-primary/5 text-primary' : 'text-slate-600 hover:bg-slate-50'}`}
                                    >
                                        Price (High-Low)
                                        {sortBy === 'price' && sortOrder === 'desc' && <ArrowDown className="h-3 w-3" />}
                                    </button>
                                </div>
                            </div>
                        )}
                        {/* Overlay to close menu */}
                        {isSortMenuOpen && (
                            <div className="fixed inset-0 z-40" onClick={() => setIsSortMenuOpen(false)} />
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {filteredProducts?.map((product) => (
                        <Card key={product.id} className="hover:bg-white/80 transition-colors border-transparent bg-white/60">
                            <CardContent className="p-4 flex items-center justify-between">
                                <div>
                                    <h3 className="font-semibold text-slate-800">{product.name}</h3>
                                    <p className="text-xs text-slate-500">{product.category}</p>
                                </div>
                                <div className="flex items-center gap-4">
                                    <div className="text-right">
                                        <div className="font-bold text-slate-800">₹{product.price.toFixed(2)}</div>
                                        {(product.trackStock !== undefined ? product.trackStock : !isService) && (
                                            <div className={`text-xs font-medium ${product.stock <= 0
                                                ? 'text-red-500'
                                                : product.stock < 15
                                                    ? 'text-amber-600'
                                                    : 'text-green-600'
                                                }`}>
                                                {product.stock || 0} in stock
                                            </div>
                                        )}
                                    </div>
                                    {canEdit && (
                                        <div className="flex gap-2">
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className={`hover:bg-slate-50 ${product.isActive !== false ? 'text-green-500 hover:text-green-600' : 'text-slate-300 hover:text-slate-400'}`}
                                                onClick={async () => {
                                                    try {
                                                        const newStatus = product.isActive === false; // Toggle
                                                        await firestore.products.update(product.id!, { isActive: newStatus });
                                                        refresh();
                                                    } catch (err) {
                                                        console.error("Failed to toggle status", err);
                                                        alert("Failed to update status");
                                                    }
                                                }}
                                                title={product.isActive !== false ? "Active (Click to Disable)" : "Inactive (Click to Enable)"}
                                            >
                                                <div className={`h-2.5 w-2.5 rounded-full ${product.isActive !== false ? 'bg-green-500' : 'bg-slate-300'}`} />
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="text-blue-400 hover:text-blue-600 hover:bg-blue-50"
                                                onClick={() => openEditDialog(product)}
                                                title="Edit product"
                                            >
                                                <Edit className="h-4 w-4" />
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="text-red-400 hover:text-red-600 hover:bg-red-50"
                                                onClick={() => handleDeleteProduct(product.id!)}
                                                disabled={isDeletingProduct === product.id}
                                                title="Delete product"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    ))}

                    {filteredProducts?.length === 0 && (
                        <div className="text-center py-12 text-slate-500 col-span-full">
                            <p>No products found.</p>
                        </div>
                    )}
                </div>


            </div>

            <Dialog
                isOpen={isAddOpen}
                onClose={() => setIsAddOpen(false)}
                title={currentBranch
                    ? (isService ? `Add New Service to ${currentBranch.name}` : `Add New Product to ${currentBranch.name}`)
                    : (isService ? "Add New Service" : "Add New Product")}
            >
                <form onSubmit={handleAddProduct} className="space-y-5">
                    <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                            <Tag className="h-4 w-4 text-primary" />
                            Product Name
                        </label>
                        <Input
                            value={newName}
                            onChange={(e) => setNewName(e.target.value)}
                            placeholder="e.g. Hazelnut Latte"
                            className="h-11 shadow-sm border-slate-200 focus:border-primary focus:ring-primary"
                            autoFocus
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-5">
                        <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                                <IndianRupee className="h-4 w-4 text-primary" />
                                Price
                            </label>
                            <Input
                                type="number"
                                step="0.01"
                                value={newPrice}
                                onChange={(e) => setNewPrice(e.target.value)}
                                placeholder="0.00"
                                className="h-11 shadow-sm border-slate-200 focus:border-primary focus:ring-primary"
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                                <Tag className="h-4 w-4 text-primary" />
                                GST (%)
                            </label>
                            <Input
                                type="number"
                                step="0.5"
                                value={newGst}
                                onChange={(e) => setNewGst(e.target.value)}
                                placeholder="0"
                                className="h-11 shadow-sm border-slate-200 focus:border-primary focus:ring-primary"
                            />
                        </div>

                        {/* Track Stock Toggle */}
                        <div className="flex items-center justify-between bg-slate-50 p-3 rounded-lg border border-slate-100">
                            <div>
                                <label className="text-sm font-semibold text-slate-700 block">
                                    Track Stock
                                </label>
                                <p className="text-xs text-slate-500">
                                    Enable to manage inventory quantity for this item.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setTrackStock(!trackStock)}
                                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${trackStock ? 'bg-primary' : 'bg-slate-200'}`}
                            >
                                <span
                                    aria-hidden="true"
                                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${trackStock ? 'translate-x-5' : 'translate-x-0'}`}
                                />
                            </button>
                        </div>

                        {trackStock && (
                            <div className="space-y-2">
                                <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                                    <Package className="h-4 w-4 text-primary" />
                                    Initial Stock
                                </label>
                                <Input
                                    type="number"
                                    value={newStock}
                                    onChange={(e) => setNewStock(e.target.value)}
                                    placeholder="10"
                                    className="h-11 shadow-sm border-slate-200 focus:border-primary focus:ring-primary"
                                />
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                                <Layers className="h-4 w-4 text-primary" />
                                Category
                            </label>
                            <div className="flex gap-2">
                                <div className="relative flex-1">
                                    <select
                                        value={newCategory}
                                        onChange={(e) => setNewCategory(e.target.value)}
                                        className="flex h-11 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 shadow-sm appearance-none cursor-pointer"
                                    >
                                        <option value="" disabled>Select a category</option>
                                        {availableCategories.map(cat => (
                                            <option key={cat} value={cat}>{cat}</option>
                                        ))}
                                    </select>
                                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    className="h-11 w-11 shrink-0 flex items-center justify-center rounded-md border border-dashed border-primary/50 text-primary hover:bg-primary/5 hover:border-primary transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
                                    onClick={() => setIsAddCategoryOpen(true)}
                                    title="Add new category"
                                >
                                    <Plus className="h-5 w-5" />
                                </button>
                            </div>
                        </div>

                        {(currentBranch?.enableKitchen) && (
                            <div className="space-y-2">
                                <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                                    <ChefHat className="h-4 w-4 text-primary" />
                                    Kitchen Designation
                                </label>
                                <div className="relative">
                                    <select
                                        value={newKitchenId}
                                        onChange={(e) => setNewKitchenId(e.target.value)}
                                        className="flex h-11 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 shadow-sm appearance-none cursor-pointer"
                                    >
                                        <option value="">Default Kitchen</option>
                                        {branchKitchens?.map(k => (
                                            <option key={k.id} value={k.id}>{k.name}</option>
                                        ))}
                                    </select>
                                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                        <Button type="button" variant="ghost" className="h-11" onClick={() => setIsAddOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" className="h-11 min-w-[120px] shadow-lg shadow-primary/20" disabled={isAddingProduct}>
                            {isAddingProduct ? "Saving..." : (isService ? "Save Service" : "Save Product")}
                        </Button>
                    </div>
                </form>
            </Dialog>

            <Dialog
                isOpen={isEditOpen}
                onClose={() => {
                    setIsEditOpen(false);
                    setEditingProduct(null);
                }}
                title={isService ? "Edit Service" : "Edit Product"}
            >
                <form onSubmit={handleEditProduct} className="space-y-5">
                    <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                            <Tag className="h-4 w-4 text-primary" />
                            Product Name
                        </label>
                        <Input
                            value={newName}
                            onChange={(e) => setNewName(e.target.value)}
                            placeholder="e.g. Hazelnut Latte"
                            className="h-11 shadow-sm border-slate-200 focus:border-primary focus:ring-primary"
                            autoFocus
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-5">
                        <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                                <IndianRupee className="h-4 w-4 text-primary" />
                                Price
                            </label>
                            <Input
                                type="number"
                                step="0.01"
                                value={newPrice}
                                onChange={(e) => setNewPrice(e.target.value)}
                                placeholder="0.00"
                                className="h-11 shadow-sm border-slate-200 focus:border-primary focus:ring-primary"
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                                <Tag className="h-4 w-4 text-primary" />
                                GST (%)
                            </label>
                            <Input
                                type="number"
                                step="0.5"
                                value={newGst}
                                onChange={(e) => setNewGst(e.target.value)}
                                placeholder="0"
                                className="h-11 shadow-sm border-slate-200 focus:border-primary focus:ring-primary"
                            />
                        </div>

                        {/* Track Stock Toggle */}
                        <div className="flex items-center justify-between bg-slate-50 p-3 rounded-lg border border-slate-100">
                            <div>
                                <label className="text-sm font-semibold text-slate-700 block">
                                    Track Stock
                                </label>
                                <p className="text-xs text-slate-500">
                                    Enable to manage inventory quantity for this item.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setTrackStock(!trackStock)}
                                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${trackStock ? 'bg-primary' : 'bg-slate-200'}`}
                            >
                                <span
                                    aria-hidden="true"
                                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${trackStock ? 'translate-x-5' : 'translate-x-0'}`}
                                />
                            </button>
                        </div>

                        {trackStock && (
                            <div className="space-y-2">
                                <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                                    <Package className="h-4 w-4 text-primary" />
                                    Stock
                                </label>
                                <Input
                                    type="number"
                                    value={newStock}
                                    onChange={(e) => setNewStock(e.target.value)}
                                    placeholder="10"
                                    className="h-11 shadow-sm border-slate-200 focus:border-primary focus:ring-primary"
                                />
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                                <Layers className="h-4 w-4 text-primary" />
                                Category
                            </label>
                            <div className="flex gap-2">
                                <div className="relative flex-1">
                                    <select
                                        value={newCategory}
                                        onChange={(e) => setNewCategory(e.target.value)}
                                        className="flex h-11 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 shadow-sm appearance-none cursor-pointer"
                                    >
                                        <option value="" disabled>Select a category</option>
                                        {availableCategories.map(cat => (
                                            <option key={cat} value={cat}>{cat}</option>
                                        ))}
                                    </select>
                                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    className="h-11 w-11 shrink-0 flex items-center justify-center rounded-md border border-dashed border-primary/50 text-primary hover:bg-primary/5 hover:border-primary transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
                                    onClick={() => setIsAddCategoryOpen(true)}
                                    title="Add new category"
                                >
                                    <Plus className="h-5 w-5" />
                                </button>
                            </div>
                        </div>

                        {(currentBranch?.enableKitchen) && (
                            <div className="space-y-2">
                                <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                                    <ChefHat className="h-4 w-4 text-primary" />
                                    Kitchen Designation
                                </label>
                                <div className="relative">
                                    <select
                                        value={newKitchenId}
                                        onChange={(e) => setNewKitchenId(e.target.value)}
                                        className="flex h-11 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 shadow-sm appearance-none cursor-pointer"
                                    >
                                        <option value="">Default Kitchen</option>
                                        {branchKitchens?.map(k => (
                                            <option key={k.id} value={k.id}>{k.name}</option>
                                        ))}
                                    </select>
                                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                        <Button type="button" variant="ghost" className="h-11" onClick={() => {
                            setIsEditOpen(false);
                            setEditingProduct(null);
                        }}>
                            Cancel
                        </Button>
                        <Button type="submit" className="h-11 min-w-[120px] shadow-lg shadow-primary/20" disabled={isUpdatingProduct}>
                            {isUpdatingProduct ? "Updating..." : "Update Product"}
                        </Button>
                    </div>
                </form>
            </Dialog>
            <Dialog
                isOpen={isManageCategoriesOpen}
                onClose={() => setIsManageCategoriesOpen(false)}
                title="Manage Categories"
            >
                <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                    <p className="text-sm text-slate-500 mb-4">
                        Deleting a category will not delete the products within it, but they will no longer appear under this category filter.
                    </p>
                    {dbCategories?.map((cat) => (
                        <div key={cat.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100">
                            <span className="font-medium text-sm text-slate-700">{cat.name}</span>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="text-red-400 hover:text-red-600 hover:bg-red-50 h-8 w-8"
                                onClick={() => handleDeleteCategory(cat.id)}
                                title="Delete category"
                            >
                                <Trash2 className="h-4 w-4" />
                            </Button>
                        </div>
                    ))}
                    {(!dbCategories || dbCategories.length === 0) && (
                        <p className="text-center text-slate-500 py-4">No categories found.</p>
                    )}
                </div>
                <div className="flex justify-end pt-4">
                    <Button onClick={() => setIsManageCategoriesOpen(false)}>Done</Button>
                </div>
            </Dialog>
            <Dialog
                isOpen={isAddCategoryOpen}
                onClose={() => setIsAddCategoryOpen(false)}
                title="Add New Category"
            >
                <form onSubmit={handleAddCategory} className="space-y-4">
                    <div>
                        <label className="text-sm font-medium text-slate-700">Category Name</label>
                        <Input
                            value={newCategoryName}
                            onChange={(e) => setNewCategoryName(e.target.value)}
                            placeholder="e.g. Smoothies"
                            className="mt-1"
                            autoFocus
                        />
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="ghost" onClick={() => setIsAddCategoryOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={isAddingCategory}>
                            {isAddingCategory ? "Adding..." : "Add Category"}
                        </Button>
                    </div>
                </form>
            </Dialog>
            <BulkStockEditor
                isOpen={isBulkEditorOpen}
                onClose={() => setIsBulkEditorOpen(false)}
                products={products || []}
                isSaving={isBulkSaving}
                onSave={handleBulkUpdate}
                hasMore={hasMore || false}
                loadMore={loadMore}
                isLoading={loading}
                searchTerm={searchTerm}
                onSearchChange={setSearchTerm}
            />
        </div >
    );
}
