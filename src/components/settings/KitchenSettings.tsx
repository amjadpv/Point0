import { useState, useEffect } from "react";
import { Button } from "../ui/Button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../ui/Card";
import { Dialog } from "../ui/Dialog";
import { Input } from "../ui/Input";
import { ChefHat, Plus, Trash2, Edit2, Loader2 } from "lucide-react";
import { firestore, type Kitchen } from "../../db/firestore";
import { useBranch } from "../../contexts/BranchContext";
import { useAuth } from "../../contexts/AuthContext";

interface KitchenSettingsProps {
    isAdmin: boolean;
    triggerConfirm: (message: string, action: () => Promise<void> | void) => void;
}

export function KitchenSettings({ isAdmin, triggerConfirm }: KitchenSettingsProps) {
    const { userProfile } = useAuth();
    const { currentBranch } = useBranch();
    const [kitchens, setKitchens] = useState<Kitchen[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isActionLoading, setIsActionLoading] = useState(false);

    // Dialog State
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingKitchen, setEditingKitchen] = useState<Kitchen | null>(null);
    const [kitchenName, setKitchenName] = useState("");

    useEffect(() => {
        if (!currentBranch || !userProfile?.organizationId) return;

        const unsubscribe = firestore.kitchens.subscribe(
            userProfile.organizationId,
            currentBranch.id,
            (data) => {
                setKitchens(data);
                setIsLoading(false);
            }
        );

        return () => unsubscribe();
    }, [currentBranch, userProfile?.organizationId]);

    const handleSaveKitchen = async () => {
        if (!kitchenName.trim() || !currentBranch || !userProfile?.organizationId) return;

        setIsActionLoading(true);
        try {
            if (editingKitchen) {
                await firestore.kitchens.update(editingKitchen.id, { name: kitchenName.trim() });
            } else {
                await firestore.kitchens.add({
                    name: kitchenName.trim(),
                    branchId: currentBranch.id,
                    organizationId: userProfile.organizationId
                });
            }
            setIsDialogOpen(false);
            setKitchenName("");
            setEditingKitchen(null);
        } catch (error) {
            console.error("Failed to save kitchen:", error);
            alert("Failed to save kitchen. Please try again.");
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleDeleteKitchen = (kitchen: Kitchen) => {
        triggerConfirm(
            `Are you sure you want to delete "${kitchen.name}"? This might cause routing issues for products assigned to this kitchen.`,
            async () => {
                await firestore.kitchens.delete(kitchen.id);
            }
        );
    };

    if (!currentBranch || !currentBranch.enableKitchen) return null;

    return (
        <Card className="border-transparent bg-white/60">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <div>
                    <CardTitle className="flex items-center gap-2">
                        <ChefHat className="h-5 w-5 text-slate-600" />
                        Kitchen Management
                    </CardTitle>
                    <CardDescription>
                        Define separate kitchen areas for order routing
                    </CardDescription>
                </div>
                {isAdmin && (
                    <Button
                        size="sm"
                        onClick={() => {
                            setEditingKitchen(null);
                            setKitchenName("");
                            setIsDialogOpen(true);
                        }}
                        className="gap-2"
                    >
                        <Plus className="h-4 w-4" />
                        Add Kitchen
                    </Button>
                )}
            </CardHeader>
            <CardContent>
                {isLoading ? (
                    <div className="flex justify-center p-8">
                        <Loader2 className="h-8 w-8 animate-spin text-slate-300" />
                    </div>
                ) : kitchens.length === 0 ? (
                    <div className="text-center py-8 bg-slate-50 rounded-lg border border-dashed border-slate-200">
                        <ChefHat className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                        <p className="text-sm text-slate-500">No kitchens defined yet.</p>
                        <p className="text-xs text-slate-400">All orders will be routed to a single list.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {kitchens.map((kitchen) => (
                            <div
                                key={kitchen.id}
                                className="flex items-center justify-between p-3 bg-white border border-slate-100 rounded-lg shadow-sm group hover:border-primary/30 transition-colors"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="h-8 w-8 bg-primary/5 rounded flex items-center justify-center">
                                        <ChefHat className="h-4 w-4 text-primary" />
                                    </div>
                                    <span className="font-medium text-slate-700">{kitchen.name}</span>
                                </div>
                                {isAdmin && (
                                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => {
                                                setEditingKitchen(kitchen);
                                                setKitchenName(kitchen.name);
                                                setIsDialogOpen(true);
                                            }}
                                            className="h-8 w-8 p-0 text-slate-400 hover:text-primary"
                                        >
                                            <Edit2 className="h-3.5 w-3.5" />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => handleDeleteKitchen(kitchen)}
                                            className="h-8 w-8 p-0 text-slate-400 hover:text-red-500"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </Button>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </CardContent>

            {/* Kitchen Dialog */}
            <Dialog
                isOpen={isDialogOpen}
                onClose={() => setIsDialogOpen(false)}
                title={editingKitchen ? "Edit Kitchen" : "Add New Kitchen"}
            >
                <div className="space-y-4 pt-2">
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-slate-700">Kitchen Name</label>
                        <Input
                            placeholder="e.g. Main Kitchen, Bar, Grill..."
                            value={kitchenName}
                            onChange={(e) => setKitchenName(e.target.value)}
                            autoFocus
                        />
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                        <Button
                            variant="outline"
                            onClick={() => setIsDialogOpen(false)}
                            disabled={isActionLoading}
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={handleSaveKitchen}
                            disabled={isActionLoading || !kitchenName.trim()}
                        >
                            {isActionLoading ? "Saving..." : editingKitchen ? "Update Kitchen" : "Create Kitchen"}
                        </Button>
                    </div>
                </div>
            </Dialog>
        </Card>
    );
}
