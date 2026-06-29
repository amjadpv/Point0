import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { User } from 'firebase/auth';
import {
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged,
    createUserWithEmailAndPassword
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { firestore } from '../db/firestore';

/**
 * User roles available in the system.
 * - admin: Organization owner, full access.
 * - super_admin: System-wide admin.
 * - salesperson: Limited access to sales (and optionally kitchen).
 * - stockkeeper: Access to inventory management.
 * - kitchen: Access to kitchen display systems.
 * - manager: Access to reports and staff management.
 */
export type UserRole = 'admin' | 'salesperson' | 'stockkeeper' | 'super_admin' | 'kitchen' | 'manager';

/**
 * Extended user profile stored in Firestore.
 */
export interface UserProfile {
    id: string;
    email: string;
    displayName: string;
    role: UserRole;
    /**
     * Optional branch association for non-admin users.
     * When set, salespersons are locked to this branch.
     */
    branchId?: string;
    organizationId: string;
    /**
     * Optional kitchen station assignment.
     */
    kitchenId?: string;
    isActive: boolean;
    permissions?: Record<string, boolean>;
    createdAt: Date;
}

interface AuthContextType {
    user: User | null;
    userProfile: UserProfile | null;
    loading: boolean;
    login: (email: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
    register: (
        companyName: string,
        adminName: string,
        email: string,
        password: string,
        contactNumbers: string[],
        address?: string,
        businessType?: 'retail' | 'restaurant' | 'service',
        enableKitchen?: boolean
    ) => Promise<void>;
    isAdmin: boolean;
    isSuperAdmin: boolean;
    isSalesperson: boolean;
}


const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * AuthProvider Component
 * 
 * Manages the global authentication state of the application.
 * Handles Firebase Auth listeners, profile fetching, and session management.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);

    // Initialize Auth State Listener with real-time profile fetching
    useEffect(() => {
        let unsubscribeProfile: (() => void) | undefined;

        const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
            setUser(firebaseUser);

            if (firebaseUser) {
                setLoading(true);

                // Setup realtime profile snapshot listener to keep role, branch, and kitchenId in sync
                const profileRef = doc(db, 'users', firebaseUser.uid);
                unsubscribeProfile = onSnapshot(profileRef, (docSnap) => {
                    if (docSnap.exists()) {
                        const data = docSnap.data();
                        const profile = {
                            id: docSnap.id,
                            ...data,
                            createdAt: (data?.createdAt && typeof data.createdAt === 'object' && 'toDate' in data.createdAt)
                                ? (data.createdAt as any).toDate()
                                : data?.createdAt
                        } as UserProfile;
                        console.log("AuthContext Realtime Profile:", profile);
                        setUserProfile(profile);
                    } else {
                        console.warn("User profile document not found.");
                        setUserProfile(null);
                    }
                    setLoading(false);
                }, (error) => {
                    console.error("Error fetching realtime user profile:", error);
                    setUserProfile(null);
                    setLoading(false);
                });
            } else {
                if (unsubscribeProfile) {
                    unsubscribeProfile();
                    unsubscribeProfile = undefined;
                }
                setUserProfile(null);
                setLoading(false);
            }
        });

        return () => {
            unsubscribeAuth();
            if (unsubscribeProfile) {
                unsubscribeProfile();
            }
        };
    }, []);

    const login = async (email: string, password: string) => {
        try {
            await signInWithEmailAndPassword(auth, email, password);
        } catch (error) {
            console.error('Login error:', error);
            throw error;
        }
    };

    /**
     * Registers a new Organization and Admin User.
     * This process involves:
     * 1. Creating a Firebase Auth user.
     * 2. creating the Organization document.
     * 3. Creating the Admin's User Profile.
     * 4. Creating a default Main Branch.
     */
    const register = async (
        companyName: string,
        adminName: string,
        email: string,
        password: string,
        contactNumbers: string[],
        address?: string,
        businessType: 'retail' | 'restaurant' | 'service' = 'retail',
        enableKitchen: boolean = false
    ) => {
        try {
            // 1. Create Firebase Auth user
            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            const userId = userCredential.user.uid;

            // 2. Create organization
            const now = new Date();
            const trialEnd = new Date(now);
            trialEnd.setDate(trialEnd.getDate() + 14); // 14-day free trial

            const orgData = {
                name: companyName,
                contactNumbers,
                ownerId: userId,
                email, // Save admin email to organization
                subscriptionStatus: 'trialing' as const,
                trialStartDate: now,
                trialEndDate: trialEnd,
                createdAt: now,
                ...(address ? { address } : {})
            };

            const orgId = await firestore.organizations.create(orgData);



            // 4. Create admin user profile
            const userProfile: UserProfile = {
                id: userId,
                email,
                displayName: adminName,
                role: 'admin',
                organizationId: orgId,
                isActive: true,
                createdAt: new Date(),
            };

            await firestore.users.add(userProfile);

            // 5. Create default "Main Branch" with office address
            await firestore.branches.add({
                id: `${orgId}_main`,
                name: 'Main Branch',
                location: address || 'Head Office',
                isActive: true,
                createdAt: new Date(),
                createdBy: userId,
                organizationId: orgId,
                businessType,
                enableKitchen
            });

            // User is already signed in from createUserWithEmailAndPassword
            // The auth state listener will update the user and userProfile
            // BUT: onAuthStateChanged might fire before we create the Firestore doc, 
            // resulting in userProfile being null.
            // We manually update it here to ensure the UI proceeds immediately.
            setUser(userCredential.user);
            setUserProfile(userProfile);
        } catch (error) {
            console.error('Registration error:', error);
            throw error;
        }
    };

    const logout = async () => {
        try {
            await signOut(auth);
            setUserProfile(null);
            // Clear persisting state to avoid conflicts when switching users
            localStorage.removeItem('currentBranchId');
        } catch (error) {
            console.error('Logout error:', error);
            throw error;
        }
    };

    // Session timeout logic (60 minutes)
    // Automatically logs out the user after 60 minutes of inactivity
    useEffect(() => {
        if (!user) return;

        const TIMEOUT_DURATION = 60 * 60 * 1000; // 60 minutes
        let timeoutId: ReturnType<typeof setTimeout>;

        const resetTimer = () => {
            if (timeoutId) clearTimeout(timeoutId);
            timeoutId = setTimeout(() => {
                logout();
            }, TIMEOUT_DURATION);
        };

        const events = ['mousedown', 'keydown', 'scroll', 'touchstart', 'mousemove', 'click'];

        resetTimer(); // Start timer

        events.forEach(event => {
            window.addEventListener(event, resetTimer);
        });

        return () => {
            if (timeoutId) clearTimeout(timeoutId);
            events.forEach(event => {
                window.removeEventListener(event, resetTimer);
            });
        };
    }, [user]);

    const value: AuthContextType = {
        user,
        userProfile,
        loading,
        login,
        register,
        logout,
        isAdmin: userProfile?.role === 'admin' || userProfile?.role === 'super_admin',
        isSuperAdmin: userProfile?.role === 'super_admin',
        isSalesperson: userProfile?.role === 'salesperson',
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * Hook to access the Auth Context.
 * @returns {AuthContextType} The authentication context value.
 * @throws Will throw an error if used outside of an AuthProvider.
 */
export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}

