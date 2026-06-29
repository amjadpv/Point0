import {
    collection,
    doc,
    addDoc,
    setDoc,
    getDoc,
    getDocs,
    updateDoc,
    deleteDoc,
    query,
    orderBy,
    Timestamp,
    onSnapshot,
    where,
    documentId,
    limit,
    runTransaction,
    startAfter,
    getCountFromServer,
    writeBatch
} from "firebase/firestore";
import { db } from "../config/firebase";

// Interfaces (keeping same as before)
export interface Customer {
    id?: string;
    name: string;
    mobile?: string;
    createdAt: Date;
    isActive: boolean;
    currentOrder?: OrderItem[];
    discountAmount?: number;   // NEW: Discount applied to the session
    salespersonId?: string;    // NEW: Links to salesperson
    branchId: string;          // NEW: Links to branch
    organizationId: string;    // NEW: Links to organization
    type?: 'table' | 'customer'; // NEW: Distinguish tables from walk-ins
    status?: 'available' | 'occupied'; // NEW: Status for tables
    totalSpent?: number; // Persisted total spend
    visitCount?: number; // Persisted visit count
    lastVisit?: Date;    // Persisted last visit date
}

export interface Product {
    id?: string;
    name: string;
    price: number;
    category: string;
    stock: number;
    branchId: string;          // NEW: Links product to branch
    organizationId: string;    // NEW: Links to organization
    createdBy?: string;        // NEW: User ID who created
    createdAt?: Date;          // NEW: When created
    trackStock?: boolean;      // NEW: Whether to track stock for this item
    gstPercentage?: number;    // NEW: GST % for this item
    searchName?: string;       // NEW: Lowercase name for case-insensitive search
    isActive?: boolean;        // NEW: Availability status (true = available, false = hidden from POS)
    kitchenId?: string;       // NEW: Target kitchen for this product
}

export interface Kitchen {
    id: string;
    name: string;
    branchId: string;
    organizationId: string;
    createdAt: Date;
    isActive: boolean;
}

export interface OrderItem {
    id?: string; // NEW: Unique ID for line item (to distinguishing multiple sets of same product)
    productId: string;
    productName: string;
    price: number;
    quantity: number;
    gstPercentage?: number;
    status?: 'pending' | 'sent' | 'cooking' | 'ready' | 'served' | 'cancelled';
    kitchenOrderId?: string;
    kitchenId?: string; // NEW: Track which kitchen this item belongs to
    isCustom?: boolean; // NEW: Flag for custom items
    note?: string;      // NEW: Per-item instructions
}

export interface KitchenOrder {
    id: string;
    kitchenId?: string; // NEW: Link to specific kitchen (optional for backward compatibility/default)
    customerId?: string; // NEW: Link back to customer for status updates
    tableNumber?: string; // or customerName
    items: OrderItem[];
    status: 'new' | 'cooking' | 'ready' | 'served' | 'cancelled';
    createdAt: Date;
    branchId: string;
    organizationId: string;
    salespersonId: string;
    note?: string;
}

export interface Sale {
    id?: string;
    customerId: string;
    customerName: string;
    mobile?: string;
    items: OrderItem[];
    subtotalAmount?: number;   // NEW: Amount before tax
    discountAmount?: number;   // NEW: Discount amount applied
    taxPercentage?: number;    // NEW: Tax % applied
    taxAmount?: number;        // NEW: Calculated tax amount
    totalAmount: number;
    timestamp: Date;
    syncedToSheets: boolean;
    status?: 'completed' | 'voided' | 'deleted';
    salespersonId: string;
    salespersonName: string;
    branchId: string;          // NEW: Links to branch
    organizationId: string;    // NEW: Links to organization
    diningMode?: 'dine-in' | 'takeaway'; // NEW: Track if it was a table or walk-in
    tableName?: string;        // NEW: Store table name if dine-in
    paymentMethod: 'cash' | 'account'; // NEW: Payment method
}

export interface StockTransaction {
    id?: string;
    productId: string;
    productName: string;
    transactionType: 'added' | 'sold' | 'reverted' | 'updated';
    quantityChange: number; // positive for additions, negative for reductions
    previousStock: number;
    newStock: number;
    userId: string;
    userName: string;
    timestamp: Date;
    branchId: string;
    organizationId: string;
    saleId?: string; // if related to a sale
    notes?: string;
}

export interface UserProfile {
    id: string;
    email: string;
    displayName: string;
    role: 'admin' | 'salesperson' | 'stockkeeper' | 'super_admin' | 'kitchen' | 'manager';
    branchId?: string; // NEW: optional branch association
    kitchenId?: string; // NEW: optionally assign to a specific kitchen station
    organizationId: string; // NEW: Links to organization
    isActive: boolean;
    permissions?: Record<string, boolean>; // NEW: Page visibility permissions
    createdAt: Date;
}

export interface Branch {
    id: string;
    name: string;
    location: string;
    isActive: boolean;
    createdAt: Date;
    createdBy: string;
    organizationId: string; // NEW: Links to organization
    businessType?: 'retail' | 'restaurant' | 'service' | 'cafe'; // NEW: Controls session behavior
    invoiceTemplate?: 'thermal' | 'classic' | 'modern'; // NEW: Selected invoice design
    enableKitchen?: boolean; // NEW: Toggle kitchen module for restaurants
    enableAttendance?: boolean; // NEW: Toggle attendance system
    gpsLocation?: { lat: number; lng: number }; // NEW: Branch GPS location
    attendanceRadius?: number; // NEW: Allowed radius in meters (default 100)
}

export interface AttendanceRecord {
    id?: string;
    userId: string;
    userName: string;
    userRole: string;
    branchId: string;
    branchName?: string;
    organizationId: string;
    type: 'check-in' | 'check-out';
    timestamp: Date;
    location: { lat: number; lng: number };
    distanceFromBranch: number;
}

export interface Category {
    id: string;
    name: string;
    location: string;
    branchId: string;
    organizationId: string; // NEW: Links to organization
    createdAt: Date;
}

