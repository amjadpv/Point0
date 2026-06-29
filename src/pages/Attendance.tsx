import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useBranch } from "../contexts/BranchContext";
import firestore from "../db/firestore";
import type { AttendanceRecord } from "../db/firestore";
import { Button } from "../components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/Card";
import { MapPin, Clock, AlertTriangle, CheckCircle, ClipboardList } from "lucide-react";

export default function Attendance() {
    const navigate = useNavigate();
    const { userProfile } = useAuth();
    const { currentBranch } = useBranch();

    // Data States
    const [todayRecord, setTodayRecord] = useState<AttendanceRecord | null>(null);
    const [loadingRecord, setLoadingRecord] = useState(true);

    // Location States
    const [locationStatus, setLocationStatus] = useState<'searching' | 'locked' | 'error' | 'denied'>('searching');
    const [currentLocation, setCurrentLocation] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
    const [distance, setDistance] = useState<number | null>(null);
    const [isWithinRange, setIsWithinRange] = useState(false);
    const [locationErrorMsg, setLocationErrorMsg] = useState("");

    // Action States
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [actionError, setActionError] = useState("");
    const [successMsg, setSuccessMsg] = useState("");

    // 1. Fetch Today's Record
    useEffect(() => {
        const fetchStatus = async () => {
            if (userProfile?.id && userProfile?.organizationId) {
                try {
                    const record = await firestore.attendance.getTodayStatus(userProfile.id, userProfile.organizationId);
                    setTodayRecord(record);
                } catch (err) {
                    console.error("Failed to fetch attendance status:", err);
                } finally {
                    setLoadingRecord(false);
                }
            }
        };
        fetchStatus();
    }, [userProfile]);

    // 2. Continuous Location Tracking (GPS Warm-up)
    useEffect(() => {
        if (!currentBranch?.enableAttendance || !currentBranch?.gpsLocation) {
            setLocationStatus('error'); // Or idle/disabled
            return;
        }

        if (!navigator.geolocation) {
            setLocationStatus('error');
            setLocationErrorMsg("Geolocation is not supported by your browser.");
            return;
        }

        const success = (position: GeolocationPosition) => {
            const { latitude, longitude, accuracy } = position.coords;
            setCurrentLocation({ lat: latitude, lng: longitude, accuracy });
            setLocationStatus('locked');
            setLocationErrorMsg("");

            // Calculate distance immediately
            const dist = calculateDistance(
                latitude,
                longitude,
                currentBranch.gpsLocation!.lat,
                currentBranch.gpsLocation!.lng
            );
            setDistance(dist);

            const radius = currentBranch.attendanceRadius || 100;
            setIsWithinRange(dist <= radius);
        };

        const error = (err: GeolocationPositionError) => {
            console.warn("Location watch error:", err);
            if (err.code === 1) {
                setLocationStatus('denied');
                setLocationErrorMsg("Location access denied. Please enable permission.");
            } else {
                setLocationStatus('error');
                setLocationErrorMsg("Searching for GPS signal..."); // Keep searching visually or show error if persistent?
                // Actually, watchPosition keeps trying, so 'searching' might be better UI than hard error unless timeout
                // But specifically for 'unavailable' or 'timeout', we might want to let user know.
                if (err.code === 2) setLocationErrorMsg("Location unavailable. Try moving outside.");
                if (err.code === 3) setLocationErrorMsg("Location request timed out. Retrying...");
            }
        };

        const options = {
            enableHighAccuracy: true,
            timeout: 20000,
            maximumAge: 5000 // Accept slightly cached positions for stability
        };

        const watchId = navigator.geolocation.watchPosition(success, error, options);

        return () => navigator.geolocation.clearWatch(watchId);
    }, [currentBranch]);

    const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
        const R = 6371e3; // metres
        const φ1 = lat1 * Math.PI / 180;
        const φ2 = lat2 * Math.PI / 180;
        const Δφ = (lat2 - lat1) * Math.PI / 180;
        const Δλ = (lon2 - lon1) * Math.PI / 180;

        const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

        return R * c;
    };

    const handleAttendanceAction = async (type: 'check-in' | 'check-out') => {
        if (!currentLocation || !currentBranch) return;

        setIsSubmitting(true);
        setActionError("");
        setSuccessMsg("");

        // Final check before submit (though button should be disabled)
        if (!isWithinRange && type === 'check-in') {
            // Usually strict only for check-in? Or both?
            // Assuming strict for check-in. Check-out might be allowed remotely? 
            // The user didn't specify, but typically you need to be at work to check in.
            // Let's enforce for both for consistency, or standard logic.
            // Re-verifying logic: The original code enforced radius for both.
            if (distance && distance > (currentBranch.attendanceRadius || 100)) {
                setActionError(`You are too far away (${Math.round(distance)}m).`);
                setIsSubmitting(false);
                return;
            }
        }
        // Check for 1-minute cooldown to prevent accidental double taps
        if (todayRecord) {
            const timeSinceLastAction = new Date().getTime() - todayRecord.timestamp.getTime();
            if (timeSinceLastAction < 60000) { // 60 seconds
                setActionError("Please wait 1 minute before changing your attendance status to prevent accidental clicks.");
                setIsSubmitting(false);
                return;
            }
        }

        try {
            const newRecordTemplate = {
                userId: userProfile!.id,
                userName: userProfile!.displayName || userProfile!.email || "Staff",
                userRole: userProfile!.role,
                branchId: currentBranch.id,
                branchName: currentBranch.name,
                organizationId: userProfile!.organizationId,
                type: type,
                timestamp: new Date(),
                location: { lat: currentLocation.lat, lng: currentLocation.lng },
                distanceFromBranch: distance || 0
            };

            // Don't await immediately to prevent offline hanging
            const addPromise = firestore.attendance.add(newRecordTemplate);

            // Optimistically update the UI so they don't get stuck on "Checking Out..."
            setTodayRecord({ id: 'temp_' + Date.now(), ...newRecordTemplate } as AttendanceRecord);

            // Wait up to 3 seconds for it to reach the server.
            // If offline, the timeout wins and we show "Saved locally".
            // If online, it usually takes ~500ms and wins.
            const isAcknowledged = await Promise.race([
                addPromise.then(() => true).catch(() => false),
                new Promise<boolean>(resolve => setTimeout(() => resolve(false), 3000))
            ]);

            if (isAcknowledged) {
                // We know it synced successfully. We can re-fetch just to be clean.
                const record = await firestore.attendance.getTodayStatus(userProfile!.id, userProfile!.organizationId);
                setTodayRecord(record);
                setSuccessMsg(type === 'check-in' ? "Checked in successfully!" : "Checked out successfully!");
                setTimeout(() => setSuccessMsg(""), 3000);
            } else {
                // It's queued in local cache, but didn't reach server yet.
                setSuccessMsg(`Saved locally. Please ensure you have internet access to sync your ${type} with the admin.`);
                setTimeout(() => setSuccessMsg(""), 5000);
            }

        } catch (err) {
            console.error("Failed to mark attendance:", err);
            setActionError("Failed to save attendance record. Try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!currentBranch?.enableAttendance) {
        return (
            <div className="p-4 flex flex-col items-center justify-center h-[60vh] text-center text-slate-500">
                <AlertTriangle className="h-12 w-12 text-slate-300 mb-4" />
                <h3 className="text-lg font-medium text-slate-700">Attendance Disabled</h3>
                <p>Attendance tracking is not enabled for this branch.</p>
            </div>
        );
    }

    return (
        <div className="p-4 space-y-6 max-w-md md:max-w-7xl mx-auto pb-24">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold text-slate-800">Attendance (Beta)</h2>
                    <p className="text-sm text-slate-500">{currentBranch.name}</p>
                </div>
                <div className="flex gap-2">
                    {userProfile?.role === 'admin' && (
                        <Button
                            variant="outline"
                            size="icon"
                            onClick={() => navigate('/attendance-history')}
                        >
                            <ClipboardList className="h-5 w-5 text-slate-600" />
                        </Button>
                    )}
                    <div className="bg-slate-100 p-2 rounded-full">
                        <Clock className="h-6 w-6 text-slate-600" />
                    </div>
                </div>
            </div>

            <Card className="border-transparent bg-white/60 shadow-sm transition-all duration-300">
                <CardHeader className="pb-2">
                    <CardTitle className="text-lg">Today's Status</CardTitle>
                    <CardDescription>
                        {userProfile?.role === 'admin'
                            ? "Administrators view only"
                            : todayRecord
                                ? (todayRecord.type === 'check-in' ? "You are currently checked in" : "You are currently checked out")
                                : "No activity today"
                        }
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {userProfile?.role === 'admin' ? (
                        <div className="p-4 bg-slate-50 rounded-lg text-center text-slate-500 text-sm">
                            <p>Admins do not need to mark attendance.</p>
                            <Button
                                variant="outline"
                                className="mt-4 w-full"
                                onClick={() => navigate('/attendance-history')}
                            >
                                View Attendance Reports
                            </Button>
                        </div>
                    ) : (
                        <>
                            {todayRecord && (
                                <div className={`flex items-center gap-3 p-3 rounded-lg mb-4 border ${todayRecord.type === 'check-in'
                                    ? 'bg-green-50 text-green-700 border-green-100'
                                    : 'bg-slate-50 text-slate-700 border-slate-100'
                                    }`}>
                                    <CheckCircle className="h-5 w-5" />
                                    <div>
                                        <p className="font-semibold text-sm">
                                            Last: {todayRecord.type === 'check-in' ? "Checked In" : "Checked Out"}
                                        </p>
                                        <p className="text-xs opacity-80">
                                            {todayRecord.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </p>
                                    </div>
                                </div>
                            )}

                            {/* GPS Status Indicator */}
                            <div className={`mb-6 p-3 rounded-lg text-sm border flex items-center justify-between ${locationStatus === 'searching'
                                ? 'bg-blue-50 text-blue-700 border-blue-100 animate-pulse'
                                : locationStatus === 'denied' || (locationStatus === 'error' && !currentLocation)
                                    ? 'bg-red-50 text-red-700 border-red-100'
                                    : isWithinRange
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                                        : 'bg-amber-50 text-amber-700 border-amber-100'
                                }`}>
                                <div className="flex items-center gap-2">
                                    <MapPin className={`h-4 w-4 ${locationStatus === 'searching' ? 'animate-bounce' : ''}`} />
                                    <div>
                                        <p className="font-semibold">
                                            {locationStatus === 'searching' && "Acquiring GPS Signal..."}
                                            {locationStatus === 'denied' && "Location Access Denied"}
                                            {locationStatus === 'locked' && (isWithinRange ? "You are at the branch" : "You are away from branch")}
                                            {locationStatus === 'error' && !currentLocation && "GPS Error"}
                                        </p>
                                        {distance !== null && (
                                            <p className="text-xs opacity-90 mt-0.5">
                                                Distance: {Math.round(distance)}m (Max {currentBranch.attendanceRadius || 100}m)
                                            </p>
                                        )}
                                        {locationErrorMsg && <p className="text-xs mt-1 font-medium">{locationErrorMsg}</p>}
                                    </div>
                                </div>
                                {locationStatus === 'locked' && (
                                    <div className={`h-2 w-2 rounded-full ${isWithinRange ? 'bg-emerald-500' : 'bg-amber-500'}`}></div>
                                )}
                            </div>


                            <div className="space-y-3">
                                {(!todayRecord || todayRecord.type === 'check-out') ? (
                                    <Button
                                        className="w-full h-14 text-lg font-bold bg-green-600 hover:bg-green-700 shadow-md shadow-green-200"
                                        onClick={() => handleAttendanceAction('check-in')}
                                        disabled={isSubmitting || loadingRecord || locationStatus !== 'locked' || !isWithinRange}
                                    >
                                        {isSubmitting ? "Checking In..." : "Check In"}
                                    </Button>
                                ) : (
                                    <Button
                                        className="w-full h-14 text-lg font-bold shadow-md shadow-red-200"
                                        variant="destructive"
                                        onClick={() => handleAttendanceAction('check-out')}
                                        disabled={isSubmitting || loadingRecord || locationStatus !== 'locked' || !isWithinRange}
                                    >
                                        {isSubmitting ? "Checking Out..." : "Check Out"}
                                    </Button>
                                )}
                            </div>

                            {/* Manager Link to Reports */}
                            {userProfile?.role === 'manager' && (
                                <Button
                                    variant="outline"
                                    className="w-full mt-4 border-slate-200 text-slate-600 hover:text-slate-800 hover:bg-slate-50"
                                    onClick={() => navigate('/attendance-history')}
                                >
                                    <ClipboardList className="w-4 h-4 mr-2" />
                                    View Attendance Reports
                                </Button>
                            )}

                            {/* Feedback Messages */}
                            {actionError && (
                                <div className="mt-4 p-3 bg-red-50 text-red-600 rounded-lg text-sm flex items-start gap-2 animate-in fade-in slide-in-from-top-1">
                                    <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                                    <p>{actionError}</p>
                                </div>
                            )}

                            {successMsg && (
                                <div className="mt-4 p-3 bg-green-50 text-green-600 rounded-lg text-sm flex items-center gap-2 animate-in fade-in slide-in-from-top-1">
                                    <CheckCircle className="h-4 w-4" />
                                    <p className="font-medium">{successMsg}</p>
                                </div>
                            )}

                            <p className="text-xs text-slate-400 text-center mt-4">
                                GPS accuracy: {currentLocation?.accuracy ? Math.round(currentLocation.accuracy) : '-'}m
                            </p>

                        </>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
