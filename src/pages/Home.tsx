import { useState, useEffect } from "react";
import { Plus, User, Coffee, Search } from "lucide-react";
import { useActiveCustomers } from "../hooks/useFirestore";
import { useAuth } from "../contexts/AuthContext";
import { useBranch } from "../contexts/BranchContext";
import { type Customer } from "../db/firestore";
import { Button } from "../components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/Card";
import { Dialog } from "../components/ui/Dialog";
import { Input } from "../components/ui/Input";
import { useNavigate } from "react-router-dom";

import { doc, setDoc, collection, updateDoc, query, where, getDocs, limit } from "firebase/firestore";
import { db } from "../config/firebase";
import { ChefHat } from "lucide-react";

export default function Home() {
    const navigate = useNavigate();
    const { currentBranch } = useBranch();
    const branchId = currentBranch?.id ?? null;
    const activeCustomers = useActiveCustomers(branchId);
    const { userProfile } = useAuth();
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [newCustomerName, setNewCustomerName] = useState("");
    const [newCustomerMobile, setNewCustomerMobile] = useState("");
    const [isAddingCustomer, setIsAddingCustomer] = useState(false);

    // Search State
    const [searchResults, setSearchResults] = useState<Customer[]>([]);
    const [existingCustomer, setExistingCustomer] = useState<Customer | null>(null);

    useEffect(() => {
        if (userProfile) {
            // Redirect stock keepers to Products page
            // Redirect stock keepers to Products page
            if (userProfile.role === 'stockkeeper') {
                navigate('/products');
            }
            if (userProfile.role === 'kitchen') {
                navigate('/kitchen');
            }
            console.log("Home loaded for role:", userProfile.role);
        }
    }, [userProfile, currentBranch, branchId, navigate]);

    const [newCustomerType, setNewCustomerType] = useState<'customer' | 'table'>('customer');

    // Check if current business type supports tables
    const isTableMode = ['restaurant', 'service', 'cafe'].includes(currentBranch?.businessType || '');

    // Filter customers into tables and walk-ins
    const tables = activeCustomers?.filter(c => c.type === 'table') || [];
    const walkIns = activeCustomers?.filter(c => c.type !== 'table') || [];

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

    const handleAddCustomer = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!existingCustomer && !newCustomerName.trim()) return;

        setIsAddingCustomer(true);

        try {
            if (!currentBranch || !userProfile?.organizationId) {
                alert('Branch or organization information not available');
                return;
            }

            // CASE 1: RESUME EXISTING CUSTOMER
            if (existingCustomer) {
                const updates: any = {
                    isActive: true,
                    currentOrder: existingCustomer.currentOrder || [],
                    branchId: currentBranch.id,
                    lastVisit: new Date(),
                };

                if (existingCustomer.type === 'table') {
                    updates.status = 'occupied';
                }

                await updateDoc(doc(db, 'customers', existingCustomer.id!), updates);
                navigate(`/customer/${existingCustomer.id}`);
            }
            // CASE 2: NEW CUSTOMER
            else {
                const customerData: any = {
                    name: newCustomerName,
                    isActive: true,
                    createdAt: new Date(),
                    branchId: currentBranch.id,
                    salespersonId: userProfile.id,
                    organizationId: userProfile.organizationId,
                    type: newCustomerType,
                    currentOrder: []
                };

                if (newCustomerType === 'table') {
                    customerData.status = 'available';
                }

                if (newCustomerMobile.trim()) {
                    customerData.mobile = newCustomerMobile.trim();
                }

                const newDocRef = doc(collection(db, 'customers'));
                await setDoc(newDocRef, customerData);

                navigate(`/customer/${newDocRef.id}`);
            }

            setNewCustomerName("");
            setNewCustomerMobile("");
            setExistingCustomer(null);
            setIsAddOpen(false);
            setNewCustomerType('customer');
        } catch (error) {
            console.error("Failed to add/resume customer:", error);
            alert("Failed to create session. Please try again.");
        } finally {
            setIsAddingCustomer(false);
        }
    };

    const renderCustomerCard = (customer: Customer, isTable: boolean = false) => (
        <Card
            key={customer.id}
            className={`cursor-pointer group relative overflow-hidden transition-all duration-200 ${isTable
                ? customer.currentOrder && customer.currentOrder.length > 0
                    ? 'bg-amber-50 border-amber-200 shadow-md'
                    : 'bg-white border-slate-200 hover:border-primary/50'
                : 'hover:border-primary/50'
                }`}
            onClick={() => navigate(`/customer/${customer.id}`)}
        >
            <div className="absolute top-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <div className="bg-primary/10 p-1 rounded-full">
                    {isTable ? <Coffee className="h-3 w-3 text-primary" /> : <User className="h-3 w-3 text-primary" />}
                </div>
            </div>
            <CardHeader className="p-4 pb-2">
                <CardTitle className={`text-lg font-bold truncate transition-colors ${isTable && customer.currentOrder && customer.currentOrder.length > 0
                    ? 'text-amber-800'
                    : 'text-slate-800 group-hover:text-primary'
                    }`}>
                    {customer.name}
                </CardTitle>
                {customer.mobile && (userProfile?.role === 'admin' || userProfile?.role === 'salesperson') && (
                    <p className="text-xs text-slate-500 truncate">{customer.mobile}</p>
                )}
            </CardHeader>
            <CardContent className="p-4 pt-0">
                {isTable ? (
                    customer.currentOrder && customer.currentOrder.length > 0 ? (
                        <div className="flex flex-col gap-1 items-start">
                            <p className="text-xs font-medium text-amber-700 bg-amber-100 inline-block px-2 py-1 rounded-full">
                                Occupied ({customer.currentOrder.length} items)
                            </p>
                            {customer.currentOrder.some(i => i.status === 'ready') ? (
                                <p className="text-[10px] font-bold text-green-700 bg-green-100 inline-flex items-center gap-1 px-2 py-0.5 rounded-full animate-pulse">
                                    <ChefHat className="h-3 w-3" /> Ready
                                </p>
                            ) : customer.currentOrder.some(i => i.status === 'cooking') ? (
                                <p className="text-[10px] font-bold text-orange-700 bg-orange-100 inline-flex items-center gap-1 px-2 py-0.5 rounded-full">
                                    <ChefHat className="h-3 w-3" /> Cooking
                                </p>
                            ) : customer.currentOrder.some(i => i.status === 'sent') ? (
                                <p className="text-[10px] font-medium text-blue-700 bg-blue-100 inline-flex items-center gap-1 px-2 py-0.5 rounded-full">
                                    <ChefHat className="h-3 w-3" /> Sent
                                </p>
                            ) : null}
                        </div>
                    ) : (
                        <p className="text-xs font-medium text-green-700 bg-green-100 inline-block px-2 py-1 rounded-full">
                            Available
                        </p>
                    )
                ) : (
                    customer.currentOrder && customer.currentOrder.length > 0 ? (
                        <div className="flex flex-col gap-1 items-start">
                            <p className="text-xs font-medium text-slate-500 bg-slate-100 inline-block px-2 py-1 rounded-full">
                                {customer.currentOrder.reduce((acc, item) => acc + item.quantity, 0)} items
                            </p>
                            {customer.currentOrder.some(i => i.status === 'ready') ? (
                                <p className="text-[10px] font-bold text-green-700 bg-green-100 inline-flex items-center gap-1 px-2 py-0.5 rounded-full animate-pulse">
                                    <ChefHat className="h-3 w-3" /> Ready
                                </p>
                            ) : customer.currentOrder.some(i => i.status === 'cooking') ? (
                                <p className="text-[10px] font-bold text-orange-700 bg-orange-100 inline-flex items-center gap-1 px-2 py-0.5 rounded-full">
                                    <ChefHat className="h-3 w-3" /> Cooking
                                </p>
                            ) : customer.currentOrder.some(i => i.status === 'sent') ? (
                                <p className="text-[10px] font-medium text-blue-700 bg-blue-100 inline-flex items-center gap-1 px-2 py-0.5 rounded-full">
                                    <ChefHat className="h-3 w-3" /> Sent
                                </p>
                            ) : null}
                        </div>
                    ) : (
                        <p className="text-xs font-medium text-slate-400 bg-slate-100 inline-block px-2 py-1 rounded-full">
                            {customer.createdAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                    )
                )}
            </CardContent>
        </Card>
    );

    return (
        <div className="p-4 space-y-6 max-w-5xl md:max-w-7xl mx-auto pb-24">
            <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold tracking-tight text-slate-800">Active Sessions</h2>
                <Button onClick={() => setIsAddOpen(true)} size="sm" className="gap-2 shadow-lg shadow-primary/20">
                    <Plus className="h-4 w-4" />
                    New Session
                </Button>
            </div>

            {/* Loading State */}
            {activeCustomers === undefined && (
                <div className="flex justify-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
            )}

            {!currentBranch && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-700">
                    {userProfile?.role === "admin"
                        ? "Select a branch to view its active sessions."
                        : "No branch assigned. Please contact your administrator."}
                </div>
            )}

            {currentBranch && activeCustomers?.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                    <div className="bg-white/50 p-6 rounded-full mb-4 shadow-inner">
                        <Coffee className="h-12 w-12 text-slate-300" />
                    </div>
                    <h3 className="text-lg font-medium text-slate-700">No active sessions</h3>
                    <p className="text-slate-500 mt-1 max-w-[200px]">
                        Start a new session to begin tracking sales for a table or customer.
                    </p>
                </div>
            ) : currentBranch ? (
                <div className="space-y-6">
                    {isTableMode && tables.length > 0 && (
                        <div>
                            <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-3">Tables</h3>
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                                {tables.map(table => renderCustomerCard(table, true))}
                            </div>
                        </div>
                    )}

                    {walkIns.length > 0 && (
                        <div>
                            {isTableMode && tables.length > 0 && <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-3 mt-6">Walk-in / Others</h3>}
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                                {walkIns.map(customer => renderCustomerCard(customer, false))}
                            </div>
                        </div>
                    )}
                </div>
            ) : null}

            <Dialog
                isOpen={isAddOpen}
                onClose={() => {
                    setIsAddOpen(false);
                    setNewCustomerName("");
                    setExistingCustomer(null);
                    setSearchResults([]);
                }}
                title="New Session"
            >
                <div>
                    {isTableMode && (
                        <div className="flex gap-2 p-1 bg-slate-100 rounded-lg mb-4">
                            <button
                                type="button"
                                className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-all ${newCustomerType === 'customer'
                                    ? 'bg-white text-primary shadow-sm'
                                    : 'text-slate-500 hover:text-slate-700'
                                    }`}
                                onClick={() => setNewCustomerType('customer')}
                            >
                                Walk-in Customer
                            </button>
                            {userProfile?.role === 'admin' && (
                                <button
                                    type="button"
                                    className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-all ${newCustomerType === 'table'
                                        ? 'bg-white text-primary shadow-sm'
                                        : 'text-slate-500 hover:text-slate-700'
                                        }`}
                                    onClick={() => setNewCustomerType('table')}
                                >
                                    Table
                                </button>
                            )}
                        </div>
                    )}

                    <form onSubmit={handleAddCustomer} className="space-y-4">

                        {/* Customer Search / Name Input */}
                        <div className="relative">
                            <label htmlFor="name" className="text-sm font-medium leading-none text-slate-700 block mb-2">
                                {newCustomerType === 'table' ? 'Table Name / Number' : 'Customer Name'}
                            </label>

                            {existingCustomer ? (
                                <div className="flex items-center justify-between p-3 bg-primary/5 border border-primary/20 rounded-lg">
                                    <div className="flex items-center gap-3">
                                        <div className="bg-primary/10 p-2 rounded-full">
                                            <User className="h-4 w-4 text-primary" />
                                        </div>
                                        <div>
                                            <p className="font-medium text-slate-900">{existingCustomer.name}</p>
                                            {existingCustomer.mobile && <p className="text-xs text-slate-500">{existingCustomer.mobile}</p>}
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setExistingCustomer(null);
                                            setNewCustomerName("");
                                            setNewCustomerMobile("");
                                        }}
                                        className="text-xs text-slate-500 hover:text-red-500 font-medium px-2 py-1"
                                    >
                                        Change
                                    </button>
                                </div>
                            ) : (
                                <div className="relative">
                                    <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                                    <Input
                                        id="name"
                                        placeholder={newCustomerType === 'table' ? "e.g. Table 5" : "Search or enter name..."}
                                        value={newCustomerName}
                                        onChange={(e) => {
                                            setNewCustomerName(e.target.value);
                                            handleSearch(e.target.value);
                                        }}
                                        autoComplete="off"
                                        autoFocus
                                        className="pl-9"
                                    />

                                    {/* Search Results Dropdown */}
                                    {searchResults.length > 0 && !existingCustomer && (
                                        <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                                            {searchResults.map(customer => (
                                                <button
                                                    key={customer.id}
                                                    type="button"
                                                    onClick={() => {
                                                        setExistingCustomer(customer);
                                                        setNewCustomerName(customer.name); // Keep for display
                                                        setNewCustomerMobile(customer.mobile || "");
                                                        setSearchResults([]);
                                                    }}
                                                    className="w-full text-left px-4 py-3 hover:bg-slate-50 flex items-center justify-between group border-b border-slate-50 last:border-0"
                                                >
                                                    <div>
                                                        <span className="font-medium text-slate-800">{customer.name}</span>
                                                        {customer.mobile && <span className="text-xs text-slate-500 ml-2">({customer.mobile})</span>}
                                                    </div>
                                                    <span className="text-xs text-primary opacity-0 group-hover:opacity-100 font-medium">Select</span>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Mobile Number (Auto-filled or Editable) */}
                        <div>
                            <label htmlFor="mobile" className="text-sm font-medium leading-none text-slate-700 block mb-2">
                                Mobile Number (Optional)
                            </label>
                            <Input
                                id="mobile"
                                placeholder="e.g. 555-0123"
                                value={newCustomerMobile}
                                onChange={(e) => setNewCustomerMobile(e.target.value)}
                                disabled={!!existingCustomer}
                            />
                            {existingCustomer && <p className="text-[10px] text-slate-400 mt-1">Loaded from profile</p>}
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <Button type="button" variant="ghost" onClick={() => setIsAddOpen(false)} disabled={isAddingCustomer}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={isAddingCustomer}>
                                {isAddingCustomer ? "Starting..." : existingCustomer ? "Resume Session" : "Start Session"}
                            </Button>
                        </div>
                    </form>
                </div>
            </Dialog>
        </div>
    );
}
