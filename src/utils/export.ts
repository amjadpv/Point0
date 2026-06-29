import type { Sale, OrderItem } from "../db/firestore";

export function exportSalesToCSV(sales: Sale[]) {
    if (sales.length === 0) return;

    const headers = ["Sale ID", "Date", "Time", "Customer", "Items", "Total Amount"];

    const rows = sales.map(sale => {
        const date = sale.timestamp.toLocaleDateString();
        const time = sale.timestamp.toLocaleTimeString();
        const itemsSummary = sale.items.map((i: OrderItem) => `${i.quantity}x ${i.productName}`).join("; ");

        return [
            sale.id,
            date,
            time,
            `"${sale.customerName}"`, // Quote to handle commas
            `"${itemsSummary}"`,
            sale.totalAmount.toFixed(2)
        ].join(",");
    });

    const csvContent = [headers.join(","), ...rows].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `sales_export_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
