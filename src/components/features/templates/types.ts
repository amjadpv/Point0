import type { Sale, Branch } from "../../../db/firestore";

export interface InvoiceTemplateProps {
    sale: Sale;
    branch?: Branch | null;
    logoUrl?: string | null;
    companyName?: string; // NEW: Organization/Company name
}
