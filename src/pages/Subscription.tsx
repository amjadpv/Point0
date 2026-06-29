import { useNavigate } from 'react-router-dom';
import { useOrganization } from '../contexts/OrganizationContext';
// import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Check, ArrowLeft, Loader2 } from 'lucide-react';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { useState } from 'react';

// Add Razorpay type definition
declare global {
    interface Window {
        Razorpay: any;
    }
}

export default function Subscription() {
    const { currentOrganization } = useOrganization();
    // const { userProfile } = useAuth();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    // Load Razorpay Script Dynamically
    const loadRazorpay = () => {
        return new Promise((resolve) => {
            const script = document.createElement('script');
            script.src = 'https://checkout.razorpay.com/v1/checkout.js';
            script.onload = () => resolve(true);
            script.onerror = () => resolve(false);
            document.body.appendChild(script);
        });
    };

    const [billingCycle, setBillingCycle] = useState<'monthly' | 'quarterly'>('monthly');

    const handleSubscribe = async () => {
        if (!currentOrganization) return;
        setLoading(true);
        setError("");

        try {
            // 1. Load Razorpay SDK
            const res = await loadRazorpay();
            if (!res) {
                setError("Razorpay SDK failed to load. Are you online?");
                setLoading(false);
                return;
            }

            // 2. Create Order via Cloud Function
            const functions = getFunctions();
            // Use local emulation if in dev (optional, but good for testing if emulators running)
            // connectFunctionsEmulator(functions, "localhost", 5001); 

            const planAmount = billingCycle === 'monthly' ? 149 : 400;

            const createRazorpayOrder = httpsCallable(functions, 'createRazorpayOrder');
            const orderResult: any = await createRazorpayOrder({
                amount: planAmount,
                currency: "INR"
            });

            const { id: order_id, amount, currency } = orderResult.data;

            const options = {
                key: import.meta.env.VITE_RAZORPAY_KEY_ID || "rzp_live_Rvublq0i6PEV3i",
                amount: Number(amount),
                currency: currency,
                name: "Point0 POS",
                description: billingCycle === 'monthly' ? "Pro Plan (Monthly)" : "Pro Plan (Quarterly)",
                image: "/logo.png",
                order_id: order_id,
                handler: async function (response: any) {
                    console.log("Payment successful:", response);
                    alert("Payment Successful! Your subscription will be active shortly.");
                    navigate('/');
                },
                theme: {
                    color: "#22c55e"
                }
            };

            const paymentObject = new window.Razorpay(options);
            paymentObject.open();

        } catch (err: any) {
            console.error("Subscription Error:", err);
            setError(err.message || "Something went wrong initialized payment.");
        } finally {
            setLoading(false);
        }
    };

    if (!currentOrganization) return <div className="p-8 flex justify-center"><Loader2 className="animate-spin text-green-600" /></div>;

    const isPro = currentOrganization.subscriptionStatus === 'active';
    const isTrialing = currentOrganization.subscriptionStatus === 'trialing';

    return (
        <div className="p-8 max-w-4xl md:max-w-7xl mx-auto min-h-screen bg-slate-50">
            <div className="flex items-center gap-4 mb-8">
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate('/')}
                    className="gap-2 hover:bg-slate-200"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Home
                </Button>
            </div>

            <div className="text-center mb-10">
                <h2 className="text-3xl font-bold text-slate-800 mb-2">Upgrade to Pro</h2>
                <p className="text-slate-500">Unlock the full potential of your business management.</p>

                {/* Billing Toggle */}
                <div className="mt-6 flex justify-center items-center gap-4">
                    <span className={`text-sm font-medium ${billingCycle === 'monthly' ? 'text-slate-900' : 'text-slate-500'}`}>Monthly</span>
                    <button
                        onClick={() => setBillingCycle(prev => prev === 'monthly' ? 'quarterly' : 'monthly')}
                        className="relative w-14 h-7 bg-slate-200 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
                        role="switch"
                        aria-checked={billingCycle === 'quarterly'}
                    >
                        <span
                            className={`block w-5 h-5 bg-white rounded-full shadow transform transition-transform duration-200 ease-in-out mt-1 ml-1 ${billingCycle === 'quarterly' ? 'translate-x-7' : 'translate-x-0'
                                }`}
                        />
                    </button>
                    <span className={`text-sm font-medium ${billingCycle === 'quarterly' ? 'text-slate-900' : 'text-slate-500'}`}>
                        Quarterly
                        <span className="ml-1.5 inline-flex items-center rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">
                            Save ~10%
                        </span>
                    </span>
                </div>
            </div>

            <div className="max-w-md mx-auto">
                <Card className={`h-full border-2 shadow-lg transition-all ${(isPro || isTrialing) ? 'border-green-500 bg-green-50/50' : 'border-slate-200 hover:border-green-400'}`}>
                    <CardHeader>
                        <CardTitle className="flex justify-between items-center text-slate-800">
                            <span>
                                {isPro
                                    ? (currentOrganization.lastPaymentAmount && currentOrganization.lastPaymentAmount >= 250
                                        ? "Quarterly Plan"
                                        : "Monthly Plan")
                                    : (isTrialing ? "Free Trial" : "Pro Plan")
                                }
                            </span>
                            {isPro && (
                                <span className="text-xs font-bold bg-green-200 text-green-800 px-3 py-1 rounded-full uppercase tracking-wider">
                                    Active
                                </span>
                            )}
                            {isTrialing && (
                                <span className="text-xs font-bold bg-amber-200 text-amber-800 px-3 py-1 rounded-full uppercase tracking-wider">
                                    Trialing
                                </span>
                            )}
                        </CardTitle>
                        <CardDescription>
                            {isPro && currentOrganization.trialEndDate
                                ? `Renews on ${new Date(currentOrganization.trialEndDate).toLocaleDateString()}`
                                : (isTrialing && currentOrganization.trialEndDate
                                    ? `Trial ends on ${new Date(currentOrganization.trialEndDate).toLocaleDateString()}`
                                    : "Everything you need to grow.")}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="mb-6 border-b border-slate-100 pb-6">
                            <div className="text-center">
                                <div className="flex items-baseline justify-center gap-1">
                                    <span className="text-4xl font-bold text-slate-900">
                                        ₹{billingCycle === 'monthly' ? '149' : '400'}
                                    </span>
                                    <span className="text-base font-medium text-slate-500">
                                        /{billingCycle === 'monthly' ? 'mo' : '3 mos'}
                                    </span>
                                </div>
                                <p className="mt-2 text-xs text-slate-500">
                                    {billingCycle === 'quarterly' ? 'Equivalent to ~₹133/mo' : 'Billed monthly'}
                                </p>
                                <p className="mt-2 text-sm text-slate-500">
                                    Full access to all features.
                                </p>
                            </div>
                        </div>

                        <ul className="space-y-4 mb-8">
                            {[
                                'Unlimited Branches',
                                'Unlimited Users',
                                'Advanced Analytics',
                                '24/7 Priority Support'
                            ].map((feature) => (
                                <li key={feature} className="flex items-center">
                                    <Check className="h-5 w-5 text-green-500 mr-3 flex-shrink-0" />
                                    <span className="text-slate-600">{feature}</span>
                                </li>
                            ))}
                        </ul>

                        <div className="space-y-4">
                            <Button
                                className="w-full bg-primary hover:bg-primary/90"
                                size="lg"
                                onClick={handleSubscribe}
                                disabled={loading || error !== "" || currentOrganization?.subscriptionStatus === 'active'}
                            >
                                {loading ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        Processing...
                                    </>
                                ) : (
                                    currentOrganization?.subscriptionStatus === 'active' ? "Active Plan" : `Subscribe for ₹${billingCycle === 'monthly' ? '149' : '400'}`
                                )}
                            </Button>

                            {error && (
                                <div className="p-3 bg-red-50 text-red-600 text-sm rounded-md border border-red-100">
                                    {error}
                                </div>
                            )}
                        </div>

                        {isPro && (
                            <div className="mt-6 p-4 bg-green-50 rounded-lg border border-green-200 text-center shadow-sm">
                                <p className="text-green-800 font-semibold mb-1">
                                    Thank you for being a Pro member!
                                </p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
