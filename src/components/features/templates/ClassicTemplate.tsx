import type { InvoiceTemplateProps } from "./types";


export function ClassicTemplate({ sale, branch, logoUrl, companyName }: InvoiceTemplateProps) {
    return (
        <div className="w-[210mm] mx-auto bg-white text-black p-12 font-serif">
            <div className="flex justify-between items-start border-b-2 border-black pb-4 mb-8">
                <div>
                    {logoUrl && <img src={logoUrl} alt="Logo" className="h-16 w-auto mb-4 object-contain" />}
                    <h1 className="text-4xl font-bold uppercase tracking-wider mb-2">{companyName || branch?.name || "INVOICE"}</h1>
                    {branch?.location && (
                        <p className="text-sm text-gray-600 max-w-xs">{branch.location}</p>
                    )}
                </div>
                <div className="text-right">
                    <p className="text-sm font-bold">INVOICE</p>
                    <p className="font-mono text-lg">#{(sale.id || "Unknown").slice(-6).toUpperCase()}</p>
                    <p className="text-sm text-gray-600 mt-1">{sale.timestamp.toLocaleString()}</p>
                </div>
            </div>

            <div className="mb-8">
                <h3 className="text-sm font-bold border-b border-gray-300 mb-2 uppercase text-gray-500">Bill To:</h3>
                <p className="font-bold text-lg">{sale.customerName}</p>
                {sale.mobile && <p className="text-gray-600">Mobile: {sale.mobile}</p>}
                {sale.diningMode === 'dine-in' && (
                    <p className="text-gray-600">Table: {sale.tableName}</p>
                )}
            </div>

            <table className="w-full text-sm mb-8 border-collapse">
                <thead>
                    <tr className="border-b-2 border-black text-left">
                        <th className="py-3 font-bold uppercase w-[40%]">Description</th>
                        <th className="py-3 text-right font-bold uppercase w-[15%]">Qty</th>
                        <th className="py-3 text-right font-bold uppercase w-[20%]">Unit Price</th>
                        <th className="py-3 text-right font-bold uppercase w-[25%]">Amount</th>
                    </tr>
                </thead>
                <tbody>
                    {sale.items.map((item, index) => (
                        <tr key={index} className="border-b border-gray-200">
                            <td className="py-3">{item.productName}</td>
                            <td className="py-3 text-right align-top">{item.quantity}</td>
                            <td className="py-3 text-right align-top">₹{item.price.toFixed(2)}</td>
                            <td className="py-3 text-right font-medium align-top">₹{(item.price * item.quantity).toFixed(2)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>

            <div className="flex flex-col items-end gap-2 mb-12">
                <div className="flex justify-between w-64 text-sm border-b border-gray-100 py-1">
                    <span className="text-gray-600">Total Qty:</span>
                    <span>{sale.items.reduce((sum, item) => sum + item.quantity, 0)}</span>
                </div>
                <div className="flex justify-between w-64 text-sm border-b border-gray-100 py-1">
                    <span className="text-gray-600">Subtotal:</span>
                    <span>₹{(sale.subtotalAmount || 0).toFixed(2)}</span>
                </div>
                {sale.discountAmount !== undefined && sale.discountAmount > 0 && (
                    <div className="flex justify-between w-64 text-sm border-b border-gray-100 py-1 text-red-600">
                        <span>Discount:</span>
                        <span>-₹{sale.discountAmount.toFixed(2)}</span>
                    </div>
                )}
                {sale.taxAmount !== undefined && sale.taxAmount > 0 && (
                    <div className="flex justify-between w-64 text-sm border-b border-gray-100 py-1">
                        <span className="text-gray-600">GST:</span>
                        <span>₹{sale.taxAmount.toFixed(2)}</span>
                    </div>
                )}
                <div className="flex justify-between w-64 text-sm border-b border-gray-100 py-1">
                    <span className="text-gray-600">Round off:</span>
                    <span>
                        ₹{(
                            sale.totalAmount -
                            ((sale.subtotalAmount || 0) + (sale.taxAmount || 0) - (sale.discountAmount || 0))
                        ).toFixed(2)}
                    </span>
                </div>
                <div className="flex justify-between w-64 font-bold text-xl mt-2 border-t-2 border-black pt-2">
                    <span>Total:</span>
                    <span>₹{sale.totalAmount.toFixed(2)}</span>
                </div>
            </div>

            <div className="text-center text-sm text-gray-500 mt-auto pt-12 border-t border-gray-200 flex flex-col items-center gap-2">
                <p>Thank you for your business.</p>
                <div className="flex items-center gap-1 opacity-50 scale-75 origin-bottom">
                    <div className="w-4 h-4 rounded-full bg-gray-400"></div>
                    <span className="font-bold text-gray-500">Powered by Point0</span>
                </div>
            </div>
        </div>
    );
}
