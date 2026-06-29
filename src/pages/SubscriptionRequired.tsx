import { useNavigate } from 'react-router-dom';
import { useOrganization } from '../contexts/OrganizationContext';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { AlertCircle, CreditCard, LogOut, Copy, Check } from 'lucide-react';
import { useState } from 'react';
import logo from '../assets/logo.png';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';

export default function SubscriptionRequired() {
    const { currentOrganization, loading: orgLoading } = useOrganization();
    const { logout } = useAuth();
    const navigate = useNavigate();
    const [copied, setCopied] = useState(false);

    const handleUpgrade = () => {
        navigate('/subscription');
    };

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    const handleCopyId = () => {
        if (currentOrganization?.id) {
            navigator.clipboard.writeText(currentOrganization.id);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    };

    if (orgLoading) {
        return <LoadingSpinner />;
    }

    // Format trial end date
    const trialEndDate = currentOrganization?.trialEndDate
        ? (currentOrganization.trialEndDate instanceof Date
            ? currentOrganization.trialEndDate
            : new Date(currentOrganization.trialEndDate))
        : null;

    const formattedEndDate = trialEndDate
        ? trialEndDate.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        })
        : 'Unknown';

    return (
        <div className="min-h-screen bg-gradient-to-br from-red-50 via-white to-orange-50 flex items-center justify-center p-4">
            <Card className="w-full max-w-md border-red-200 shadow-2xl">
                <CardHeader className="text-center pb-4">
                    <div className="flex justify-center mb-4">
                        <img src={logo} alt="Point0" className="h-16 w-auto object-contain" />
                    </div>
                    <div className="flex justify-center mb-4">
                        <div className="p-4 bg-red-100 rounded-full">
                            <AlertCircle className="h-12 w-12 text-red-600" />
                        </div>
                    </div>
                    <CardTitle className="text-2xl font-bold text-slate-900">
                        Your Trial Has Expired
                    </CardTitle>
                </CardHeader>

                <CardContent className="space-y-6">
                    <div className="text-center space-y-2">
                        <p className="text-slate-600">
                            Your free trial ended on <span className="font-semibold text-slate-900">{formattedEndDate}</span>
                        </p>
                        <p className="text-sm text-slate-500">
                            Choose a plan below to continue using Point0 POS.
                        </p>
                    </div>

                    <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                        <h3 className="font-semibold text-slate-900 mb-2">Premium Features:</h3>
                        <ul className="space-y-1 text-sm text-slate-600">
                            <li>• Unlimited admins</li>
                            <li>• Unlimited branches</li>
                            <li>• Unlimited salespersons</li>
                            <li>• Priority support</li>
                            <li>• Advanced analytics</li>
                        </ul>
                    </div>

                    <div className="space-y-3">
                        <Button
                            onClick={handleUpgrade}
                            className="w-full h-12 text-lg shadow-lg shadow-primary/20"
                        >
                            <CreditCard className="mr-2 h-5 w-5" />
                            Subscribe Now
                        </Button>

                        <Button
                            onClick={handleLogout}
                            variant="outline"
                            className="w-full h-10"
                        >
                            <LogOut className="mr-2 h-4 w-4" />
                            Logout
                        </Button>
                    </div>

                    {currentOrganization?.id && (
                        <div className="pt-2 flex flex-col items-center justify-center gap-1">
                            <span className="text-xs text-slate-400 uppercase tracking-widest font-semibold">Organization ID</span>
                            <button
                                onClick={handleCopyId}
                                className="group flex items-center gap-2 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors border border-slate-200"
                                title="Click to copy"
                            >
                                <code className="text-xs font-mono text-slate-600 font-medium">
                                    {currentOrganization.id}
                                </code>
                                {copied ? (
                                    <Check className="w-3.5 h-3.5 text-green-500" />
                                ) : (
                                    <Copy className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600" />
                                )}
                            </button>
                        </div>
                    )}

                    <p className="text-xs text-center text-slate-400">
                        Need help? Contact support at <a href="mailto:pos.point0@gmail.com" className="font-medium text-blue-600 hover:text-blue-700 transition-colors">pos.point0@gmail.com</a> or <a href="https://wa.me/919526553947" target="_blank" rel="noreferrer" className="font-medium text-green-600 hover:text-green-700 transition-colors">WhatsApp</a>
                    </p>
                </CardContent>
            </Card>
        </div>
    );
}
