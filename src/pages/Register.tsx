import { useState, useEffect } from 'react';
import type { FormEvent } from 'react';

import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
// import { validateLogoFile, createPreviewUrl, revokePreviewUrl } from '../utils/storage';
import logo from '../assets/logo.png';
import { Building2, User, Mail, Lock, Phone, MapPin, ChefHat } from 'lucide-react';

export default function Register() {
    const navigate = useNavigate();
    const { register, user, userProfile } = useAuth();

    useEffect(() => {
        // Only navigate when both user and userProfile are loaded
        if (user && userProfile) {
            navigate('/home', { replace: true });
        }
    }, [user, userProfile, navigate]);

    // Form state
    const [companyName, setCompanyName] = useState('');
    const [address, setAddress] = useState('');
    const [contactNumber, setContactNumber] = useState('');
    const [adminName, setAdminName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [businessType, setBusinessType] = useState<'retail' | 'restaurant' | 'service'>('retail');
    const [enableKitchen, setEnableKitchen] = useState(false);



    // Form state
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    // Password strength
    const getPasswordStrength = (pwd: string): { strength: number; label: string; color: string } => {
        if (!pwd) return { strength: 0, label: '', color: '' };

        let strength = 0;
        if (pwd.length >= 8) strength++;
        if (pwd.length >= 12) strength++;
        if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) strength++;
        if (/\d/.test(pwd)) strength++;
        if (/[^a-zA-Z0-9]/.test(pwd)) strength++;

        if (strength <= 2) return { strength, label: 'Weak', color: 'text-red-600' };
        if (strength <= 3) return { strength, label: 'Fair', color: 'text-yellow-600' };
        if (strength <= 4) return { strength, label: 'Good', color: 'text-blue-600' };
        return { strength, label: 'Strong', color: 'text-green-600' };
    };

    const passwordStrength = getPasswordStrength(password);



    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setError('');

        // Validation
        if (!companyName.trim()) {
            setError('Company name is required');
            return;
        }

        if (!adminName.trim()) {
            setError('Admin name is required');
            return;
        }

        if (!email.trim()) {
            setError('Email is required');
            return;
        }

        if (password.length < 8) {
            setError('Password must be at least 8 characters long');
            return;
        }

        if (password !== confirmPassword) {
            setError('Passwords do not match');
            return;
        }

        if (!contactNumber.trim()) {
            setError('Contact number is required');
            return;
        }

        setLoading(true);

        try {
            // Parse contact numbers (comma-separated)
            const contactNumbers = contactNumber
                .split(',')
                .map(num => num.trim())
                .filter(num => num.length > 0);

            await register(
                companyName.trim(),
                adminName.trim(),
                email.trim(),
                password,
                contactNumbers,
                address.trim() || undefined,
                businessType,
                enableKitchen
            );



            // Navigation handled by useEffect
        } catch (err: any) {
            console.error('Registration error:', err);

            // Handle specific Firebase errors
            if (err.code === 'auth/email-already-in-use') {
                setError('This email is already registered. Please sign in instead.');
            } else if (err.code === 'auth/invalid-email') {
                setError('Invalid email address');
            } else if (err.code === 'auth/weak-password') {
                setError('Password is too weak. Please use a stronger password.');
            } else {
                setError(err.message || 'Registration failed. Please try again.');
            }
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/10 via-white to-primary/5 p-4">
            <Card className="w-full max-w-2xl border-transparent bg-white/80 backdrop-blur-sm shadow-2xl">
                <CardHeader className="text-center pb-4">
                    <div className="flex justify-center mb-4">
                        <img src={logo} alt="Point0" className="h-16 w-auto object-contain" />
                    </div>
                    <h2 className="text-2xl font-bold text-slate-900">Create Your Account</h2>
                    <p className="text-sm text-slate-500 mt-2">
                        Register your company and start your free trial
                    </p>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit} className="space-y-6">
                        {error && (
                            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm">
                                {error}
                            </div>
                        )}

                        {/* Company Information Section */}
                        <div className="space-y-4">
                            <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                                <Building2 className="w-5 h-5 text-primary" />
                                Company Information
                            </h3>

                            <div className="space-y-2">
                                <label htmlFor="companyName" className="text-sm font-medium text-slate-700">
                                    Company Name *
                                </label>
                                <Input
                                    id="companyName"
                                    type="text"
                                    value={companyName}
                                    onChange={(e) => setCompanyName(e.target.value)}
                                    placeholder="Point0"
                                    required
                                    className="w-full"
                                />
                            </div>



                            <div className="space-y-2">
                                <label htmlFor="contactNumber" className="text-sm font-medium text-slate-700 flex items-center gap-2">
                                    <Phone className="w-4 h-4" />
                                    Contact Number(s) *
                                </label>
                                <Input
                                    id="contactNumber"
                                    type="text"
                                    value={contactNumber}
                                    onChange={(e) => setContactNumber(e.target.value)}
                                    placeholder="123-456-7890, 098-765-4321"
                                    required
                                    className="w-full"
                                />
                                <p className="text-xs text-slate-500">
                                    Separate multiple numbers with commas
                                </p>
                            </div>

                            <div className="space-y-2">
                                <label htmlFor="address" className="text-sm font-medium text-slate-700 flex items-center gap-2">
                                    <MapPin className="w-4 h-4" />
                                    Business Address (Optional)
                                </label>
                                <Input
                                    id="address"
                                    type="text"
                                    value={address}
                                    onChange={(e) => setAddress(e.target.value)}
                                    placeholder="123 Main St, City, State"
                                    className="w-full"
                                />
                            </div>
                        </div>

                        {/* Business Mode Selection */}
                        <div className="space-y-4 pt-4 border-t border-slate-200">
                            <h3 className="text-lg font-semibold text-slate-900">Business Type</h3>
                            <label className="text-sm font-medium text-slate-700 block mb-3">Select Business Type</label>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div
                                    className={`cursor-pointer border rounded-lg p-4 text-center transition-all ${businessType === 'retail'
                                        ? 'bg-primary/5 border-primary text-primary'
                                        : 'bg-white border-slate-200 hover:border-slate-300'
                                        }`}
                                    onClick={() => setBusinessType('retail')}
                                >
                                    <div className="font-semibold mb-1 whitespace-normal break-words">Retail</div>
                                    <div className="text-xs text-slate-500 whitespace-normal break-words">
                                        For shops, boutiques, and general retail stores.
                                    </div>
                                </div>
                                <div
                                    className={`cursor-pointer border rounded-lg p-4 text-center transition-all ${businessType === 'restaurant'
                                        ? 'bg-primary/5 border-primary text-primary'
                                        : 'bg-white border-slate-200 hover:border-slate-300'
                                        }`}
                                    onClick={() => setBusinessType('restaurant')}
                                >
                                    <div className="font-semibold mb-1 whitespace-normal break-words">Restaurant / Cafe</div>
                                    <div className="text-xs text-slate-500 mt-1 whitespace-normal break-words">Tables & Walk-ins</div>
                                </div>
                                <div
                                    className={`cursor-pointer border rounded-lg p-4 text-center transition-all ${businessType === 'service'
                                        ? 'bg-primary/5 border-primary text-primary'
                                        : 'bg-white border-slate-200 hover:border-slate-300'
                                        }`}
                                    onClick={() => setBusinessType('service')}
                                >
                                    <div className="font-semibold mb-1 whitespace-normal break-words">Service</div>
                                    <div className="text-xs text-slate-500 mt-1 whitespace-normal break-words">Appointments, Tables & Walk-ins</div>
                                </div>
                            </div>

                            {/* Kitchen Module Toggle - Only for Restaurant/Cafe */}
                            {businessType === 'restaurant' && (
                                <div className="mt-4 pt-4 border-t border-slate-100">
                                    <div className="flex items-center justify-between bg-slate-50 p-3 rounded-lg border border-slate-100">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <div className="p-1.5 bg-orange-100 text-orange-600 rounded">
                                                    <ChefHat className="h-4 w-4" />
                                                </div>
                                                <label className="text-sm font-medium text-slate-900">Enable Kitchen Module</label>
                                            </div>
                                            <p className="text-xs text-slate-500 mt-1 pl-9">
                                                Adds a dedicated display for kitchen staff to manage orders.
                                            </p>
                                        </div>
                                        <div
                                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${enableKitchen ? 'bg-primary' : 'bg-slate-200'}`}
                                            onClick={() => setEnableKitchen(!enableKitchen)}
                                        >
                                            <span
                                                className={`${enableKitchen ? 'translate-x-6' : 'translate-x-1'
                                                    } inline-block h-4 w-4 transform rounded-full bg-white transition-transform`}
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>


                        {/* Admin Account Section */}
                        <div className="space-y-4 pt-4 border-t border-slate-200">
                            <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                                <User className="w-5 h-5 text-primary" />
                                Admin Account
                            </h3>

                            <div className="space-y-2">
                                <label htmlFor="adminName" className="text-sm font-medium text-slate-700">
                                    Your Name *
                                </label>
                                <Input
                                    id="adminName"
                                    type="text"
                                    value={adminName}
                                    onChange={(e) => setAdminName(e.target.value)}
                                    placeholder="John Doe"
                                    required
                                    className="w-full"
                                />
                            </div>

                            <div className="space-y-2">
                                <label htmlFor="email" className="text-sm font-medium text-slate-700 flex items-center gap-2">
                                    <Mail className="w-4 h-4" />
                                    Email Address *
                                </label>
                                <Input
                                    id="email"
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="admin@example.com"
                                    required
                                    autoComplete="email"
                                    className="w-full"
                                />
                            </div>

                            <div className="space-y-2">
                                <label htmlFor="password" className="text-sm font-medium text-slate-700 flex items-center gap-2">
                                    <Lock className="w-4 h-4" />
                                    Password *
                                </label>
                                <Input
                                    id="password"
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="••••••••"
                                    required
                                    autoComplete="new-password"
                                    className="w-full"
                                />
                                {password && (
                                    <div className="flex items-center gap-2">
                                        <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                                            <div
                                                className={`h-full transition-all ${passwordStrength.strength <= 2
                                                    ? 'bg-red-500'
                                                    : passwordStrength.strength <= 3
                                                        ? 'bg-yellow-500'
                                                        : passwordStrength.strength <= 4
                                                            ? 'bg-blue-500'
                                                            : 'bg-green-500'
                                                    }`}
                                                style={{ width: `${(passwordStrength.strength / 5) * 100}%` }}
                                            />
                                        </div>
                                        <span className={`text-xs font-medium ${passwordStrength.color}`}>
                                            {passwordStrength.label}
                                        </span>
                                    </div>
                                )}
                            </div>

                            <div className="space-y-2">
                                <label htmlFor="confirmPassword" className="text-sm font-medium text-slate-700">
                                    Confirm Password *
                                </label>
                                <Input
                                    id="confirmPassword"
                                    type="password"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    placeholder="••••••••"
                                    required
                                    autoComplete="new-password"
                                    className="w-full"
                                />
                            </div>
                        </div>

                        <Button
                            type="submit"
                            className="w-full h-11"
                            disabled={loading}
                        >
                            {loading ? 'Creating Account...' : 'Create Account'}
                        </Button>

                        <div className="text-center text-sm text-slate-600">
                            Already have an account?{' '}
                            <button
                                type="button"
                                onClick={() => navigate('/login')}
                                className="text-primary font-medium hover:underline"
                            >
                                Sign In
                            </button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </div >
    );
}
