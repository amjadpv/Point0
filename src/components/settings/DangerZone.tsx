import { useState } from "react";
import { Button } from "../ui/Button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../ui/Card";
import { Dialog } from "../ui/Dialog";
import { Input } from "../ui/Input";
import { AlertTriangle, Trash2 } from "lucide-react";
import { collection, getDocs, deleteDoc, query, where, doc } from "firebase/firestore";
import { db } from "../../config/firebase";
import { useBranch } from "../../contexts/BranchContext";
import { useAuth } from "../../contexts/AuthContext";

interface DangerZoneProps {
    isAdmin: boolean;
    triggerConfirm: (message: string, action: () => Promise<void> | void) => void;
}

export function DangerZone({ isAdmin, triggerConfirm }: DangerZoneProps) {
    const { userProfile } = useAuth();
    const { currentBranch } = useBranch();
    const [isResetting, setIsResetting] = useState(false);

    // Delete Company Dialog State
    const [deleteCompanyOpen, setDeleteCompanyOpen] = useState(false);
    const [deleteConfirmation, setDeleteConfirmation] = useState("");

    if (!isAdmin) return null;

    const handleResetApp = async () => {
        const targetName = currentBranch ? `data for ${currentBranch.name}` : "ALL data for ALL BRANCHES";

        triggerConfirm(
            `Are you sure you want to delete ${targetName}? This cannot be undone.`,
            async () => {
                setIsResetting(true);
                try {
                    // Delete documents from collections
                    const collections = [
                        'customers',
                        'products',
                        'sales',
                        'stockTransactions',
                        'categories',
                        'kitchenOrders',
                        'attendance'
                    ];

                    for (const collectionName of collections) {
                        if (!userProfile?.organizationId) {
                            console.error("Organization ID missing in user profile");
                            throw new Error("User profile missing organization ID");
                        }

                        let q;
                        if (currentBranch) {
                            // Delete only for specific branch
                            q = query(
                                collection(db, collectionName),
                                where('branchId', '==', currentBranch.id),
                                where('organizationId', '==', userProfile.organizationId)
                            );
                        } else {
                            // Delete all for organization
                            q = query(
                                collection(db, collectionName),
                                where('organizationId', '==', userProfile.organizationId)
                            );
                        }

                        const querySnapshot = await getDocs(q);
                        const deletePromises = querySnapshot.docs.map(doc => deleteDoc(doc.ref));
                        await Promise.all(deletePromises);
                    }

                    alert(`Data for ${currentBranch ? currentBranch.name : 'all branches'} has been reset.`);
                    window.location.reload();
                } catch (error) {
                    console.error("Failed to reset app:", error);
                    alert("Failed to reset data.");
                } finally {
                    setIsResetting(false);
                }
            }
        );
    };

    const handleDeleteCompany = async () => {
        if (!userProfile?.organizationId) return;
        setDeleteConfirmation("");
        setDeleteCompanyOpen(true);
    };

    const confirmDeleteCompany = async () => {
        if (deleteConfirmation !== "DELETE") return;

        setIsResetting(true);
        try {
            // 1. Delete all organization data from collections
            const collections = [
                'users',
                'branches',
                'products',
                'customers',
                'categories',
                'sales',
                'stockTransactions'
            ];

            for (const collectionName of collections) {
                const q = query(
                    collection(db, collectionName),
                    where('organizationId', '==', userProfile?.organizationId)
                );
                const snapshot = await getDocs(q);
                const deletePromises = snapshot.docs.map(doc => deleteDoc(doc.ref));
                await Promise.all(deletePromises);
            }

            // 2. Delete the organization document itself
            if (userProfile?.organizationId) {
                await deleteDoc(doc(db, 'organizations', userProfile.organizationId));
            }

            setDeleteCompanyOpen(false);
            alert("Company deleted successfully. You will now be redirected.");

            // 4. Force reload/logout
            window.location.href = "/";
        } catch (error) {
            console.error("Error deleting company:", error);
            alert("An error occurred while deleting the company. Please contact support.");
            setIsResetting(false);
        }
    };

    return (
        <>
            <Card className="border-red-100 bg-red-50/50">
                <CardHeader>
                    <CardTitle className="text-red-600 flex items-center gap-2">
                        <AlertTriangle className="h-5 w-5" />
                        Danger Zone
                    </CardTitle>
                    <CardDescription>
                        Irreversible actions for data management.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                    <Button
                        variant="outline"
                        className="w-full gap-2 border-red-200 text-red-600 hover:bg-red-100 hover:text-red-700"
                        onClick={handleResetApp}
                        disabled={isResetting}
                    >
                        <Trash2 className="h-4 w-4" />
                        {isResetting ? "Resetting..." : "Reset Data (Keep Account)"}
                    </Button>
                    <p className="text-[10px] text-red-400 text-center">
                        Deletes customers, products, and sales but keeps account & branches.
                    </p>

                    <div className="my-2 border-t border-red-100"></div>

                    <Button
                        variant="destructive"
                        className="w-full gap-2"
                        onClick={handleDeleteCompany}
                        disabled={isResetting}
                    >
                        <Trash2 className="h-4 w-4" />
                        {isResetting ? "Deleting..." : "Delete Entire Company"}
                    </Button>
                    <p className="text-[10px] text-red-400 text-center">
                        Permanently deletes EVERYTHING including account. Cannot be undone.
                    </p>
                </CardContent>
            </Card>

            {/* Delete Company Dialog */}
            <Dialog
                isOpen={deleteCompanyOpen}
                onClose={() => setDeleteCompanyOpen(false)}
                title="Point0 says"
            >
                <div className="space-y-4">
                    <div className="p-3 bg-red-50 border border-red-100 rounded text-sm text-red-700">
                        <strong>WARNING:</strong> This will permanently delete your entire company and ALL associated data (products, customers, sales, users). This action CANNOT be undone.
                    </div>
                    <p className="text-sm text-slate-600">
                        Type <strong>DELETE</strong> to confirm:
                    </p>
                    <Input
                        value={deleteConfirmation}
                        onChange={(e) => setDeleteConfirmation(e.target.value)}
                        placeholder="DELETE"
                        className="border-red-300 focus:ring-red-200"
                    />
                    <div className="flex justify-end gap-2">
                        <Button
                            variant="outline"
                            onClick={() => setDeleteCompanyOpen(false)}
                            disabled={isResetting}
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={confirmDeleteCompany}
                            disabled={isResetting || deleteConfirmation !== "DELETE"}
                        >
                            {isResetting ? "Deleting..." : "Delete Company"}
                        </Button>
                    </div>
                </div>
            </Dialog>
        </>
    );
}