export interface Organization {
    id: string;
    name: string;
    logoUrl?: string;          // URL to uploaded logo in Firebase Storage
    contactNumbers: string[];  // Array of contact numbers
    address?: string;          // Business address
    ownerId: string;
    subscriptionStatus: 'active' | 'past_due' | 'canceled' | 'trialing' | 'free';
    trialStartDate?: Date;
    trialEndDate?: Date;
    lastPaymentAmount?: number; // NEW: To track plan type (149 vs 400)
    lastPaymentDate?: Date;     // NEW: To track renewal
    email?: string;            // NEW: Contact email for the organization
    createdAt: Date;
}


// Helper to convert Firestore timestamp to Date
const convertTimestamp = (data: Record<string, unknown>) => {
    const result = { ...data };
    if (result.createdAt && typeof result.createdAt === 'object' && 'toDate' in result.createdAt) {
        result.createdAt = (result.createdAt as { toDate: () => Date }).toDate();
    }
    if (result.timestamp && typeof result.timestamp === 'object' && 'toDate' in result.timestamp) {
        result.timestamp = (result.timestamp as { toDate: () => Date }).toDate();
    }
    if (result.trialStartDate && typeof result.trialStartDate === 'object' && 'toDate' in result.trialStartDate) {
        result.trialStartDate = (result.trialStartDate as { toDate: () => Date }).toDate();
    }
    if (result.trialEndDate && typeof result.trialEndDate === 'object' && 'toDate' in result.trialEndDate) {
        result.trialEndDate = (result.trialEndDate as { toDate: () => Date }).toDate();
    }
    if (result.lastPaymentDate && typeof result.lastPaymentDate === 'object' && 'toDate' in result.lastPaymentDate) {
        result.lastPaymentDate = (result.lastPaymentDate as { toDate: () => Date }).toDate();
    }
    return result;
};

// Helper to convert Date to Firestore timestamp
const convertToTimestamp = (data: Record<string, unknown>) => {
    const result = { ...data };
    if (result.createdAt instanceof Date) result.createdAt = Timestamp.fromDate(result.createdAt);
    if (result.timestamp instanceof Date) result.timestamp = Timestamp.fromDate(result.timestamp);
    if (result.trialStartDate instanceof Date) result.trialStartDate = Timestamp.fromDate(result.trialStartDate);
    if (result.trialEndDate instanceof Date) result.trialEndDate = Timestamp.fromDate(result.trialEndDate);
    if (result.lastPaymentDate instanceof Date) result.lastPaymentDate = Timestamp.fromDate(result.lastPaymentDate);
    return result;
};

