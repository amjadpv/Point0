import { Dialog } from "../ui/Dialog";
import { ThermalTemplate } from "../features/templates/ThermalTemplate";
import { ClassicTemplate } from "../features/templates/ClassicTemplate";
import { ModernTemplate } from "../features/templates/ModernTemplate";
import type { Sale } from "../../db/firestore";
import type { Branch } from "../../db/firestore";

interface TemplatePreviewModalProps {
    isOpen: boolean;
    onClose: () => void;
    template: 'thermal' | 'classic' | 'modern';
    branch: Branch;
}

const dummySale: Sale = {
    id: "PREVIEW-123",
    items: [
        {
            productId: "p1",
            productName: "Sample Item 1",
            quantity: 2,
            price: 250,
        },
        {
            productId: "p2",
            productName: "Sample Item 2",
            quantity: 1,
            price: 150,
        }
    ],
    totalAmount: 650,
    subtotalAmount: 650,
    discountAmount: 0,
    taxAmount: 0,
    timestamp: new Date(),
    customerName: "John Doe",
    customerId: "preview-cust",
    mobile: "9876543210",
    status: "completed",
    branchId: "branch-1",
    organizationId: "org-1",
    salespersonId: "sales-1",
    salespersonName: "Admin",
    syncedToSheets: false,
    diningMode: "takeaway",
    paymentMethod: 'cash'
};

export function TemplatePreviewModal({ isOpen, onClose, template, branch }: TemplatePreviewModalProps) {
    if (!isOpen) return null;

    return (
        <Dialog
            isOpen={isOpen}
            onClose={onClose}
            title={`Template Preview: ${template.charAt(0).toUpperCase() + template.slice(1)}`}
            className="max-w-screen-lg w-full"
        >
            <div className="bg-gray-100 p-4 rounded-lg flex justify-center overflow-auto max-h-[80vh]">
                <div
                    className={`bg-white shadow-lg transition-all duration-200 ${template === 'thermal' ? '' : 'origin-top scale-[0.85]'
                        }`}
                    style={{
                        // For A4 templates, we scale slightly to fit nicely on standard laptops
                        // but keep it readable.
                        marginBottom: template !== 'thermal' ? '-15%' : '0'
                    }}
                >
                    {template === 'thermal' && <ThermalTemplate sale={dummySale} branch={branch} companyName="Preview Company" />}
                    {template === 'classic' && <ClassicTemplate sale={dummySale} branch={branch} companyName="Preview Company" />}
                    {template === 'modern' && <ModernTemplate sale={dummySale} branch={branch} companyName="Preview Company" />}
                </div>
            </div>
        </Dialog>
    );
}
