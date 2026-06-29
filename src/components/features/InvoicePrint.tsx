import type { Sale } from "../../db/firestore";
import { useBranch } from "../../contexts/BranchContext";
import { ThermalTemplate } from "./templates/ThermalTemplate";
import { ClassicTemplate } from "./templates/ClassicTemplate";
import { ModernTemplate } from "./templates/ModernTemplate";
import { useState, useEffect } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { firestore } from "../../db/firestore";
import { consolidateOrderItems } from "../../utils/itemUtils";

interface InvoicePrintProps {
    sale: Sale;
}

export function InvoicePrint({ sale }: InvoicePrintProps) {
    const { currentBranch } = useBranch();
    const { userProfile } = useAuth();
    const [logoUrl, setLogoUrl] = useState<string | null>(null);
    const [companyName, setCompanyName] = useState<string>('');

    useEffect(() => {
        const fetchOrgDetails = async () => {
            if (userProfile?.organizationId) {
                try {
                    const org = await firestore.organizations.get(userProfile.organizationId);
                    if (org) {
                        if (org.logoUrl) setLogoUrl(org.logoUrl);
                        if (org.name) setCompanyName(org.name);
                    }
                } catch (error) {
                    console.error("Failed to fetch organization details:", error);
                }
            }
        };
        fetchOrgDetails();
    }, [userProfile?.organizationId]);

    if (!sale) return null;

    const template = currentBranch?.invoiceTemplate || 'thermal';
    const consolidatedSale = {
        ...sale,
        items: consolidateOrderItems(sale.items)
    };

    return (
        <div className="hidden print:block bg-white text-black">
            {template === 'thermal' && <ThermalTemplate sale={consolidatedSale} branch={currentBranch} logoUrl={logoUrl} companyName={companyName} />}
            {template === 'classic' && <ClassicTemplate sale={consolidatedSale} branch={currentBranch} logoUrl={logoUrl} companyName={companyName} />}
            {template === 'modern' && <ModernTemplate sale={consolidatedSale} branch={currentBranch} logoUrl={logoUrl} companyName={companyName} />}
        </div>
    );
}