// Firestore Database Wrapper
export const firestore = {
    // Customers Collection
    customers: {
        async add(customer: Omit<Customer, 'id'>) {
            try {
                const docRef = await addDoc(collection(db, 'customers'), convertToTimestamp(customer));
                return docRef.id;
            } catch (error) {
                throw error;
            }
        },

        async get(id: string): Promise<Customer | undefined> {
            const docRef = doc(db, 'customers', id);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                return { id: docSnap.id, ...convertTimestamp(docSnap.data()) } as Customer;
            }
            return undefined;
        },

        async update(id: string, data: Partial<Customer>) {
            const docRef = doc(db, 'customers', id);
            await updateDoc(docRef, convertToTimestamp(data));
        },

        async delete(id: string) {
            const docRef = doc(db, 'customers', id);
            await deleteDoc(docRef);
        },

        async toArray(organizationId: string): Promise<Customer[]> {
            const q = query(collection(db, 'customers'), where('organizationId', '==', organizationId));
            const querySnapshot = await getDocs(q);
            return querySnapshot.docs.map(doc => ({
                id: doc.id,
                ...convertTimestamp(doc.data())
            } as Customer));
        },

        async toArrayByBranch(branchId: string, organizationId: string): Promise<Customer[]> {
            const q = query(
                collection(db, 'customers'),
                where('branchId', '==', branchId),
                where('organizationId', '==', organizationId)
            );
            const querySnapshot = await getDocs(q);
            return querySnapshot.docs.map(doc => ({
                id: doc.id,
                ...convertTimestamp(doc.data())
            } as Customer));
        },

        async toArrayByOrganization(organizationId: string): Promise<Customer[]> {
            const q = query(collection(db, 'customers'), where('organizationId', '==', organizationId));
            const querySnapshot = await getDocs(q);
            return querySnapshot.docs.map(doc => ({
                id: doc.id,
                ...convertTimestamp(doc.data())
            } as Customer));
        },

        filter(predicate: (customer: Customer) => boolean) {
            return {
                async toArray(organizationId: string): Promise<Customer[]> {
                    const all = await firestore.customers.toArray(organizationId);
                    return all.filter(predicate);
                }
            };
        },

        // Real-time listener
        subscribe(organizationId: string, callback: (customers: Customer[]) => void, limitCount?: number) {
            let q = query(collection(db, 'customers'), where('organizationId', '==', organizationId));
            if (limitCount) {
                q = query(q, limit(limitCount));
            }
            return onSnapshot(
                q,
                (snapshot) => {
                    const customers = snapshot.docs.map(doc => ({
                        id: doc.id,
                        ...convertTimestamp(doc.data())
                    } as Customer));
                    callback(customers);
                },
                (error) => {
                    console.error('❌ Error in customers listener:', error);
                }
            );
        },

        subscribeByBranch(branchId: string, organizationId: string, callback: (customers: Customer[]) => void, limitCount?: number) {
            let customersQuery = query(
                collection(db, 'customers'),
                where('branchId', '==', branchId),
                where('organizationId', '==', organizationId)
            );
            if (limitCount) {
                customersQuery = query(customersQuery, limit(limitCount));
            }
            return onSnapshot(
                customersQuery,
                (snapshot) => {
                    const customers = snapshot.docs.map(doc => ({
                        id: doc.id,
                        ...convertTimestamp(doc.data())
                    } as Customer));
                    callback(customers);
                },
                (error) => {
                    console.error('❌ Error in customers listener:', error);
                }
            );
        },

        subscribeActive(organizationId: string, callback: (customers: Customer[]) => void, onError?: (error: Error) => void) {
            const q = query(
                collection(db, 'customers'),
                where('organizationId', '==', organizationId),
                where('isActive', '==', true)
            );
            return onSnapshot(
                q,
                (snapshot) => {
                    const customers = snapshot.docs.map(doc => ({
                        id: doc.id,
                        ...convertTimestamp(doc.data())
                    } as Customer));
                    callback(customers);
                },
                (error) => {
                    if (onError) onError(error);
                    else console.error("Error in active customers listener:", error);
                }
            );
        },

        subscribeActiveByBranch(branchId: string, organizationId: string, callback: (customers: Customer[]) => void, onError?: (error: Error) => void) {
            const customersQuery = query(
                collection(db, 'customers'),
                where('branchId', '==', branchId),
                where('organizationId', '==', organizationId),
                where('isActive', '==', true)
            );
            return onSnapshot(
                customersQuery,
                (snapshot) => {
                    const customers = snapshot.docs.map(doc => ({
                        id: doc.id,
                        ...convertTimestamp(doc.data())
                    } as Customer));
                    callback(customers);
                },
                (error) => {
                    if (onError) onError(error);
                    else console.error("Error in active customers branch listener:", error);
                }
            );
        },

        subscribeToOne(id: string, organizationId: string, callback: (customer: Customer | null) => void) {
            const q = query(
                collection(db, 'customers'),
                where(documentId(), '==', id),
                where('organizationId', '==', organizationId)
            );
            return onSnapshot(
                q,
                (snapshot) => {
                    if (!snapshot.empty) {
                        const docSnap = snapshot.docs[0];
                        callback({ id: docSnap.id, ...convertTimestamp(docSnap.data()) } as Customer);
                    } else {
                        callback(null);
                    }
                },
                (error) => {
                    console.error('❌ Error in single customer listener:', error);
                }
            );
        }
    },

    // Products Collection
    products: {
        async add(product: Omit<Product, 'id'>) {
            try {
                const productWithSearch = {
                    ...product,
                    searchName: product.name.toLowerCase(),
                    isActive: product.isActive !== undefined ? product.isActive : true // Default to true
                };
                const docRef = await addDoc(collection(db, 'products'), productWithSearch);
                return docRef.id;
            } catch (error) {
                throw error;
            }
        },

        async get(id: string): Promise<Product | undefined> {
            const docRef = doc(db, 'products', id);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                return { id: docSnap.id, ...docSnap.data() } as Product;
            }
            return undefined;
        },

        async update(id: string, data: Partial<Product>) {
            const docRef = doc(db, 'products', id);
            const updateData = { ...data };
            if (updateData.name) {
                updateData.searchName = updateData.name.toLowerCase();
            }
            await updateDoc(docRef, updateData);
        },

        async delete(id: string) {
            const docRef = doc(db, 'products', id);
            await deleteDoc(docRef);
        },

        async toArray(organizationId: string): Promise<Product[]> {
            const q = query(collection(db, 'products'), where('organizationId', '==', organizationId));
            const querySnapshot = await getDocs(q);
            return querySnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            } as Product));
        },

        async toArrayByBranch(branchId: string, organizationId: string): Promise<Product[]> {
            const q = query(
                collection(db, 'products'),
                where('branchId', '==', branchId),
                where('organizationId', '==', organizationId)
            );
            const querySnapshot = await getDocs(q);
            return querySnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            } as Product));
        },

        async toArrayByOrganization(organizationId: string): Promise<Product[]> {
            const q = query(collection(db, 'products'), where('organizationId', '==', organizationId));
            const querySnapshot = await getDocs(q);
            return querySnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            } as Product));
        },

        async bulkAdd(products: Omit<Product, 'id'>[]) {
            const promises = products.map(p => this.add(p));
            await Promise.all(promises);
        },

        async count(): Promise<number> {
            const querySnapshot = await getDocs(collection(db, 'products'));
            return querySnapshot.size;
        },

        async countByBranch(branchId: string): Promise<number> {
            const q = query(collection(db, 'products'), where('branchId', '==', branchId));
            const querySnapshot = await getDocs(q);
            return querySnapshot.size;
        },

        async countByOrganization(organizationId: string): Promise<number> {
            const q = query(collection(db, 'products'), where('organizationId', '==', organizationId));
            const querySnapshot = await getDocs(q);
            return querySnapshot.size;
        },

        // Real-time listener
        subscribe(organizationId: string, callback: (products: Product[]) => void) {
            const q = query(collection(db, 'products'), where('organizationId', '==', organizationId));
            return onSnapshot(q, (snapshot) => {
                const products = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                } as Product));
                callback(products);
            });
        },

        subscribeByBranch(branchId: string, organizationId: string, callback: (products: Product[]) => void) {
            const productsQuery = query(
                collection(db, 'products'),
                where('branchId', '==', branchId),
                where('organizationId', '==', organizationId)
            );
            return onSnapshot(productsQuery, (snapshot) => {
                const products = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                } as Product));
                callback(products);
            });
        },

        subscribeByCategory(
            organizationId: string,
            branchId: string | null,
            category: string,
            callback: (products: Product[]) => void
        ) {
            let q = query(
                collection(db, 'products'),
                where('organizationId', '==', organizationId)
            );

            if (branchId) {
                q = query(q, where('branchId', '==', branchId));
            }

            q = query(q, where('category', '==', category));

            return onSnapshot(q, (snapshot) => {
                const products = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                } as Product));
                callback(products);
            });
        },





        async fetchPaginated(
            organizationId: string,
            branchId: string | undefined | null,
            limitCount: number,
            lastDoc: any = null,
            filters: { category?: string | null; searchTerm?: string } = {}
        ) {
            let q = query(
                collection(db, 'products'),
                where('organizationId', '==', organizationId)
            );

            if (branchId) {
                q = query(q, where('branchId', '==', branchId));
            }

            // Apply Category Filter
            if (filters.category) {
                q = query(q, where('category', '==', filters.category));
            }

            // Apply Search Filter (Prefix Search using searchName)
            if (filters.searchTerm) {
                const term = filters.searchTerm.toLowerCase();
                // 'searchName' >= term && 'searchName' <= term + '\uf8ff'
                q = query(q, where('searchName', '>=', term), where('searchName', '<=', term + '\uf8ff'));
            }

            // Consistent ordering
            if (!filters.searchTerm) {
                // If not searching, we could order by name, but we need an index for that.
                // q = query(q, orderBy('name'));
            }

            if (lastDoc) {
                q = query(q, startAfter(lastDoc));
            }

            q = query(q, limit(limitCount));

            const snapshot = await getDocs(q);
            const products = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            } as Product));

            const newLastDoc = snapshot.docs[snapshot.docs.length - 1];
            const hasMore = snapshot.docs.length === limitCount;

            return { products, lastDoc: newLastDoc, hasMore };
        },

        async regenerateSearchIndex(organizationId: string) {
            const q = query(collection(db, 'products'), where('organizationId', '==', organizationId));
            const snapshot = await getDocs(q);

            const batchSize = 500;
            let batch = writeBatch(db);
            let count = 0;
            let total = 0;

            for (const docSnap of snapshot.docs) {
                const product = docSnap.data() as Product;
                if (product.name) {
                    batch.update(docSnap.ref, { searchName: product.name.toLowerCase() });
                    count++;
                }

                if (count >= batchSize) {
                    await batch.commit();
                    batch = writeBatch(db);
                    count = 0;
                }
                total++;
            }

            if (count > 0) {
                await batch.commit();
            }
            return total;
        },

        async checkExists(organizationId: string, branchId: string, name: string): Promise<boolean> {
            const q = query(
                collection(db, 'products'),
                where('organizationId', '==', organizationId),
                where('branchId', '==', branchId),
                where('name', '==', name),
                limit(1)
            );
            const snapshot = await getDocs(q);
            return !snapshot.empty;
        },

        async getCategoryCounts(organizationId: string, branchId: string | null, categories: string[]): Promise<Record<string, number>> {
            const counts: Record<string, number> = {};

            // 1. Get Total Count ("All")
            let allQuery = query(collection(db, 'products'), where('organizationId', '==', organizationId));
            if (branchId) {
                allQuery = query(allQuery, where('branchId', '==', branchId));
            }
            const allSnapshot = await getCountFromServer(allQuery);
            counts['all'] = allSnapshot.data().count;

            // 2. Get Count for each Category
            // Parallelize requests for performance
            const promises = categories.map(async (cat) => {
                let catQuery = query(
                    collection(db, 'products'),
                    where('organizationId', '==', organizationId),
                    where('category', '==', cat)
                );
                if (branchId) {
                    catQuery = query(catQuery, where('branchId', '==', branchId));
                }
                const snapshot = await getCountFromServer(catQuery);
                return { cat, count: snapshot.data().count };
            });

            const results = await Promise.all(promises);
            results.forEach(({ cat, count }) => {
                counts[cat] = count;
            });

            return counts;
        }
    },

    // Sales Collection
    sales: {
        async add(sale: Omit<Sale, 'id'>) {
            const docRef = await addDoc(collection(db, 'sales'), convertToTimestamp(sale));
            return docRef.id;
        },

        async toArray(organizationId: string): Promise<Sale[]> {
            const querySnapshot = await getDocs(
                query(
                    collection(db, 'sales'),
                    where('organizationId', '==', organizationId),
                    orderBy('timestamp', 'desc')
                )
            );
            return querySnapshot.docs.map(doc => ({
                id: doc.id,
                ...convertTimestamp(doc.data())
            } as Sale));
        },

        // Real-time listener
        subscribe(organizationId: string, callback: (sales: Sale[]) => void, options: { limit?: number, startDate?: Date, endDate?: Date, branchId?: string } = {}) {
            let q = query(
                collection(db, 'sales'),
                where('organizationId', '==', organizationId),
                orderBy('timestamp', 'desc')
            );

            if (options.branchId) {
                q = query(q, where('branchId', '==', options.branchId));
            }

            if (options.startDate) {
                // When filtering by date, we might need a composite index. 
                // For now, let's try strict equality or range if needed.
                // Note: Firestore might require an index for 'organizationId' + 'timestamp'
                q = query(q, where('timestamp', '>=', Timestamp.fromDate(options.startDate)));
            }

            if (options.endDate) {
                q = query(q, where('timestamp', '<=', Timestamp.fromDate(options.endDate)));
            }

            // Only apply limit if specifically requested or if NO date filters are present (default behavior)
            if (options.limit) {
                q = query(q, limit(options.limit));
            } else if (!options.startDate && !options.endDate) {
                // Default fallback if no options provided
                q = query(q, limit(50));
            }

            return onSnapshot(
                q,
                (snapshot) => {
                    const sales = snapshot.docs.map(doc => ({
                        id: doc.id,
                        ...convertTimestamp(doc.data())
                    } as Sale));
                    callback(sales);
                }
            );
        }
        ,

        async delete(saleId: string, items: OrderItem[], userId: string, userName: string) {
            try {
                await runTransaction(db, async (transaction) => {
                    // Get sale details for logging
                    const saleRef = doc(db, 'sales', saleId);
                    const saleDoc = await transaction.get(saleRef);
                    if (!saleDoc.exists()) throw new Error("Sale not found");
                    const saleData = saleDoc.data() as Sale;

                    // 1. READS: Get all product documents first
                    const productReads = [];
                    for (const item of items) {
                        const productRef = doc(db, 'products', item.productId);
                        productReads.push(transaction.get(productRef));
                    }
                    const productDocs = await Promise.all(productReads);

                    // 2. WRITES: Update stock and log transactions
                    items.forEach((item, index) => {
                        const productDoc = productDocs[index];
                        if (productDoc.exists()) {
                            const productData = productDoc.data() as Product;

                            // Only update and log if tracking stock
                            if (productData.trackStock !== false) {
                                const productRef = doc(db, 'products', item.productId);
                                const currentStock = productData.stock || 0;
                                const newStock = currentStock + item.quantity;

                                // Write 1: Update product stock
                                transaction.update(productRef, { stock: newStock });

                                // Write 2: Log stock transaction
                                const stockTransRef = doc(collection(db, 'stockTransactions'));
                                transaction.set(stockTransRef, convertToTimestamp({
                                    productId: item.productId,
                                    productName: item.productName,
                                    transactionType: 'reverted',
                                    quantityChange: item.quantity,
                                    previousStock: currentStock,
                                    newStock: newStock,
                                    userId: userId,
                                    userName: userName,
                                    timestamp: new Date(),
                                    branchId: saleData.branchId,
                                    organizationId: saleData.organizationId,
                                    saleId: saleId,
                                    notes: 'Sale deleted'
                                }));
                            }
                        }
                    });

                    // Write 3: Mark the sale as deleted (soft delete)
                    transaction.update(saleRef, { status: 'deleted' });
                });
            } catch (error) {
                console.error("Error deleting sale:", error);
                throw error;
            }
        },

        // Transactional Checkout for Concurrency Safety
        async processTransaction(
            saleData: Omit<Sale, 'id'>,
            orderItems: OrderItem[],
            customerId: string,
            customerUpdates: Partial<Customer>
        ) {
            try {
                await runTransaction(db, async (transaction) => {
                    // 1. READ PHASE: Read all product docs to check stock
                    // We need to fetch products that are being tracked
                    const trackedItems = orderItems.filter(item => !item.isCustom);
                    const productRefs = trackedItems.map(item => doc(db, 'products', item.productId));

                    // We also need the customer doc to verify state if needed, but primarily we update it.
                    const customerRef = doc(db, 'customers', customerId);

                    // Execute Reads
                    const productDocs = await Promise.all(productRefs.map(ref => transaction.get(ref)));

                    // 2. LOGIC / CHECK PHASE
                    trackedItems.forEach((item, index) => {
                        const productDoc = productDocs[index];
                        if (!productDoc.exists()) {
                            throw new Error(`Product ${item.productName} no longer exists.`);
                        }

                        const productData = productDoc.data() as Product;
                        // Check if stock tracking is enabled for this product
                        // If 'trackStock' is explicitly defined, use it.
                        // Otherwise default to true (unless service business, but pure DB logic usually assumes true if missing or defaults in code)
                        // In ProductList we used: product.trackStock !== undefined ? product.trackStock : !isService;
                        // Ideally the `trackStock` boolean should be reliable on the doc. 
                        // Let's rely on productData.trackStock if present.

                        // NOTE: If business logic requires checking Organization Type, we might need to pass that in.
                        // For simplicity, we assume if trackStock matches, we check.

                        if (productData.trackStock !== false) { // Default to true if undefined for safety in checkout
                            if ((productData.stock || 0) < item.quantity) {
                                throw new Error(`Out of Stock: ${productData.name}. Available: ${productData.stock}`);
                            }
                        }
                    });


                    // 3. WRITE PHASE

                    // A. Create Sale Document
                    const newSaleRef = doc(collection(db, 'sales'));
                    transaction.set(newSaleRef, convertToTimestamp({ ...saleData, id: newSaleRef.id }));

                    // B. Update Product Stock (CRITICAL: Must remain in transaction for inventory integrity)
                    trackedItems.forEach((item, index) => {
                        const productRef = productRefs[index];
                        const productData = productDocs[index].data() as Product;

                        if (productData.trackStock !== false) {
                            const newStock = (productData.stock || 0) - item.quantity;
                            transaction.update(productRef, { stock: newStock });
                            // Stock Logging moved to Cloud Function 'onSaleCreated'
                        }
                    });

                    // C. Update Customer (Clear Cart / Status)
                    // We keep the "State" updates (clearing cart, setting to available) to ensure UI consistency if listener/optimistic UI isn't perfect.
                    // But we REMOVE the "Stats" updates (visitCount, totalSpent) which are now in Cloud Function.

                    // Filter out stats from mainUpdate
                    const { visitCount, totalSpent, lastVisit, ...essentialCustomerUpdates } = customerUpdates;

                    if (Object.keys(essentialCustomerUpdates).length > 0) {
                        transaction.update(customerRef, convertToTimestamp(essentialCustomerUpdates));
                    }

                    // D. Update Secondary Customer (if provided)
                    // Secondary customer updates were ONLY stats (visitCount, totalSpent).
                    // So we can completely skip this update here and let Cloud Function handle it if we passed the ID.
                    // Note: 'processSale' in CustomerDetails passes 'secId' to `processTransaction`.
                    // We need to ensure Cloud Function knows about 'secId' if it was separate from 'customerId'.
                    // Problem: Sale data has 'customerId'. It doesn't explicitly store 'secondaryCustomerId'.
                    // In `CustomerDetails.tsx`, `saleCustomerId` is set to `targetCustomer.id || id`.
                    // So `saleData.customerId` IS the target customer.
                    // The "secondary" concept in `processTransaction` was likely to update the *original* session doc (Table/Walk-in) AND the *real* customer.
                    // If `saleData.customerId` is the Real Customer, then `customerRef` (derived from `customerId` arg) is the session doc?
                    // Let's re-read `CustomerDetails.tsx`:
                    // const saleCustomerId = targetCustomer?.id || id;
                    // await firestore.sales.processTransaction(saleData, orderItems, id, mainUpdate, secId, secUpdate);
                    // Argument 3 is `id` (The Session/Table).
                    // Argument 5 is `secId` (The Real Customer).
                    // Argument 1 `saleData.customerId` is `saleCustomerId` (The Real Customer).

                    // So in `processTransaction`:
                    // `customerId` arg = Session/Table ID.
                    // `secondaryCustomerId` arg = Real Customer ID.

                    // Cloud Function sees `saleData.customerId` (Real Customer).
                    // So Cloud Function updates Real Customer Stats.

                    // What about Session/Table? 
                    // `customerUpdates` (arg 4) targets `customerId` (Session).
                    // Updates are: `currentOrder: [], status: 'available'`.
                    // These are ESSENTIAL for UI (Table turns green). KEEP THEM.

                    // What about Secondary Customer (Real Customer)?
                    // `secondaryCustomerUpdates` were: `visitCount, totalSpent, lastVisit`.
                    // These are STATS. Cloud Function handles them using `saleData.customerId`.
                    // So we can REMOVE `secondaryCustomerUpdates` transaction entirely!

                    // Logic:
                    // 1. Transaction updates Session (Clear Cart).
                    // 2. Transaction creates Sale.
                    // 3. Transaction deducts Stock.
                    // 4. Cloud Function updates Real Customer Stats (using sale.customerId).

                    // NOTE: If Session == Real Customer (e.g. registered walk-in?), then `secId` is undefined.
                    // Cloud Function uses `saleData.customerId` which matches Session.
                    // So stats are updated by CF.
                    // Session updates (Clear Cart) are kept here.
                    // This seems correct.

                    // So, we simply DELETE the Secondary Customer Update block.

                });
            } catch (error) {
                console.error("Transaction failed: ", error);
                throw error;
            }
        }
    },

    // Users Collection
    users: {
        async add(user: UserProfile) {
            const docRef = doc(db, 'users', user.id);
            const { id, ...userData } = user;
            await setDoc(docRef, convertToTimestamp(userData as unknown as Record<string, unknown>));
            return user.id;
        },

        async get(id: string): Promise<UserProfile | undefined> {
            const docRef = doc(db, 'users', id);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                return { id: docSnap.id, ...convertTimestamp(docSnap.data()) } as UserProfile;
            }
            return undefined;
        },

        async update(id: string, data: Partial<UserProfile>) {
            const docRef = doc(db, 'users', id);
            await updateDoc(docRef, convertToTimestamp(data));
        },

        async delete(id: string) {
            const docRef = doc(db, 'users', id);
            await deleteDoc(docRef);
        },

        async toArray(organizationId: string): Promise<UserProfile[]> {
            const q = query(collection(db, 'users'), where('organizationId', '==', organizationId));
            const querySnapshot = await getDocs(q);
            return querySnapshot.docs.map(doc => ({
                id: doc.id,
                ...convertTimestamp(doc.data())
            } as UserProfile));
        },

        // Real-time listener
        subscribe(organizationId: string, callback: (users: UserProfile[]) => void) {
            const q = query(collection(db, 'users'), where('organizationId', '==', organizationId));
            return onSnapshot(
                q,
                (snapshot) => {
                    const users = snapshot.docs.map(doc => ({
                        id: doc.id,
                        ...convertTimestamp(doc.data())
                    } as UserProfile));
                    callback(users);
                },
                () => {
                    // Error handling
                }
            );
        }
    },

    // Branches Collection
    branches: {
        async add(branch: Omit<Branch, 'id'> & { id: string }) {
            try {
                const docRef = doc(db, 'branches', branch.id);
                await updateDoc(docRef, convertToTimestamp(branch as unknown as Record<string, unknown>));
                return branch.id;
            } catch (error) {
                // If document doesn't exist, create it
                const { id, ...branchData } = branch;
                const docRef = await addDoc(collection(db, 'branches'), convertToTimestamp(branchData as unknown as Record<string, unknown>));
                return docRef.id;
            }
        },

        async get(id: string): Promise<Branch | undefined> {
            const docRef = doc(db, 'branches', id);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                return { id: docSnap.id, ...convertTimestamp(docSnap.data()) } as Branch;
            }
            return undefined;
        },

        async update(id: string, data: Partial<Branch>) {
            const docRef = doc(db, 'branches', id);
            await updateDoc(docRef, convertToTimestamp(data as unknown as Record<string, unknown>));
        },

        async delete(id: string) {
            const docRef = doc(db, 'branches', id);
            await deleteDoc(docRef);
        },

        async toArray(organizationId: string): Promise<Branch[]> {
            const q = query(collection(db, 'branches'), where('organizationId', '==', organizationId));
            const querySnapshot = await getDocs(q);
            return querySnapshot.docs.map(doc => ({
                id: doc.id,
                ...convertTimestamp(doc.data())
            } as Branch));
        },

        // Real-time listener
        subscribe(organizationId: string, callback: (branches: Branch[]) => void, onError?: (error: Error) => void) {
            const q = query(collection(db, 'branches'), where('organizationId', '==', organizationId));
            return onSnapshot(
                q,
                (snapshot) => {
                    const branches = snapshot.docs.map(doc => ({
                        id: doc.id,
                        ...convertTimestamp(doc.data())
                    } as Branch));
                    callback(branches);
                },
                (error) => {
                    if (onError) onError(error);
                    else console.error("Error in branches listener:", error);
                }
            );
        }
    },

    // Categories Collection
    categories: {
        async add(category: Omit<Category, 'id'>) {
            try {
                const docRef = await addDoc(collection(db, 'categories'), convertToTimestamp(category));
                return docRef.id;
            } catch (error) {
                throw error;
            }
        },

        async delete(id: string) {
            const docRef = doc(db, 'categories', id);
            await deleteDoc(docRef);
        },

        async toArrayByBranch(branchId: string, organizationId: string): Promise<Category[]> {
            const q = query(
                collection(db, 'categories'),
                where('branchId', '==', branchId),
                where('organizationId', '==', organizationId)
            );
            const querySnapshot = await getDocs(q);
            return querySnapshot.docs.map(doc => ({
                id: doc.id,
                ...convertTimestamp(doc.data())
            } as Category));
        },

        subscribeByBranch(branchId: string, organizationId: string, callback: (categories: Category[]) => void) {
            const q = query(
                collection(db, 'categories'),
                where('branchId', '==', branchId),
                where('organizationId', '==', organizationId)
            );
            return onSnapshot(
                q,
                (snapshot) => {
                    const categories = snapshot.docs.map(doc => ({
                        id: doc.id,
                        ...convertTimestamp(doc.data())
                    } as Category));
                    callback(categories);
                },
                () => {
                    // Error handling
                }
            );
        }
    },

    // Organizations Collection
    organizations: {
        async create(organization: Omit<Organization, 'id'>) {
            try {
                const docRef = await addDoc(collection(db, 'organizations'), convertToTimestamp(organization));
                return docRef.id;
            } catch (error) {
                throw error;
            }
        },

        async get(id: string): Promise<Organization | undefined> {
            const docRef = doc(db, 'organizations', id);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                return { id: docSnap.id, ...convertTimestamp(docSnap.data()) } as Organization;
            }
            return undefined;
        },

        async update(id: string, data: Partial<Organization>) {
            const docRef = doc(db, 'organizations', id);
            await updateDoc(docRef, convertToTimestamp(data as unknown as Record<string, unknown>));
        },

        // Real-time listener for a single organization
        subscribe(id: string, callback: (organization: Organization | null) => void) {
            const docRef = doc(db, 'organizations', id);
            return onSnapshot(docRef, (docSnap) => {
                if (docSnap.exists()) {
                    callback({ id: docSnap.id, ...convertTimestamp(docSnap.data()) } as Organization);
                } else {
                    callback(null);
                }
            });
        }
    },

    // Attendance Collection
    attendance: {
        async add(record: Omit<AttendanceRecord, 'id'>) {
            try {
                const docRef = await addDoc(collection(db, 'attendance'), convertToTimestamp(record));
                return docRef.id;
            } catch (error) {
                throw error;
            }
        },

        async update(id: string, data: Partial<AttendanceRecord>) {
            const docRef = doc(db, 'attendance', id);
            await updateDoc(docRef, convertToTimestamp(data as unknown as Record<string, unknown>));
        },

        async getTodayStatus(userId: string, organizationId: string): Promise<AttendanceRecord | null> {
            // Get the last record for this user today
            const startOfDay = new Date();
            startOfDay.setHours(0, 0, 0, 0);

            const q = query(
                collection(db, 'attendance'),
                where('organizationId', '==', organizationId), // Rule requires this filter
                where('userId', '==', userId),
                where('timestamp', '>=', Timestamp.fromDate(startOfDay)),
                orderBy('timestamp', 'desc'),
                limit(1)
            );

            const snapshot = await getDocs(q);
            if (snapshot.empty) return null;
            return { id: snapshot.docs[0].id, ...convertTimestamp(snapshot.docs[0].data()) } as AttendanceRecord;
        },

        async getHistory(organizationId: string, limitCount = 50, branchId?: string): Promise<AttendanceRecord[]> {
            let q = query(
                collection(db, 'attendance'),
                where('organizationId', '==', organizationId),
                orderBy('timestamp', 'desc')
            );

            if (branchId) {
                q = query(q, where('branchId', '==', branchId));
            }

            q = query(q, limit(limitCount));

            const snapshot = await getDocs(q);
            return snapshot.docs.map(doc => ({
                id: doc.id,
                ...convertTimestamp(doc.data())
            } as AttendanceRecord));
        },

        subscribeHistory(organizationId: string, callback: (records: AttendanceRecord[]) => void, branchId?: string) {
            let q = query(
                collection(db, 'attendance'),
                where('organizationId', '==', organizationId),
                orderBy('timestamp', 'desc'),
                limit(50)
            );

            if (branchId) {
                q = query(q, where('branchId', '==', branchId));
            }

            return onSnapshot(q, (snapshot) => {
                const records = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...convertTimestamp(doc.data())
                } as AttendanceRecord));
                callback(records);
            });
        },

        async getAttendanceReport(organizationId: string, startDate: Date, endDate: Date, branchId?: string): Promise<AttendanceRecord[]> {
            let q = query(
                collection(db, 'attendance'),
                where('organizationId', '==', organizationId),
                where('timestamp', '>=', Timestamp.fromDate(startDate)),
                where('timestamp', '<=', Timestamp.fromDate(endDate)),
                orderBy('timestamp', 'desc')
            );

            if (branchId) {
                // Note: Firestore requires composite index for equality (branchId) + range (timestamp).
                q = query(q, where('branchId', '==', branchId));
            }

            const snapshot = await getDocs(q);
            return snapshot.docs.map(doc => ({
                id: doc.id,
                ...convertTimestamp(doc.data())
            } as AttendanceRecord));
        },

        subscribeAttendanceReport(
            organizationId: string,
            startDate: Date,
            endDate: Date,
            callback: (records: AttendanceRecord[]) => void,
            branchId?: string
        ) {
            let q = query(
                collection(db, 'attendance'),
                where('organizationId', '==', organizationId),
                where('timestamp', '>=', Timestamp.fromDate(startDate)),
                where('timestamp', '<=', Timestamp.fromDate(endDate)),
                orderBy('timestamp', 'desc')
            );

            if (branchId) {
                q = query(q, where('branchId', '==', branchId));
            }

            return onSnapshot(q, (snapshot) => {
                const records = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...convertTimestamp(doc.data())
                } as AttendanceRecord));
                callback(records);
            });
        },

        async delete(id: string) {
            await deleteDoc(doc(db, 'attendance', id));
        }
    },

    // Stock Transactions Collection
    stockTransactions: {
        async add(transaction: Omit<StockTransaction, 'id'>) {
            const docRef = await addDoc(collection(db, 'stockTransactions'), convertToTimestamp(transaction));
            return docRef.id;
        },

        async toArray(organizationId: string): Promise<StockTransaction[]> {
            const q = query(collection(db, 'stockTransactions'), where('organizationId', '==', organizationId), orderBy('timestamp', 'desc'));
            const querySnapshot = await getDocs(q);
            return querySnapshot.docs.map(doc => ({
                id: doc.id,
                ...convertTimestamp(doc.data())
            } as StockTransaction));
        },

        subscribe(organizationId: string, branchId: string | null, callback: (transactions: StockTransaction[]) => void, onError?: (error: Error) => void, options: { limit?: number, startDate?: Date, endDate?: Date } = {}) {
            let q = query(
                collection(db, 'stockTransactions'),
                where('organizationId', '==', organizationId),
                orderBy('timestamp', 'desc')
            );

            if (branchId) {
                q = query(q, where('branchId', '==', branchId));
            }

            if (options.startDate) {
                q = query(q, where('timestamp', '>=', Timestamp.fromDate(options.startDate)));
            }
            if (options.endDate) {
                q = query(q, where('timestamp', '<=', Timestamp.fromDate(options.endDate)));
            }

            // Apply limit options
            if (options.limit) {
                q = query(q, limit(options.limit));
            } else if (!options.startDate && !options.endDate) {
                // Default fallback if no options provided
                q = query(q, limit(100));
            }

            return onSnapshot(q, (snapshot) => {
                const transactions = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...convertTimestamp(doc.data())
                } as StockTransaction));
                callback(transactions);
            }, (error) => {
                if (onError) onError(error);
                else console.error("Stock transactions subscription error:", error);
            });
        }
    },

    // Kitchen Orders Collection
    kitchenOrders: {
        async add(order: Omit<KitchenOrder, 'id'>): Promise<Record<string, string>> {
            try {
                // Group items by kitchenId
                const itemsByKitchen: Record<string, OrderItem[]> = {};

                order.items.forEach(item => {
                    const kId = item.kitchenId || 'default';
                    if (!itemsByKitchen[kId]) {
                        itemsByKitchen[kId] = [];
                    }
                    itemsByKitchen[kId].push(item);
                });

                const kitchenIds = Object.keys(itemsByKitchen);
                const idsMap: Record<string, string> = {};

                // If only one kitchen (or default)
                if (kitchenIds.length === 1) {
                    const kId = kitchenIds[0];
                    const docRef = await addDoc(collection(db, 'kitchenOrders'), convertToTimestamp({
                        ...order,
                        kitchenId: kId === 'default' ? "" : kId
                    }));
                    idsMap[kId] = docRef.id;
                    return idsMap;
                }

                // If multiple kitchens, create separate orders
                for (const kId of kitchenIds) {
                    const docRef = await addDoc(collection(db, 'kitchenOrders'), convertToTimestamp({
                        ...order,
                        items: itemsByKitchen[kId],
                        kitchenId: kId === 'default' ? "" : kId
                    }));
                    idsMap[kId] = docRef.id;
                }
                return idsMap;
            } catch (error) {
                console.error("Error adding kitchen order:", error);
                throw error;
            }
        },

        async update(id: string, data: Partial<KitchenOrder>) {
            const docRef = doc(db, 'kitchenOrders', id);
            await updateDoc(docRef, convertToTimestamp(data));
        },

        async markAsServedByCustomer(customerId: string, organizationId: string) {
            const q = query(
                collection(db, 'kitchenOrders'),
                where('organizationId', '==', organizationId),
                where('customerId', '==', customerId),
                where('status', 'in', ['new', 'cooking', 'ready'])
            );
            const snapshot = await getDocs(q);
            const updates = snapshot.docs.map(doc =>
                updateDoc(doc.ref, { status: 'served' })
            );
            await Promise.all(updates);
        },

        async cancelByCustomer(customerId: string, organizationId: string) {
            const q = query(
                collection(db, 'kitchenOrders'),
                where('organizationId', '==', organizationId),
                where('customerId', '==', customerId),
                where('status', 'in', ['new', 'cooking', 'ready'])
            );
            const snapshot = await getDocs(q);
            const updates = snapshot.docs.map(doc =>
                updateDoc(doc.ref, { status: 'cancelled' })
            );
            await Promise.all(updates);
        },

        subscribe(branchId: string, organizationId: string, callback: (orders: KitchenOrder[]) => void) {
            const q = query(
                collection(db, 'kitchenOrders'),
                where('branchId', '==', branchId),
                where('organizationId', '==', organizationId),
                // We want to see active orders. 'served' usually means done and delivered, so maybe filter those out or keep them for history?
                // For now let's just show active ones
                where('status', 'in', ['new', 'cooking', 'ready', 'cancelled'])
            );
            return onSnapshot(q, (snapshot) => {
                const orders = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...convertTimestamp(doc.data())
                } as KitchenOrder));
                // Client-side sort by time
                orders.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
                callback(orders);
            });
        }
    },

    // Kitchens Collection
    kitchens: {
        async add(kitchen: Omit<Kitchen, 'id' | 'createdAt' | 'isActive'>) {
            const docRef = await addDoc(collection(db, 'kitchens'), {
                ...kitchen,
                createdAt: Timestamp.now(),
                isActive: true
            });
            return docRef.id;
        },

        async update(id: string, data: Partial<Kitchen>) {
            const docRef = doc(db, 'kitchens', id);
            await updateDoc(docRef, data);
        },

        async delete(id: string) {
            const docRef = doc(db, 'kitchens', id);
            await deleteDoc(docRef);
        },

        async getAll(organizationId: string, branchId: string): Promise<Kitchen[]> {
            const q = query(
                collection(db, 'kitchens'),
                where('organizationId', '==', organizationId),
                where('branchId', '==', branchId)
            );
            const snapshot = await getDocs(q);
            return snapshot.docs.map(doc => ({
                id: doc.id,
                ...convertTimestamp(doc.data())
            } as Kitchen));
        },

        subscribe(organizationId: string, branchId: string, callback: (kitchens: Kitchen[]) => void) {
            const q = query(
                collection(db, 'kitchens'),
                where('organizationId', '==', organizationId),
                where('branchId', '==', branchId)
            );
            return onSnapshot(q, (snapshot) => {
                const kitchens = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...convertTimestamp(doc.data())
                } as Kitchen));
                callback(kitchens.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()));
            });
        }
    }
};

// Export as default for compatibility
export default firestore;