// Helper function to create a new user (admin only)
// LIMITATION: Firebase's createUserWithEmailAndPassword automatically signs in the new user,
// which will replace the current admin session. The admin will need to sign back in.
// For production, use Firebase Cloud Functions with Admin SDK to create users server-side.
/**
 * Helper to create a new user.
 * @deprecated Use Cloud Functions for user creation to avoid session switching.
 */
export async function createUser(
    email: string,
    password: string,
    displayName: string,
    role: UserRole,
    organizationId: string,
    branchId?: string
): Promise<string> {
    try {
        // Verify admin is logged in
        const currentUser = auth.currentUser;
        if (!currentUser?.email) {
            throw new Error('No authenticated user found');
        }

        // Create the new user (this will automatically sign them in, replacing the admin session)
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const userId = userCredential.user.uid;

        // Create user profile in Firestore
        const userProfile: UserProfile = {
            id: userId,
            email,
            displayName,
            role,
            organizationId,
            // Salespersons are typically tied to a specific branch
            ...(branchId ? { branchId } : {}),
            isActive: true,
            createdAt: new Date(),
        };

        await firestore.users.add(userProfile);

        // Note: The admin is now signed out and the new user is signed in
        // The admin will need to sign back in manually

        return userId;
    } catch (error) {
        console.error('Error creating user:', error);
        throw error;
    }
}
