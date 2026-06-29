import { collection, getCountFromServer, query, where, Timestamp } from "firebase/firestore";
import { useEffect, useState } from "react";
import { db } from "../../config/firebase";
import { Users, Building2, TrendingUp, Receipt } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";

interface GlobalStats {
    totalOrganizations: number;
    totalUsers: number;
    totalSalesCount: number;
    newOrganizationsLast30Days: number;
}

export default function SuperAdminDashboard() {
    const [stats, setStats] = useState<GlobalStats>({
        totalOrganizations: 0,
        totalUsers: 0,
        totalSalesCount: 0,
        newOrganizationsLast30Days: 0
    });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchStats = async () => {
            try {
                // Fetch counts using aggregation queries (cost effective)
                // Note: Security rules must allow this
                const orgsSnap = await getCountFromServer(collection(db, "organizations"));
                const usersSnap = await getCountFromServer(collection(db, "users"));
                // Fetch sales count
                const salesSnap = await getCountFromServer(collection(db, "sales"));

                // Fetch new organizations in last 30 days
                const thirtyDaysAgo = new Date();
                thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
                const newOrgsQuery = query(
                    collection(db, "organizations"),
                    where("createdAt", ">=", Timestamp.fromDate(thirtyDaysAgo))
                );
                const newOrgsSnap = await getCountFromServer(newOrgsQuery);

                setStats({
                    totalOrganizations: orgsSnap.data().count,
                    totalUsers: usersSnap.data().count,
                    totalSalesCount: salesSnap.data().count,
                    newOrganizationsLast30Days: newOrgsSnap.data().count
                });
            } catch (error) {
                console.error("Error fetching global stats:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchStats();
    }, []);

    const cards = [
        {
            title: "Total Organizations",
            value: stats.totalOrganizations,
            icon: Building2,
            color: "text-blue-500",
            description: "Registered businesses"
        },
        {
            title: "Total Users",
            value: stats.totalUsers,
            icon: Users,
            color: "text-green-500",
            description: "Admins & Staff"
        },
        {
            title: "Total Transactions",
            value: stats.totalSalesCount.toLocaleString(),
            icon: Receipt,
            color: "text-purple-500",
            description: "Total sales processed"
        },
        {
            title: "New Orgs (30d)",
            value: `+${stats.newOrganizationsLast30Days}`,
            icon: TrendingUp,
            color: "text-orange-500",
            description: "Last 30 days growth"
        }
    ];

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-3xl font-bold bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
                    Platform Overview
                </h1>
                <div className="text-sm text-slate-400">
                    Last updated: {new Date().toLocaleTimeString()}
                </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
                {cards.map((card, i) => (
                    <Card key={i} className="bg-slate-900/50 border-slate-800">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium text-slate-300">
                                {card.title}
                            </CardTitle>
                            <card.icon className={`h-4 w-4 ${card.color}`} />
                        </CardHeader>
                        <CardContent>
                            {loading ? (
                                <div className="h-6 w-24 bg-slate-800 animate-pulse rounded" />
                            ) : (
                                <>
                                    <div className="text-2xl font-bold text-slate-100">{card.value}</div>
                                    <p className="text-xs text-slate-500">{card.description}</p>
                                </>
                            )}
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Growth Chart Placeholder */}
            <Card className="bg-slate-900/50 border-slate-800">
                <CardHeader>
                    <CardTitle className="text-slate-100">Growth Analytics</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="h-[300px] flex items-center justify-center border-2 border-dashed border-slate-800 rounded-lg">
                        <p className="text-slate-500">Chart Component Coming Soon</p>
                    </div>
                </CardContent>
            </Card>

            {/* System Operations */}
            <Card className="bg-red-900/10 border-red-900/20">
                <CardHeader>
                    <CardTitle className="text-red-400">System Operations</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                        <div>
                            <h3 className="text-slate-200 font-medium">Broadcast Global Update</h3>
                            <p className="text-sm text-slate-500 max-w-xl mt-1">
                                This will force ALL active clients (Super Admins, Admins, Staff) to reload their application immediately.
                                Use this only after deploying a critical update.
                            </p>
                        </div>
                        <button
                            onClick={async () => {
                                if (confirm("ARE YOU SURE? This will restart the app for EVERYONE actively using it.")) {
                                    try {
                                        // Specific import to avoid bloat if not needed elsewhere
                                        const { doc, setDoc, serverTimestamp } = await import("firebase/firestore");
                                        await setDoc(doc(db, "system", "commands"), {
                                            forceReloadTrigger: serverTimestamp()
                                        });
                                        alert("Update signal broadcasted.");
                                    } catch (e) {
                                        console.error(e);
                                        alert("Failed to broadcast signal.");
                                    }
                                }
                            }}
                            className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors w-full md:w-auto text-center"
                        >
                            Force Update All Clients
                        </button>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
