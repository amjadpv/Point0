import { useNavigate } from "react-router-dom";
import { useState, useEffect, useMemo } from "react";

import { useAuth } from "../contexts/AuthContext";
import { useBranch } from "../contexts/BranchContext";
import { useFilters } from "../contexts/FilterContext";
import { useBranches } from "../hooks/useFirestore"; // Use useBranches hook
import firestore from "../db/firestore";
import type { AttendanceRecord, UserProfile } from "../db/firestore";
import { Card, CardContent } from "../components/ui/Card";
import { Dialog } from "../components/ui/Dialog";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Clock, User, ArrowLeft, Trash2, AlertTriangle, Plus, PenSquare, Calendar } from "lucide-react";

interface DailySummary {
    date: string;
    userId: string;
    userName: string;
    branchName: string;
    checkInTime: Date | null;
    checkOutTime: Date | null;
    totalDurationMs: number;
    sessions: AttendanceRecord[];
    status: 'Present' | 'Checked Out' | 'Missing Checkout';
}

export default function AttendanceHistory() {
    const navigate = useNavigate();
    const { userProfile } = useAuth();
    const isAdmin = userProfile?.role === "admin";
    const isManager = userProfile?.role === "manager";
    const canView = isAdmin || isManager;
    const availableBranches = useBranches();
    const { currentBranch } = useBranch();

    // Filters
    const { attendance: filters, setAttendance } = useFilters();
    const { startDate, endDate, selectedUserId } = filters;

    // Initialize defaults if empty (e.g. on refresh/first load)
    useEffect(() => {
        if (!startDate || !endDate) {
            const today = new Date().toISOString().split('T')[0];
            setAttendance({
                startDate: startDate || today,
                endDate: endDate || today
            });
        }
    }, [startDate, endDate, setAttendance]);

    const [records, setRecords] = useState<AttendanceRecord[]>([]);
    const [users, setUsers] = useState<UserProfile[]>([]);
    const [loading, setLoading] = useState(true);


    // Delete Dialog State
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [summaryToDelete, setSummaryToDelete] = useState<DailySummary | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Add/Edit Dialog State
    const [isEntryDialogOpen, setIsEntryDialogOpen] = useState(false);
    const [entryMode, setEntryMode] = useState<'add' | 'edit'>('add');
    const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);
    const [entryUserId, setEntryUserId] = useState("");
    const [entryBranchId, setEntryBranchId] = useState("");
    const [entryDate, setEntryDate] = useState("");
    const [entryTime, setEntryTime] = useState("");
    const [entryType, setEntryType] = useState<'check-in' | 'check-out'>('check-in');
    const [isSavingEntry, setIsSavingEntry] = useState(false);

    const checkPrivilege = () => {
        if (!isAdmin && !isManager) return false;
        return true;
    };

    // Open Add Dialog
    const handleAddClick = () => {
        if (!checkPrivilege()) return;
        setEntryMode('add');
        setEntryUserId(selectedUserId || ""); // Pre-fill if filter selected
        // Default to current date and time
        const now = new Date();
        setEntryDate(now.toISOString().split('T')[0]);
        // Set time to current time formatted as HH:MM
        const hours = String(now.getHours()).padStart(2, '0');
        const minutes = String(now.getMinutes()).padStart(2, '0');
        setEntryTime(`${hours}:${minutes}`);

        setEntryBranchId(currentBranch?.id || (isManager && userProfile?.branchId ? userProfile.branchId : "") || "");
        setEntryType('check-in');
        setEditingRecord(null);
        setIsEntryDialogOpen(true);
    };

    // Open Edit Dialog (For a specific record)
    const [isSessionListOpen, setIsSessionListOpen] = useState(false);
    const [selectedSummaryForEdit, setSelectedSummaryForEdit] = useState<DailySummary | null>(null);

    const handleEditSummaryClick = (summary: DailySummary) => {
        if (!checkPrivilege()) return;
        setSelectedSummaryForEdit(summary);
        setIsSessionListOpen(true);
    };

    const handleEditRecordClick = (record: AttendanceRecord) => {
        setEntryMode('edit');
        setEditingRecord(record);
        setEntryUserId(record.userId); // Read only
        setEntryBranchId(record.branchId); // Read only check
        const d = record.timestamp;
        setEntryDate(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'));
        setEntryTime(String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'));
        setEntryType(record.type);
        setIsEntryDialogOpen(true);
    };





    const handleSaveEntry = async () => {
        if (!entryUserId || !entryDate || !entryTime || !entryBranchId) {
            alert("Please fill all required fields");
            return;
        }

        setIsSavingEntry(true);
        try {
            // Construct Timestamp
            const dateTimeStr = `${entryDate}T${entryTime}`;
            const timestamp = new Date(dateTimeStr);

            if (isNaN(timestamp.getTime())) {
                alert("Invalid Date/Time");
                return;
            }

            if (entryMode === 'add') {
                const selectedUser = users.find(u => u.id === entryUserId);
                const explicitBranchId = entryBranchId;
                const selectedBranch = (availableBranches || []).find(b => b.id === explicitBranchId);
                const newRecordId = await firestore.attendance.add({
                    userId: entryUserId,
                    userName: selectedUser?.displayName || selectedUser?.email || "Unknown",
                    userRole: selectedUser?.role || "salesperson",
                    branchId: explicitBranchId,
                    branchName: selectedBranch?.name || "Unknown",
                    organizationId: userProfile!.organizationId,
                    type: entryType,
                    timestamp: timestamp,
                    location: { lat: 0, lng: 0 },
                    distanceFromBranch: 0
                });

                // Optimistic Update: Add new record to local state
                const newRecord: AttendanceRecord = {
                    id: newRecordId,
                    userId: entryUserId,
                    userName: selectedUser?.displayName || selectedUser?.email || "Unknown",
                    userRole: selectedUser?.role || "salesperson",
                    branchId: explicitBranchId,
                    branchName: selectedBranch?.name || "Unknown",
                    organizationId: userProfile!.organizationId,
                    type: entryType,
                    timestamp: timestamp,
                    location: { lat: 0, lng: 0 },
                    distanceFromBranch: 0
                };
                setRecords(prev => [...prev, newRecord]);
            } else if (entryMode === 'edit' && editingRecord?.id) {
                await firestore.attendance.update(editingRecord.id, {
                    timestamp: timestamp,
                    type: entryType
                });

                // Optimistic Update: Update existing record in local state
                setRecords(prev => prev.map(r => r.id === editingRecord.id ? { ...r, timestamp, type: entryType } : r));
            }


            setIsEntryDialogOpen(false);
            // We DO NOT close the session list here, so user can see the update immediately.

        } catch (error) {
            console.error("Failed to save entry:", error);
            alert("Failed to save entry");
        } finally {
            setIsSavingEntry(false);
        }
    };


    const handleDeleteClick = (summary: DailySummary) => {
        if (!checkPrivilege()) return;
        setSummaryToDelete(summary);
        setIsDeleteDialogOpen(true);
    };

    const confirmDelete = async () => {
        if (!summaryToDelete) return;
        setIsDeleting(true);
        try {
            // Delete all sessions (records) associated with this day/user
            const recordsToDelete = summaryToDelete.sessions.filter(r => r.id);
            await Promise.all(recordsToDelete.map(r => firestore.attendance.delete(r.id!)));
            // Refresh data

            setIsDeleteDialogOpen(false);
            setSummaryToDelete(null);
        } catch (error) {
            console.error("Failed to delete records:", error);
            alert("Failed to delete records. Please try again.");
        } finally {
            setIsDeleting(false);
        }
    };

    // Fetch Users (for dropdown)
    useEffect(() => {
        if (!userProfile?.organizationId || !canView) return;

        const fetchUsers = async () => {
            try {
                const userList = await firestore.users.toArray(userProfile.organizationId);
                setUsers(userList);
            } catch (err) {
                console.error("Failed to fetch users for filter:", err);
            }
        };
        fetchUsers();
    }, [userProfile, canView]);

    // Fetch Records
    useEffect(() => {
        if (!userProfile?.organizationId || !canView) return;

        setLoading(true);

        const todayStr = new Date().toISOString().split('T')[0];
        const safeStart = startDate || todayStr;
        const safeEnd = endDate || todayStr;

        const start = new Date(safeStart);
        if (isNaN(start.getTime())) start.setTime(Date.now());
        start.setHours(0, 0, 0, 0);

        const end = new Date(safeEnd);
        if (isNaN(end.getTime())) end.setTime(Date.now());
        end.setHours(23, 59, 59, 999);

        // Use currentBranch if set, otherwise all
        // For Managers, STRICTLY enforce their branch.
        let branchFilter: string | undefined = currentBranch?.id || undefined;

        if (isManager && userProfile?.branchId) {
            branchFilter = userProfile.branchId;
        }

        const unsubscribe = firestore.attendance.subscribeAttendanceReport(
            userProfile.organizationId,
            start,
            end,
            (data) => {
                setRecords(data);
                setLoading(false);
            },
            branchFilter
        );

        return () => unsubscribe();
    }, [userProfile, canView, isManager, startDate, endDate, currentBranch?.id]);


    // Process Data into Summaries
    const dailySummaries = useMemo(() => {
        const groups = new Map<string, AttendanceRecord[]>();

        // 1. Group by User + Date (Day)
        records.forEach(r => {
            const dateKey = r.timestamp.toLocaleDateString();
            const key = `${r.userId}_${dateKey}`;
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key)!.push(r);
        });

        const summaries: DailySummary[] = [];

        groups.forEach((userRecords) => {
            // Sort by time ascending
            const sorted = [...userRecords].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

            if (sorted.length === 0) return;

            // Filter by Staff Dropdown
            if (selectedUserId && sorted[0].userId !== selectedUserId) {
                return;
            }

            // Split into sessions

            // Get first check-in and last check-out
            const firstCheckIn = sorted.find(r => r.type === 'check-in');
            const lastCheckOut = [...sorted].reverse().find(r => r.type === 'check-out');

            let totalDuration = 0;
            let status: DailySummary['status'] = 'Present';

            // Calculate total duration using the absolute boundaries if both exist
            if (firstCheckIn && lastCheckOut && lastCheckOut.timestamp > firstCheckIn.timestamp) {
                totalDuration = lastCheckOut.timestamp.getTime() - firstCheckIn.timestamp.getTime();
            }

            // Determine final status
            const lastRecord = sorted[sorted.length - 1];
            const isToday = new Date().toDateString() === sorted[0].timestamp.toDateString();

            if (lastRecord.type === 'check-in') {
                status = isToday ? 'Present' : 'Missing Checkout';
            } else if (lastRecord.type === 'check-out') {
                status = 'Checked Out';
            }

            summaries.push({
                date: sorted[0].timestamp.toLocaleDateString(),
                userId: sorted[0].userId,
                userName: sorted[0].userName,
                branchName: sorted[0].branchName || 'Unknown',
                checkInTime: firstCheckIn?.timestamp || null,
                checkOutTime: lastCheckOut?.timestamp || null,
                totalDurationMs: totalDuration,
                sessions: sorted,
                status: status
            });
        });

        // Sort summaries by Date desc
        return summaries.sort((a, b) => {
            const dateA = new Date(a.date).getTime();
            const dateB = new Date(b.date).getTime();
            return dateB - dateA;
        });

    }, [records, selectedUserId]);

    // Effect to keep selectedSummaryForEdit in sync with dailySummaries
    useEffect(() => {
        if (isSessionListOpen && selectedSummaryForEdit) {
            const updatedSummary = dailySummaries.find(s =>
                s.userId === selectedSummaryForEdit.userId &&
                s.date === selectedSummaryForEdit.date
            );
            if (updatedSummary && updatedSummary !== selectedSummaryForEdit) {
                setSelectedSummaryForEdit(updatedSummary);
            }
        }
    }, [dailySummaries, isSessionListOpen, selectedSummaryForEdit]);

    const formatDuration = (ms: number) => {
        const hours = Math.floor(ms / (1000 * 60 * 60));
        const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
        return `${hours}h ${minutes}m`;
    };

    // Calculate Grand Totals
    const grandTotal = useMemo(() => {
        const totalMs = dailySummaries.reduce((acc, curr) => acc + curr.totalDurationMs, 0);
        const uniqueDates = new Set(dailySummaries.map(s => s.date)).size;
        const avgMs = uniqueDates > 0 ? totalMs / uniqueDates : 0;

        return {
            totalMs,
            totalFormatted: formatDuration(totalMs),
            daysWorked: uniqueDates,
            avgFormatted: formatDuration(avgMs)
        };
    }, [dailySummaries]);

    if (!canView) {
        return (
            <div className="p-8 text-center text-slate-500">
                <Clock className="h-12 w-12 mx-auto mb-4 text-slate-300" />
                <p>Access denied. This page is only available to administrators.</p>
            </div>
        );
    }

    return (
        <div className="p-4 space-y-6 pb-24 max-w-5xl mx-auto">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
                        <ArrowLeft className="h-5 w-5 text-slate-600" />
                    </button>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-800">Attendance Report (Beta)</h2>
                </div>
                <Button onClick={handleAddClick} size="sm" className="gap-2 bg-blue-600 hover:bg-blue-700">
                    <Plus className="h-4 w-4" />
                    Add Entry
                </Button>
            </div>

            {/* Filters */}
            <Card className="border-slate-200 bg-white/50">
                <CardContent className="p-4 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        {/* Staff Filter (Dropdown) */}
                        <div className="relative">
                            <select
                                className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary appearance-none"
                                value={selectedUserId}
                                onChange={(e) => setAttendance({ selectedUserId: e.target.value })}
                            >
                                <option value="">All Staff</option>
                                {users
                                    .filter(u => !currentBranch?.id || u.branchId === currentBranch.id)
                                    .map(u => (
                                        <option key={u.id} value={u.id}>{u.displayName || u.email}</option>
                                    ))}
                            </select>
                            <User className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                        </div>

                        {/* Date Range - From */}
                        <div>
                            <input
                                type="date"
                                value={startDate}
                                onChange={(e) => setAttendance({ startDate: e.target.value })}
                                className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            />
                        </div>

                        {/* Date Range - To */}
                        <div>
                            <input
                                type="date"
                                value={endDate}
                                onChange={(e) => setAttendance({ endDate: e.target.value })}
                                className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                            />
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Totals Summary */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="bg-blue-50 border-blue-100">
                    <CardContent className="p-4">
                        <p className="text-xs font-medium text-blue-600 uppercase">Total Hours</p>
                        <p className="text-2xl font-bold text-blue-900 mt-1">{grandTotal.totalFormatted}</p>
                    </CardContent>
                </Card>
                <Card className="bg-emerald-50 border-emerald-100">
                    <CardContent className="p-4">
                        <p className="text-xs font-medium text-emerald-600 uppercase">Days Worked</p>
                        <p className="text-2xl font-bold text-emerald-900 mt-1">{grandTotal.daysWorked}</p>
                    </CardContent>
                </Card>
                <Card className="bg-purple-50 border-purple-100">
                    <CardContent className="p-4">
                        <p className="text-xs font-medium text-purple-600 uppercase">Avg Hours / Day</p>
                        <p className="text-2xl font-bold text-purple-900 mt-1">{grandTotal.avgFormatted}</p>
                    </CardContent>
                </Card>
            </div>

            {/* Summary Table */}
            <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                        <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
                            <tr>
                                <th className="px-4 py-3 font-medium">Date</th>
                                <th className="px-4 py-3 font-medium">Staff</th>
                                <th className="px-4 py-3 font-medium">Branch</th>
                                <th className="px-4 py-3 font-medium">First In</th>
                                <th className="px-4 py-3 font-medium">Last Out</th>
                                <th className="px-4 py-3 font-medium">Total Hours</th>
                                <th className="px-4 py-3 font-medium">Status</th>
                                <th className="px-4 py-3 font-medium text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500">Loading data...</td>
                                </tr>
                            ) : dailySummaries.length > 0 ? (
                                dailySummaries.map((summary, idx) => (
                                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{summary.date}</td>
                                        <td className="px-4 py-3 font-medium text-slate-800">{summary.userName}</td>
                                        <td className="px-4 py-3 text-slate-600">{summary.branchName}</td>
                                        <td className="px-4 py-3 text-green-700">
                                            {summary.checkInTime ? summary.checkInTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-'}
                                        </td>
                                        <td className="px-4 py-3 text-red-700">
                                            {summary.checkOutTime ? summary.checkOutTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-'}
                                        </td>
                                        <td className="px-4 py-3 font-bold text-slate-800">
                                            {formatDuration(summary.totalDurationMs)}
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium 
                                                ${summary.status === 'Present' ? 'bg-green-100 text-green-700' :
                                                    summary.status === 'Checked Out' ? 'bg-slate-100 text-slate-700' :
                                                        'bg-orange-100 text-orange-700'}`}>
                                                {summary.status}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="flex justify-end gap-1">
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-8 w-8 text-slate-400 hover:text-blue-600 hover:bg-blue-50"
                                                    onClick={() => handleEditSummaryClick(summary)}
                                                    title="Edit Sessions"
                                                >
                                                    <PenSquare className="h-4 w-4" />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-8 w-8 text-slate-400 hover:text-red-600 hover:bg-red-50"
                                                    onClick={() => handleDeleteClick(summary)}
                                                    title="Delete all records for this day"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500">No records found for selected criteria.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Delete Confirmation Dialog */}
            <Dialog
                isOpen={isDeleteDialogOpen}
                onClose={() => setIsDeleteDialogOpen(false)}
                title="Delete Attendance Records"
            >
                <div className="space-y-4">
                    <div className="flex items-start gap-4 p-4 bg-red-50 rounded-lg text-red-900">
                        <AlertTriangle className="h-6 w-6 text-red-600 shrink-0" />
                        <div className="text-sm">
                            <p className="font-medium">Are you sure you want to delete these records?</p>
                            <p className="mt-1 text-red-700">
                                This will permanently delete <strong>{summaryToDelete?.sessions.length}</strong> attendance entries for <strong>{summaryToDelete?.userName}</strong> on <strong>{summaryToDelete?.date}</strong>.
                                This action cannot be undone.
                            </p>
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <Button
                            variant="outline"
                            onClick={() => setIsDeleteDialogOpen(false)}
                            disabled={isDeleting}
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={confirmDelete}
                            disabled={isDeleting}
                        >
                            {isDeleting ? "Deleting..." : "Delete Records"}
                        </Button>
                    </div>
                </div>
            </Dialog>

            {/* Session List Dialog (For Editing) */}
            <Dialog
                isOpen={isSessionListOpen}
                onClose={() => setIsSessionListOpen(false)}
                title={`Edit Sessions for ${selectedSummaryForEdit?.userName}`}
            >
                <div>
                    <div className="flex items-center gap-2 mb-4 text-sm text-slate-500">
                        <Calendar className="h-4 w-4" />
                        <span>{selectedSummaryForEdit?.date}</span>
                    </div>

                    <div className="space-y-3 max-h-[60vh] overflow-y-auto">

                        {selectedSummaryForEdit?.sessions.map((session, idx) => (
                            <div key={idx} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className={`text-xs font-bold px-1.5 py-0.5 rounded uppercase ${session.type === 'check-in' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                                            }`}>
                                            {session.type}
                                        </span>
                                        <span className="font-mono text-sm">
                                            {session.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                    </div>
                                </div>
                                <Button size="sm" variant="outline" onClick={() => handleEditRecordClick(session)}>
                                    Edit
                                </Button>
                            </div>
                        ))}

                        {(!selectedSummaryForEdit?.sessions || selectedSummaryForEdit.sessions.length === 0) && (
                            <p className="text-center text-slate-500 py-4">No sessions found.</p>
                        )}
                    </div>

                    <div className="mt-4 pt-4 border-t border-slate-100 flex justify-end">
                        <Button onClick={() => setIsSessionListOpen(false)}>Done</Button>
                    </div>
                </div>
            </Dialog>

            {/* Add/Edit Entry Dialog */}
            <Dialog
                isOpen={isEntryDialogOpen}
                onClose={() => setIsEntryDialogOpen(false)}
                title={entryMode === 'add' ? "Add Attendance Record" : "Edit Attendance Record"}
            >
                <div className="space-y-4 mt-2">
                    <div className="space-y-2">
                        <label className="text-sm font-medium">Staff Member</label>
                        <select
                            className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:bg-slate-100"
                            value={entryUserId}
                            onChange={(e) => setEntryUserId(e.target.value)}
                            disabled={entryMode === 'edit'}
                        >
                            <option value="">Select Staff</option>
                            {users.map(u => (
                                <option key={u.id} value={u.id}>{u.displayName || u.email}</option>
                            ))}
                        </select>
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-medium">Branch</label>
                        <select
                            className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:bg-slate-100"
                            value={entryBranchId}
                            onChange={(e) => setEntryBranchId(e.target.value)}
                            disabled={entryMode === 'edit'}
                        >
                            <option value="">Select Branch</option>
                            {(availableBranches || []).map(b => (
                                <option key={b.id} value={b.id}>{b.name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-medium">Type</label>
                            <select
                                className="w-full h-10 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                                value={entryType}
                                onChange={(e) => setEntryType(e.target.value as any)}
                            >
                                <option value="check-in">Check In</option>
                                <option value="check-out">Check Out</option>
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-medium">Date</label>
                            <Input
                                type="date"
                                value={entryDate}
                                onChange={(e) => setEntryDate(e.target.value)}
                                className="w-full"
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-medium">Time</label>
                            <Input
                                type="time"
                                value={entryTime}
                                onChange={(e) => setEntryTime(e.target.value)}
                                className="w-full"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-4">
                        <Button variant="outline" onClick={() => setIsEntryDialogOpen(false)}>Cancel</Button>
                        <Button onClick={handleSaveEntry} disabled={isSavingEntry}>
                            {isSavingEntry ? 'Saving...' : 'Save Record'}
                        </Button>
                    </div>
                </div>
            </Dialog>


        </div>
    );
}
