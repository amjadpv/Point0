import { useState, useEffect } from "react";
import { Button } from "../ui/Button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../ui/Card";
import { Input } from "../ui/Input";
import { Building2 } from "lucide-react";
import { useOrganization } from "../../contexts/OrganizationContext";
import { useAuth } from "../../contexts/AuthContext";

interface CompanyDetailsProps {
    showInfo?: (message: string) => void;
    isReadOnly?: boolean;
}

export function CompanyDetails({ showInfo, isReadOnly }: CompanyDetailsProps) {
    const { currentOrganization, updateOrganization } = useOrganization();
    const { userProfile } = useAuth();

    // Organization Form State
    const [orgName, setOrgName] = useState("");
    const [orgContact, setOrgContact] = useState("");
    const [orgAddress, setOrgAddress] = useState("");
    const [isUpdatingOrg, setIsUpdatingOrg] = useState(false);

    // Initialize form when organization data is loaded
    const [lastInitOrgId, setLastInitOrgId] = useState<string | null>(null);

    // Initialize form ONLY when organization ID changes (prevents overwriting while typing)
    useEffect(() => {
        if (currentOrganization && currentOrganization.id !== lastInitOrgId) {
            setOrgName(currentOrganization.name);
            setOrgContact(currentOrganization.contactNumbers.join(", "));
            setOrgAddress(currentOrganization.address || "");
            setLastInitOrgId(currentOrganization.id);
        }
    }, [currentOrganization, lastInitOrgId]);

    const handleUpdateOrganization = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!currentOrganization || isReadOnly) return;

        setIsUpdatingOrg(true);
        try {
            const contactNumbers = orgContact.split(",").map(num => num.trim()).filter(Boolean);

            await updateOrganization(currentOrganization.id, {
                name: orgName,
                contactNumbers,
                address: orgAddress
            });
            if (showInfo) {
                showInfo("Company details updated successfully.");
            } else {
                alert("Company details updated successfully.");
            }
        } catch (error) {
            console.error("Failed to update organization:", error);
            if (showInfo) {
                showInfo("Failed to update company details.");
            } else {
                alert("Failed to update company details.");
            }
        } finally {
            setIsUpdatingOrg(false);
        }
    };

    if (!currentOrganization) return null;

    return (
        <Card className="border-transparent bg-white/60">
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Building2 className="h-5 w-5 text-primary" />
                    Company Details
                </CardTitle>
                <CardDescription>
                    {isReadOnly ? "View your business information" : "Update your business information"}
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleUpdateOrganization} className="space-y-4">
                    <div className="space-y-2">
                        <label htmlFor="orgName" className="text-sm font-medium text-slate-700">
                            Company Name
                        </label>
                        <Input
                            id="orgName"
                            value={orgName}
                            onChange={(e) => setOrgName(e.target.value)}
                            placeholder="Company Name"
                            required
                            disabled={isReadOnly}
                        />
                    </div>
                    <div className="space-y-2">
                        <label htmlFor="orgContact" className="text-sm font-medium text-slate-700">
                            Contact Numbers
                        </label>
                        <Input
                            id="orgContact"
                            value={orgContact}
                            onChange={(e) => setOrgContact(e.target.value)}
                            placeholder="1234567890, 0987654321"
                            required
                            disabled={isReadOnly}
                        />
                        <p className="text-xs text-slate-500">Comma separated</p>
                    </div>
                    <div className="space-y-2">
                        <label htmlFor="orgAddress" className="text-sm font-medium text-slate-700">
                            Business Address
                        </label>
                        <Input
                            id="orgAddress"
                            value={orgAddress}
                            onChange={(e) => setOrgAddress(e.target.value)}
                            placeholder="123 Main St, City"
                            disabled={isReadOnly}
                        />
                    </div>
                    {!isReadOnly && (
                        <Button
                            type="submit"
                            disabled={isUpdatingOrg}
                            className="w-full"
                        >
                            {isUpdatingOrg ? "Updating..." : "Save Changes"}
                        </Button>
                    )}
                </form>
                {userProfile?.role === 'admin' && (
                    <div className="mt-6 pt-6 border-t border-slate-100">
                        <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                            Organization ID (Admin Only)
                        </label>
                        <div className="mt-1 flex items-center gap-2">
                            <code className="bg-slate-100 px-2 py-1 rounded text-sm text-slate-600 font-mono select-all">
                                {currentOrganization.id}
                            </code>
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
