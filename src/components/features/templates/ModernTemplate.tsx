import type { InvoiceTemplateProps } from "./types";


export function ModernTemplate({ sale, branch, logoUrl, companyName }: InvoiceTemplateProps) {
    return (
        <div className="w-[210mm] mx-auto bg-white text-slate-800 p-0 font-sans min-h-[297mm] flex flex-col">
            {/* Colored Header */}
            <div className="bg-slate-900 text-white p-10 flex justify-between items-center">
                <div>
                    {logoUrl && <img src={logoUrl} alt="Logo" className="h-14 w-auto mb-4 object-contain brightness-0 invert" />}
                    <h1 className="text-3xl font-bold mb-1">{companyName || branch?.name || "INVOICE"}</h1>
                    {branch?.location && (
                        <p className="text-slate-300 text-sm opacity-80">{branch.location}</p>
                    )}
                </div>
                <div className="text-right">
                    <p className="text-xs uppercase tracking-widest text-slate-400 mb-1">Invoice Amount</p>
                    <p className="text-4xl font-light">₹{sale.totalAmount.toFixed(2)}</p>
                </div>
            </div>

            <div className="p-10 flex-1">
                <div className="flex justify-between mb-12">
                    <div>
                        <p className="text-xs uppercase tracking-widest text-slate-400 mb-2">Billed To</p>
                        <h3 className="text-xl font-semibold mb-1">{sale.customerName}</h3>
                        {sale.mobile && <p className="text-slate-500 text-sm">{sale.mobile}</p>}
                    </div>
                    <div className="text-right">
                        <div className="mb-2">
                            <span className="text-xs uppercase tracking-widest text-slate-400 mr-4">Invoice No</span>
                            <span className="font-mono font-medium">#{(sale.id || "Unknown").slice(-6).toUpperCase()}</span>
                        </div>
                        <div>
                            <span className="text-xs uppercase tracking-widest text-slate-400 mr-4">Date</span>
                            <span>{sale.timestamp.toLocaleDateString()}</span>
                        </div>
                        {sale.diningMode === 'dine-in' && (
                            <div className="mt-2 text-slate-500 text-sm">
                                Table: {sale.tableName}
                            </div>
                        )}
                    </div>
                </div>

                <table className="w-full text-sm mb-12">
                    <thead>
                        <tr className="border-b-2 border-primary/20 text-left text-primary/80">
                            <th className="py-4 pl-4 font-semibold w-[40%]">Item Description</th>
                            <th className="py-4 text-center font-semibold w-[15%]">Qty</th>
                            <th className="py-4 text-right font-semibold w-[20%]">Price</th>
                            <th className="py-4 text-right pr-4 font-semibold w-[25%]">Amount</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                        {sale.items.map((item, index) => (
                            <tr key={index}>
                                <td className="py-4 pl-4 font-medium text-gray-800">{item.productName}</td>
                                <td className="py-4 text-center text-gray-600">{item.quantity}</td>
                                <td className="py-4 text-right text-gray-600">₹{item.price.toFixed(2)}</td>
                                <td className="py-4 text-right pr-4 font-semibold text-gray-800">₹{(item.price * item.quantity).toFixed(2)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                <div className="flex flex-col items-end px-8 mb-8">
                    <div className="w-1/2 space-y-3">
                        <div className="flex justify-between text-gray-600">
                            <span>Total Qty</span>
                            <span className="font-medium text-gray-800">{sale.items.reduce((sum, item) => sum + item.quantity, 0)}</span>
                        </div>
                        <div className="flex justify-between text-gray-600">
                            <span>Subtotal</span>
                            <span className="font-medium text-gray-800">₹{(sale.subtotalAmount || 0).toFixed(2)}</span>
                        </div>
                        {sale.discountAmount !== undefined && sale.discountAmount > 0 && (
                            <div className="flex justify-between text-red-500">
                                <span>Discount</span>
                                <span className="font-medium">-₹{sale.discountAmount.toFixed(2)}</span>
                            </div>
                        )}
                        {sale.taxAmount !== undefined && sale.taxAmount > 0 && (
                            <div className="flex justify-between text-gray-600">
                                <span>GST</span>
                                <span className="font-medium text-gray-800">₹{sale.taxAmount.toFixed(2)}</span>
                            </div>
                        )}
                        <div className="flex justify-between text-gray-600">
                            <span>Round off</span>
                            <span className="font-medium text-gray-800">
                                ₹{(
                                    sale.totalAmount -
                                    ((sale.subtotalAmount || 0) + (sale.taxAmount || 0) - (sale.discountAmount || 0))
                                ).toFixed(2)}
                            </span>
                        </div>
                        <div className="flex justify-between pt-4 border-t border-gray-100">
                            <span className="text-xl font-bold text-gray-900">Total</span>
                            <span className="text-xl font-bold text-primary">₹{sale.totalAmount.toFixed(2)}</span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="bg-slate-50 p-10 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                <p>Thank you for choosing {companyName || branch?.name || "us"}. We hope to see you again soon.</p>
                <div className="flex items-center gap-1 opacity-50 scale-75 origin-bottom mt-2">
                    <div className="w-3 h-3 rounded-full bg-slate-400"></div>
                    <span className="font-bold text-slate-500">Powered by Point0</span>
                </div>
            </div>
        </div>
    );
}
