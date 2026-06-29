import { useMemo, useState, useEffect } from "react";
import { useSales } from "../hooks/useFirestore";
import { useBranch } from "../contexts/BranchContext";
import { useAuth } from "../contexts/AuthContext";
import { Card, CardContent } from "../components/ui/Card";
import { Calendar, Package, Download, Trash2, Printer, Clock, Search } from "lucide-react";
import { firestore } from "../db/firestore";
import type { Sale } from "../db/firestore";
import { Button } from "../components/ui/Button";
import { Dialog } from "../components/ui/Dialog";
import { InvoicePrint } from "../components/features/InvoicePrint";
// import { canPrintInvoice } from "../utils/permissions";
import { useFilters } from "../contexts/FilterContext";
import { usePrinter } from "../contexts/PrinterContext";
import { useOrganization } from "../contexts/OrganizationContext";
import { ReceiptGenerator } from "../utils/ReceiptGenerator";

export default function History() {
    const { currentBranch, branches } = useBranch();
    const { currentOrganization } = useOrganization();
    const { history: filters, setHistory } = useFilters();
    const { userProfile } = useAuth();
    const { printText, deviceObject } = usePrinter();
    const isAdmin = userProfile?.role === "admin";

    // Using filters from context
    const { filter, diningFilter, tableFilter, paymentMethod, startDate, endDate, searchQuery } = filters;
    const [selectedSale, setSelectedSale] = useState<Sale | null>(null);

    // Set default date range to Today (Local Time) on mount if empty
    useEffect(() => {
        if (!startDate && !endDate && currentBranch) {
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

            setHistory({ startDate: startStr, endDate: endStr });
        }
    }, [currentBranch]); // Only run when branch loads (or on mount effectively)

    // Generic Custom Dialog State
    const [dialogOpen, setDialogOpen] = useState(false);
    const [dialogMessage, setDialogMessage] = useState("");
    const [dialogAction, setDialogAction] = useState<() => void>(() => { });
    const [dialogType, setDialogType] = useState<'info' | 'confirm'>('info');

    const showInfo = (message: string) => {
        setDialogMessage(message);
        setDialogType('info');
        setDialogOpen(true);
    };

    const showConfirm = (message: string, onConfirm: () => void) => {
        setDialogMessage(message);
        setDialogAction(() => onConfirm);
        setDialogType('confirm');
        setDialogOpen(true);
    };

    // Derived date objects for the hook
    const queryOptions = useMemo(() => {
        let start: Date | null;
        let end: Date | null;

        if (!startDate && !endDate) {
            // Default to today if no dates selected
            start = new Date();
            start.setHours(0, 0, 0, 0);

            end = new Date();
            end.setHours(23, 59, 59, 999);
        } else {
            // startDate is now "YYYY-MM-DDTHH:mm"
            start = startDate ? new Date(startDate) : null;

            // endDate is now "YYYY-MM-DDTHH:mm"
            end = endDate ? new Date(endDate) : null;
        }

        return {
            startDate: start,
            endDate: end,
            branchId: currentBranch?.id || null
        };
    }, [startDate, endDate, currentBranch]);

    // Pass filters to the hook
    const sales = useSales(queryOptions);

    // Filter sales by current branch (or all branches if null)
    const branchSales = useMemo(() => {
        return sales?.filter(sale =>
            currentBranch ? sale.branchId === currentBranch.id : true
        );
    }, [sales, currentBranch]);

    const uniqueTableNames = useMemo(() => {
        if (!branchSales) return [];
        const tables = new Set<string>();
        branchSales.forEach(sale => {
            if (sale.diningMode === 'dine-in' && sale.tableName) {
                tables.add(sale.tableName);
            }
        });
        return Array.from(tables).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
    }, [branchSales]);

    const filteredSales = useMemo(() => {
        if (!branchSales) return [];

        let result = branchSales;

        // Filter by status (but keep deleted for display)
        if (filter !== 'all') {
            result = result.filter(sale => sale.status === filter);
        }

        // Filter by dining mode
        if (diningFilter !== 'all') {
            result = result.filter(sale => {
                if (diningFilter === 'takeaway') return sale.diningMode !== 'dine-in';
                return sale.diningMode === 'dine-in';
            });
        }

        // Filter by table
        if (diningFilter === 'dine-in' && tableFilter !== 'all') {
            result = result.filter(sale => sale.tableName === tableFilter);
        }

        // Filter by Payment Method (NEW)
        if (paymentMethod && paymentMethod !== 'all') {
            result = result.filter(sale => sale.paymentMethod === paymentMethod);
        }

        // Filter by search query
        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase();
            result = result.filter(sale =>
                sale.customerName.toLowerCase().includes(query) ||
                sale.mobile?.includes(query) ||
                (sale.id && sale.id.toLowerCase().includes(query)) ||
                sale.items.some(item => item.productName.toLowerCase().includes(query))
            );
        }

        return result;
    }, [branchSales, filter, diningFilter, tableFilter, paymentMethod, searchQuery]);

    // Separate stats that exclude deleted sales
    const activeFilteredSales = useMemo(() => {
        return filteredSales.filter(sale => sale.status !== 'deleted');
    }, [filteredSales]);

    const stats = useMemo(() => {
        if (!activeFilteredSales) return { total: 0, completed: 0, voided: 0 };

        return {
            total: activeFilteredSales.length,
            completed: activeFilteredSales.filter(s => s.status === 'completed').length,
            voided: activeFilteredSales.filter(s => s.status === 'voided').length,
        };
    }, [activeFilteredSales]);

    // Calculate total amount from filtered sales
    // This now reflects filters applied (dining mode, status, etc.)
    const totalAmount = useMemo(() => {
        if (!activeFilteredSales) return 0;
        return activeFilteredSales
            .reduce((sum, sale) => sum + sale.totalAmount, 0);
    }, [activeFilteredSales]);

    const handleExportCSV = () => {
        if (!filteredSales || filteredSales.length === 0) {
            showInfo("No sales data to export");
            return;
        }

        const csvRows = [];
        csvRows.push(['Date', 'Time', 'Customer', 'Mobile', 'Items', 'Total', 'Status', 'Salesperson', 'Branch'].join(','));

        filteredSales.forEach(sale => {
            const date = sale.timestamp.toLocaleDateString();
            const time = sale.timestamp.toLocaleTimeString([], { hour12: true });
            const items = sale.items.map(i => `${i.quantity}x ${i.productName}`).join('; ');
            const mobile = sale.mobile || 'N/A';
            const status = sale.status || 'completed';
            const branchName = branches.find(b => b.id === sale.branchId)?.name || 'Unknown';

            csvRows.push([
                date,
                time,
                `"${sale.customerName}"`,
                mobile,
                `"${items}"`,
                sale.totalAmount.toFixed(2),
                status,
                `"${sale.salespersonName}"`,
                `"${branchName}"`
            ].join(','));
        });

        const csvContent = csvRows.join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const branchName = currentBranch?.name.replace(/[^a-z0-9]/gi, '-').toLowerCase() || 'all';
        a.download = `sales-history-${branchName}-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
    };

    const handleDeleteSale = (saleId: string, items: any[]) => {
        showConfirm("Are you sure you want to delete this sale? This will revert the stock quantities.", async () => {
            if (!userProfile) {
                showInfo("User profile not loaded");
                return;
            }

            try {
                await firestore.sales.delete(
                    saleId,
                    items,
                    userProfile.id,
                    userProfile.email || userProfile.displayName || "Unknown"
                );
                // The real-time listener will automatically update the list
            } catch (error) {
                console.error("Error deleting sale:", error);
                showInfo("Failed to delete sale. Please try again.");
            }
        });
    };

    return (
        <>
            <div className="p-4 space-y-6 max-w-md md:max-w-7xl mx-auto pb-24 no-print">
                <div className="flex items-center justify-between">
                    <h2 className="text-2xl font-bold tracking-tight text-slate-800">Sales History</h2>
                    {isAdmin && filteredSales.length > 0 && (
                        <Button onClick={handleExportCSV} size="sm" variant="outline" className="gap-2">
                            <Download className="h-4 w-4" />
                            Export CSV
                        </Button>
                    )}
                </div>

                {!currentBranch && !isAdmin && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-700">
                        No branch assigned yet. Contact an administrator.
                    </div>
                )}

                {currentBranch === null && isAdmin && (
                    <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 text-sm text-blue-700">
                        Viewing sales history from all branches.
                    </div>
                )}

                {/* Total Amount Card - Full Width */}
                <Card className="border-transparent bg-gradient-to-br from-primary/10 to-primary/5">
                    <CardContent className="p-4 text-center">
                        <div className="text-xs text-slate-600 mb-1">Total Sales</div>
                        <div className="text-3xl font-bold text-primary">₹{totalAmount.toFixed(2)}</div>
                        <div className="text-xs text-slate-500 mt-1">{branchSales ? branchSales.filter(s => s.status !== 'deleted').length : 0} transaction{branchSales?.filter(s => s.status !== 'deleted').length !== 1 ? 's' : ''}</div>
                    </CardContent>
                </Card>

                <div className="grid grid-cols-3 gap-3">
                    <Card className="border-transparent bg-white/60">
                        <CardContent className="p-4 text-center">
                            <div className="text-2xl font-bold text-slate-800">{stats.total}</div>
                            <div className="text-xs text-slate-500 mt-1">Total Transaction</div>
                        </CardContent>
                    </Card>
                    <Card className="border-transparent bg-white/60">
                        <CardContent className="p-4 text-center">
                            <div className="text-2xl font-bold text-green-600">{stats.completed}</div>
                            <div className="text-xs text-slate-500 mt-1">Completed</div>
                        </CardContent>
                    </Card>
                    <Card className="border-transparent bg-white/60">
                        <CardContent className="p-4 text-center">
                            <div className="text-2xl font-bold text-red-600">{stats.voided}</div>
                            <div className="text-xs text-slate-500 mt-1">Voided</div>
                        </CardContent>
                    </Card>
                </div>

                {/* Minimal Filter Bar */}
                {/* Minimal Filter Bar - Stacked Layout */}
                <div className="flex flex-col gap-3">
                    {/* Search Row */}
                    <div className="relative w-full">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Search history..."
                            value={searchQuery}
                            onChange={(e) => setHistory({ searchQuery: e.target.value })}
                            className="w-full pl-9 pr-4 py-3 bg-white border border-slate-100 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/20 text-sm transition-all"
                        />
                    </div>

                    {/* Date Filter Row */}
                    <div className="flex gap-3 items-center bg-white p-2 rounded-xl border border-slate-100 shadow-sm w-full overflow-x-auto no-scrollbar">
                        <div className="relative flex-1 min-w-[160px]">
                            <label className="absolute left-3 top-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">From</label>
                            <input
                                type="datetime-local"
                                value={startDate}
                                onChange={(e) => setHistory({ startDate: e.target.value })}
                                className="w-full px-3 pt-5 pb-2 bg-slate-50 border-none rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:bg-slate-100 transition-colors"
                            />
                        </div>
                        <span className="text-slate-300">→</span>
                        <div className="relative flex-1 min-w-[160px]">
                            <label className="absolute left-3 top-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">To</label>
                            <input
                                type="datetime-local"
                                value={endDate}
                                onChange={(e) => setHistory({ endDate: e.target.value })}
                                className="w-full px-3 pt-5 pb-2 bg-slate-50 border-none rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:bg-slate-100 transition-colors"
                            />
                        </div>
                    </div>
                </div>

                <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                    <button
                        onClick={() => setHistory({ filter: 'all' })}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${filter === 'all'
                            ? 'bg-primary text-white'
                            : 'bg-white/60 text-slate-700 hover:bg-white/80'
                            }`}
                    >
                        All
                    </button>
                    <button
                        onClick={() => setHistory({ filter: 'completed' })}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${filter === 'completed'
                            ? 'bg-primary text-white'
                            : 'bg-white/60 text-slate-700 hover:bg-white/80'
                            }`}
                    >
                        Completed
                    </button>
                    <button
                        onClick={() => setHistory({ filter: 'voided' })}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${filter === 'voided'
                            ? 'bg-primary text-white'
                            : 'bg-white/60 text-slate-700 hover:bg-white/80'
                            }`}
                    >
                        Voided
                    </button>
                </div>

                {/* Payment Method, Dining Mode & Table Filters */}
                <div className="flex flex-wrap items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
                    {/* Payment Method Filter */}
                    <div className="flex bg-slate-100/50 p-1 rounded-lg">
                        <button
                            onClick={() => setHistory({ paymentMethod: 'all' })}
                            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${!paymentMethod || paymentMethod === 'all'
                                ? 'bg-white text-primary shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                                }`}
                        >
                            All Payments
                        </button>
                        <button
                            onClick={() => setHistory({ paymentMethod: 'cash' })}
                            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${paymentMethod === 'cash'
                                ? 'bg-white text-primary shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                                }`}
                        >
                            Cash
                        </button>
                        <button
                            onClick={() => setHistory({ paymentMethod: 'account' })}
                            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${paymentMethod === 'account'
                                ? 'bg-white text-primary shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                                }`}
                        >
                            Account
                        </button>
                    </div>

                    <div className="w-px h-6 bg-slate-200 mx-1"></div>

                    {/* Dining Mode Filter - Only for Restaurants/Cafes/Service */}
                    {(currentBranch?.businessType === 'restaurant' || currentBranch?.businessType === 'cafe' || currentBranch?.businessType === 'service') && (
                        <>
                            <div className="flex bg-slate-100/50 p-1 rounded-lg">
                                <button
                                    onClick={() => {
                                        setHistory({ diningFilter: 'all', tableFilter: 'all' });
                                    }}
                                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${diningFilter === 'all'
                                        ? 'bg-white text-primary shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                >
                                    All Modes
                                </button>
                                <button
                                    onClick={() => {
                                        setHistory({ diningFilter: 'takeaway', tableFilter: 'all' });
                                    }}
                                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${diningFilter === 'takeaway'
                                        ? 'bg-white text-primary shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                >
                                    Walk-in
                                </button>
                                <button
                                    onClick={() => setHistory({ diningFilter: 'dine-in' })}
                                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${diningFilter === 'dine-in'
                                        ? 'bg-white text-primary shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                >
                                    Table
                                </button>
                            </div>

                            {diningFilter === 'dine-in' && uniqueTableNames.length > 0 && (
                                <select
                                    value={tableFilter}
                                    onChange={(e) => setHistory({ tableFilter: e.target.value })}
                                    className="h-8 pl-3 pr-8 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-primary/20"
                                >
                                    <option value="all">All Tables</option>
                                    {uniqueTableNames.map(name => (
                                        <option key={name} value={name}>{name}</option>
                                    ))}
                                </select>
                            )}
                        </>
                    )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredSales.length > 0 ? (
                        filteredSales.map((sale) => (
                            <Card
                                key={sale.id}
                                className={`transition-colors cursor-pointer ${sale.status === 'deleted'
                                    ? 'opacity-50 bg-slate-100'
                                    : 'hover:bg-slate-50'
                                    }`}
                                onClick={() => setSelectedSale(sale)}
                            >
                                <CardContent className="p-4">
                                    <div className="flex items-start justify-between mb-2">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <h3 className={`font-semibold ${sale.status === 'deleted' ? 'text-slate-400' : 'text-slate-800'
                                                    }`}>{sale.customerName}</h3>
                                                {sale.diningMode && (
                                                    <span className={`text-[10px] px-1.5 py-0.5 rounded border ${sale.diningMode === 'dine-in'
                                                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                        : 'bg-blue-50 text-blue-700 border-blue-200'
                                                        }`}>
                                                        {sale.diningMode === 'dine-in' ? (sale.tableName || 'Dine-in') : 'Walk-in'}
                                                    </span>
                                                )}
                                            </div>
                                            {sale.mobile && (userProfile?.role === 'admin' || userProfile?.role === 'salesperson') && (
                                                <p className="text-xs text-slate-500">{sale.mobile}</p>
                                            )}
                                            {sale.paymentMethod && (
                                                <span className={`inline-block mt-1 text-[9px] px-1.5 py-0.5 rounded uppercase font-bold tracking-wide ${sale.paymentMethod === 'cash'
                                                    ? 'bg-green-50 text-green-700 border border-green-100'
                                                    : 'bg-blue-50 text-blue-700 border border-blue-100'
                                                    }`}>
                                                    {sale.paymentMethod}
                                                </span>
                                            )}
                                        </div>
                                        <div className="text-right">
                                            <p className={`text-lg font-bold ${sale.status === 'deleted' ? 'text-slate-400' : 'text-primary'
                                                }`}>₹{sale.totalAmount.toFixed(2)}</p>
                                            {sale.taxAmount && sale.taxAmount > 0 ? (
                                                <p className="text-[10px] text-slate-500">
                                                    (incl. ₹{sale.taxAmount.toFixed(2)} tax)
                                                </p>
                                            ) : null}
                                            <span className={`text-xs px-2 py-1 rounded-full ${sale.status === 'completed'
                                                ? 'bg-green-100 text-green-700'
                                                : sale.status === 'deleted'
                                                    ? 'bg-slate-200 text-slate-600'
                                                    : 'bg-red-100 text-red-700'
                                                }`}>
                                                {sale.status === 'deleted' ? 'Log Deleted' : sale.status}
                                            </span>
                                            {isAdmin && sale.status !== 'deleted' && (
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-6 w-6 ml-2 text-red-400 hover:text-red-600 hover:bg-red-50"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleDeleteSale(sale.id!, sale.items);
                                                    }}
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-4 text-xs text-slate-500">
                                        <div className="flex items-center gap-1">
                                            <Calendar className="h-3 w-3" />
                                            <span>{sale.timestamp.toLocaleDateString()}</span>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <Clock className="h-3 w-3" />
                                            <span>{sale.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}</span>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <Package className="h-3 w-3" />
                                            <span>{sale.items.length} items</span>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        ))
                    ) : (
                        <div className="text-center py-12 text-slate-500 col-span-full">
                            <p>No sales history yet.</p>
                        </div>
                    )}
                </div>

                <Dialog
                    isOpen={!!selectedSale}
                    onClose={() => setSelectedSale(null)}
                    title="Sale Details"
                >
                    {selectedSale && (
                        <div className="flex flex-col gap-4">
                            {/* Scrollable Content */}
                            <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2 -mr-2">
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div>
                                        <p className="text-slate-500">Date</p>
                                        <p className="font-medium">{selectedSale.timestamp.toLocaleDateString()}</p>
                                    </div>
                                    <div>
                                        <p className="text-slate-500">Time</p>
                                        <p className="font-medium">{selectedSale.timestamp.toLocaleTimeString([], { hour12: true })}</p>
                                    </div>
                                    <div>
                                        <p className="text-slate-500">Customer</p>
                                        <p className="font-medium">{selectedSale.customerName}</p>
                                    </div>
                                    <div>
                                        <p className="text-slate-500">Salesperson</p>
                                        <p className="font-medium">{selectedSale.salespersonName}</p>
                                    </div>
                                    <div>
                                        <p className="text-slate-500">Payment</p>
                                        <p className="font-medium capitalize">{selectedSale.paymentMethod || 'Cash'}</p>
                                    </div>
                                </div>

                                <div className="border-t border-slate-100 pt-4">
                                    <h4 className="font-medium mb-2">Items</h4>
                                    <div className="space-y-2">
                                        {selectedSale.items.map((item, index) => (
                                            <div key={index} className="flex justify-between text-sm">
                                                <span>{item.quantity}x {item.productName}</span>
                                                <span className="font-medium">
                                                    {(item.price * item.quantity).toFixed(2)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="border-t border-slate-100 pt-4 space-y-2">
                                    <div className="flex justify-between text-sm text-slate-500">
                                        <span>Total Quantity</span>
                                        <span>{selectedSale.items.reduce((sum, item) => sum + item.quantity, 0)}</span>
                                    </div>
                                    {selectedSale.subtotalAmount && (
                                        <div className="flex justify-between text-sm text-slate-500">
                                            <span>Subtotal</span>
                                            <span>{selectedSale.subtotalAmount.toFixed(2)}</span>
                                        </div>
                                    )}
                                    {selectedSale.discountAmount !== undefined && selectedSale.discountAmount > 0 && (
                                        <div className="flex justify-between text-sm text-red-500">
                                            <span>Discount</span>
                                            <span>-{selectedSale.discountAmount.toFixed(2)}</span>
                                        </div>
                                    )}
                                    {selectedSale.taxAmount && selectedSale.taxAmount > 0 && (
                                        <div className="flex justify-between text-sm text-slate-500">
                                            <span>GST</span>
                                            <span>{selectedSale.taxAmount.toFixed(2)}</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between font-bold text-base pt-1 border-t border-slate-50">
                                        <span>Total</span>
                                        <span>{selectedSale.totalAmount.toFixed(2)}</span>
                                    </div>
                                </div>
                            </div>


                            {/* Fixed Footer Buttons */}
                            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 mt-auto">
                                <Button variant="outline" onClick={async () => {
                                    // Check for active Bluetooth connection directly
                                    const isBluetoothConnected = deviceObject?.gatt?.connected;

                                    if (isBluetoothConnected && selectedSale) {
                                        try {
                                            const text = ReceiptGenerator.generateText(selectedSale, {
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
                                <Button onClick={() => setSelectedSale(null)}>Close</Button>
                            </div>
                        </div>
                    )}
                </Dialog >

                {/* Generic Custom Dialog */}
                < Dialog
                    isOpen={dialogOpen}
                    onClose={() => setDialogOpen(false)
                    }
                    title="Point0 says"
                >
                    <div className="space-y-4">
                        <p className="text-slate-600">{dialogMessage}</p>
                        <div className="flex justify-end gap-2">
                            {dialogType === 'confirm' && (
                                <Button
                                    variant="ghost"
                                    onClick={() => setDialogOpen(false)}
                                >
                                    Cancel
                                </Button>
                            )}
                            <Button
                                onClick={() => {
                                    if (dialogType === 'confirm') {
                                        dialogAction();
                                    }
                                    setDialogOpen(false);
                                }}
                            >
                                {dialogType === 'confirm' ? 'Confirm' : 'OK'}
                            </Button>
                        </div>
                    </div>
                </Dialog >

            </div >

            {selectedSale && <InvoicePrint sale={selectedSale} />}
        </>
    );
}
