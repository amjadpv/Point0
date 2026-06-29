import { useAuth } from "../contexts/AuthContext";
import { useBranch } from "../contexts/BranchContext";
import {
    Home,
    Users,
    Settings,
    Package,
    UserCog,
    ClipboardList,
    ShoppingCart,
    Calendar,
    ChefHat,
    Clock
} from "lucide-react";

export function useNavItems() {
    const { userProfile } = useAuth();
    const { currentBranch } = useBranch();
    const isAdmin = userProfile?.role === "admin" || userProfile?.role === "manager";
    const isStockkeeper = userProfile?.role === "stockkeeper";
    const isKitchen = userProfile?.role === "kitchen";
    const isService = currentBranch?.businessType === 'service';

    // Check for "restaurant" or "cafe" business types
    const isRestaurant = currentBranch?.businessType === 'restaurant' || currentBranch?.businessType === 'cafe';

    // Helper to check permission
    const hasPermission = (key: string) => {
        // Debug logging
        // console.log(`Checking permission for ${key}:`, userProfile?.permissions?.[key]);

        // If permissions are defined, strict check
        if (userProfile?.permissions) {
            console.log(`[Permission Check] Key: ${key}, Value: ${userProfile.permissions[key]}, Allowed: ${!!userProfile.permissions[key]}`);
            return !!userProfile.permissions[key];
        }

        console.log(`[Permission Check] Fallback for ${key} (No permissions found)`);

        // Fallback checks for legacy users or when permissions not set
        const roleDefaults: Record<string, Record<string, boolean>> = {
            'super_admin': { home: true, customers: true, products: true, history: true, stock: true, attendance: true, settings: true, kitchen: true },
            'admin': { home: true, customers: true, products: true, history: true, stock: true, attendance: true, settings: true, kitchen: true },
            'manager': { home: true, customers: true, products: true, history: true, stock: true, attendance: true, settings: true, kitchen: true },
            'salesperson': { home: true, customers: true, history: true, settings: true },
            'stockkeeper': { home: true, products: true, stock: true, settings: true },
            'kitchen': { home: true, kitchen: true, settings: true }
        };

        const role = userProfile?.role || 'salesperson';
        const defaults = roleDefaults[role] || roleDefaults['salesperson'];

        return !!defaults[key];
    };

    // Kitchen Staff Specific View (Legacy override if role is strictly 'kitchen' and no detailed permissions)
    if (isKitchen && !userProfile?.permissions) {
        return [
            { to: "/kitchen", icon: ChefHat, label: "Orders" },
            { to: "/settings", icon: Settings, label: "Settings" }
        ];
    }

    // Build base items
    let items = [];

    if (hasPermission('home')) items.push({ to: "/home", icon: Home, label: "Home" });
    if (hasPermission('customers')) items.push({ to: "/customers", icon: Users, label: isService ? "Clients" : "Customers" });
    if (hasPermission('products')) items.push({ to: "/products", icon: isService ? Calendar : Package, label: isService ? "Services" : "Products" });
    if (hasPermission('history')) items.push({ to: "/history", icon: ShoppingCart, label: "History" });

    // Logic for Stock items
    if (hasPermission('stock')) {
        if (isStockkeeper && !isAdmin) {
            // Stockkeeper specific view
            items.push({ to: "/products", icon: isService ? Calendar : Package, label: isService ? "Services" : "Stock" }); // They manage stock via products usually? No, products page is for selling. 
            // Correction: Stockkeeper usually sees stock history.
            items.push({ to: "/stock", icon: ClipboardList, label: "Stock History" });
        } else {
            // Admin/others
            items.push({ to: "/stock", icon: ClipboardList, label: "Stock" });
        }
    } else if (isStockkeeper) {
        // Fallback if they are stockkeeper but somehow 'stock' permission missing in new logic?
        // Relying on role if permissions field absent
        items.push({ to: "/stock", icon: ClipboardList, label: "Stock History" });
    }

    if (hasPermission('attendance') && currentBranch?.enableAttendance) {
        items.push({ to: "/attendance", icon: Clock, label: "Attendance (Beta)" });
    }

    if (hasPermission('kitchen') && currentBranch?.enableKitchen && isRestaurant) {
        items.push({ to: "/kitchen", icon: ChefHat, label: "Kitchen" });
    }

    // User Management - Only Admins/Managers
    if (isAdmin) {
        items.push({ to: "/users", icon: UserCog, label: "Users" });
    }

    if (hasPermission('settings')) {
        items.push({ to: "/settings", icon: Settings, label: "Settings" });
    }

    // De-duplicate items based on 'to' path just in case
    const uniqueItems = items.filter((item, index, self) =>
        index === self.findIndex((t) => (
            t.to === item.to
        ))
    );

    return uniqueItems;
}
