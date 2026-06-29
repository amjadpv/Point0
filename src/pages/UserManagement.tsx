import { useState, useEffect } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useOrganization } from "../contexts/OrganizationContext";
import { useBranch } from "../contexts/BranchContext";

import { canManageUsers } from "../utils/permissions";
import { firestore } from "../db/firestore";
import type { UserProfile, Branch } from "../db/firestore";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Card, CardContent } from "../components/ui/Card";
import { Dialog } from "../components/ui/Dialog";
import { UserPlus, Users, Shield, ShoppingBag, Trash2, Package, ChefHat, Edit, MoreVertical } from "lucide-react";
import { getFunctions, httpsCallable } from "firebase/functions";

// Kebab Menu Component
const KebabMenu = ({
    user,
    isOpen,
    onToggle,
    onEdit,
    onDelete,
    onToggleActive,
    isToggling,
    isDeleting
}: {
    user: UserProfile,
    isOpen: boolean,
    onToggle: (isOpen: boolean) => void,
    onEdit: (user: UserProfile) => void,
    onDelete?: (userId: string, userName: string) => void,
    onToggleActive?: (userId: string, currentStatus: boolean) => void,
    isToggling?: boolean,
    isDeleting?: boolean
}) => {
    // Close menu when clicking outside
    useEffect(() => {
        if (!isOpen) return;
        const closeMenu = () => onToggle(false);
        document.addEventListener('click', closeMenu);
        return () => document.removeEventListener('click', closeMenu);
    }, [isOpen, onToggle]);

    return (
        <div className="relative">
            <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full"
                onClick={(e) => {
                    e.stopPropagation();
                    onToggle(!isOpen);
                }}
            >
                <MoreVertical className="h-4 w-4" />
            </Button>

            {isOpen && (
                <div className="absolute right-0 mt-1 w-48 bg-white rounded-lg shadow-lg border border-slate-100 z-50 py-1 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                    <button
                        className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                        onClick={(e) => {
                            e.stopPropagation();
                            onEdit(user);
                            onToggle(false);
                        }}
                    >
                        <Edit className="h-4 w-4 text-blue-500" />
                        Edit User
                    </button>

                    {onToggleActive && (
                        <button
                            className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                            onClick={(e) => {
                                e.stopPropagation();
                                onToggleActive(user.id, user.isActive);
                                onToggle(false);
                            }}
                            disabled={isToggling}
                        >
                            <span className={`w-4 h-4 rounded-full border-2 ${user.isActive ? 'border-green-500 bg-green-500' : 'border-slate-300'}`}></span>
                            {isToggling ? 'Updating...' : (user.isActive ? 'Mark as Inactive' : 'Mark as Active')}
                        </button>
                    )}

                    {onDelete && (
                        <button
                            className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2 border-t border-slate-100"
                            onClick={(e) => {
                                e.stopPropagation();
                                onDelete(user.id, user.displayName);
                                onToggle(false);
                            }}
                            disabled={isDeleting}
                        >
                            <Trash2 className="h-4 w-4" />
                            {isDeleting ? 'Deleting...' : 'Delete User'}
                        </button>
                    )}
                </div>
            )}
        </div>
    );
};

