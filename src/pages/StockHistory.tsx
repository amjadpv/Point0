import { useMemo, useEffect } from "react";
import { useStockTransactions, useBranches } from "../hooks/useFirestore";
import { useBranch } from "../contexts/BranchContext";
import { useAuth } from "../contexts/AuthContext";
import { canAccessStockHistory } from "../utils/permissions";
import { Card, CardContent } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Package, TrendingUp, TrendingDown, RefreshCw, Edit, Download } from "lucide-react";
import { useFilters } from "../contexts/FilterContext";

export default function StockHistory() {
    const { currentBranch } = useBranch();
    const { userProfile } = useAuth();
    const canAccess = canAccessStockHistory(userProfile?.role);

    const effectiveBranchId = currentBranch?.id ?? null;

    const { stock: filters, setStock } = useFilters();
    const { selectedProduct, selectedType, startDate, endDate } = filters;

    // Set default date range to Today (Local Time) on mount if empty
    useEffect(() => {
        // Only valid if startDate AND endDate are empty
        if (!startDate && !endDate) {
            const now = new Date();

            // Calculate Start of Day (Local)
            const start = new Date(now);
            start.setHours(0, 0, 0, 0);
            const startOffset = start.getTimezoneOffset() * 60000;
            const startLocal = new Date(start.getTime() - startOffset);
            const startStr = startLocal.toISOString().slice(0, 16);

            // Calculate End of Day (Local)
            const end = new Date(now);
            end.setHours(23, 59, 59, 999);
            const endOffset = end.getTimezoneOffset() * 60000;
            const endLocal = new Date(end.getTime() - endOffset);
            const endStr = endLocal.toISOString().slice(0, 16);

            setStock({ startDate: startStr, endDate: endStr });
        }
    }, []); // Run once on mount

    // Convert string dates to Date objects for the hook
    const dateOptions = useMemo(() => {
        const options: { startDate?: Date; endDate?: Date } = {};
        if (startDate) {
            options.startDate = new Date(startDate);
        }

        if (endDate) {
            options.endDate = new Date(endDate);
        }

        // Optional: If you want to force specific default behavior in the HOOK when params are missing,
        // you can do it here. But useEffect above sets the state, so this might just be a fallback
        // until state updates.
        if (!startDate && !endDate && !selectedProduct && !selectedType) {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            options.startDate = today;
        }

        return options;
    }, [startDate, endDate, selectedProduct, selectedType]);

    const { transactions, error } = useStockTransactions(effectiveBranchId, dateOptions);
    const branches = useBranches(); // For export branch names mapping

    // Filter transactions
    const filteredTransactions = useMemo(() => {
        if (!transactions) return [];

        let result = transactions;

        // Date filtering
        if (startDate || endDate) {
            if (startDate) {
                const start = new Date(startDate);
                result = result.filter(t => t.timestamp >= start);
            }
            if (endDate) {
                const end = new Date(endDate);
                result = result.filter(t => t.timestamp <= end);
            }
        }

        // Removed the "else if (!selectedProduct...)" block because the useEffect 
        // ensures we have dates, or we fallback to "all time" if user explicitly clears them.
        // If you want "today" as fallback when CLEARED, you can keep logic here, 
        // but typically explicit clear means "show all". The useEffect only handles INITIAL load.

        if (selectedProduct) {
            result = result.filter(t => t.productName === selectedProduct);
        }

        if (selectedType) {
            result = result.filter(t => t.transactionType === selectedType);
        }

        return result;
    }, [transactions, selectedProduct, selectedType, startDate, endDate]);

    // Calculate KPI Stats based on filtered transactions
    const stats = useMemo(() => {
        const rawStats = filteredTransactions.reduce((acc, t) => {
            const qty = Math.abs(t.quantityChange);
            if (t.transactionType === 'sold') {
                acc.sold += qty;
            } else if (t.transactionType === 'added') {
                acc.added += qty;
            } else if (t.transactionType === 'reverted') {
                acc.reverted += qty;
            } else if (t.transactionType === 'updated') {
                acc.updated += qty;
            }
            return acc;
        }, { sold: 0, added: 0, reverted: 0, updated: 0 });

        // Calculate Net Sold: Sold - Reverted
        return {
            ...rawStats,
            sold: Math.max(0, rawStats.sold - rawStats.reverted)
        };
    }, [filteredTransactions]);

    // Get unique products from transactions
    const transactionProducts = useMemo(() => {
        if (!transactions) return [];
        const productSet = new Set<string>();
        // Collect unique product names
        transactions.forEach(t => {
            if (t.productName) {
                productSet.add(t.productName);
            }
        });
        // Return sorted list of names
        return Array.from(productSet).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
    }, [transactions]);

    // Get transaction type badge color
    const getTypeBadge = (type: string) => {
        switch (type) {
            case 'added':
                return 'bg-green-100 text-green-700';
            case 'sold':
                return 'bg-red-100 text-red-700';
            case 'reverted':
                return 'bg-blue-100 text-blue-700';
            case 'updated':
                return 'bg-yellow-100 text-yellow-700';
            default:
                return 'bg-slate-100 text-slate-700';
        }
    };

    // Get transaction icon
    const getTypeIcon = (type: string) => {
        switch (type) {
            case 'added':
                return <TrendingUp className="h-4 w-4" />;
            case 'sold':
                return <TrendingDown className="h-4 w-4" />;
            case 'reverted':
                return <RefreshCw className="h-4 w-4" />;
            case 'updated':
                return <Edit className="h-4 w-4" />;
            default:
                return <Package className="h-4 w-4" />;
        }
    };

    const handleExportCSV = () => {
        if (!filteredTransactions || filteredTransactions.length === 0) {
            alert("No data to export");
            return;
        }

        // Create a map of branch IDs to branch names
        const branchMap = new Map<string, string>();
        branches?.forEach(branch => {
            branchMap.set(branch.id!, branch.name);
        });

        const csvRows = [];
        csvRows.push(['Date', 'Time', 'Product', 'Type', 'Change', 'Previous Stock', 'New Stock', 'User', 'Branch', 'Notes'].join(','));

        filteredTransactions.forEach(t => {
            const date = t.timestamp.toLocaleDateString();
            const time = t.timestamp.toLocaleTimeString([], { hour12: true });
            const branchName = branchMap.get(t.branchId) || t.branchId; // Fall back to ID if name not found
            const row = [
                date,
                time,
                `"${t.productName.replace(/"/g, '""')}"`,
                t.transactionType,
                t.quantityChange,
                t.previousStock,
                t.newStock,
                t.userName,
                `"${branchName.replace(/"/g, '""')}"`,
                `"${(t.notes || '').replace(/"/g, '""')}"`
            ];
            csvRows.push(row.join(','));
        });

        const csvContent = "data:text/csv;charset=utf-8," + csvRows.join('\n');
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        const fileName = `stock-history-${new Date().toISOString().split('T')[0]}.csv`;
        link.setAttribute("download", fileName);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    if (!canAccess) {
        return (
            <div className="p-8 text-center text-slate-500">
                <Package className="h-12 w-12 mx-auto mb-4 text-slate-300" />
                <p>Access denied. This page is only available to administrators and stock keepers.</p>
            </div>
        );
    }

    return (
        <div className="p-4 space-y-6 pb-24 max-w-md md:max-w-7xl mx-auto">
            <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold tracking-tight text-slate-800">Stock History</h2>
                {filteredTransactions.length > 0 && (
                    <Button onClick={handleExportCSV} size="sm" variant="outline" className="gap-2">
                        <Download className="h-4 w-4" />
                        Export
                    </Button>
                )}
            </div>

            {!currentBranch && (
                <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 text-sm text-blue-700">
                    Viewing stock transactions from all branches.
                </div>
            )}

            {/* Error Display */}
            {error && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 mb-4">
                    <p className="font-semibold mb-1">Error loading stock history</p>
                    <p>{error.message}</p>
                    {error.message.includes("index") && (
                        <p className="mt-2 text-xs">
                            This query requires a Firestore index. Please check the browser console for a link to create it.
                        </p>
                    )}
                </div>
            )}

            {/* KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-4">
                <Card className="bg-red-50/50 border-red-100 shadow-sm select-none">
                    <CardContent className="p-3 sm:p-4">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] sm:text-xs font-bold text-red-600 uppercase tracking-wider whitespace-nowrap">Sold</span>
                            <div className="p-1 rounded-full bg-white/60 text-red-600 hidden sm:block">
                                <TrendingDown className="h-3 w-3" />
                            </div>
                        </div>
                        <div className="text-xl sm:text-2xl font-black text-slate-800 tracking-tight">{stats.sold}</div>
                        <p className="text-[10px] text-slate-400 font-medium">Products</p>
                    </CardContent>
                </Card>

                <Card className="bg-emerald-50/50 border-emerald-100 shadow-sm select-none">
                    <CardContent className="p-3 sm:p-4">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] sm:text-xs font-bold text-emerald-600 uppercase tracking-wider whitespace-nowrap">New Items</span>
                            <div className="p-1 rounded-full bg-white/60 text-emerald-600 hidden sm:block">
                                <TrendingUp className="h-3 w-3" />
                            </div>
                        </div>
                        <div className="text-xl sm:text-2xl font-black text-slate-800 tracking-tight">{stats.added}</div>
                        <p className="text-[10px] text-slate-400 font-medium">Products</p>
                    </CardContent>
                </Card>

                <Card className="bg-blue-50/50 border-blue-100 shadow-sm select-none">
                    <CardContent className="p-3 sm:p-4">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] sm:text-xs font-bold text-blue-600 uppercase tracking-wider whitespace-nowrap">Reverted</span>
                            <div className="p-1 rounded-full bg-white/60 text-blue-600 hidden sm:block">
                                <RefreshCw className="h-3 w-3" />
                            </div>
                        </div>
                        <div className="text-xl sm:text-2xl font-black text-slate-800 tracking-tight">{stats.reverted}</div>
                        <p className="text-[10px] text-slate-400 font-medium">Products</p>
                    </CardContent>
                </Card>

                <Card className="bg-yellow-50/50 border-yellow-100 shadow-sm select-none">
                    <CardContent className="p-3 sm:p-4">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] sm:text-xs font-bold text-yellow-600 uppercase tracking-wider whitespace-nowrap">Restocked</span>
                            <div className="p-1 rounded-full bg-white/60 text-yellow-600 hidden sm:block">
                                <Edit className="h-3 w-3" />
                            </div>
                        </div>
                        <div className="text-xl sm:text-2xl font-black text-slate-800 tracking-tight">{stats.updated}</div>
                        <p className="text-[10px] text-slate-400 font-medium">Products</p>
                    </CardContent>
                </Card>
            </div>

            {/* Filters */}
            <div className="space-y-3">
                {/* Date Filter Row */}
                <div className="flex gap-3 items-center bg-white p-2 rounded-xl border border-slate-100 shadow-sm w-full overflow-x-auto no-scrollbar">
                    <div className="relative flex-1 min-w-[160px]">
                        <label className="absolute left-3 top-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">From</label>
                        <input
                            type="datetime-local"
                            value={startDate || ""}
                            onChange={(e) => setStock({ startDate: e.target.value })}
                            className="w-full px-3 pt-5 pb-2 bg-slate-50 border-none rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:bg-slate-100 transition-colors"
                        />
                    </div>
                    <span className="text-slate-300">→</span>
                    <div className="relative flex-1 min-w-[160px]">
                        <label className="absolute left-3 top-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">To</label>
                        <input
                            type="datetime-local"
                            value={endDate || ""}
                            onChange={(e) => setStock({ endDate: e.target.value })}
                            className="w-full px-3 pt-5 pb-2 bg-slate-50 border-none rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:bg-slate-100 transition-colors"
                        />
                    </div>
                </div>

                {/* Product Filter */}
                <div>
                    <label className="text-sm font-medium text-slate-700 mb-2 block">Filter by Product</label>
                    <select
                        value={selectedProduct || ""}
                        onChange={(e) => setStock({ selectedProduct: e.target.value || null })}
                        className="w-full h-10 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                        <option value="">All Products</option>
                        {transactionProducts.map(name => (
                            <option key={name} value={name}>{name}</option>
                        ))}
                    </select>
                </div>

                {/* Transaction Type Filter */}
                <div>
                    <label className="text-sm font-medium text-slate-700 mb-2 block">Filter by Type</label>
                    <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                        <Button
                            variant={selectedType === null ? "default" : "outline"}
                            size="sm"
                            onClick={() => setStock({ selectedType: null })}
                            className="whitespace-nowrap"
                        >
                            All
                        </Button>
                        <Button
                            variant={selectedType === 'added' ? "default" : "outline"}
                            size="sm"
                            onClick={() => setStock({ selectedType: 'added' })}
                            className="whitespace-nowrap"
                        >
                            Added
                        </Button>
                        <Button
                            variant={selectedType === 'sold' ? "default" : "outline"}
                            size="sm"
                            onClick={() => setStock({ selectedType: 'sold' })}
                            className="whitespace-nowrap"
                        >
                            Sold
                        </Button>
                        <Button
                            variant={selectedType === 'reverted' ? "default" : "outline"}
                            size="sm"
                            onClick={() => setStock({ selectedType: 'reverted' })}
                            className="whitespace-nowrap"
                        >
                            Reverted
                        </Button>
                        <Button
                            variant={selectedType === 'updated' ? "default" : "outline"}
                            size="sm"
                            onClick={() => setStock({ selectedType: 'updated' })}
                            className="whitespace-nowrap"
                        >
                            Restocked
                        </Button>
                    </div>
                </div>
            </div>

            {/* Transactions List */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredTransactions.length > 0 ? (
                    filteredTransactions.map((transaction) => (
                        <Card key={transaction.id} className="border-transparent bg-white/60">
                            <CardContent className="p-4">
                                <div className="flex items-start justify-between mb-2">
                                    <div className="flex items-start gap-3">
                                        <div className={`p-2 rounded-lg ${getTypeBadge(transaction.transactionType)}`}>
                                            {getTypeIcon(transaction.transactionType)}
                                        </div>
                                        <div>
                                            <h3 className="font-semibold text-slate-800">{transaction.productName}</h3>
                                            <p className="text-xs text-slate-500">
                                                {transaction.timestamp.toLocaleDateString()} {transaction.timestamp.toLocaleTimeString([], { hour12: true })}
                                            </p>
                                        </div>
                                    </div>
                                    <span className={`text-[10px] sm:text-xs px-2 py-1 rounded-full font-medium ${getTypeBadge(transaction.transactionType)}`}>
                                        {transaction.transactionType === 'added' ? 'new items' :
                                            transaction.transactionType === 'updated' ? 'restocked' :
                                                transaction.transactionType}
                                    </span>
                                </div>

                                <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100">
                                    <div className="flex items-center gap-4 text-sm">
                                        <div>
                                            <p className="text-xs text-slate-500">Change</p>
                                            <p className={`font-semibold ${transaction.quantityChange > 0 ? 'text-green-600' : 'text-red-600'}`}>
                                                {transaction.quantityChange > 0 ? '+' : ''}{transaction.quantityChange}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-slate-500">Stock</p>
                                            <p className="font-semibold text-slate-700">
                                                {transaction.previousStock} → {transaction.newStock}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-xs text-slate-500">By</p>
                                        <p className="text-sm font-medium text-slate-700">{transaction.userName}</p>
                                    </div>
                                </div>

                                {transaction.notes && (
                                    <p className="mt-2 text-xs text-slate-600 italic">{transaction.notes}</p>
                                )}
                            </CardContent>
                        </Card>
                    ))
                ) : (
                    <div className="text-center py-12 col-span-full">
                        <Package className="h-12 w-12 mx-auto mb-4 text-slate-300" />
                        <p className="text-slate-500">No stock transactions found</p>
                        <p className="text-sm text-slate-400 mt-1">
                            {selectedProduct || selectedType ? "Try adjusting your filters" : "Transactions will appear here"}
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
