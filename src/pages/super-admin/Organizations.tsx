import { collection, getDocs, orderBy, query } from "firebase/firestore";
import { useEffect, useState } from "react";
import { db } from "../../config/firebase";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import type { Organization } from "../../db/firestore";
import { doc, getDoc } from "firebase/firestore";
import { Badge } from "../../components/ui/Badge";

export default function OrganizationsList() {
    const [orgs, setOrgs] = useState<Organization[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchOrgs = async () => {
            try {
                // Fetch all organizations
                const q = query(collection(db, "organizations"), orderBy("createdAt", "desc"));
                const snapshot = await getDocs(q);
                const orgsData = await Promise.all(snapshot.docs.map(async docSnapshot => {
                    const data = docSnapshot.data() as Organization;
                    let email = data.email;

                    // If email is missing (old record), try to fetch from owner
                    if (!email && data.ownerId) {
                        email = await getOwnerEmail(data.ownerId);
                    }

                    return {
                        ...data,
                        id: docSnapshot.id,
                        email
                    };
                }));

                setOrgs(orgsData);
            } catch (error) {
                console.error("Error fetching organizations:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchOrgs();
    }, []);

    const getRemainingDays = (endDate?: Date | any) => {
        if (!endDate) return null;

        const end = endDate.seconds ? new Date(endDate.seconds * 1000) : new Date(endDate);
        const now = new Date();
        const diffTime = end.getTime() - now.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        return diffDays;
    };

    const getStatusStyles = (status: Organization['subscriptionStatus']) => {
        switch (status) {
            case 'active': return 'bg-green-500/10 text-green-400 border-green-500/20';
            case 'trialing': return 'bg-orange-500/10 text-orange-400 border-orange-500/20';
            case 'past_due': return 'bg-red-500/10 text-red-400 border-red-500/20';
            default: return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
        }
    };

    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold text-slate-100">Organizations</h1>

            <Card className="bg-slate-900/50 border-slate-800">
                <CardHeader>
                    <CardTitle className="text-slate-100">All Registered Companies</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="rounded-md border border-slate-800">
                        <div className="relative w-full overflow-auto">
                            <table className="w-full caption-bottom text-sm text-left">
                                <thead className="border-b border-slate-800 [&_tr]:border-b [&_tr]:border-slate-800">
                                    <tr className="border-b transition-colors data-[state=selected]:bg-slate-800">
                                        <th className="h-12 px-4 align-middle font-medium text-slate-400">Org ID</th>
                                        <th className="h-12 px-4 align-middle font-medium text-slate-400">Company Name</th>
                                        <th className="h-12 px-4 align-middle font-medium text-slate-400">Owner ID</th>
                                        <th className="h-12 px-4 align-middle font-medium text-slate-400">Email</th>
                                        <th className="h-12 px-4 align-middle font-medium text-slate-400">Status</th>
                                        <th className="h-12 px-4 align-middle font-medium text-slate-400">Join Date</th>
                                        <th className="h-12 px-4 align-middle font-medium text-slate-400">Trial End</th>
                                        <th className="h-12 px-4 align-middle font-medium text-slate-400">Days Left</th>
                                        <th className="h-12 px-4 align-middle font-medium text-slate-400">Contact</th>
                                    </tr>
                                </thead>
                                <tbody className="[&_tr:last-child]:border-0">
                                    {loading ? (
                                        <tr>
                                            <td colSpan={9} className="p-4 text-center text-slate-500">Loading...</td>
                                        </tr>
                                    ) : orgs.map((org) => (
                                        <tr key={org.id} className="border-b border-slate-800 transition-colors">
                                            <td className="p-4 align-middle text-xs font-mono text-slate-500 select-all">{org.id}</td>
                                            <td className="p-4 align-middle font-medium text-slate-200">{org.name}</td>
                                            <td className="p-4 align-middle text-xs font-mono text-slate-500 select-all">{org.ownerId}</td>
                                            <td className="p-4 align-middle text-slate-400">{org.email || '-'}</td>
                                            <td className="p-4 align-middle">
                                                <Badge className={`${getStatusStyles(org.subscriptionStatus)} border hover:bg-transparent`}>
                                                    {org.subscriptionStatus}
                                                </Badge>
                                            </td>
                                            <td className="p-4 align-middle text-slate-400">
                                                {/* Handle timestamp conversion safely */}
                                                {org.createdAt ? new Date((org.createdAt as any).seconds * 1000).toLocaleDateString() : '-'}
                                            </td>
                                            <td className="p-4 align-middle text-slate-400">
                                                {org.trialEndDate ? new Date((org.trialEndDate as any).seconds * 1000).toLocaleDateString() : '-'}
                                            </td>
                                            <td className="p-4 align-middle">
                                                {(() => {
                                                    const days = getRemainingDays(org.trialEndDate);
                                                    if (days === null) return <span className="text-slate-500">-</span>;
                                                    if (days < 0) return <span className="text-red-400 font-medium">Expired</span>;
                                                    if (days <= 3) return <span className="text-orange-400 font-medium">{days} days</span>;
                                                    return <span className="text-green-400 font-medium">{days} days</span>;
                                                })()}
                                            </td>
                                            <td className="p-4 align-middle text-slate-400">
                                                {org.contactNumbers?.[0] || 'N/A'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}

// Helper to fetch user email (for existing organizations where email wasn't saved on org doc)
async function getOwnerEmail(ownerId: string): Promise<string | undefined> {
    try {
        const userDoc = await getDoc(doc(db, "users", ownerId));
        if (userDoc.exists()) {
            return userDoc.data().email;
        }
    } catch (e) {
        console.error("Error fetching owner email", e);
    }
    return undefined;
}
