import { useMemo, useState } from "react";
import { useSales } from "../hooks/useFirestore";
import { useBranch } from "../contexts/BranchContext";
import { useAuth } from "../contexts/AuthContext";
import { Card, CardContent } from "../components/ui/Card";
import { Users, ArrowUpDown } from "lucide-react";
import { Dialog } from "../components/ui/Dialog";
import { Button } from "../components/ui/Button";

import { Input } from "../components/ui/Input";

interface CustomerSummary {
    id: string;
    name: string;
    mobile?: string;
    totalSpent: number;
    visitCount: number;
    lastVisit: Date;
}

import { useFilters } from "../contexts/FilterContext";

export default function Customers() {
    const { currentBranch } = useBranch();
    const { customers: filters, setCustomers } = useFilters();
    const { sortOrder, sortBy, listSortDirection, startDate, endDate } = filters;

    const { userProfile } = useAuth();
    const isAdmin = userProfile?.role === "admin";
    const [selectedCustomer, setSelectedCustomer] = useState<CustomerSummary | null>(null);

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
            start = startDate ? new Date(startDate) : null;
            if (start) start.setHours(0, 0, 0, 0);

            end = endDate ? new Date(endDate) : null;
            if (end) end.setHours(23, 59, 59, 999);
        }

        return {
            startDate: start,
            endDate: end,
            branchId: currentBranch?.id || null
        };
    }, [startDate, endDate, currentBranch]);

    const sales = useSales(queryOptions);

    const customers = useMemo(() => {
        const customerMap = new Map<string, CustomerSummary>();

        // Filter sales by current branch (or all branches if null)
        const branchSales = sales?.filter(sale =>
            currentBranch ? sale.branchId === currentBranch.id : true
        );

        branchSales?.forEach(sale => {
            if (sale.status === 'voided') return;

            const existing = customerMap.get(sale.customerName);
            if (existing) {
                existing.totalSpent += sale.totalAmount;
                existing.visitCount += 1;
                if (sale.timestamp > existing.lastVisit) {
                    existing.lastVisit = sale.timestamp;
                }
                // Update mobile if available and not set
                if (sale.mobile && !existing.mobile) {
                    existing.mobile = sale.mobile;
                }
            } else {
                customerMap.set(sale.customerName, {
                    id: sale.customerName, // Using name as ID for aggregation
                    name: sale.customerName,
                    mobile: sale.mobile,
                    totalSpent: sale.totalAmount,
                    visitCount: 1,
                    lastVisit: sale.timestamp
                });
            }
        });

        return Array.from(customerMap.values()).sort((a, b) => {
            let comparison = 0;
            switch (sortBy) {
                case 'spent':
                    comparison = a.totalSpent - b.totalSpent;
                    break;
                case 'visits':
                    comparison = a.visitCount - b.visitCount;
                    break;
                case 'name':
                    const nameA = a.name || "";
                    const nameB = b.name || "";
                    comparison = nameA.localeCompare(nameB, undefined, { sensitivity: 'base' });
                    break;
                case 'date':
                    comparison = a.lastVisit.getTime() - b.lastVisit.getTime();
                    break;
            }
            return listSortDirection === 'asc' ? comparison : -comparison;
        });
    }, [sales, currentBranch, sortBy, listSortDirection]);

    const handleSort = (criteria: 'spent' | 'visits' | 'name' | 'date') => {
        if (sortBy === criteria) {
            setCustomers({ listSortDirection: listSortDirection === 'asc' ? 'desc' : 'asc' });
        } else {
            setCustomers({
                sortBy: criteria,
                listSortDirection: 'desc' // Default to desc for new criteria
            });
        }
    };

    return (
        <div className="p-4 space-y-6 max-w-md md:max-w-7xl mx-auto pb-24">
            <h2 className="text-2xl font-bold tracking-tight text-slate-800">
                {currentBranch?.businessType === 'service' ? 'Clients' : 'Customers'}
            </h2>

            {!currentBranch && !isAdmin && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-700">
                    No branch assigned yet. Contact an administrator.
                </div>
            )}

            {currentBranch === null && isAdmin && (
                <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 text-sm text-blue-700">
                    Viewing customers from all branches.
                </div>
            )}

            {/* KPI Card */}
            <Card className="bg-gradient-to-br from-indigo-500 to-purple-600 text-white border-none shadow-lg">
                <CardContent className="p-6">
                    <div className="flex items-center gap-4">
                        <div className="h-12 w-12 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-sm">
                            <Users className="h-6 w-6 text-white" />
                        </div>
                        <div>
                            <p className="text-sm font-medium text-white/80">
                                Total {currentBranch?.businessType === 'service' ? 'Clients' : 'Customers'}
                            </p>
                            <h3 className="text-3xl font-bold">{customers.length}</h3>
                            <p className="text-xs text-white/60 mt-1">
                                {!startDate && !endDate ? "Today's visitors" : "In selected period"}
                            </p>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Date Filters */}
            <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-500 ml-1">From Date</label>
                    <Input
                        type="date"
                        value={startDate}
                        onChange={(e) => setCustomers({ startDate: e.target.value })}
                        className="bg-white"
                    />
                </div>
                <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-500 ml-1">To Date</label>
                    <Input
                        type="date"
                        value={endDate}
                        onChange={(e) => setCustomers({ endDate: e.target.value })}
                        className="bg-white"
                    />
                </div>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                <Button
                    variant={sortBy === 'spent' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => handleSort('spent')}
                    className="whitespace-nowrap h-8 text-xs"
                >
                    Spent {sortBy === 'spent' && (listSortDirection === 'asc' ? '↑' : '↓')}
                </Button>
                <Button
                    variant={sortBy === 'visits' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => handleSort('visits')}
                    className="whitespace-nowrap h-8 text-xs"
                >
                    Visits {sortBy === 'visits' && (listSortDirection === 'asc' ? '↑' : '↓')}
                </Button>
                <Button
                    variant={sortBy === 'name' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => handleSort('name')}
                    className="whitespace-nowrap h-8 text-xs"
                >
                    Name {sortBy === 'name' && (listSortDirection === 'asc' ? '↑' : '↓')}
                </Button>
                <Button
                    variant={sortBy === 'date' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => handleSort('date')}
                    className="whitespace-nowrap h-8 text-xs"
                >
                    Date {sortBy === 'date' && (listSortDirection === 'asc' ? '↑' : '↓')}
                </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {customers.length > 0 ? (
                    customers.map((customer) => (
                        <Card
                            key={customer.name}
                            className="hover:bg-slate-50 transition-colors cursor-pointer"
                            onClick={() => setSelectedCustomer(customer)}
                        >
                            <CardContent className="p-4 flex items-center justify-between">
                                <div>
                                    <div className="flex items-center gap-3">
                                        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold">
                                            {customer.name.charAt(0).toUpperCase()}
                                        </div>
                                        <div>
                                            <h3 className="font-semibold text-slate-800">{customer.name}</h3>
                                            {customer.mobile && isAdmin && (
                                                <p className="text-xs text-slate-500">{customer.mobile}</p>
                                            )}
                                            <p className="text-xs text-slate-500">
                                                Last visit: {customer.lastVisit.toLocaleDateString()} {customer.lastVisit.toLocaleTimeString([], { hour12: true })}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 text-xs text-slate-500 mt-2 ml-1">
                                        <div className="flex items-center gap-1">
                                            <Users className="h-3 w-3" />
                                            <span>{customer.visitCount} visits</span>
                                        </div>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <p className="text-xl font-bold text-primary">₹{customer.totalSpent.toFixed(2)}</p>
                                    <p className="text-[10px] text-slate-500 uppercase tracking-wide">Total Spent</p>
                                </div>
                            </CardContent>
                        </Card>
                    ))
                ) : (
                    <div className="text-center py-12 text-slate-500 col-span-full">
                        <p>No customer data yet.</p>
                    </div>
                )}
            </div>

            <Dialog
                isOpen={!!selectedCustomer}
                onClose={() => setSelectedCustomer(null)}
                title={selectedCustomer?.name || "Customer Details"}
            >
                {selectedCustomer && (
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4 text-sm mb-4">
                            <div>
                                <p className="text-slate-500">Total Spent</p>
                                <p className="font-medium text-primary">₹{selectedCustomer.totalSpent.toFixed(2)}</p>
                            </div>
                            <div>
                                <p className="text-slate-500">Visits</p>
                                <p className="font-medium">{selectedCustomer.visitCount}</p>
                            </div>
                            {selectedCustomer.mobile && isAdmin && (
                                <div>
                                    <p className="text-slate-500">Mobile</p>
                                    <p className="font-medium">{selectedCustomer.mobile}</p>
                                </div>
                            )}
                            <div>
                                <p className="text-slate-500">Last Visit</p>
                                <p className="font-medium">{selectedCustomer.lastVisit.toLocaleDateString()}</p>
                            </div>
                        </div>

                        <div className="border-t border-slate-100 pt-4">
                            <div className="flex items-center justify-between mb-3">
                                <h4 className="font-medium">Purchase History</h4>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setCustomers({ sortOrder: sortOrder === 'desc' ? 'asc' : 'desc' })}
                                    className="h-8 text-xs gap-1"
                                >
                                    <ArrowUpDown className="h-3 w-3" />
                                    {sortOrder === 'desc' ? 'Newest First' : 'Oldest First'}
                                </Button>
                            </div>
                            <div className="space-y-3 max-h-60 overflow-y-auto">
                                {sales
                                    ?.filter(s => s.customerName === selectedCustomer.name && s.status !== 'voided')
                                    .sort((a, b) => {
                                        const timeA = a.timestamp.getTime();
                                        const timeB = b.timestamp.getTime();
                                        return sortOrder === 'desc' ? timeB - timeA : timeA - timeB;
                                    })
                                    .map(sale => (
                                        <div key={sale.id} className="bg-slate-50 p-3 rounded-lg text-sm">
                                            <div className="flex justify-between mb-1">
                                                <span className="text-slate-500">{sale.timestamp.toLocaleDateString()}</span>
                                                <span className="font-medium">₹{sale.totalAmount.toFixed(2)}</span>
                                            </div>
                                            <div className="text-slate-600 text-xs">
                                                {sale.items.map(i => `${i.quantity}x ${i.productName}`).join(', ')}
                                            </div>
                                        </div>
                                    ))
                                }
                            </div>
                        </div>
                    </div>
                )}
            </Dialog>
        </div>
    );
}
