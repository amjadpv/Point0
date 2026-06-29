import { useState } from "react";
import { useAuth } from "../contexts/AuthContext";
// useBranch removed
import { Button } from "../components/ui/Button";
import { Dialog } from "../components/ui/Dialog";
import { CompanyDetails } from "../components/settings/CompanyDetails";
import { BranchSettings } from "../components/settings/BranchSettings";
import { KitchenSettings } from "../components/settings/KitchenSettings";
import { DangerZone } from "../components/settings/DangerZone";
import { AboutSection, BranchManagementLink } from "../components/settings/AboutSection";
import { PrinterSettings } from "../components/settings/PrinterSettings";

export default function Settings() {
    const { userProfile } = useAuth();
    // currentBranch accessed in child components handled by context
    const isAdmin = userProfile?.role === "admin";
    const isManager = userProfile?.role === "manager";

    // Custom Confirm Dialog State
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [confirmMessage, setConfirmMessage] = useState("");
    const [confirmAction, setConfirmAction] = useState<() => Promise<void> | void>(() => { });
    const [confirmLoading, setConfirmLoading] = useState(false);
    const [dialogType, setDialogType] = useState<'info' | 'confirm'>('confirm');

    const showInfo = (message: string) => {
        setDialogType('info');
        setConfirmMessage(message);
        setConfirmAction(() => () => setConfirmOpen(false));
        // 'info' dialogs just close on OK
        setConfirmOpen(true);
    };

    const triggerConfirm = (message: string, action: () => Promise<void> | void) => {
        setDialogType('confirm');
        setConfirmMessage(message);
        setConfirmAction(() => action);
        setConfirmOpen(true);
    };

    const handleConfirmProceed = async () => {
        if (dialogType === 'info') {
            setConfirmOpen(false);
            return;
        }

        setConfirmLoading(true);
        try {
            await confirmAction();
        } catch (error) {
            console.error("Action failed:", error);
        } finally {
            setConfirmLoading(false);
            setConfirmOpen(false);
        }
    };

    return (
        <div className="p-4 space-y-6 pb-24 max-w-md md:max-w-7xl mx-auto">
            <h2 className="text-2xl font-bold tracking-tight text-slate-800">Settings</h2>

            {(isAdmin || isManager) && <CompanyDetails showInfo={showInfo} isReadOnly={isManager} />}

            {(isAdmin || isManager || userProfile?.role === 'stockkeeper') && (
                <BranchSettings
                    isAdmin={isAdmin || isManager}
                    triggerConfirm={triggerConfirm}
                />
            )}

            {(isAdmin || isManager) && (
                <KitchenSettings
                    isAdmin={isAdmin}
                    triggerConfirm={triggerConfirm}
                />
            )}

            {(isAdmin || isManager) && <BranchManagementLink />}

            <AboutSection />

            {isAdmin && (
                <DangerZone
                    isAdmin={isAdmin}
                    triggerConfirm={triggerConfirm}
                />
            )}

            <div className="pt-6 border-t border-slate-200">
                <PrinterSettings />
            </div>

            {/* Generic Confirm Dialog */}
            <Dialog
                isOpen={confirmOpen}
                onClose={() => setConfirmOpen(false)}
                title={dialogType === 'info' ? "Point0 says" : "Confirm Action"}
            >
                <div className="space-y-4">
                    <p className="text-slate-600">{confirmMessage}</p>
                    <div className="flex justify-end gap-2">
                        {dialogType === 'confirm' && (
                            <Button
                                variant="outline"
                                onClick={() => setConfirmOpen(false)}
                                disabled={confirmLoading}
                            >
                                Cancel
                            </Button>
                        )}
                        <Button
                            onClick={handleConfirmProceed}
                            disabled={confirmLoading}
                        >
                            {confirmLoading ? "Processing..." : "OK"}
                        </Button>
                    </div>
                </div>
            </Dialog>
        </div >
    );
}
