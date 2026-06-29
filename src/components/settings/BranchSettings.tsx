import { useState, useEffect } from "react";
import { Button } from "../ui/Button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../ui/Card";
import { Dialog } from "../ui/Dialog";
import { Input } from "../ui/Input";
import { Building2, Eye, Loader2 } from "lucide-react";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "../../config/firebase";
import { useBranch } from "../../contexts/BranchContext";
import { TemplatePreviewModal } from "./TemplatePreviewModal";

interface BranchSettingsProps {
    isAdmin: boolean;
    triggerConfirm: (message: string, action: () => Promise<void> | void) => void;
}

export function BranchSettings({ isAdmin, triggerConfirm }: BranchSettingsProps) {
    const { currentBranch } = useBranch();
    // userProfile check handled by parent

    // GPS Location State
    const [showLocationDialog, setShowLocationDialog] = useState(false);
    const [pendingGps, setPendingGps] = useState<{ lat: number, lng: number } | null>(null);
    const [manualLat, setManualLat] = useState('');
    const [manualLng, setManualLng] = useState('');
    const [previewTemplate, setPreviewTemplate] = useState<'thermal' | 'classic' | 'modern' | null>(null);
    const [isDetecting, setIsDetecting] = useState(false);

    const [lastInitBranchId, setLastInitBranchId] = useState<string | null>(null);

    useEffect(() => {
        if (currentBranch && currentBranch.id !== lastInitBranchId) {
            if (currentBranch.gpsLocation) {
                setManualLat(currentBranch.gpsLocation.lat.toString());
                setManualLng(currentBranch.gpsLocation.lng.toString());
            } else {
                setManualLat('');
                setManualLng('');
            }
            setLastInitBranchId(currentBranch.id);
        }
    }, [currentBranch, lastInitBranchId]);

    if (!currentBranch) {
        return (
            <Card className="border-transparent bg-white/60">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        Branch Settings
                    </CardTitle>
                    <CardDescription>
                        Configure specific settings for the active branch
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="p-4 bg-slate-50 text-slate-500 text-sm text-center rounded-lg border border-slate-100 border-dashed">
                        Select a branch in the header to configure settings.
                    </div>
                </CardContent>
            </Card>
        );
    }

    // Main Content Check (Parent usually handles visibility, but safety first)
    // Actually, parent renders this conditionally. We assume it's rendered.

    return (
        <Card className="border-transparent bg-white/60">
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    Branch Settings
                </CardTitle>
                <CardDescription>
                    Configure specific settings for the active branch
                </CardDescription>
            </CardHeader>
            <CardContent>
                {/* Business Mode Selection - Admin Only */}
                {isAdmin && (
                    <div className="pt-4 mt-4 border-t border-slate-100 first:border-0 first:mt-0 first:pt-0">
                        <label className="text-sm font-medium text-slate-700 block mb-2">Business Mode</label>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div
                                className={`cursor-pointer border rounded-lg p-3 text-center transition-all flex flex-col items-center justify-center ${currentBranch.businessType === 'retail' || !currentBranch.businessType
                                    ? 'bg-primary/5 border-primary text-primary'
                                    : 'bg-white border-slate-200 hover:border-slate-300'
                                    } `}
                                onClick={() => {
                                    triggerConfirm("Are you sure you want to change to Retail mode? This will hide tables.", async () => {
                                        const branchRef = doc(db, 'branches', currentBranch.id);
                                        await updateDoc(branchRef, { businessType: 'retail' });
                                    });
                                }}
                            >
                                <div className="font-semibold text-sm whitespace-normal break-words">Retail</div>
                                <div className="text-[10px] text-slate-500 mt-1 whitespace-normal break-words">Walk-ins only</div>
                            </div>
                            <div
                                className={`cursor-pointer border rounded-lg p-3 text-center transition-all flex flex-col items-center justify-center ${currentBranch.businessType === 'restaurant'
                                    ? 'bg-primary/5 border-primary text-primary'
                                    : 'bg-white border-slate-200 hover:border-slate-300'
                                    } `}
                                onClick={() => {
                                    triggerConfirm("Are you sure you want to change to Restaurant mode?", async () => {
                                        const branchRef = doc(db, 'branches', currentBranch.id);
                                        await updateDoc(branchRef, { businessType: 'restaurant' });
                                    });
                                }}
                            >
                                <div className="font-semibold text-sm whitespace-normal break-words">Restaurant / Cafe</div>
                                <div className="text-[10px] text-slate-500 mt-1 whitespace-normal break-words">Tables & Walk-ins</div>
                            </div>
                            <div
                                className={`cursor-pointer border rounded-lg p-3 text-center transition-all flex flex-col items-center justify-center ${currentBranch.businessType === 'service'
                                    ? 'bg-primary/5 border-primary text-primary'
                                    : 'bg-white border-slate-200 hover:border-slate-300'
                                    } `}
                                onClick={() => {
                                    triggerConfirm("Are you sure you want to change to Service mode?", async () => {
                                        const branchRef = doc(db, 'branches', currentBranch.id);
                                        await updateDoc(branchRef, { businessType: 'service' });
                                    });
                                }}
                            >
                                <div className="font-semibold text-sm whitespace-normal break-words">Service</div>
                                <div className="text-[10px] text-slate-500 mt-1 whitespace-normal break-words">Appointments, Tables & Walk-ins</div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Kitchen Module (Restaurant Only) - Admin Only */}
                {isAdmin && (currentBranch.businessType === 'restaurant' || currentBranch.businessType === 'cafe') && (
                    <div className="pt-4 mt-4 border-t border-slate-100">
                        <div className="flex items-center justify-between">
                            <div>
                                <label className="text-sm font-medium text-slate-700 block">Kitchen Module</label>
                                <p className="text-xs text-slate-500">Enable dedicated kitchen display and order routing</p>
                            </div>
                            <div
                                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${currentBranch.enableKitchen ? 'bg-primary' : 'bg-slate-200'}`}
                                onClick={async () => {
                                    const branchRef = doc(db, 'branches', currentBranch.id);
                                    await updateDoc(branchRef, { enableKitchen: !currentBranch.enableKitchen });
                                }}
                            >
                                <span
                                    className={`${currentBranch.enableKitchen ? 'translate-x-6' : 'translate-x-1'
                                        } inline-block h-4 w-4 transform rounded-full bg-white transition-transform`}
                                />
                            </div>
                        </div>
                    </div>
                )}

                {/* Staff Attendance - Admin Only */}
                {isAdmin && (
                    <div className="pt-4 mt-4 border-t border-slate-100">
                        <div className="flex items-center justify-between mb-3">
                            <div>
                                <label className="text-sm font-medium text-slate-700 block">Staff Attendance</label>
                                <p className="text-xs text-slate-500">Enable GPS-based attendance tracking (100m radius)</p>
                            </div>
                            <div
                                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${currentBranch.enableAttendance ? 'bg-primary' : 'bg-slate-200'}`}
                                onClick={async () => {
                                    const branchRef = doc(db, 'branches', currentBranch.id);
                                    await updateDoc(branchRef, { enableAttendance: !currentBranch.enableAttendance });
                                }}
                            >
                                <span
                                    className={`${currentBranch.enableAttendance ? 'translate-x-6' : 'translate-x-1'
                                        } inline-block h-4 w-4 transform rounded-full bg-white transition-transform`}
                                />
                            </div>
                        </div>

                        {currentBranch.enableAttendance && (
                            <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 space-y-3">
                                <div className="flex justify-between items-end gap-2">
                                    <div className="flex-1 space-y-1">
                                        <label className="text-xs font-medium text-slate-600">Latitude</label>
                                        <Input
                                            value={manualLat}
                                            onChange={(e) => setManualLat(e.target.value)}
                                            placeholder="0.000000"
                                            className="bg-white"
                                        />
                                    </div>
                                    <div className="flex-1 space-y-1">
                                        <label className="text-xs font-medium text-slate-600">Longitude</label>
                                        <Input
                                            value={manualLng}
                                            onChange={(e) => setManualLng(e.target.value)}
                                            placeholder="0.000000"
                                            className="bg-white"
                                        />
                                    </div>
                                </div>

                                <div className="flex gap-2">
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="flex-1 gap-2"
                                        disabled={isDetecting}
                                        onClick={() => {
                                            if (!navigator.geolocation) {
                                                alert("Geolocation is not supported by your browser");
                                                return;
                                            }
                                            setIsDetecting(true);
                                            navigator.geolocation.getCurrentPosition(
                                                async (position) => {
                                                    const { latitude, longitude } = position.coords;
                                                    setPendingGps({ lat: latitude, lng: longitude });
                                                    setShowLocationDialog(true);
                                                    setIsDetecting(false);
                                                },
                                                (error) => {
                                                    console.error("Error getting location:", error);
                                                    alert("Failed to get location. Permit location access.");
                                                    setIsDetecting(false);
                                                }
                                            );
                                        }}
                                    >
                                        {isDetecting ? (
                                            <>
                                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                Detecting...
                                            </>
                                        ) : (
                                            <>
                                                <Building2 className="h-3.5 w-3.5" />
                                                Detect Location
                                            </>
                                        )}
                                    </Button>
                                    <Button
                                        size="sm"
                                        className="flex-1"
                                        onClick={async () => {
                                            const lat = parseFloat(manualLat);
                                            const lng = parseFloat(manualLng);
                                            if (isNaN(lat) || isNaN(lng)) {
                                                alert("Please enter valid coordinates");
                                                return;
                                            }
                                            try {
                                                const branchRef = doc(db, 'branches', currentBranch.id);
                                                await updateDoc(branchRef, {
                                                    gpsLocation: { lat, lng }
                                                });
                                                alert("Location updated successfully!");
                                            } catch (err) {
                                                console.error("Error updating location:", err);
                                                alert("Failed to update location.");
                                            }
                                        }}
                                    >
                                        Update Manually
                                    </Button>
                                </div>
                            </div>
                        )}

                        {/* Location Confirmation Dialog */}
                        <Dialog
                            isOpen={showLocationDialog}
                            onClose={() => setShowLocationDialog(false)}
                            title="Confirm Location Update"
                        >
                            <div className="space-y-4">
                                <p className="text-sm text-slate-600">
                                    Are you sure you want to update the branch location to your current position?
                                </p>
                                <div className="bg-slate-50 p-3 rounded-md border border-slate-200 text-xs font-mono space-y-1">
                                    <div className="flex justify-between">
                                        <span className="text-slate-500">Latitude:</span>
                                        <span className="font-medium text-slate-800">{pendingGps?.lat}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-slate-500">Longitude:</span>
                                        <span className="font-medium text-slate-800">{pendingGps?.lng}</span>
                                    </div>
                                </div>
                                <div className="flex gap-2 justify-end pt-2">
                                    <Button variant="outline" onClick={() => setShowLocationDialog(false)}>
                                        Cancel
                                    </Button>
                                    <Button onClick={async () => {
                                        if (pendingGps) {
                                            const branchRef = doc(db, 'branches', currentBranch.id);
                                            await updateDoc(branchRef, {
                                                gpsLocation: pendingGps
                                            });
                                            setShowLocationDialog(false);
                                        }
                                    }}>
                                        Confirm Update
                                    </Button>
                                </div>
                            </div>
                        </Dialog>
                    </div>
                )}

                {/* Invoice Template - Admin Only */}
                {isAdmin && (
                    <div className="pt-4 mt-4 border-t border-slate-100">
                        <label className="text-sm font-medium text-slate-700 block mb-2">Invoice Template</label>
                        <div className="grid grid-cols-3 gap-3">
                            <div className="relative group">
                                <div
                                    className={`cursor-pointer border rounded-lg p-3 text-center transition-all flex flex-col items-center justify-center ${(!currentBranch.invoiceTemplate || currentBranch.invoiceTemplate === 'thermal')
                                        ? 'bg-primary/5 border-primary text-primary'
                                        : 'bg-white border-slate-200 hover:border-slate-300'
                                        } `}
                                    onClick={async () => {
                                        const branchRef = doc(db, 'branches', currentBranch.id);
                                        await updateDoc(branchRef, { invoiceTemplate: 'thermal' });
                                    }}
                                >
                                    <div className="font-semibold text-sm">Thermal</div>
                                    <div className="text-[10px] text-slate-500 mt-1">Receipt</div>
                                </div>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setPreviewTemplate('thermal');
                                    }}
                                    className="absolute top-1 right-1 p-1 text-black hover:bg-slate-100 rounded-full transition-opacity"
                                    title="Preview Template"
                                >
                                    <Eye className="w-4 h-4" />
                                </button>
                            </div>

                            <div className="relative group">
                                <div
                                    className={`cursor-pointer border rounded-lg p-3 text-center transition-all flex flex-col items-center justify-center ${currentBranch.invoiceTemplate === 'classic'
                                        ? 'bg-primary/5 border-primary text-primary'
                                        : 'bg-white border-slate-200 hover:border-slate-300'
                                        } `}
                                    onClick={async () => {
                                        const branchRef = doc(db, 'branches', currentBranch.id);
                                        await updateDoc(branchRef, { invoiceTemplate: 'classic' });
                                    }}
                                >
                                    <div className="font-semibold text-sm">Classic</div>
                                    <div className="text-[10px] text-slate-500 mt-1">A4 Standard</div>
                                </div>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setPreviewTemplate('classic');
                                    }}
                                    className="absolute top-1 right-1 p-1 text-black hover:bg-slate-100 rounded-full transition-opacity"
                                    title="Preview Template"
                                >
                                    <Eye className="w-4 h-4" />
                                </button>
                            </div>

                            <div className="relative group">
                                <div
                                    className={`cursor-pointer border rounded-lg p-3 text-center transition-all flex flex-col items-center justify-center ${currentBranch.invoiceTemplate === 'modern'
                                        ? 'bg-primary/5 border-primary text-primary'
                                        : 'bg-white border-slate-200 hover:border-slate-300'
                                        } `}
                                    onClick={async () => {
                                        const branchRef = doc(db, 'branches', currentBranch.id);
                                        await updateDoc(branchRef, { invoiceTemplate: 'modern' });
                                    }}
                                >
                                    <div className="font-semibold text-sm">Modern</div>
                                    <div className="text-[10px] text-slate-500 mt-1">A4 Styled</div>
                                </div>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setPreviewTemplate('modern');
                                    }}
                                    className="absolute top-1 right-1 p-1 text-black hover:bg-slate-100 rounded-full transition-opacity"
                                    title="Preview Template"
                                >
                                    <Eye className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </CardContent >

            {previewTemplate && (
                <TemplatePreviewModal
                    isOpen={!!previewTemplate}
                    onClose={() => setPreviewTemplate(null)}
                    template={previewTemplate}
                    branch={currentBranch}
                />
            )}
        </Card >
    );
}
