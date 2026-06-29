
export interface FAQItem {
    question: string;
    answer: string;
    keywords?: string[]; // For better search (optional)
}

export interface FAQCategory {
    id: string;
    title: string;
    icon: string; // Icon name from lucide-react (we'll handle mapping in the component)
    items: FAQItem[];
}

export const FAQ_DATA: FAQCategory[] = [
    {
        id: 'getting-started',
        title: 'Getting Started',
        icon: 'Rocket',
        items: [
            {
                question: "How do I set up my organization?",
                answer: "Your organization is created when you first sign up. You can update your organization details (Name, Address, Logo) in Settings > Organization."
            },
            {
                question: "How do I add multiple branches?",
                answer: "Go to Settings > Branch Management. Click 'Add Branch', enter the branch details (Name, Location, Type), and save. You can switch between branches using the branch selector in the top bar."
            },
            {
                question: "Can I use Point0 on my mobile?",
                answer: "Yes! Point0 is fully responsive and works on mobile phones, tablets, and desktops. The layout automatically adjusts for the best experience."
            }
        ]
    },
    {
        id: 'sales-billing',
        title: 'Sales & Billing',
        icon: 'ShoppingCart',
        items: [
            {
                question: "How do I take a new order?",
                answer: "Go to the 'Products' tab (or Home for Salespersons). Select a customer (or 'Walk-in'). Click on products to add them to the cart. Review the cart and click 'Checkout' to complete the sale."
            },
            {
                question: "How do I handle a return or refund?",
                answer: "Currently, you can 'Void' a sale from the History page. This effectively cancels the sale and invalidates the invoice. Stock will not be automatically reverted unless you explicitly choose to 'Delete' the log (Admin only)."
            },
            {
                question: "What is the difference between Dine-in and Walk-in?",
                answer: "Dine-in is for customers eating at a specific table. You can assign orders to tables. Walk-in is for takeaways or counter sales where no table is needed."
            }
        ]
    },
    {
        id: 'inventory',
        title: 'Inventory & Products',
        icon: 'Package',
        items: [
            {
                question: "How do I add a new product?",
                answer: "Go to the 'Products' tab. Click 'Add Product'. Enter the name, price, category, and initial stock. Click 'Add Product' to save."
            },
            {
                question: "What do the stock colors mean?",
                answer: "Green: Stock is good (15+). Orange: Stock is running low (< 15). Red: Out of stock (0 or less)."
            },
            {
                question: "How can I update stock for multiple items?",
                answer: "Use the 'Bulk Stock' button on the Products page. You can edit the stock quantities for multiple items in a list view and save them all at once."
            }
        ]
    },
    {
        id: 'users',
        title: 'User Management',
        icon: 'Users',
        items: [
            {
                question: "How do I add staff members?",
                answer: "Go to Settings > User Management. Click 'Add User'. Enter their email, temporary password, name, and select their role (Admin, Stock Keeper, or Salesperson). They can change their password later."
            },
            {
                question: "What are the different roles?",
                answer: "Admin: Full access to everything. Stock Keeper: Can manage products and stock, but cannot see sales history or settings. Salesperson: Can only take orders and view their own sales."
            }
        ]
    },
    {
        id: 'history-reports',
        title: 'History & Reports',
        icon: 'History',
        items: [
            {
                question: "How do I see my daily sales?",
                answer: "Go to the 'History' page. You can filter sales by date range, status (Completed/Voided), and even by dining mode."
            },
            {
                question: "Can I export my sales data?",
                answer: "Yes, Admins can export sales data to a CSV file from the History page. Click the 'Export CSV' button to download the report."
            }
        ]
    },
    {
        id: 'subscription',
        title: 'Subscription',
        icon: 'CreditCard',
        items: [
            {
                question: "How much does the subscription cost?",
                answer: "The subscription starts at ₹149 per month. We also offer a quarterly plan at ₹400 (save ~10%)."
            },
            {
                question: "How do I renew my subscription?",
                answer: "Go to Settings > Subscription. You can pay securely via Razorpay using UPI, Cards, or Netbanking."
            }
        ]
    }
];
