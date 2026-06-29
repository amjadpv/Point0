import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import logo from '../assets/logo.png';
import icebaeLogo from '../assets/icebae-logo.png';
import theChairLogo from '../assets/the-chair-logo.png';
import chaqiiLogo from '../assets/chaqii-logo.png';
import {
    ShoppingBag,
    BarChart3,
    Users,
    Package,
    MapPin,
    Menu,
    X,
    Check,
    ChefHat,
    WifiOff,
    Receipt,
    Store
} from 'lucide-react';

export default function Welcome() {
    const navigate = useNavigate();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    const features = [
        {
            icon: ShoppingBag,
            title: 'Smart Point of Sale',
            description: 'Process walk-in and table orders with ease. Features cart management, discounts, and customer linking.'
        },
        {
            icon: ChefHat,
            title: 'Kitchen Display System',
            description: 'Real-time order visualization for chefs with cooking timers, audio alerts, and special order notes.'
        },
        {
            icon: Package,
            title: 'Advanced Inventory',
            description: 'Track stock levels, manage low-stock alerts, and view detailed stock movement history.'
        },
        {
            icon: Store,
            title: 'Multi-Branch Management',
            description: 'Scale your business with unlimited branch support and centralized management.'
        },
        {
            icon: MapPin,
            title: 'Staff Attendance (Beta)',
            description: 'GPS-fenced attendance tracking to ensure staff are on-site when clocking in.'
        },
        {
            icon: Users,
            title: 'Customer CRM',
            description: 'Build customer relationships with profiles, purchase history, and loyalty tracking.'
        },
        {
            icon: WifiOff,
            title: 'Offline Capable',
            description: 'Keep selling even when the internet goes down. Data syncs automatically when online.'
        },
        {
            icon: Receipt,
            title: 'Professional Invoicing',
            description: 'Generate thermal or A4 invoices. Customize with your logo and tax details.'
        },
        {
            icon: BarChart3,
            title: 'Business Analytics',
            description: 'Gain insights with comprehensive sales reports and performance metrics.'
        }
    ];

    return (
        <div className="min-h-screen bg-gradient-to-br from-primary/10 via-white to-primary/5">
            {/* Header */}
            <header className="bg-white/80 backdrop-blur-sm border-b border-slate-200 sticky top-0 z-50">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-8">
                            <div className="flex items-center gap-3 cursor-pointer" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
                                <img src={logo} alt="Point0" className="h-12 w-auto object-contain" />
                            </div>

                            {/* Desktop Navigation */}
                            <nav className="hidden md:flex items-center gap-6">
                                <button
                                    onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}
                                    className="text-sm font-medium text-slate-600 hover:text-primary transition-colors"
                                >
                                    Features
                                </button>
                                <button
                                    onClick={() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })}
                                    className="text-sm font-medium text-slate-600 hover:text-primary transition-colors"
                                >
                                    Pricing
                                </button>
                            </nav>
                        </div>

                        <div className="flex items-center gap-4">
                            <Button
                                variant="outline"
                                onClick={() => navigate('/login')}
                                className="hidden md:flex"
                            >
                                Sign In
                            </Button>

                            {/* Mobile Menu Button */}
                            <button
                                className="md:hidden p-2 text-slate-600 hover:text-primary"
                                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                            >
                                {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
                            </button>
                        </div>
                    </div>

                    {/* Mobile Navigation */}
                    {isMobileMenuOpen && (
                        <div className="md:hidden pt-4 pb-2 space-y-3">
                            <button
                                onClick={() => {
                                    setIsMobileMenuOpen(false);
                                    document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' });
                                }}
                                className="block w-full text-left px-4 py-2 text-slate-600 hover:bg-slate-50 hover:text-primary rounded-lg transition-colors"
                            >
                                Features
                            </button>
                            <button
                                onClick={() => {
                                    setIsMobileMenuOpen(false);
                                    document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' });
                                }}
                                className="block w-full text-left px-4 py-2 text-slate-600 hover:bg-slate-50 hover:text-primary rounded-lg transition-colors"
                            >
                                Pricing
                            </button>
                            <div className="pt-2 border-t border-slate-100">
                                <Button
                                    variant="outline"
                                    onClick={() => navigate('/login')}
                                    className="w-full mt-2"
                                >
                                    Sign In
                                </Button>
                                <Button
                                    onClick={() => navigate('/register')}
                                    className="w-full mt-2"
                                >
                                    Get Started
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </header>

            {/* Hero Section */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
                <div className="text-center">
                    <h2 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-slate-900 mb-6">
                        Streamline Your Business
                        <span className="block text-primary mt-2">With Modern POS</span>
                    </h2>
                    <p className="text-lg sm:text-xl text-slate-600 max-w-3xl mx-auto mb-10">
                        A complete point-of-sale solution designed for modern businesses.
                        Manage sales, inventory, and customers across multiple locations with ease.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-12">
                        <Button
                            size="lg"
                            onClick={() => navigate('/register')}
                            className="w-full sm:w-auto text-lg px-8 py-6 shadow-lg hover:shadow-xl transition-shadow"
                        >
                            Get Started Free
                        </Button>
                    </div>

                    {/* Existing User Login Box */}
                    <div className="max-w-md mx-auto">
                        <Card className="p-6 bg-white/60 backdrop-blur-sm border-slate-200 hover:border-primary/50 transition-colors">
                            <div className="flex items-center justify-between gap-4">
                                <div className="text-left">
                                    <h3 className="font-semibold text-slate-900">Already have an account?</h3>
                                    <p className="text-sm text-slate-500">Log in to manage your store</p>
                                </div>
                                <Button
                                    variant="outline"
                                    onClick={() => navigate('/login')}
                                    className="whitespace-nowrap"
                                >
                                    Log In
                                </Button>
                            </div>
                        </Card>
                    </div>

                    <p className="text-sm text-slate-500 mt-8">
                        No credit card required • 14-day free trial
                    </p>
                </div>
            </section>

            {/* Our Customers Marquee */}
            <section className="py-10 overflow-hidden">
                <div className="text-center mb-6">
                    <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-widest">Trusted by Leading Brands</h3>
                </div>
                <div className="relative w-full overflow-hidden group">

                    <div className="flex animate-scroll w-max gap-16 px-8 group-hover:[animation-play-state:paused]">
                        {/* First set of logos */}
                        {[icebaeLogo, theChairLogo, chaqiiLogo, icebaeLogo, theChairLogo, chaqiiLogo, icebaeLogo, theChairLogo].map((src, i) => (
                            <img
                                key={`orig-${i}`}
                                src={src}
                                alt="Brand Logo"
                                className="h-12 w-auto object-contain transition-all duration-300"
                            />
                        ))}
                        {/* Duplicate set for seamless loop */}
                        {[icebaeLogo, theChairLogo, chaqiiLogo, icebaeLogo, theChairLogo, chaqiiLogo, icebaeLogo, theChairLogo].map((src, i) => (
                            <img
                                key={`dup-${i}`}
                                src={src}
                                alt="Brand Logo"
                                className="h-12 w-auto object-contain transition-all duration-300"
                            />
                        ))}
                    </div>
                </div>
            </section>

            {/* Features Grid */}
            <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 bg-white/50 backdrop-blur-sm scroll-mt-20">
                <div className="text-center mb-12">
                    <h3 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-4">
                        Everything You Need to Succeed
                    </h3>
                    <p className="text-lg text-slate-600 max-w-2xl mx-auto">
                        Powerful features designed to help you manage and grow your business
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
                    {features.map((feature, index) => {
                        const Icon = feature.icon;
                        return (
                            <Card
                                key={index}
                                className="p-6 hover:shadow-lg transition-shadow border-slate-200 bg-white"
                            >
                                <div className="flex items-start gap-4">
                                    <div className="p-3 bg-primary/10 rounded-lg">
                                        <Icon className="w-6 h-6 text-primary" />
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="text-lg font-semibold text-slate-900 mb-2">
                                            {feature.title}
                                        </h4>
                                        <p className="text-sm text-slate-600">
                                            {feature.description}
                                        </p>
                                    </div>
                                </div>
                            </Card>
                        );
                    })}
                </div>
            </section>

            {/* Pricing Section */}
            <section id="pricing" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 scroll-mt-20">
                <div className="text-center mb-12">
                    <h3 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-4">
                        Simple, Transparent Pricing
                    </h3>
                    <p className="text-lg text-slate-600 max-w-2xl mx-auto">
                        Start for free, upgrade as you grow.
                    </p>
                </div>

                {/* Pricing Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto">
                    {/* Monthly Plan */}
                    <Card className="border border-slate-200 hover:border-primary/50 transition-colors relative overflow-hidden flex flex-col">
                        <div className="p-8 text-center flex-1 flex flex-col">
                            <h3 className="text-2xl font-bold text-slate-900">Monthly Plan</h3>
                            <div className="mt-4 flex items-baseline justify-center text-slate-900">
                                <span className="text-5xl font-bold tracking-tight">₹149</span>
                                <span className="ml-1 text-xl font-semibold text-slate-500">/mo</span>
                            </div>
                            <p className="mt-6 text-slate-500 mb-8">Perfect for getting started.</p>
                            <ul className="text-left space-y-3 mb-8 flex-1">
                                <li className="flex items-center text-slate-600">
                                    <Check className="h-5 w-5 text-green-500 mr-2 flex-shrink-0" />
                                    <span>Unlimited Branches</span>
                                </li>
                                <li className="flex items-center text-slate-600">
                                    <Check className="h-5 w-5 text-green-500 mr-2 flex-shrink-0" />
                                    <span>Unlimited Users & Roles</span>
                                </li>
                                <li className="flex items-center text-slate-600">
                                    <Check className="h-5 w-5 text-green-500 mr-2 flex-shrink-0" />
                                    <span>Advanced Analytics</span>
                                </li>
                                <li className="flex items-center text-slate-600">
                                    <Check className="h-5 w-5 text-green-500 mr-2 flex-shrink-0" />
                                    <span>Priority Support</span>
                                </li>
                            </ul>
                            <Button
                                variant="outline"
                                onClick={() => navigate('/register')}
                                className="w-full text-lg py-6"
                            >
                                Get Started
                            </Button>
                        </div>
                    </Card>

                    {/* Quarterly Plan */}
                    <Card className="border-2 border-primary hover:border-primary transition-colors relative overflow-hidden flex flex-col shadow-lg">
                        <div className="absolute top-0 right-0 bg-primary text-white text-xs font-bold px-3 py-1 rounded-bl-lg">
                            MOST POPULAR
                        </div>
                        <div className="p-8 text-center flex-1 flex flex-col">
                            <div className="inline-flex justify-center mb-2">
                                <span className="inline-flex items-center rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-800">
                                    Save ~10%
                                </span>
                            </div>
                            <h3 className="text-2xl font-bold text-slate-900">Quarterly Plan</h3>
                            <div className="mt-4 flex items-baseline justify-center text-slate-900">
                                <span className="text-5xl font-bold tracking-tight">₹400</span>
                                <span className="ml-1 text-xl font-semibold text-slate-500">/3 mos</span>
                            </div>
                            <p className="mt-2 text-xs text-slate-500">
                                Equivalent to ~₹133/mo
                            </p>
                            <p className="mt-4 text-slate-500 mb-8">Best value for growing businesses.</p>
                            <ul className="text-left space-y-3 mb-8 flex-1">
                                <li className="flex items-center text-slate-600">
                                    <Check className="h-5 w-5 text-green-500 mr-2 flex-shrink-0" />
                                    <span>Everything in Monthly</span>
                                </li>
                                <li className="flex items-center text-slate-600">
                                    <Check className="h-5 w-5 text-green-500 mr-2 flex-shrink-0" />
                                    <span>Unlimited Branches</span>
                                </li>
                                <li className="flex items-center text-slate-600">
                                    <Check className="h-5 w-5 text-green-500 mr-2 flex-shrink-0" />
                                    <span>Unlimited Users & Roles</span>
                                </li>
                                <li className="flex items-center text-slate-600">
                                    <Check className="h-5 w-5 text-green-500 mr-2 flex-shrink-0" />
                                    <span>Priority Support</span>
                                </li>
                            </ul>
                            <Button
                                onClick={() => navigate('/register')}
                                className="w-full text-lg py-6"
                            >
                                Get Started Now
                            </Button>
                        </div>
                    </Card>
                </div>

                <p className="text-center text-xs text-slate-400 mt-8">
                    No credit card required for 14-day free trial.
                </p>
            </section>

            {/* CTA Section */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
                <div className="bg-gradient-to-r from-primary to-primary/80 rounded-2xl p-8 sm:p-12 text-center text-white shadow-2xl">
                    <h3 className="text-3xl sm:text-4xl font-bold mb-4">
                        Ready to Transform Your Business?
                    </h3>
                    <p className="text-lg sm:text-xl mb-8 text-white/90 max-w-2xl mx-auto">
                        Join thousands of businesses already using Point0 POS to streamline their operations
                    </p>
                    <Button
                        size="lg"
                        onClick={() => navigate('/register')}
                        className="bg-white text-primary hover:bg-slate-100 text-lg px-8 py-6 shadow-lg"
                    >
                        Start Your Free Trial
                    </Button>
                </div>
            </section>

            {/* Footer */}
            <footer className="bg-slate-900 text-white py-8">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
                    <p className="text-sm text-slate-400">
                        © 2025 Point0 POS. All rights reserved.
                    </p>
                </div>
            </footer>
        </div>
    );
}
