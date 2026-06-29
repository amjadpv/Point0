import type { Sale } from "../db/firestore";
import { consolidateOrderItems } from "./itemUtils";

interface ReceiptOptions {
    width?: number; // Characters per line (usually 32 or 48)
    companyName?: string;
    address?: string;
    phone?: string;
    footerMessage?: string;
}

export const ReceiptGenerator = {
    generateText: (sale: Sale, options: ReceiptOptions = {}, template: 'thermal' | 'classic' | 'modern' = 'thermal'): string => {
        // Consolidate items for final billing
        const consolidatedItems = consolidateOrderItems(sale.items);
        const consolidatedSale = { ...sale, items: consolidatedItems };

        const ESC = '\x1B';
        const GS = '\x1D';
        const INIT = ESC + '@';
        const CENTER = ESC + 'a' + '\x01';
        const LEFT = ESC + 'a' + '\x00';
        const RIGHT = ESC + 'a' + '\x02';
        const BOLD_ON = ESC + 'E' + '\x01';
        const BOLD_OFF = ESC + 'E' + '\x00';
        const CUT = GS + 'V' + '\x41' + '\x00';
        const DBL_HEIGHT = ESC + '!' + '\x10';
        const NORMAL = ESC + '!' + '\x00';

        const width = options.width || 32;
        const line = "-".repeat(width);
        const doubleLine = "=".repeat(width);

        const formatLine = (left: string, right: string) => {
            const available = width - right.length;
            if (available < left.length) return left.slice(0, available - 1) + " " + right;
            return left.padEnd(available) + right;
        };

        const company = options.companyName || "POINT0 POS";

        let receipt = INIT;

        // --- HEADER ---
        if (template === 'modern') {
            // Modern: Clean, emphasized header
            receipt += CENTER + BOLD_ON + DBL_HEIGHT + (company).toUpperCase() + "\n" + NORMAL + BOLD_OFF;
            if (options.address) receipt += options.address + "\n";
            receipt += "\n";
            receipt += LEFT + "INVOICE NO: " + (consolidatedSale.id?.slice(-6).toUpperCase()) + "\n";
            receipt += "DATE: " + consolidatedSale.timestamp.toLocaleDateString() + "\n";
            receipt += line + "\n";
        } else if (template === 'classic') {
            // Classic: Traditional Invoice feel
            receipt += CENTER + BOLD_ON + "INVOICE" + "\n" + BOLD_OFF;
            receipt += company + "\n";
            if (options.address) receipt += options.address + "\n";
            receipt += doubleLine + "\n";

            receipt += LEFT;
            receipt += "Inv #: " + (consolidatedSale.id?.slice(-6).toUpperCase()) + "\n";
            receipt += "Date : " + consolidatedSale.timestamp.toLocaleString() + "\n";
        } else {
            // Thermal (Default): Matches User Image
            // 1. Company Name (Large, Centered)
            receipt += CENTER + BOLD_ON + DBL_HEIGHT + company + NORMAL + BOLD_OFF + "\n";
            if (options.address) receipt += NORMAL + CENTER + options.address + "\n";
            if (options.phone) receipt += CENTER + "Tel: " + options.phone + "\n";

            // 2. Separator, Inv Details, Separator
            receipt += line + "\n";
            receipt += CENTER + "Inv: " + (consolidatedSale.id?.slice(-6).toUpperCase()) + "\n";
            receipt += consolidatedSale.timestamp.toLocaleString() + "\n";
            receipt += line + "\n";

            // 3. Customer (Left)
            receipt += LEFT;
            receipt += BOLD_ON + "Cust: " + BOLD_OFF + consolidatedSale.customerName + "\n";
            if (consolidatedSale.mobile) receipt += "Mob: " + consolidatedSale.mobile + "\n";
            receipt += "\n";
        }

        // --- CUSTOMER (Bill To) ---
        if (template === 'classic' || template === 'modern') {
            receipt += "\n" + BOLD_ON + (template === 'modern' ? "BILLED TO:" : "BILL TO:") + BOLD_OFF + "\n";
            receipt += consolidatedSale.customerName + "\n";
            if (consolidatedSale.mobile) receipt += "Mob: " + consolidatedSale.mobile + "\n";
            if (consolidatedSale.diningMode === 'dine-in') receipt += "Table: " + consolidatedSale.tableName + "\n";
            receipt += line + "\n";
        } else {
            // Thermal: Customer details already printed above.
            // Just add a separator if needed or leave empty if the above section handles it.
            // receipt += line + "\n"; 
        }

        // --- ITEMS ---
        if (template === 'modern') {
            receipt += BOLD_ON + formatLine("ITEM", "AMOUNT") + BOLD_OFF + "\n";
        } else {
            // Thermal Items Header
            receipt += BOLD_ON + formatLine("Item", "Qt G%  Price  Amount") + BOLD_OFF + "\n";
            receipt += line + "\n";
        }

        consolidatedSale.items.forEach(item => {
            const total = (item.price * item.quantity).toFixed(2);
            if (template === 'thermal') {
                // Thermal: Single line format requested by user
                // Format: Name...... Qt G%  Price  Amount
                // Fixed widths for numbers to align columns
                const qtyW = 2;   // "99"
                const gstW = 3;   // "18%"
                const priceW = 6; // "999.00"
                const amtW = 7;   // "9999.00"
                const spacer = 1;

                // Calculate space reserved for numbers: Qty + sp + GST + sp + Price + sp + Amount
                const statsWidth = qtyW + spacer + gstW + spacer + priceW + spacer + amtW;

                // Remaining space for name
                const maxNameLen = width - statsWidth;

                let name = item.productName;
                if (name.length > maxNameLen) {
                    name = name.substring(0, maxNameLen - 1) + ".";
                }

                // Format numbers
                const qty = item.quantity.toString().padStart(qtyW);
                // GST: 18 -> "18%"
                const gst = (item.gstPercentage ? item.gstPercentage + "%" : "").padStart(gstW);
                const price = item.price.toFixed(2).padStart(priceW);
                const amt = total.padStart(amtW);

                // Construct line: Name (padded) + Qty + GST + Price + Amount
                receipt += name.padEnd(maxNameLen) + qty + " " + gst + " " + price + " " + amt + "\n";
            } else {
                const total = (item.price * item.quantity).toFixed(2);
                receipt += `${item.quantity}x ${item.productName}\n`;
                receipt += formatLine("   @" + item.price.toFixed(2), total) + "\n";
            }
        });

        receipt += (template === 'classic' ? doubleLine : line) + "\n";

        // --- TOTALS ---
        if (template === 'modern') {
            receipt += RIGHT;
            receipt += "Subtotal: " + (consolidatedSale.subtotalAmount || 0).toFixed(2) + "\n";
            if (consolidatedSale.discountAmount) receipt += "Discount: -" + consolidatedSale.discountAmount.toFixed(2) + "\n";
            if (consolidatedSale.taxAmount) receipt += "GST: " + consolidatedSale.taxAmount.toFixed(2) + "\n";
            receipt += "\n" + BOLD_ON + DBL_HEIGHT + "TOTAL: " + consolidatedSale.totalAmount.toFixed(2) + NORMAL + BOLD_OFF + "\n";
            receipt += LEFT;
        } else if (template === 'classic') {
            receipt += formatLine("Subtotal:", (consolidatedSale.subtotalAmount || 0).toFixed(2)) + "\n";
            if (consolidatedSale.discountAmount) receipt += formatLine("Discount:", "-" + consolidatedSale.discountAmount.toFixed(2)) + "\n";
            if (consolidatedSale.taxAmount) receipt += formatLine("GST:", consolidatedSale.taxAmount.toFixed(2)) + "\n";
            receipt += doubleLine + "\n";
            receipt += BOLD_ON + formatLine("TOTAL:", consolidatedSale.totalAmount.toFixed(2)) + BOLD_OFF + "\n";
            receipt += doubleLine + "\n";
        } else {
            // Thermal Totals
            if (consolidatedSale.items) {
                const totalQty = consolidatedSale.items.reduce((acc, item) => acc + item.quantity, 0);
                receipt += formatLine("Total Qty:", totalQty.toString()) + "\n";
            }
            receipt += formatLine("Sub Total:", (consolidatedSale.subtotalAmount || 0).toFixed(2)) + "\n";
            if (consolidatedSale.discountAmount) receipt += formatLine("Discount:", "-" + consolidatedSale.discountAmount.toFixed(2)) + "\n";
            if (consolidatedSale.taxAmount) receipt += formatLine("GST:", consolidatedSale.taxAmount.toFixed(2)) + "\n";

            // Round off
            const roundOff = consolidatedSale.totalAmount - ((consolidatedSale.subtotalAmount || 0) + (consolidatedSale.taxAmount || 0) - (consolidatedSale.discountAmount || 0));
            if (Math.abs(roundOff) > 0.00) {
                receipt += formatLine("Round off:", roundOff.toFixed(2)) + "\n";
            }

            receipt += line + "\n";
            receipt += BOLD_ON + DBL_HEIGHT;
            receipt += formatLine("Grand Total:", consolidatedSale.totalAmount.toFixed(2));
            receipt += NORMAL + BOLD_OFF + "\n";
        }

        // --- FOOTER ---
        receipt += "\n";
        if (template === 'classic') {
            receipt += CENTER + "Thank you for your business.\n";
        } else if (template === 'modern') {
            receipt += CENTER + "Thank you for choosing us.\n";
        } else {
            receipt += CENTER + "Thank you for visiting!\n";
            receipt += "\n";
            receipt += CENTER + "Powered by Point0\n";
        }

        receipt += "\n\n\n\n"; // Feed
        receipt += CUT;

        return receipt;
    }
};
