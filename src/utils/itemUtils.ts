import type { OrderItem } from "../db/firestore";

/**
 * Consolidates an array of OrderItems by grouping identical products.
 * This is used for generating bills/invoices where multiple rounds of the same item
 * should appear as a single line with aggregated quantity and price.
 */
export function consolidateOrderItems(items: OrderItem[]): OrderItem[] {
    const consolidatedMap = new Map<string, OrderItem>();

    items.forEach(item => {
        // Use productId as key, or productName if it's a custom item
        const key = item.productId || item.productName;

        const existing = consolidatedMap.get(key);
        if (existing) {
            existing.quantity += item.quantity;
            // Notes could be merged if needed, but usually not required for invoices
            if (item.note && item.note !== existing.note) {
                existing.note = existing.note ? `${existing.note}; ${item.note}` : item.note;
            }
        } else {
            // Clone the item to avoid modifying the original order state
            consolidatedMap.set(key, { ...item });
        }
    });

    return Array.from(consolidatedMap.values());
}
