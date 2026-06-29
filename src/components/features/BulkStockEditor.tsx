import { useState } from "react";
import { Dialog } from "../ui/Dialog";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { Search } from "lucide-react";
import type { Product } from "../../db/firestore";

interface BulkStockEditorProps {
    isOpen: boolean;
    onClose: () => void;
    products: Product[];
    onSave: (updates: { productId: string; newStock: number; productName: string; currentStock: number }[]) => Promise<void>;
    isSaving: boolean;
    hasMore: boolean;
    loadMore: () => void;
    isLoading: boolean;
    searchTerm: string;
    onSearchChange: (value: string) => void;
}

export function BulkStockEditor({ isOpen, onClose, products, onSave, isSaving, hasMore, loadMore, isLoading, searchTerm, onSearchChange }: BulkStockEditorProps) {
    const [stockUpdates, setStockUpdates] = useState<Record<string, string>>({});

    // Products are already filtered by the parent (server-side)
    const filteredProducts = products;

    const handleStockChange = (productId: string, value: string) => {
        setStockUpdates(prev => ({
            ...prev,
            [productId]: value
        }));
    };

    const handleSave = () => {
        const updates = Object.entries(stockUpdates)
            .map(([productId, val]) => {
                const product = products.find(p => p.id === productId);
                if (!product) return null;
                const newStock = parseInt(val, 10);
                if (isNaN(newStock) || newStock === product.stock) return null;

                return {
                    productId,
                    newStock,
                    productName: product.name,
                    currentStock: product.stock
                };
            })
            .filter((u): u is NonNullable<typeof u> => u !== null);

        if (updates.length > 0) {
            onSave(updates);
        } else {
            onClose();
        }
    };

    return (
        <Dialog
            isOpen={isOpen}
            onClose={onClose}
            title="Bulk Stock Update"
            className="sm:max-w-4xl" // Wider dialog
        >
            <div className="space-y-4 h-[70vh] flex flex-col">
                <div className="relative">
                    <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <Input
                        placeholder="Search products..."
                        value={searchTerm}
                        onChange={(e) => onSearchChange(e.target.value)}
                        className="pl-9"
                    />
                </div>

                <div className="flex-1 overflow-y-auto border rounded-md relative">
                    <table className="w-full text-sm text-left">
                        <thead className="text-xs text-slate-500 uppercase bg-slate-50 sticky top-0 z-10 shadow-sm">
                            <tr>
                                <th className="px-4 py-3">Product Name</th>
                                <th className="px-4 py-3">Category</th>
                                <th className="px-4 py-3 text-right">Current Stock</th>
                                <th className="px-4 py-3 text-right w-32">New Stock</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {filteredProducts.map(product => {
                                const currentVal = stockUpdates[product.id!] ?? product.stock.toString();
                                const isChanged = parseInt(currentVal) !== product.stock;
                                return (
                                    <tr key={product.id} className={`hover:bg-slate-50 transition-colors ${isChanged ? 'bg-amber-50' : ''}`}>
                                        <td className="px-4 py-3 font-medium text-slate-800">{product.name}</td>
                                        <td className="px-4 py-3 text-slate-500">{product.category}</td>
                                        <td className="px-4 py-3 text-right text-slate-500">{product.stock}</td>
                                        <td className="px-4 py-2 text-right">
                                            <input
                                                type="number"
                                                className={`w-24 px-2 py-1 text-right border rounded focus:ring-2 focus:ring-primary focus:outline-none transition-all ${isChanged ? 'border-amber-300 bg-white ring-2 ring-amber-100' : 'border-slate-200'}`}
                                                value={currentVal}
                                                onChange={(e) => handleStockChange(product.id!, e.target.value)}
                                            />
                                        </td>
                                    </tr>
                                );
                            })}
                            {filteredProducts.length === 0 && (
                                <tr>
                                    <td colSpan={4} className="p-8 text-center text-slate-500">
                                        No products found
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {hasMore && (
                    <div className="p-2 border-t flex justify-center bg-slate-50">
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => loadMore()}
                            disabled={isLoading}
                            className="text-primary hover:text-primary/80 hover:bg-primary/5 w-full"
                        >
                            {isLoading ? "Loading..." : "Load More Products"}
                        </Button>
                    </div>
                )}

                <div className="flex justify-between items-center pt-2 border-t">
                    <div className="text-sm text-slate-500">
                        {Object.keys(stockUpdates).length > 0 ? (
                            <span className="text-amber-600 font-medium">{Object.keys(stockUpdates).length} updates pending</span>
                        ) : (
                            "No changes made"
                        )}
                    </div>
                    <div className="flex gap-2">
                        <Button variant="ghost" onClick={onClose}>Cancel</Button>
                        <Button
                            onClick={handleSave}
                            disabled={isSaving || Object.keys(stockUpdates).length === 0}
                        >
                            {isSaving ? "Saving..." : "Save All Changes"}
                        </Button>
                    </div>
                </div>
            </div>
        </Dialog>
    );
}
