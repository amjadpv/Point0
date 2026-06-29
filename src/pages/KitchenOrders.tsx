import { useState, useEffect } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useBranch } from "../contexts/BranchContext";
import { firestore, type KitchenOrder } from "../db/firestore";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Clock, CheckCircle, ChefHat, LayoutGrid } from "lucide-react";
import { useKitchens } from "../hooks/useFirestore";
// import { useNavigate } from "react-router-dom";
import { useRef } from "react";

export default function KitchenOrders() {
    const { userProfile } = useAuth();
    const { currentBranch } = useBranch();
    // const navigate = useNavigate(); // Not currently used

    const [orders, setOrders] = useState<KitchenOrder[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedKitchenId, setSelectedKitchenId] = useState<string | 'all'>(
        (userProfile?.role === 'kitchen' && userProfile.kitchenId) ? userProfile.kitchenId : 'all'
    );
    const { kitchens } = useKitchens(currentBranch?.id ?? null);
    const prevOrdersRef = useRef<Map<string, string>>(new Map());

    // Lock kitchen staff to their assigned kitchen station if set
    useEffect(() => {
        if (userProfile?.role === 'kitchen' && userProfile.kitchenId) {
            setSelectedKitchenId(userProfile.kitchenId);
        }
    }, [userProfile]);

    const playNotificationSound = () => {
        try {
            const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
            if (!AudioContext) return;

            const ctx = new AudioContext();

            const playOscillator = (freq: number, gainValue: number, type: OscillatorType = 'sine', duration: number = 3.0) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();

                osc.connect(gain);
                gain.connect(ctx.destination);

                osc.type = type;
                osc.frequency.setValueAtTime(freq, ctx.currentTime);

                // Instant attack
                gain.gain.setValueAtTime(0, ctx.currentTime);
                gain.gain.linearRampToValueAtTime(gainValue, ctx.currentTime + 0.02);

                // Long exponential decay
                gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

                osc.start(ctx.currentTime);
                osc.stop(ctx.currentTime + duration);
            };

            // Electronic Gong / Deep Chime
            const fund = 523.25; // C5
            playOscillator(fund, 0.2, 'sine', 3.0);
            playOscillator(fund * 0.5, 0.15, 'sine', 3.0); // Low octave
            playOscillator(fund * 1.5, 0.1, 'sine', 2.5);  // Perfect fifth
            playOscillator(fund * 3.5, 0.05, 'triangle', 1.0); // Metallic attack
        } catch (e) {
            console.error("Audio play failed", e);
        }
    };

    const playAlertSound = () => {
        try {
            const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
            if (!AudioContext) return;

            const ctx = new AudioContext();

            const playBeep = (freq: number, startTime: number, duration: number) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();

                osc.connect(gain);
                gain.connect(ctx.destination);

                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(freq, ctx.currentTime + startTime);

                gain.gain.setValueAtTime(0, ctx.currentTime + startTime);
                gain.gain.linearRampToValueAtTime(0.15, ctx.currentTime + startTime + 0.01);
                gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startTime + duration);

                osc.start(ctx.currentTime + startTime);
                osc.stop(ctx.currentTime + startTime + duration);
            };

            // Double alarm warning beep
            playBeep(880, 0, 0.25);
            playBeep(880, 0.3, 0.25);
        } catch (e) {
            console.error("Audio play failed", e);
        }
    };

    useEffect(() => {
        if (!userProfile?.organizationId || !currentBranch?.id) return;

        const unsubscribe = firestore.kitchenOrders.subscribe(
            currentBranch.id,
            userProfile.organizationId,
            (data) => {
                let shouldPlayNewSound = false;
                let shouldPlayAlertSound = false;

                // Check for new orders
                const newOrders = data.filter(o => !prevOrdersRef.current.has(o.id));

                if (newOrders.length > 0) {
                    shouldPlayNewSound = true;
                }

                // Check for cancellations or item removals
                for (const order of data) {
                    const prevDataStr = prevOrdersRef.current.get(order.id);
                    if (prevDataStr) {
                        try {
                            const prev = JSON.parse(prevDataStr);
                            
                            // 1. Check for cancellation
                            if (prev.status !== 'cancelled' && order.status === 'cancelled') {
                                shouldPlayAlertSound = true;
                            }
                            
                            // 2. Check for deleted items
                            const currentActiveItems = order.items.filter((i: any) => i.status !== 'cancelled').length;
                            if (currentActiveItems < prev.activeItemsCount) {
                                shouldPlayAlertSound = true;
                            }
                        } catch (e) {
                            console.error("Error parsing prev order data", e);
                        }
                    }
                }

                if (shouldPlayNewSound) {
                    playNotificationSound();
                } else if (shouldPlayAlertSound) {
                    playAlertSound();
                }

                // Update ref with status and active items count
                const newStatusMap = new Map();
                data.forEach(o => {
                    newStatusMap.set(o.id, JSON.stringify({
                        status: o.status,
                        activeItemsCount: o.items.filter((i: any) => i.status !== 'cancelled').length
                    }));
                });
                prevOrdersRef.current = newStatusMap;

                setOrders(data);
                setLoading(false);
            }
        );

        return () => unsubscribe();
    }, [userProfile?.organizationId, currentBranch?.id]);

    const handleUpdateStatus = async (orderId: string, newStatus: 'cooking' | 'ready' | 'served' | 'cancelled') => {
        try {
            // 1. Update Kitchen Order status
            await firestore.kitchenOrders.update(orderId, { status: newStatus });

            // 2. Sync status back to Customer document
            const order = orders.find(o => o.id === orderId);
            if (order && order.customerId) {
                const customer = await firestore.customers.get(order.customerId);
                if (customer && customer.currentOrder) {
                    const updatedCustomerOrder = customer.currentOrder.map(item => {
                        if (item.kitchenOrderId === orderId) {
                            return { ...item, status: newStatus };
                        }
                        return item;
                    });

                    // If served, maybe we don't remove them yet, just mark served. 
                    // Or if 'served', we could remove them from the kitchen list but keep in customer order as served.
                    // The customer order update handles the display on table view.

                    // Cast 'newStatus' to match OrderItem status type if needed, though they overlap.
                    await firestore.customers.update(order.customerId, { currentOrder: updatedCustomerOrder as any });
                }
            }
        } catch (error) {
            console.error("Failed to update status:", error);
        }
    };

    // Logout removed from header


    // Calculate elapsed time helper
    const getElapsedMinutes = (date: Date) => {
        const diff = new Date().getTime() - date.getTime();
        return Math.floor(diff / 60000);
    };

    // Force re-render every minute to update timers
    const [, setTick] = useState(0);
    useEffect(() => {
        const timer = setInterval(() => setTick(t => t + 1), 60000);
        return () => clearInterval(timer);
    }, []);

    if (loading) return <div className="p-8 text-center text-slate-500">Loading kitchen orders...</div>;

    if (!currentBranch) return <div className="p-8 text-center text-slate-500">No branch selected.</div>;

    return (
        <div className="min-h-screen bg-slate-100 flex flex-col">
            {/* Header */}
            <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between shadow-sm sticky top-0 z-10">
                <div className="flex items-center gap-3">
                    <div className="bg-amber-100 p-2 rounded-full">
                        <ChefHat className="h-6 w-6 text-amber-600" />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold text-slate-800">Kitchen Display</h1>
                        <p className="text-xs text-slate-500 flex items-center gap-1.5">
                            {currentBranch.name}
                            {userProfile?.role === 'kitchen' && userProfile.kitchenId && kitchens && (
                                <>
                                    <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                                    <span className="font-semibold text-amber-600">
                                        {kitchens.find(k => k.id === userProfile.kitchenId)?.name || 'Assigned Station'}
                                    </span>
                                </>
                            )}
                        </p>
                    </div>
                </div>
                {/* Right side removed as per request */}
                <div className="flex items-center gap-4"></div>
            </div>

            {/* Kitchen Tabs */}
            {(currentBranch?.enableKitchen && kitchens && kitchens.length > 0 && !(userProfile?.role === 'kitchen' && userProfile.kitchenId)) && (
                <div className="bg-white border-b border-slate-200 px-4 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar sticky top-[65px] z-10">
                    <Button
                        variant={selectedKitchenId === 'all' ? 'default' : 'ghost'}
                        size="sm"
                        onClick={() => setSelectedKitchenId('all')}
                        className="rounded-full flex items-center gap-2"
                    >
                        <LayoutGrid className="h-4 w-4" />
                        All Orders
                    </Button>
                    {kitchens.map(kitchen => (
                        <Button
                            key={kitchen.id}
                            variant={selectedKitchenId === kitchen.id ? 'default' : 'ghost'}
                            size="sm"
                            onClick={() => setSelectedKitchenId(kitchen.id)}
                            className="rounded-full flex items-center gap-2 whitespace-nowrap"
                        >
                            <ChefHat className="h-4 w-4" />
                            {kitchen.name}
                        </Button>
                    ))}
                    <Button
                        variant={selectedKitchenId === 'default' ? 'default' : 'ghost'}
                        size="sm"
                        onClick={() => setSelectedKitchenId('default')}
                        className="rounded-full flex items-center gap-2 whitespace-nowrap"
                    >
                        Unassigned
                    </Button>
                </div>
            )}

            {/* Orders Grid */}
            <div className="flex-1 p-4 overflow-y-auto">
                {orders.filter(o =>
                    selectedKitchenId === 'all' ||
                    (selectedKitchenId === 'default' && !o.kitchenId) ||
                    (o.kitchenId === selectedKitchenId)
                ).length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-400">
                        <ChefHat className="h-16 w-16 mb-4 opacity-20" />
                        <p className="text-lg font-medium">No orders yet</p>
                        <p className="text-sm">New orders will appear here automatically</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {orders
                            .filter(o =>
                                selectedKitchenId === 'all' ||
                                (selectedKitchenId === 'default' && !o.kitchenId) ||
                                (o.kitchenId === selectedKitchenId)
                            )
                            .map((order) => {
                                const elapsed = getElapsedMinutes(order.createdAt);
                                const isLate = elapsed > 15; // Highlight if more than 15 mins

                                return (
                                    <Card key={order.id} className={`border-l-4 shadow-sm ${order.status === 'new' ? 'border-l-blue-500' :
                                        order.status === 'cooking' ? 'border-l-amber-500' :
                                            order.status === 'cancelled' ? 'border-l-red-500' :
                                                'border-l-green-500'
                                        }`}>
                                        <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                                            <div>
                                                <CardTitle className="text-lg font-bold">
                                                    {order.tableNumber || "Order #" + order.id.slice(-4)}
                                                </CardTitle>
                                                <span className={`text-xs px-2 py-0.5 rounded-full uppercase font-bold tracking-wide ${order.status === 'new' ? 'bg-blue-100 text-blue-700' :
                                                    order.status === 'cooking' ? 'bg-amber-100 text-amber-700' :
                                                        order.status === 'cancelled' ? 'bg-red-100 text-red-700' :
                                                            'bg-green-100 text-green-700'
                                                    }`}>
                                                    {order.status}
                                                </span>
                                            </div>
                                            <div className={`flex items-center gap-1 text-xs font-medium ${isLate ? 'text-red-600' : 'text-slate-500'}`}>
                                                <Clock className="h-3 w-3" />
                                                {elapsed}m
                                            </div>
                                        </CardHeader>
                                        <CardContent className="pt-2">
                                            {/* Items List */}
                                            <div className="space-y-2 mb-4">
                                                {order.items.map((item, idx) => {
                                                    const isItemCancelled = item.status === 'cancelled' || order.status === 'cancelled';
                                                    return (
                                                        <div key={idx} className={`flex flex-col text-sm border-b border-slate-100 pb-1 last:border-0 ${isItemCancelled ? 'opacity-60 bg-red-50/30 p-1.5 rounded border border-dashed border-red-200' : ''}`}>
                                                            <div className="flex justify-between items-start gap-2">
                                                                <span className={`font-medium ${isItemCancelled ? 'line-through text-red-500 font-semibold' : 'text-slate-700'}`}>
                                                                    {item.quantity}x {item.productName}
                                                                </span>
                                                                {isItemCancelled && (
                                                                    <span className="text-[9px] bg-red-100 text-red-700 font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider shrink-0">
                                                                        Cancelled
                                                                    </span>
                                                                )}
                                                            </div>
                                                            {item.note && !isItemCancelled && (
                                                                <span className="text-xs text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded mt-0.5 self-start font-medium leading-tight">
                                                                    {item.note}
                                                                </span>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                                {order.note && (
                                                    <div className="bg-yellow-50 p-2 rounded text-xs text-yellow-800 italic border border-yellow-100 mt-2">
                                                        Note: {order.note}
                                                    </div>
                                                )}
                                            </div>

                                            {/* Actions */}
                                            <div className="flex gap-2 mt-auto pt-2 border-t border-slate-100">
                                                {order.status === 'new' && (
                                                    <Button
                                                        className="w-full bg-blue-600 hover:bg-blue-700"
                                                        onClick={() => handleUpdateStatus(order.id, 'cooking')}
                                                    >
                                                        Start Cooking
                                                    </Button>
                                                )}
                                                {order.status === 'cooking' && (
                                                    <Button
                                                        className="w-full bg-green-600 hover:bg-green-700"
                                                        onClick={() => handleUpdateStatus(order.id, 'ready')}
                                                    >
                                                        Mark Ready
                                                    </Button>
                                                )}
                                                {order.status === 'ready' && (
                                                    <Button
                                                        variant="outline"
                                                        className="w-full text-slate-500 hover:text-slate-700"
                                                        onClick={() => handleUpdateStatus(order.id, 'served')}
                                                    >
                                                        <CheckCircle className="h-4 w-4 mr-2" />
                                                        Served
                                                    </Button>
                                                )}
                                                {order.status === 'cancelled' && (
                                                    <Button
                                                        variant="outline"
                                                        className="w-full text-red-500 hover:text-red-700 border-red-200 hover:bg-red-50"
                                                        onClick={() => handleUpdateStatus(order.id, 'served')} // Move to served (history) to dismiss
                                                    >
                                                        Dismiss
                                                    </Button>
                                                )}
                                            </div>
                                        </CardContent>
                                    </Card>
                                );
                            })}
                    </div>
                )}
            </div>
        </div>
    );
}
