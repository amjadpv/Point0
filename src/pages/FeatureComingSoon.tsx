import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Construction, ArrowLeft } from "lucide-react";
import { Card, CardContent } from "../components/ui/Card";

export default function FeatureComingSoon() {
    const navigate = useNavigate();

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
            <Card className="w-full max-w-md border-slate-200 shadow-xl bg-white/80 backdrop-blur-sm">
                <CardContent className="pt-12 pb-8 px-6 text-center">
                    <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-6 text-primary">
                        <Construction className="w-8 h-8" />
                    </div>

                    <h1 className="text-2xl font-bold text-slate-800 mb-2">
                        Coming Soon
                    </h1>

                    <p className="text-slate-500 mb-8 max-w-xs mx-auto leading-relaxed">
                        We're currently working on this feature. It will be available in the next update.
                    </p>

                    <Button
                        onClick={() => navigate(-1)}
                        className="w-full gap-2"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        Go Back
                    </Button>
                </CardContent>
            </Card>
        </div>
    );
}
