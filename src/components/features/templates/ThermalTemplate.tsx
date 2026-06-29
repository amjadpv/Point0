import type { InvoiceTemplateProps } from "./types";

/**
 * ThermalTemplate Component
 * 
 * Renders a receipt layout optimized for 80mm thermal printers.
 * Displays transaction details including company info, customer details,
 * itemized list, financial breakdown (tax, discount, rounding), and footer.
 * 
 * @param {InvoiceTemplateProps} props - Component properties
 * @param {Sale} props.sale - The sale transaction data object
 * @param {Branch} props.branch - Branch information where sale occurred
 * @param {string} props.logoUrl - URL for the company logo
 * @param {string} props.companyName - Name of the organization
 */
export function ThermalTemplate({ sale, branch, logoUrl, companyName }: InvoiceTemplateProps) {
    return (
        // Main container with 80mm width constraint and styling for thermal printing
        <div className="w-[80mm] mx-auto bg-white text-black p-2 font-mono text-xs leading-tight">

            {/* Header Section: Logo, Company Name, Location, Invoice Info */}
            <div className="text-center mb-4">
                {logoUrl && <img src={logoUrl} alt="Logo" className="h-12 w-auto mx-auto mb-2 object-contain grayscale" />}
                <h1 className="text-xl font-bold uppercase tracking-wide mb-1">{companyName || branch?.name || "POS System"}</h1>
                {branch?.location && (
                    <p className="text-[10px] text-gray-600 mb-1">{branch.location}</p>
                )}
                {/* Dashed separator for visual break */}
                <div className="border-t border-b border-dashed border-gray-400 py-1 my-2">
                    <p>Inv: {(sale.id || "Unknown").slice(-6).toUpperCase()}</p>
                    <p>{sale.timestamp.toLocaleString()}</p>
                </div>
            </div>

            {/* Customer & Order Details Section */}
            <div className="mb-4 text-[11px]">
                <p><strong>Cust:</strong> {sale.customerName}</p>
                {sale.mobile && <p><strong>Mob:</strong> {sale.mobile}</p>}
                {sale.diningMode === 'dine-in' && (
                    <p><strong>Table:</strong> {sale.tableName}</p>
                )}
            </div>

            {/* Items Table: Fixed width columns for alignment */}
            <table className="w-full text-left mb-4 table-fixed">
                <thead>
                    <tr className="border-b border-black">
                        <th className="py-1 w-[40%]">Item</th>
                        <th className="py-1 text-right w-[15%]">Qty</th>
                        <th className="py-1 text-right w-[20%]">Price</th>
                        <th className="py-1 text-right w-[25%]">Amount</th>
                    </tr>
                </thead>
                <tbody>
                    {sale.items.map((item, index) => (
                        <tr key={index}>
                            <td className="py-1 pr-1 truncate text-[10px]">{item.productName}</td>
                            <td className="py-1 text-right align-top">{item.quantity}</td>
                            <td className="py-1 text-right align-top">{item.price.toFixed(2)}</td>
                            <td className="py-1 text-right align-top">{(item.price * item.quantity).toFixed(2)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>

            {/* Financial Totals Section */}
            <div className="flex flex-col items-end gap-1 mb-4 border-t border-dashed border-gray-400 pt-2 text-[10px]">
                <div className="flex justify-between w-full">
                    <span>Total Qty:</span>
                    <span>{sale.items.reduce((sum, item) => sum + item.quantity, 0)}</span>
                </div>
                <div className="flex justify-between w-full">
                    <span>Sub Total:</span>
                    <span>{(sale.subtotalAmount || 0).toFixed(2)}</span>
                </div>
                {sale.discountAmount !== undefined && sale.discountAmount > 0 && (
                    <div className="flex justify-between w-full">
                        <span>Discount:</span>
                        <span>-{sale.discountAmount.toFixed(2)}</span>
                    </div>
                )}
                {sale.taxAmount !== undefined && sale.taxAmount > 0 && (
                    <div className="flex justify-between w-full">
                        <span>GST:</span>
                        <span>{sale.taxAmount.toFixed(2)}</span>
                    </div>
                )}

                {/* Round Off Calculation: Difference between final total and calculated components */}
                <div className="flex justify-between w-full">
                    <span>Round off:</span>
                    <span>
                        {(
                            sale.totalAmount -
                            ((sale.subtotalAmount || 0) + (sale.taxAmount || 0) - (sale.discountAmount || 0))
                        ).toFixed(2)}
                    </span>
                </div>

                {/* Grand Total Display */}
                <div className="flex justify-between w-full font-bold text-sm border-t border-dashed border-gray-400 pt-1 mt-1">
                    <span>Grand Total:</span>
                    <span>{sale.totalAmount.toFixed(2)}</span>
                </div>
            </div>

            {/* Footer Section: Thank You Message & Branding */}
            <div className="text-center text-[10px] mt-6 flex flex-col items-center gap-1">
                <p>Thank you for visiting!</p>
                <div className="flex items-center gap-1 opacity-50 mt-2 scale-75 origin-bottom">
                    <div className="w-3 h-3 rounded-full bg-slate-400"></div>
                    <span className="font-bold text-slate-500">Powered by Point0</span>
                </div>
            </div>
        </div>
    );
}
