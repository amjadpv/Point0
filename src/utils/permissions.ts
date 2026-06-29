
export const canManageUsers = (role?: string) => {
    return role === 'admin' || role === 'manager';
};

export const canEditProducts = (role?: string) => {
    return role === 'admin' || role === 'manager' || role === 'stockkeeper';
};

export const canAccessStockHistory = (role?: string) => {
    return role === 'admin' || role === 'manager' || role === 'stockkeeper' || role === 'salesperson';
};

export const canPrintInvoice = (role?: string) => {
    // Usually everyone can print invoices if they can see the history
    return role === 'admin' || role === 'manager' || role === 'salesperson' || role === 'stockkeeper';
};
