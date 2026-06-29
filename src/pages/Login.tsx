import { useState, useEffect } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardContent, CardHeader } from '../components/ui/Card';

import logo from '../assets/logo.png';
import { Eye, EyeOff } from 'lucide-react';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../config/firebase';

export default function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(false);
    const [isSendingReset, setIsSendingReset] = useState(false);
    const [isSeedingAdmin, setIsSeedingAdmin] = useState(false);
    const { login, user, userProfile, loading: authLoading } = useAuth();
    const navigate = useNavigate();

    // Old useEffect removed to prevent conflict with new logic


    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setError('');
        setMessage('');
        setLoading(true);

        try {
            await login(email, password);
            // Wait for auth state to settle
            // The useEffect below will handle navigation or error if profile is missing
        } catch (err) {
            console.error('Login error:', err);
            setError('Invalid email or password. Please try again.');
            setLoading(false);
        }
    };

    // Effect to handle post-login state
    useEffect(() => {
        if (loading && user && !authLoading) {
            if (userProfile) {
                // Success - Redirect based on role
                if (userProfile.role === 'super_admin') {
                    navigate('/admin/dashboard', { replace: true });
                } else if (userProfile.role === 'kitchen') {
                    navigate('/kitchen', { replace: true });
                } else {
                    navigate('/home', { replace: true });
                }
            } else {
                // FAILURE: authenticated but NO PROFILE (Deleted company?)
                console.error("User authenticated but no profile found.");
                setError("Account profile not found. If you deleted your company, this account is gone.");
                setLoading(false);
                // Force logout so they can try again or register
                import('firebase/auth').then(({ signOut }) => {
                    import('../config/firebase').then(({ auth }) => signOut(auth));
                });
            }
        }
    }, [user, userProfile, authLoading, loading, navigate]);

    const handleForgotPassword = async () => {
        if (!email) {
            setError('Please enter your email address first.');
            return;
        }

        setIsSendingReset(true);
        try {
            await sendPasswordResetEmail(auth, email);
            setMessage('Password reset email sent! Check your inbox.');
            setError('');
        } catch (err: any) {
            console.error('Password reset error:', err);
            if (err.code === 'auth/user-not-found') {
                setError('No user found with this email address.');
            } else {
                setError('Failed to send reset email. Please try again.');
            }
        } finally {
            setIsSendingReset(false);
        }
    };

    const handleSeedAdmin = async () => {
        setIsSeedingAdmin(true);
        try {
            const { auth } = await import('../config/firebase');
            const { signInWithEmailAndPassword, createUserWithEmailAndPassword } = await import("firebase/auth");
            const { firestore } = await import('../db/firestore');

            let user = auth.currentUser;

            if (!user) {
                try {
                    // Try to sign in with default admin credentials
                    const userCredential = await signInWithEmailAndPassword(auth, "admin@pos.com", "admin123");
                    user = userCredential.user;
                } catch (error) {
                    // If sign in fails, try to create the user
                    try {
                        const userCredential = await createUserWithEmailAndPassword(auth, "admin@pos.com", "admin123");
                        user = userCredential.user;
                    } catch (createError) {
                        console.error("Failed to create admin user:", createError);
                        alert("Failed to create admin user. Check console.");
                        return;
                    }
                }
            }

            if (!user) return;

            // Create a default organization
            const orgId = await firestore.organizations.create({
                name: 'Default Organization',
                contactNumbers: ['000-000-0000'],
                ownerId: user.uid,
                subscriptionStatus: 'active',
                createdAt: new Date()
            });

            await firestore.users.add({
                id: user.uid,
                email: user.email || 'admin@pos.com',
                displayName: 'Admin',
                role: 'admin',
                organizationId: orgId,
                isActive: true,
                createdAt: new Date()
            });

            alert("Admin profile created! Refreshing...");
            window.location.reload();
        } catch (err) {
            console.error(err);
            alert("Failed to seed admin. Check console.");
        } finally {
            setIsSeedingAdmin(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/10 via-white to-primary/5 p-4">
            <Card className="w-full max-w-md border-transparent bg-white/80 backdrop-blur-sm shadow-2xl">
                <CardHeader className="text-center pb-4">
                    <div className="flex justify-center mb-6">
                        <img src={logo} alt="Point0" className="h-24 w-auto object-contain" />
                    </div>
                    <p className="text-sm text-slate-500 mt-2">Sign in to continue</p>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        {error && (
                            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm">
                                {error}
                            </div>
                        )}
                        {message && (
                            <div className="bg-green-50 border border-green-200 text-green-600 px-4 py-3 rounded-lg text-sm">
                                {message}
                            </div>
                        )}

                        <div className="space-y-2">
                            <label htmlFor="email" className="text-sm font-medium text-slate-700">
                                Email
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
                            <div className="flex items-center justify-between">
                                <label htmlFor="password" className="text-sm font-medium text-slate-700">
                                    Password
                                </label>
                                <button
                                    type="button"
                                    onClick={handleForgotPassword}
                                    disabled={isSendingReset}
                                    className="text-sm text-primary hover:underline"
                                >
                                    {isSendingReset ? "Sending..." : "Forgot password?"}
                                </button>
                            </div>
                            <div className="relative">
                                <Input
                                    id="password"
                                    type={showPassword ? "text" : "password"}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="••••••••"
                                    required
                                    autoComplete="current-password"
                                    className="w-full pr-10"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                >
                                    {showPassword ? (
                                        <EyeOff className="h-4 w-4" />
                                    ) : (
                                        <Eye className="h-4 w-4" />
                                    )}
                                </button>
                            </div>
                        </div>

                        <Button
                            type="submit"
                            className="w-full h-11"
                            disabled={loading}
                        >
                            {loading ? 'Signing in...' : 'Sign In'}
                        </Button>
                    </form>

                    {import.meta.env.DEV && (
                        <div className="mt-4 pt-4 border-t border-slate-100">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={handleSeedAdmin}
                                disabled={isSeedingAdmin}
                                className="w-full"
                            >
                                {isSeedingAdmin ? "Seeding..." : "Seed Admin"}
                            </Button>
                        </div>
                    )}

                    <div className="mt-6 text-center text-sm text-slate-600">
                        Don't have an account?{' '}
                        <button
                            type="button"
                            onClick={() => navigate('/register')}
                            className="text-primary font-medium hover:underline"
                        >
                            Register your company
                        </button>
                    </div>

                    <div className="mt-4 text-center text-xs text-slate-400">
                        <p>Point0 © 2025</p>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
