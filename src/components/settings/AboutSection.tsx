import { useNavigate } from "react-router-dom";
import { Button } from "../ui/Button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../ui/Card";
import { HelpCircle, Info } from "lucide-react";

export function AboutSection() {
    const navigate = useNavigate();

    return (
        <>
            <Card
                className="cursor-pointer hover:shadow-md transition-shadow active:scale-95 border-transparent bg-white/60"
                onClick={() => navigate('/help')}
            >
                <CardContent className="p-6 flex flex-col items-center text-center gap-4">
                    <div className="p-3 bg-indigo-100 rounded-full text-indigo-600">
                        <HelpCircle className="h-6 w-6" />
                    </div>
                    <div>
                        <h3 className="font-semibold text-slate-800">Help & Support</h3>
                        <p className="text-sm text-slate-500 mt-1">
                            FAQs and Guides
                        </p>
                    </div>
                </CardContent>
            </Card>

            <Card className="border-transparent bg-white/60">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Info className="h-5 w-5 text-primary" />
                        About
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                    <div className="flex justify-between py-2 border-b border-slate-100">
                        <span className="text-slate-600">Version</span>
                        <span className="font-medium">1.0.0</span>
                    </div>
                    <div className="flex justify-between py-2 border-b border-slate-100">
                        <span className="text-slate-600">Database</span>
                        <span className="font-medium">Firebase Firestore</span>
                    </div>
                    <div className="flex justify-between py-2 border-b border-slate-100">
                        <span className="text-slate-600">Build</span>
                        <span className="font-medium">Production</span>
                    </div>
                    <p className="text-xs text-slate-400 pt-2">
                        Point0 &copy; 2025
                    </p>
                </CardContent>
            </Card>
        </>
    );
}

export function BranchManagementLink() {
    const navigate = useNavigate();
    return (
        <Card className="border-transparent bg-white/60">
            <CardHeader>
                <CardTitle>Branch Management</CardTitle>
                <CardDescription>
                    Add, edit, or delete branches
                </CardDescription>
            </CardHeader>
            <CardContent>
                <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => navigate('/branches')}
                >
                    Manage Branches
                </Button>
            </CardContent>
        </Card>
    );
}
