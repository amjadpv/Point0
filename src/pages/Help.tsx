import { useState, useMemo } from 'react';
import { Search, ChevronDown, ChevronUp, HelpCircle, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import * as Icons from 'lucide-react';
import { FAQ_DATA } from '../data/faqs';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';

// Helper to dynamically render Lucide icons
const DynamicIcon = ({ name, className }: { name: string, className?: string }) => {
    // @ts-ignore
    const Icon = Icons[name];
    if (!Icon) return <HelpCircle className={className} />;
    return <Icon className={className} />;
};

export default function Help() {
    const navigate = useNavigate();
    const [searchQuery, setSearchQuery] = useState("");
    const [activeCategory, setActiveCategory] = useState<string>(FAQ_DATA[0].id);
    const [openQuestions, setOpenQuestions] = useState<string[]>([]);

    // Expand/Collapse accordion
    const toggleQuestion = (qIndex: string) => {
        setOpenQuestions(prev =>
            prev.includes(qIndex)
                ? prev.filter(id => id !== qIndex)
                : [...prev, qIndex]
        );
    };

    // Filter FAQs based on search
    const filteredFAQs = useMemo(() => {
        if (!searchQuery.trim()) return FAQ_DATA;

        const lowerQuery = searchQuery.toLowerCase();

        // Return categories that have at least one matching item
        return FAQ_DATA.map(cat => ({
            ...cat,
            items: cat.items.filter(item =>
                item.question.toLowerCase().includes(lowerQuery) ||
                item.answer.toLowerCase().includes(lowerQuery)
            )
        })).filter(cat => cat.items.length > 0);

    }, [searchQuery]);

    // Derived active items to display (either filtered list or selected category)
    const displayCategories = searchQuery.trim()
        ? filteredFAQs
        : FAQ_DATA.filter(c => c.id === activeCategory);

    return (
        <div className="max-w-4xl mx-auto p-4 pb-24 min-h-screen bg-slate-50">
            {/* Header */}
            <div className="mb-6">
                <Button
                    variant="ghost"
                    size="sm"
                    className="mb-4 pl-0 hover:bg-transparent hover:text-primary"
                    onClick={() => navigate(-1)}
                >
                    <ArrowLeft className="h-4 w-4 mr-1" />
                    Back
                </Button>
                <h1 className="text-3xl font-bold text-slate-900">Help & Support</h1>
                <p className="text-slate-600 mt-2">Find answers to common questions and learn how to use Point0.</p>
            </div>

            {/* Search Bar */}
            <div className="relative mb-8">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                <input
                    type="text"
                    placeholder="Search for help (e.g., 'how to add product', 'subscription')..."
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 bg-white shadow-sm"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                {/* Sidebar Navigation (Hidden if searching) */}
                {!searchQuery.trim() && (
                    <div className="md:col-span-1 space-y-2">
                        {FAQ_DATA.map((category) => (
                            <button
                                key={category.id}
                                onClick={() => setActiveCategory(category.id)}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all text-left ${activeCategory === category.id
                                    ? 'bg-primary text-white shadow-md'
                                    : 'bg-white text-slate-600 hover:bg-slate-100'
                                    }`}
                            >
                                <DynamicIcon name={category.icon} className="h-4 w-4" />
                                {category.title}
                            </button>
                        ))}
                    </div>
                )}

                {/* Content Area */}
                <div className={`${searchQuery.trim() ? 'col-span-4' : 'md:col-span-3'} space-y-6`}>
                    {displayCategories.length > 0 ? (
                        displayCategories.map(category => (
                            <div key={category.id} className="space-y-4">
                                {/* Show category title if searching, or if it's the active one */}
                                <div className="flex items-center gap-2 mb-2">
                                    <h2 className="text-xl font-bold text-slate-800">{category.title}</h2>
                                </div>

                                {category.items.map((item, index) => {
                                    const qId = `${category.id}-${index}`;
                                    const isOpen = openQuestions.includes(qId) || searchQuery.trim().length > 0; // Auto-expand on search

                                    return (
                                        <Card
                                            key={index}
                                            className={`border-transparent transition-all duration-200 ${isOpen ? 'ring-1 ring-primary/20 shadow-md' : 'hover:bg-white/60'}`}
                                        >
                                            <button
                                                onClick={() => toggleQuestion(qId)}
                                                className="w-full px-5 py-4 flex items-center justify-between text-left focus:outline-none"
                                            >
                                                <span className="font-semibold text-slate-800 pr-4">{item.question}</span>
                                                {isOpen ? (
                                                    <ChevronUp className="h-5 w-5 text-primary flex-shrink-0" />
                                                ) : (
                                                    <ChevronDown className="h-5 w-5 text-slate-400 flex-shrink-0" />
                                                )}
                                            </button>

                                            {isOpen && (
                                                <div className="px-5 pb-4 text-slate-600 text-sm leading-relaxed animate-in fade-in slide-in-from-top-1 duration-200">
                                                    {item.answer}
                                                </div>
                                            )}
                                        </Card>
                                    );
                                })}
                            </div>
                        ))
                    ) : (
                        <div className="text-center py-12">
                            <HelpCircle className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                            <h3 className="text-lg font-medium text-slate-900">No results found</h3>
                            <p className="text-slate-500">Try adjusting your search terms.</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Quick Contact/Support Footer */}
            <div className="mt-12 text-center p-6 bg-blue-50 rounded-2xl border border-blue-100">
                <h3 className="text-lg font-bold text-blue-900 mb-2">Still need help?</h3>
                <p className="text-blue-700 mb-4 text-sm">Our support team is just a click away.</p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                    <a
                        href="mailto:pos.point0@gmail.com"
                        className="inline-flex items-center justify-center px-4 py-2 bg-blue-600 text-white rounded-lg font-medium text-sm hover:bg-blue-700 transition-colors w-full sm:w-auto"
                    >
                        <Icons.Mail className="h-4 w-4 mr-2" />
                        Email Support
                    </a>
                    <a
                        href="https://wa.me/919526553947"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center px-4 py-2 bg-green-600 text-white rounded-lg font-medium text-sm hover:bg-green-700 transition-colors w-full sm:w-auto"
                    >
                        <Icons.MessageCircle className="h-4 w-4 mr-2" />
                        WhatsApp Us
                    </a>
                </div>
            </div>
        </div>
    );
}
