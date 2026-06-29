import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useOrganization } from "../contexts/OrganizationContext";
import { firestore, type Branch } from "../db/firestore";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Card } from "../components/ui/Card";
import { Dialog } from "../components/ui/Dialog";
import { Plus, Trash2, Check, X, Pencil, MoreVertical } from "lucide-react";

export default function BranchManagement() {
    const { userProfile } = useAuth();
    const { currentOrganization } = useOrganization();
    const navigate = useNavigate();

    const [branches, setBranches] = useState<Branch[]>([]);
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [newName, setNewName] = useState("");
    const [newLocation, setNewLocation] = useState("");
    const [newActive, setNewActive] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [activeMenu, setActiveMenu] = useState<string | null>(null);

    // Edit State
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
    const [editName, setEditName] = useState("");
    const [editLocation, setEditLocation] = useState("");

    // Redirect non-admins
    useEffect(() => {
        if (userProfile && userProfile.role !== "admin") {
            navigate("/");
        }
    }, [userProfile, navigate]);

    // Load branches
    useEffect(() => {
        if (!userProfile?.organizationId) return;

        const unsubscribe = firestore.branches.subscribe(userProfile.organizationId, (data) => {
            setBranches(data);
        });
        return () => unsubscribe();
    }, [userProfile?.organizationId]);

    const handleAddBranch = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newName) return;

        setIsSubmitting(true);
        try {
            await firestore.branches.add({
                name: newName,
                location: newLocation,
                isActive: newActive,
                createdAt: new Date(),
                createdBy: userProfile?.id || "",
                organizationId: currentOrganization?.id || "",
                id: "" // placeholder, will be generated if empty
            });
            setNewName("");
            setNewLocation("");
            setNewActive(true);
            setIsAddOpen(false);
        } catch (err) {
            console.error("Failed to add branch", err);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async (branchId: string) => {
        if (!confirm("Delete this branch? This cannot be undone.")) return;
        try {
            await firestore.branches.delete(branchId);
        } catch (err) {
            console.error("Delete error", err);
            alert("Failed to delete branch. Please try again.");
        }
    };

    const toggleActive = async (branch: Branch) => {
        try {
            await firestore.branches.update(branch.id, { isActive: !branch.isActive });
        } catch (err) {
            console.error("Toggle active error", err);
            alert("Failed to toggle branch status. Please try again.");
        }
    };

    const handleEditClick = (branch: Branch) => {
        setEditingBranch(branch);
        setEditName(branch.name);
        setEditLocation(branch.location);
        setIsEditOpen(true);
    };

    const handleUpdateBranch = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingBranch || !editName) return;

        setIsSubmitting(true);
        try {
            await firestore.branches.update(editingBranch.id, {
                name: editName,
                location: editLocation
            });
            setIsEditOpen(false);
            setEditingBranch(null);
        } catch (err) {
            console.error("Update branch error", err);
            alert("Failed to update branch. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="p-4 max-w-2xl md:max-w-7xl mx-auto space-y-6">
            <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-slate-800">Branch Management</h2>
                <Button
                    onClick={() => setIsAddOpen(true)}
                    variant="ghost"
                    size="sm"
                    className="gap-2"
                >
                    <Plus className="h-4 w-4" /> Add Branch
                </Button>
            </div>



            {/* Branch List */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {branches.map((branch) => (
                    <Card key={branch.id} className={`flex items-center justify-between p-4 relative ${activeMenu === branch.id ? 'z-50' : 'z-10'}`}>
                        <div>
                            <h3 className="font-semibold text-slate-800">{branch.name}</h3>
                            <p className="text-sm text-slate-500">{branch.location}</p>
                            <span className={`inline-block mt-1 text-[10px] px-2 py-0.5 rounded-full font-medium ${branch.isActive ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-600"}`}>
                                {branch.isActive ? "Active" : "Inactive"}
                            </span>
                        </div>
                        <div className="flex items-center">
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setActiveMenu(activeMenu === branch.id ? null : branch.id)}
                            >
                                <MoreVertical className="h-4 w-4 text-slate-500" />
                            </Button>

                            {activeMenu === branch.id && (
                                <>
                                    <div className="fixed inset-0 z-40" onClick={() => setActiveMenu(null)} />
                                    <div className="absolute right-4 top-12 mt-1 w-48 bg-white rounded-xl shadow-xl border border-slate-100 z-50 overflow-hidden">
                                        <div className="p-1">
                                            <button
                                                className="w-full text-left px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 rounded-lg flex items-center gap-2"
                                                onClick={() => { handleEditClick(branch); setActiveMenu(null); }}
                                            >
                                                <Pencil className="h-4 w-4 text-blue-500" /> Edit Branch
                                            </button>
                                            <button
                                                className="w-full text-left px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 rounded-lg flex items-center gap-2"
                                                onClick={() => { toggleActive(branch); setActiveMenu(null); }}
                                            >
                                                {branch.isActive ? <X className="h-4 w-4 text-amber-500" /> : <Check className="h-4 w-4 text-green-500" />}
                                                {branch.isActive ? "Deactivate" : "Activate"}
                                            </button>
                                            <div className="h-px bg-slate-100 my-1 mx-2" />
                                            <button
                                                className="w-full text-left px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg flex items-center gap-2"
                                                onClick={() => { handleDelete(branch.id); setActiveMenu(null); }}
                                            >
                                                <Trash2 className="h-4 w-4" /> Delete Branch
                                            </button>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    </Card>
                ))}
            </div>

            {/* Add Branch Dialog */}
            <Dialog isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="Add New Branch">
                <form onSubmit={handleAddBranch} className="space-y-4">
                    <div className="space-y-2">
                        <label htmlFor="name" className="text-sm font-medium text-slate-700">Branch Name</label>
                        <Input id="name" value={newName} onChange={(e) => setNewName(e.target.value)} required className="w-full" />
                    </div>
                    <div className="space-y-2">
                        <label htmlFor="location" className="text-sm font-medium text-slate-700">Location</label>
                        <Input id="location" value={newLocation} onChange={(e) => setNewLocation(e.target.value)} className="w-full" />
                    </div>
                    <div className="flex items-center gap-2">
                        <input type="checkbox" id="active" checked={newActive} onChange={() => setNewActive(!newActive)} />
                        <label htmlFor="active" className="text-sm text-slate-700">Active</label>
                    </div>
                    <div className="flex gap-2 pt-2">
                        <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)} className="flex-1">
                            Cancel
                        </Button>
                        <Button type="submit" className="flex-1" disabled={isSubmitting}>
                            {isSubmitting ? "Adding..." : "Add Branch"}
                        </Button>
                    </div>
                </form>
            </Dialog>

            {/* Edit Branch Dialog */}
            <Dialog isOpen={isEditOpen} onClose={() => setIsEditOpen(false)} title="Edit Branch">
                <form onSubmit={handleUpdateBranch} className="space-y-4">
                    <div className="space-y-2">
                        <label htmlFor="edit-name" className="text-sm font-medium text-slate-700">Branch Name</label>
                        <Input id="edit-name" value={editName} onChange={(e) => setEditName(e.target.value)} required className="w-full" />
                    </div>
                    <div className="space-y-2">
                        <label htmlFor="edit-location" className="text-sm font-medium text-slate-700">Location</label>
                        <Input id="edit-location" value={editLocation} onChange={(e) => setEditLocation(e.target.value)} className="w-full" />
                    </div>
                    <div className="flex gap-2 pt-2">
                        <Button type="button" variant="outline" onClick={() => setIsEditOpen(false)} className="flex-1">
                            Cancel
                        </Button>
                        <Button type="submit" className="flex-1" disabled={isSubmitting}>
                            {isSubmitting ? "Saving..." : "Save Changes"}
                        </Button>
                    </div>
                </form>
            </Dialog>
        </div>
    );
}