export default function UserManagement() {
    const { userProfile } = useAuth();
    const { currentOrganization } = useOrganization();
    const { currentBranch } = useBranch();

    const navigate = useNavigate();
    const [users, setUsers] = useState<UserProfile[]>([]);
    const [branches, setBranches] = useState<Branch[]>([]);
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    // Form state
    const [newEmail, setNewEmail] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [newDisplayName, setNewDisplayName] = useState("");
    const [newRole, setNewRole] = useState<"admin" | "salesperson" | "stockkeeper" | "kitchen" | "manager">("salesperson");
    const [newBranchId, setNewBranchId] = useState<string>("");
    const [newKitchenId, setNewKitchenId] = useState<string>("");
    const [kitchens, setKitchens] = useState<any[]>([]);
    const [isAddBranchOpen, setIsAddBranchOpen] = useState(false);
    const [branchName, setBranchName] = useState("");
    const [branchLocation, setBranchLocation] = useState("");
    const [branchActive, setBranchActive] = useState(true);
    const [branchError, setBranchError] = useState("");
    const [branchSaving, setBranchSaving] = useState(false);
    const [isDeletingUser, setIsDeletingUser] = useState<string | null>(null);
    const [isTogglingUser, setIsTogglingUser] = useState<string | null>(null);
    const [openMenuUserId, setOpenMenuUserId] = useState<string | null>(null);

    const isManager = userProfile?.role === 'manager';

    // Edit User State
    const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
    const [editKitchenId, setEditKitchenId] = useState<string>("");
    const [isEditOpen, setIsEditOpen] = useState(false);

    // Custom Generic Dialog State
    const [dialogOpen, setDialogOpen] = useState(false);
    const [dialogTitle] = useState("Point0 says");
    const [dialogMessage, setDialogMessage] = useState("");
    const [dialogAction, setDialogAction] = useState<() => void>(() => { });
    const [dialogType, setDialogType] = useState<'info' | 'confirm'>('info'); // info has OK, confirm has Cancel/OK

    const showInfo = (message: string) => {
        setDialogType('info');
        setDialogMessage(message);
        setDialogAction(() => () => setDialogOpen(false));
        setDialogOpen(true);
    };

    const showConfirm = (message: string, onConfirm: () => void) => {
        setDialogType('confirm');
        setDialogMessage(message);
        setDialogAction(() => onConfirm);
        setDialogOpen(true);
    };

    // Redirect if not admin
    useEffect(() => {
        if (userProfile && !canManageUsers(userProfile.role)) {
            navigate("/");
        }
    }, [userProfile, navigate]);

    // Load users
    useEffect(() => {
        if (!userProfile?.organizationId) return;

        const unsubscribe = firestore.users.subscribe(userProfile.organizationId, (data) => {
            setUsers(data);
        });
        return () => unsubscribe();
    }, [userProfile?.organizationId]);

    // Load branches for assignment
    useEffect(() => {
        if (!userProfile?.organizationId) return;

        const unsubscribe = firestore.branches.subscribe(userProfile.organizationId, (data) => {
            setBranches(data);
        });
        return () => unsubscribe();
    }, [userProfile?.organizationId]);

    // Load kitchens when branch selection changes in "Add User"
    useEffect(() => {
        if (!userProfile?.organizationId || !newBranchId) {
            setKitchens([]);
            return;
        }

        const unsubscribe = firestore.kitchens.subscribe(userProfile.organizationId, newBranchId, (data) => {
            setKitchens(data);
        });
        return () => unsubscribe();
    }, [userProfile?.organizationId, newBranchId]);

    // Load kitchens when branch changes for "Editing User"
    useEffect(() => {
        const branchId = editingUser?.branchId;
        if (!userProfile?.organizationId || !branchId) return;

        const unsubscribe = firestore.kitchens.subscribe(userProfile.organizationId, branchId, (data) => {
            setKitchens(data);
        });
        return () => unsubscribe();
    }, [userProfile?.organizationId, editingUser?.branchId]);

    const handleAddUser = async (e: FormEvent) => {
        e.preventDefault();

        // Non-blocking UI: Close dialog immediately to feel instant
        setIsAddOpen(false);
        setLoading(true); // Loading state for background process

        // Capture current state values
        const payload = {
            email: newEmail,
            password: newPassword,
            displayName: newDisplayName,
            role: newRole,
            branchId: newBranchId || undefined,
            kitchenId: newRole === 'kitchen' ? (newKitchenId || undefined) : undefined,
            permissions: newPermissions
        };

        // OPTIMISTIC UPDATE: Add temp user to table immediately
        const tempId = `temp-${Date.now()}`;
        const tempUser: UserProfile = {
            id: tempId,
            email: newEmail,
            displayName: newDisplayName,
            role: newRole as any,
            organizationId: userProfile?.organizationId || "",
            branchId: newBranchId || undefined,
            kitchenId: newRole === 'kitchen' ? (newKitchenId || undefined) : undefined,
            isActive: true, // Assume active
            createdAt: new Date(),
            permissions: newPermissions
        };

        // Add to state (at the top)
        setUsers(prev => [tempUser, ...prev]);

        try {
            const functions = getFunctions();
            const createNewUser = httpsCallable(functions, 'createNewUser');

            // Pass permissions to the cloud function
            // Note: The real update will come from Firestore listener and likely replace this temp user
            // because strict mode might cause a re-render or the listener might fire before function returns.
            // However, since `users` state is managed by the listener in `useEffect`, 
            // the listener's `setUsers(data)` will eventually overwrite our optimistic update.
            // This is actually perfect: We show temp, then listener shows real.
            // UNLESS the listener fires with "old data" first. 
            // Firestore listeners usually fire with local writes immediately if we wrote to Firestore client SDK.
            // But here we call a Cloud Function, so the listener only fires when backend writes.
            // So: 
            // 1. We setUsers([temp, ...old]) -> UI shows temp.
            // 2. CF writes to DB.
            // 3. Listener fires with [real, ...old].
            // 4. setUsers([real, ...old]) replaces our optimistic state.
            // Result: Seamless transition (maybe a slight jump if sort order differs).

            await createNewUser(payload);

            // On Success: Reset form
            setNewEmail("");
            setNewPassword("");
            setNewDisplayName("");
            setNewRole("salesperson");
            setNewBranchId("");
            setNewPermissions(getDefaultPermissionsForRole("salesperson"));

            showInfo(`${newRole === 'admin' ? 'Admin' : 'Salesperson'} account created successfully!`);
        } catch (err: any) {
            console.error("Error creating user:", err);
            // Handle Cloud Function errors
            const message = err.message || "Failed to create user.";
            let userMsg = message;
            if (message.includes("email address is already in use")) {
                userMsg = "This email is already in use.";
                setError(userMsg); // Set error in case they reopen
            } else {
                setError(userMsg);
            }
            // Show error in dialog since the Add Dialog is closed
            showInfo(`Failed to create user: ${userMsg}`);

            // ROLLBACK: Remove temp user on failure
            setUsers(prev => prev.filter(u => u.id !== tempId));
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteUser = (userId: string, userName: string) => {
        showConfirm(`Are you sure you want to delete user "${userName}"? This cannot be undone.`, async () => {
            // Optimistic Update: Immediately remove from UI and close dialog
            const previousUsers = [...users];
            setUsers(prev => prev.filter(u => u.id !== userId));
            setDialogOpen(false);

            setIsDeletingUser(userId);

            try {
                // Call Cloud Function to delete user (Auth + Firestore)
                const functions = getFunctions();
                const deleteUser = httpsCallable(functions, 'deleteUser');

                await deleteUser({ userId });

                showInfo("User deleted successfully!");
            } catch (err: any) {
                console.error("Error deleting user:", err);
                const message = err.message || "Failed to delete user. Please try again.";
                showInfo(message);
                // Revert optimistic update
                setUsers(previousUsers);
            } finally {
                setIsDeletingUser(null);
                // Dialog already closed
            }
        });
    };

    const handleAddBranch = async (e: FormEvent) => {
        e.preventDefault();
        setBranchError("");
        if (!branchName.trim()) {
            setBranchError("Branch name is required.");
            return;
        }

        setBranchSaving(true);
        try {
            await firestore.branches.add({
                id: crypto.randomUUID(),
                name: branchName.trim(),
                location: branchLocation.trim(),
                isActive: branchActive,
                createdAt: new Date(),
                createdBy: userProfile?.id || "",
                organizationId: currentOrganization?.id || "",
            });
            setBranchName("");
            setBranchLocation("");
            setBranchActive(true);
            setIsAddBranchOpen(false);
        } catch (err) {
            console.error("Failed to add branch", err);
            setBranchError("Failed to add branch. Please try again.");
        } finally {
            setBranchSaving(false);
        }
    };

    const handleToggleActive = async (userId: string, currentStatus: boolean) => {
        setIsTogglingUser(userId);
        try {
            await firestore.users.update(userId, { isActive: !currentStatus });
        } catch (err) {
            console.error("Error updating user status:", err);
            showInfo("Failed to update user status.");
        } finally {
            setIsTogglingUser(null);
        }
    };

    const handleEditUser = (user: UserProfile) => {
        setEditingUser({ ...user });
        setEditKitchenId(user.kitchenId || "");

        // Set permissions for editing, default to role-based defaults if not present
        if (user.permissions && Object.keys(user.permissions).length > 0) {
            setEditingPermissions(user.permissions);
        } else {
            console.log(`User ${user.id} has no permissions, using role defaults for ${user.role}`);
            setEditingPermissions(getDefaultPermissionsForRole(user.role));
        }

        setIsEditOpen(true);
        setOpenMenuUserId(null); // Close menu
    };

    const handleUpdateUser = async (e: FormEvent) => {
        e.preventDefault();
        if (!editingUser) return;
        setLoading(true);

        try {
            const functions = getFunctions();
            const updateUser = httpsCallable(functions, 'updateUser');

            const payload: Partial<UserProfile> = {
                displayName: editingUser.displayName,
                role: editingUser.role,
                branchId: editingUser.branchId || undefined,
                kitchenId: editingUser.role === 'kitchen' ? (editKitchenId || undefined) : undefined,
                permissions: editingPermissions
            };

            await updateUser({
                userId: editingUser.id,
                ...payload
            });

            setIsEditOpen(false);
            setEditingUser(null);
            showInfo("User updated successfully!");
        } catch (err: any) {
            console.error("Error updating user:", err);
            const message = err.message || "Failed to update user.";
            showInfo(message);
        } finally {
            setLoading(false);
        }
    };

    // --- Permissions Logic ---
    const PAGE_PERMISSIONS = [
        { key: 'home', label: 'Home Dashboard' },
        { key: 'customers', label: 'Customers / Clients' },
        { key: 'products', label: 'Products / Services' },
        { key: 'history', label: 'Order History' },
        { key: 'stock', label: 'Stock Management' }, // Combined Stock and Stock History usually
        // { key: 'stockHistory', label: 'Stock History' }, // Maybe combine with Stock?
        { key: 'attendance', label: 'Attendance (Beta)' },
        { key: 'settings', label: 'Settings' },
        { key: 'kitchen', label: 'Kitchen View', condition: currentBranch?.businessType === 'restaurant' || currentBranch?.businessType === 'cafe' },
    ];

    const getDefaultPermissionsForRole = (role: string): Record<string, boolean> => {
        const perms: Record<string, boolean> = {};
        PAGE_PERMISSIONS.forEach(p => perms[p.key] = false);

        switch (role) {
            case 'super_admin':
            case 'admin':
                PAGE_PERMISSIONS.forEach(p => perms[p.key] = true);
                break;
            case 'manager':
                ['home', 'customers', 'products', 'history', 'stock', 'attendance'].forEach(k => perms[k] = true);
                break;
            case 'salesperson':
                ['home', 'customers', 'history'].forEach(k => perms[k] = true);
                break;
            case 'stockkeeper':
                ['home', 'products', 'stock'].forEach(k => perms[k] = true);
                break;
            case 'kitchen':
                ['home', 'kitchen'].forEach(k => perms[k] = true);
                break;
            default:
                perms['home'] = true;
        }
        return perms;
    };

    const [newPermissions, setNewPermissions] = useState<Record<string, boolean>>(getDefaultPermissionsForRole("salesperson"));
    const [editingPermissions, setEditingPermissions] = useState<Record<string, boolean>>({});

    // Note: Permission sync is now handled directly in role selection onChange handlers
    // to allow for manual user overrides without useEffect interference.


    const togglePermission = (key: string, isEditing: boolean) => {
        if (isEditing) {
            setEditingPermissions(prev => ({ ...prev, [key]: !prev[key] }));
        } else {
            setNewPermissions(prev => ({ ...prev, [key]: !prev[key] }));
        }
    };

    const PermissionsSelector = ({ isEditing = false }) => {
        const perms = isEditing ? editingPermissions : newPermissions;
        return (
            <div className="space-y-3 border-t border-slate-100 pt-3">
                <label className="text-sm font-medium text-slate-700 block mb-2">Page Access Permissions</label>
                <div className="grid grid-cols-2 gap-2">
                    {PAGE_PERMISSIONS.filter(p => p.condition !== false).map((page) => (
                        <label key={page.key} className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={!!perms[page.key]}
                                onChange={() => togglePermission(page.key, isEditing)}
                                className="rounded border-slate-300 text-primary focus:ring-primary"
                            />
                            {page.label}
                        </label>
                    ))}
                </div>
            </div>
        );
    };

    const visibleUsers = isManager
        ? users.filter(u => u.branchId === userProfile?.branchId)
        : users;

    const adminUsers = visibleUsers.filter(u => u.role === 'admin');
    const managerUsers = visibleUsers.filter(u => u.role === 'manager');
    const salespersonUsers = visibleUsers.filter(u => u.role === 'salesperson');
    const stockkeeperUsers = visibleUsers.filter(u => u.role === 'stockkeeper');
    const kitchenUsers = visibleUsers.filter(u => u.role === 'kitchen');

    const showKitchenRole = currentBranch?.businessType === 'restaurant' || currentBranch?.businessType === 'cafe';

    return (
        <div className="p-4 space-y-6 pb-24 max-w-md md:max-w-7xl mx-auto">
            <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold tracking-tight text-slate-800">User Management</h2>
                <Button onClick={() => setIsAddOpen(true)} size="sm" className="gap-2 shadow-lg shadow-primary/20">
                    <UserPlus className="h-4 w-4" />
                    Add User
                </Button>
            </div>



            {/* Statistics */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card className="bg-gradient-to-br from-blue-50 to-blue-100/50 border-blue-200">
                    <CardContent className="p-4">
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-full bg-blue-500/20 flex items-center justify-center">
                                <Shield className="h-5 w-5 text-blue-600" />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-blue-900">{adminUsers.length}</p>
                                <p className="text-xs text-blue-600">Admins</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
                <Card className="bg-gradient-to-br from-indigo-50 to-indigo-100/50 border-indigo-200">
                    <CardContent className="p-4">
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-full bg-indigo-500/20 flex items-center justify-center">
                                <Users className="h-5 w-5 text-indigo-600" />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-indigo-900">{managerUsers.length}</p>
                                <p className="text-xs text-indigo-600">Managers</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
                <Card className="bg-gradient-to-br from-green-50 to-green-100/50 border-green-200">
                    <CardContent className="p-4">
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-full bg-green-500/20 flex items-center justify-center">
                                <ShoppingBag className="h-5 w-5 text-green-600" />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-green-900">{salespersonUsers.length}</p>
                                <p className="text-xs text-green-600">Salespersons</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
                <Card className="bg-gradient-to-br from-purple-50 to-purple-100/50 border-purple-200">
                    <CardContent className="p-4">
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-full bg-purple-500/20 flex items-center justify-center">
                                <Package className="h-5 w-5 text-purple-600" />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-purple-900">{stockkeeperUsers.length}</p>
                                <p className="text-xs text-purple-600">Stock Keepers</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
                {showKitchenRole && (
                    <Card className="bg-gradient-to-br from-amber-50 to-amber-100/50 border-amber-200">
                        <CardContent className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="h-10 w-10 rounded-full bg-amber-500/20 flex items-center justify-center">
                                    <ChefHat className="h-5 w-5 text-amber-600" />
                                </div>
                                <div>
                                    <p className="text-2xl font-bold text-amber-900">{kitchenUsers.length}</p>
                                    <p className="text-xs text-amber-600">Kitchen Staff</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                )}
            </div>

            {/* Admins List */}
            <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-600 uppercase tracking-wide flex items-center gap-2">
                    <Shield className="h-4 w-4" />
                    Administrators
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {adminUsers.map((user) => (
                        <Card key={user.id} className={`hover:bg-white/80 transition-colors border-transparent bg-white/60 ${openMenuUserId === user.id ? 'z-50 relative' : ''}`}>
                            <CardContent className="p-4">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold">
                                            {user.displayName.charAt(0).toUpperCase()}
                                        </div>
                                        <div>
                                            <h4 className="font-semibold text-slate-800">{user.displayName}</h4>
                                            <p className="text-xs text-slate-500">{user.email}</p>
                                            {user.branchId && (
                                                <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-slate-300"></span>
                                                    {branches.find(b => b.id === user.branchId)?.name || 'Unknown Branch'}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className={`text-xs px-2 py-1 rounded-full ${user.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                                            {user.isActive ? 'Active' : 'Inactive'}
                                        </span>
                                        <KebabMenu
                                            user={user}
                                            isOpen={openMenuUserId === user.id}
                                            onToggle={(open) => setOpenMenuUserId(open ? user.id : null)}
                                            onEdit={handleEditUser}
                                            onToggleActive={handleToggleActive}
                                            onDelete={handleDeleteUser}
                                            isToggling={isTogglingUser === user.id}
                                            isDeleting={isDeletingUser === user.id}
                                        />
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </div>

            {/* Managers List */}
            <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-600 uppercase tracking-wide flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    Managers
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {managerUsers.length > 0 ? (
                        managerUsers.map((user) => (
                            <Card key={user.id} className={`hover:bg-white/80 transition-colors border-transparent bg-white/60 ${openMenuUserId === user.id ? 'z-50 relative' : ''}`}>
                                <CardContent className="p-4">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="h-10 w-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold">
                                                {user.displayName.charAt(0).toUpperCase()}
                                            </div>
                                            <div>
                                                <h4 className="font-semibold text-slate-800">{user.displayName}</h4>
                                                <p className="text-xs text-slate-500">{user.email}</p>
                                                {user.branchId && (
                                                    <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-slate-300"></span>
                                                        {branches.find(b => b.id === user.branchId)?.name || 'Unknown Branch'}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className={`text-xs px-2 py-1 rounded-full ${user.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                                                {user.isActive ? 'Active' : 'Inactive'}
                                            </span>
                                            <KebabMenu
                                                user={user}
                                                isOpen={openMenuUserId === user.id}
                                                onToggle={(open) => setOpenMenuUserId(open ? user.id : null)}
                                                onEdit={handleEditUser}
                                                onToggleActive={handleToggleActive}
                                                onDelete={handleDeleteUser}
                                                isToggling={isTogglingUser === user.id}
                                                isDeleting={isDeletingUser === user.id}
                                            />
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        ))
                    ) : (
                        <div className="text-center py-8 text-slate-500 col-span-full">
                            <Users className="h-12 w-12 mx-auto mb-2 opacity-50" />
                            <p>No managers yet.</p>
                            <p className="text-sm">Click "Add User" to create one.</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Salespersons List */}
            <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-600 uppercase tracking-wide flex items-center gap-2">
                    <ShoppingBag className="h-4 w-4" />
                    Salespersons
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {salespersonUsers.length > 0 ? (
                        salespersonUsers.map((user) => (
                            <Card key={user.id} className={`hover:bg-white/80 transition-colors border-transparent bg-white/60 ${openMenuUserId === user.id ? 'z-50 relative' : ''}`}>
                                <CardContent className="p-4">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center text-green-600 font-bold">
                                                {user.displayName.charAt(0).toUpperCase()}
                                            </div>
                                            <div>
                                                <h4 className="font-semibold text-slate-800">{user.displayName}</h4>
                                                <p className="text-xs text-slate-500">{user.email}</p>
                                                {user.branchId && (
                                                    <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-slate-300"></span>
                                                        {branches.find(b => b.id === user.branchId)?.name || 'Unknown Branch'}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className={`text-xs px-2 py-1 rounded-full ${user.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                                                {user.isActive ? 'Active' : 'Inactive'}
                                            </span>
                                            <KebabMenu
                                                user={user}
                                                isOpen={openMenuUserId === user.id}
                                                onToggle={(open) => setOpenMenuUserId(open ? user.id : null)}
                                                onEdit={handleEditUser}
                                                onToggleActive={handleToggleActive}
                                                onDelete={handleDeleteUser}
                                                isToggling={isTogglingUser === user.id}
                                                isDeleting={isDeletingUser === user.id}
                                            />
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        ))
                    ) : (
                        <div className="text-center py-8 text-slate-500 col-span-full">
                            <Users className="h-12 w-12 mx-auto mb-2 opacity-50" />
                            <p>No salespersons yet.</p>
                            <p className="text-sm">Click "Add User" to create one.</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Stock Keepers List */}
            <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-600 uppercase tracking-wide flex items-center gap-2">
                    <Package className="h-4 w-4" />
                    Stock Keepers
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {stockkeeperUsers.length > 0 ? (
                        stockkeeperUsers.map((user) => (
                            <Card key={user.id} className={`hover:bg-white/80 transition-colors border-transparent bg-white/60 ${openMenuUserId === user.id ? 'z-50 relative' : ''}`}>
                                <CardContent className="p-4">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="h-10 w-10 rounded-full bg-purple-100 flex items-center justify-center text-purple-600 font-bold">
                                                {user.displayName.charAt(0).toUpperCase()}
                                            </div>
                                            <div>
                                                <p className="font-semibold text-slate-800">{user.displayName}</p>
                                                <p className="text-xs text-slate-500">{user.email}</p>
                                                {user.branchId && (
                                                    <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-slate-300"></span>
                                                        {branches.find(b => b.id === user.branchId)?.name || 'Unknown Branch'}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className={`text-xs px-2 py-1 rounded-full ${user.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                                                {user.isActive ? 'Active' : 'Inactive'}
                                            </span>
                                            <KebabMenu
                                                user={user}
                                                isOpen={openMenuUserId === user.id}
                                                onToggle={(open) => setOpenMenuUserId(open ? user.id : null)}
                                                onEdit={handleEditUser}
                                                onToggleActive={handleToggleActive}
                                                onDelete={handleDeleteUser}
                                                isToggling={isTogglingUser === user.id}
                                                isDeleting={isDeletingUser === user.id}
                                            />
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        ))
                    ) : (
                        <div className="text-center py-8 text-slate-500 col-span-full">
                            <Package className="h-12 w-12 mx-auto mb-2 opacity-50" />
                            <p>No stock keepers yet.</p>
                            <p className="text-sm">Click "Add User" to create one.</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Kitchen Staff List */}
            {showKitchenRole && (
                <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-slate-600 uppercase tracking-wide flex items-center gap-2">
                        <ChefHat className="h-4 w-4" />
                        Kitchen Staff
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {kitchenUsers.length > 0 ? (
                            kitchenUsers.map((user) => (
                                <Card key={user.id} className={`hover:bg-white/80 transition-colors border-transparent bg-white/60 ${openMenuUserId === user.id ? 'z-50 relative' : ''}`}>
                                    <CardContent className="p-4">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="h-10 w-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-600 font-bold">
                                                    {user.displayName.charAt(0).toUpperCase()}
                                                </div>
                                                <div>
                                                    <p className="font-semibold text-slate-800">{user.displayName}</p>
                                                    <p className="text-xs text-slate-500">{user.email}</p>
                                                    {user.branchId && (
                                                        <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1">
                                                            <span className="w-1.5 h-1.5 rounded-full bg-slate-300"></span>
                                                            {branches.find(b => b.id === user.branchId)?.name || 'Unknown Branch'}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <span className={`text-xs px-2 py-1 rounded-full ${user.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                                                    {user.isActive ? 'Active' : 'Inactive'}
                                                </span>
                                                <KebabMenu
                                                    user={user}
                                                    isOpen={openMenuUserId === user.id}
                                                    onToggle={(open) => setOpenMenuUserId(open ? user.id : null)}
                                                    onEdit={handleEditUser}
                                                    onToggleActive={handleToggleActive}
                                                    onDelete={handleDeleteUser}
                                                    isToggling={isTogglingUser === user.id}
                                                    isDeleting={isDeletingUser === user.id}
                                                />
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))
                        ) : (
                            <div className="text-center py-8 text-slate-500 col-span-full">
                                <ChefHat className="h-12 w-12 mx-auto mb-2 opacity-50" />
                                <p>No kitchen staff yet.</p>
                                <p className="text-sm">Click "Add User" to create one.</p>
                            </div>
                        )}
                    </div>
                </div>
            )}




            {/* Add User Dialog */}
            <Dialog isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="Add New User">
                <form onSubmit={handleAddUser} className="space-y-4">
                    {error && (
                        <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm">
                            {error}
                        </div>
                    )}

                    <div className="space-y-2">
                        <label htmlFor="displayName" className="text-sm font-medium text-slate-700">
                            Full Name
                        </label>
                        <Input
                            id="displayName"
                            type="text"
                            value={newDisplayName}
                            onChange={(e) => setNewDisplayName(e.target.value)}
                            placeholder="John Doe"
                            required
                            className="w-full"
                        />
                    </div>

                    <div className="space-y-2">
                        <label htmlFor="email" className="text-sm font-medium text-slate-700">
                            Email
                        </label>
                        <Input
                            id="email"
                            type="email"
                            value={newEmail}
                            onChange={(e) => setNewEmail(e.target.value)}
                            placeholder="user@example.com"
                            required
                            autoComplete="off"
                            className="w-full"
                        />
                    </div>

                    <div className="space-y-2">
                        <label htmlFor="password" className="text-sm font-medium text-slate-700">
                            Password
                        </label>
                        <Input
                            id="password"
                            type="password"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="Minimum 6 characters"
                            required
                            autoComplete="new-password"
                            className="w-full"
                            minLength={6}
                        />
                    </div>

                    <div className="space-y-2">
                        <label htmlFor="role" className="text-sm font-medium text-slate-700">
                            Role
                        </label>
                        <select
                            id="role"
                            value={newRole}
                            onChange={(e) => {
                                const role = e.target.value as any;
                                setNewRole(role);
                                // Sync default permissions for the new role
                                setNewPermissions(getDefaultPermissionsForRole(role));
                            }}
                            className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                        >
                            <option value="salesperson">Salesperson</option>
                            <option value="stockkeeper">Stock Keeper</option>
                            {!isManager && <option value="manager">Manager</option>}
                            {!isManager && <option value="admin">Administrator</option>}
                            {showKitchenRole && (
                                <option value="kitchen">Kitchen Staff</option>
                            )}

                        </select>
                    </div>

                    {/* Branch selection (optional for admins, required for salespersons) */}
                    <div className="space-y-2">
                        <label htmlFor="branch" className="text-sm font-medium text-slate-700">
                            Branch {newRole === "salesperson" && <span className="text-red-500">*</span>}
                        </label>
                        <select
                            id="branch"
                            value={isManager ? (userProfile?.branchId || "") : newBranchId}
                            onChange={(e) => setNewBranchId(e.target.value)}
                            disabled={isManager}
                            className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50 disabled:bg-slate-100"
                        >
                            <option value="">
                                {branches.length === 0 ? "No branches available" : "Select a branch (optional for admins)"}
                            </option>
                            {branches.map((branch) => (
                                <option key={branch.id} value={branch.id}>
                                    {branch.name} {branch.location ? `- ${branch.location}` : ""}
                                </option>
                            ))}
                        </select>
                        {newRole === "salesperson" && (
                            <p className="text-xs text-slate-500">
                                Salespersons must be assigned to a branch. They’ll be locked to this branch in the app.
                            </p>
                        )}

                        {newRole === "kitchen" && newBranchId && (
                            <div className="space-y-2 pt-2 border-t border-slate-100">
                                <label htmlFor="kitchen" className="text-sm font-medium text-slate-700 mt-2">
                                    Assigned Kitchen Station
                                </label>
                                <select
                                    id="kitchen"
                                    value={newKitchenId}
                                    onChange={(e) => setNewKitchenId(e.target.value)}
                                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                                >
                                    <option value="">All Kitchens (Default)</option>
                                    {kitchens.map((kitchen) => (
                                        <option key={kitchen.id} value={kitchen.id}>
                                            {kitchen.name}
                                        </option>
                                    ))}
                                </select>
                                <p className="text-xs text-slate-500">
                                    Assign this staff member to a specific kitchen station.
                                </p>
                            </div>
                        )}
                        <div className="flex justify-end">
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="text-primary"
                                onClick={() => setIsAddBranchOpen(true)}
                            >
                                + Add Branch
                            </Button>
                        </div>
                    </div>

                    <PermissionsSelector isEditing={false} />

                    <div className="flex gap-2 pt-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setIsAddOpen(false)}
                            className="flex-1"
                            disabled={loading}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" className="flex-1" disabled={loading}>
                            {loading ? "Creating..." : "Create User"}
                        </Button>
                    </div>
                </form>
            </Dialog>

            {/* Edit User Dialog */}
            <Dialog isOpen={isEditOpen} onClose={() => setIsEditOpen(false)} title="Edit User">
                {editingUser && (
                    <form onSubmit={handleUpdateUser} className="space-y-4">
                        <div className="space-y-2">
                            <label htmlFor="editEmail" className="text-sm font-medium text-slate-700">
                                Email
                            </label>
                            <Input
                                id="editEmail"
                                type="email"
                                value={editingUser.email}
                                onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })}
                                placeholder="user@example.com"
                                required
                                className="w-full"
                            />
                        </div>
                        <div className="space-y-2">
                            <label htmlFor="editDisplayName" className="text-sm font-medium text-slate-700">
                                Full Name
                            </label>
                            <Input
                                id="editDisplayName"
                                type="text"
                                value={editingUser.displayName}
                                onChange={(e) => setEditingUser({ ...editingUser, displayName: e.target.value })}
                                placeholder="John Doe"
                                required
                                className="w-full"
                            />
                        </div>

                        <div className="space-y-2">
                            <label htmlFor="editRole" className="text-sm font-medium text-slate-700">
                                Role
                            </label>
                            <select
                                id="editRole"
                                value={editingUser.role}
                                onChange={(e) => {
                                    const role = e.target.value as any;
                                    setEditingUser({ ...editingUser, role });
                                    // Sync default permissions for the new role during editing
                                    setEditingPermissions(getDefaultPermissionsForRole(role));
                                }}
                                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                            >
                                <option value="admin">Administrator</option>
                                <option value="salesperson">Salesperson</option>
                                <option value="stockkeeper">Stock Keeper</option>
                                {showKitchenRole && (
                                    <option value="kitchen">Kitchen Staff</option>
                                )}
                            </select>
                        </div>

                        <div className="space-y-2">
                            <label htmlFor="editBranch" className="text-sm font-medium text-slate-700">
                                Branch {editingUser.role === "salesperson" && <span className="text-red-500">*</span>}
                            </label>
                            <select
                                id="editBranch"
                                value={editingUser.branchId || ""}
                                onChange={(e) => setEditingUser({ ...editingUser, branchId: e.target.value })}
                                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                            >
                                <option value="">
                                    {branches.length === 0 ? "No branches available" : "Select a branch (optional for admins)"}
                                </option>
                                {branches.map((branch) => (
                                    <option key={branch.id} value={branch.id}>
                                        {branch.name} {branch.location ? `- ${branch.location}` : ""}
                                    </option>
                                ))}
                            </select>
                            {editingUser.role === "salesperson" && (
                                <p className="text-xs text-slate-500">
                                    Salespersons must be assigned to a branch. They’ll be locked to this branch in the app.
                                </p>
                            )}

                            {editingUser.role === "kitchen" && editingUser.branchId && (
                                <div className="space-y-2 pt-2 border-t border-slate-100">
                                    <label htmlFor="editKitchen" className="text-sm font-medium text-slate-700 mt-2">
                                        Assigned Kitchen Station
                                    </label>
                                    <select
                                        id="editKitchen"
                                        value={editKitchenId}
                                        onChange={(e) => setEditKitchenId(e.target.value)}
                                        className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                                    >
                                        <option value="">All Kitchens (Default)</option>
                                        {kitchens.map((kitchen) => (
                                            <option key={kitchen.id} value={kitchen.id}>
                                                {kitchen.name}
                                            </option>
                                        ))}
                                    </select>
                                    <p className="text-xs text-slate-500">
                                        Assign this staff member to a specific kitchen station.
                                    </p>
                                </div>
                            )}
                        </div>

                        <PermissionsSelector isEditing={true} />

                        <div className="flex gap-2 pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setIsEditOpen(false)}
                                className="flex-1"
                                disabled={loading}
                            >
                                Cancel
                            </Button>
                            <Button type="submit" className="flex-1" disabled={loading}>
                                {loading ? "Updating..." : "Save Changes"}
                            </Button>
                        </div>
                    </form>
                )}
            </Dialog>

            {/* Add Branch Dialog */}
            <Dialog isOpen={isAddBranchOpen} onClose={() => setIsAddBranchOpen(false)} title="Add Branch">
                <form className="space-y-4" onSubmit={handleAddBranch}>
                    {branchError && (
                        <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm">
                            {branchError}
                        </div>
                    )}
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-slate-700">Branch Name</label>
                        <Input
                            value={branchName}
                            onChange={(e) => setBranchName(e.target.value)}
                            placeholder="Downtown Cafe"
                            required
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-slate-700">Location</label>
                        <Input
                            value={branchLocation}
                            onChange={(e) => setBranchLocation(e.target.value)}
                            placeholder="123 Main St"
                        />
                    </div>
                    <div className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            id="branch-active"
                            checked={branchActive}
                            onChange={(e) => setBranchActive(e.target.checked)}
                        />
                        <label htmlFor="branch-active" className="text-sm text-slate-700">
                            Active branch
                        </label>
                    </div>
                    <div className="flex gap-2 pt-2">
                        <Button
                            type="button"
                            variant="outline"
                            className="flex-1"
                            onClick={() => setIsAddBranchOpen(false)}
                            disabled={branchSaving}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" className="flex-1" disabled={branchSaving}>
                            {branchSaving ? "Saving..." : "Add Branch"}
                        </Button>
                    </div>
                </form>
            </Dialog>
            {/* Generic Custom Dialog */}
            <Dialog
                isOpen={dialogOpen}
                onClose={() => setDialogOpen(false)}
                title={dialogTitle}
            >
                <div className="space-y-4">
                    <p className="text-slate-600">{dialogMessage}</p>
                    <div className="flex justify-end gap-2">
                        {dialogType === 'confirm' && (
                            <Button
                                variant="outline"
                                onClick={() => setDialogOpen(false)}
                                disabled={!!isDeletingUser}
                            >
                                Cancel
                            </Button>
                        )}
                        <Button
                            onClick={async () => {
                                if (dialogType === 'confirm') {
                                    // For confirm, we execute the action
                                    await dialogAction();
                                    // Note: Action itself should close dialog if needed, or we handle it here.
                                    // In handleDeleteUser, we call setDialogOpen(false) explicitly.
                                } else {
                                    // For info, just close
                                    setDialogOpen(false);
                                }
                            }}
                            disabled={!!isDeletingUser}
                        >
                            {isDeletingUser ? "Processing..." : "OK"}
                        </Button>
                    </div>
                </div>
            </Dialog>
        </div>
    );
}
