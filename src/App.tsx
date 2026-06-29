import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { lazy, Suspense } from "react";
import { AuthProvider } from "./contexts/AuthContext";
import { BranchProvider } from "./contexts/BranchContext";
import { FilterProvider } from "./contexts/FilterContext";
import { OrganizationProvider } from "./contexts/OrganizationContext";
import { DataProvider } from "./contexts/DataContext";
import { PrinterProvider } from "./contexts/PrinterContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { TrialGuard } from "./components/TrialGuard";
import { MobileLayout } from "./components/layout/MobileLayout";
import { LoadingSpinner } from "./components/ui/LoadingSpinner";
import { NoInternet } from "./components/NoInternet";
import { InstallPrompt } from "./components/InstallPrompt";
import { PWAUpdater, ForceUpdateListener } from "./components/PWAUpdater";
// import { DebugOverlay } from "./components/DebugOverlay";
import { useState, useEffect } from "react";

// Lazy load pages
const Landing = lazy(() => import("./pages/Landing"));
const Welcome = lazy(() => import("./pages/Welcome"));
const Register = lazy(() => import("./pages/Register"));
const Login = lazy(() => import("./pages/Login"));
const Home = lazy(() => import("./pages/Home"));
const CustomerDetails = lazy(() => import("./pages/CustomerDetails"));
const Customers = lazy(() => import("./pages/Customers"));
const Products = lazy(() => import("./pages/Products"));
const History = lazy(() => import("./pages/History"));
const Settings = lazy(() => import("./pages/Settings"));
const UserManagement = lazy(() => import("./pages/UserManagement"));
const BranchManagement = lazy(() => import("./pages/BranchManagement"));
const Subscription = lazy(() => import("./pages/Subscription"));
const SubscriptionRequired = lazy(() => import("./pages/SubscriptionRequired"));
const StockHistory = lazy(() => import("./pages/StockHistory"));
const FeatureComingSoon = lazy(() => import("./pages/FeatureComingSoon"));
const Help = lazy(() => import("./pages/Help"));
const KitchenOrders = lazy(() => import("./pages/KitchenOrders"));
const Attendance = lazy(() => import("./pages/Attendance"));
const AttendanceHistory = lazy(() => import("./pages/AttendanceHistory"));

// Super Admin Pages
const SuperAdminLayout = lazy(() => import("./components/layout/SuperAdminLayout").then(module => ({ default: module.SuperAdminLayout })));
const SuperAdminDashboard = lazy(() => import("./pages/super-admin/Dashboard"));
const SuperAdminOrganizations = lazy(() => import("./pages/super-admin/Organizations"));
import { SuperAdminRoute } from "./components/SuperAdminRoute";

function App() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <AuthProvider>
      <DataProvider>
        {!isOnline && <NoInternet />}
        <ForceUpdateListener />
        <PWAUpdater />
        <InstallPrompt />
        <OrganizationProvider>
          <BranchProvider>
            <FilterProvider>
              <PrinterProvider>
                <Router>
                  {/* <DebugOverlay /> */}
                  <Suspense fallback={<LoadingSpinner />}>
                    <Routes>
                      {/* Root - Smart Landing Page */}
                      <Route path="/" element={<Landing />} />

                      {/* Public Routes */}
                      <Route path="/welcome" element={<Welcome />} />
                      <Route path="/register" element={<Register />} />
                      <Route path="/login" element={<Login />} />
                      <Route path="/feature-coming-soon" element={<FeatureComingSoon />} />

                      {/* Super Admin Routes */}
                      <Route
                        path="/admin"
                        element={
                          <SuperAdminRoute>
                            <SuperAdminLayout />
                          </SuperAdminRoute>
                        }
                      >
                        <Route path="dashboard" element={<SuperAdminDashboard />} />
                        <Route path="organizations" element={<SuperAdminOrganizations />} />
                        <Route index element={<Navigate to="dashboard" replace />} />
                      </Route>

                      {/* Subscription Required Page (accessible when trial expired) */}
                      <Route
                        path="/subscription-required"
                        element={
                          <ProtectedRoute>
                            <SubscriptionRequired />
                          </ProtectedRoute>
                        }
                      />

                      {/* Subscription Page (accessible even with expired trial) */}
                      <Route
                        path="/subscription"
                        element={
                          <ProtectedRoute>
                            <Subscription />
                          </ProtectedRoute>
                        }
                      />

                      {/* Protected Routes with Trial Guard */}
                      <Route
                        path="/customer/:id"
                        element={
                          <ProtectedRoute>
                            <TrialGuard>
                              <CustomerDetails />
                            </TrialGuard>
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        element={
                          <ProtectedRoute>
                            <TrialGuard>
                              <MobileLayout />
                            </TrialGuard>
                          </ProtectedRoute>
                        }
                      >
                        <Route path="/home" element={<Home />} />
                        <Route path="/customers" element={<Customers />} />
                        <Route path="/products" element={<Products />} />
                        <Route path="/history" element={<History />} />
                        <Route path="/stock" element={<StockHistory />} />
                        <Route path="/settings" element={<Settings />} />
                        <Route path="/users" element={<UserManagement />} />
                        <Route path="/branches" element={<BranchManagement />} />
                        <Route path="/help" element={<Help />} />
                        <Route path="/kitchen" element={<KitchenOrders />} />
                        <Route path="/attendance" element={<Attendance />} />
                        <Route path="/attendance-history" element={<AttendanceHistory />} />
                      </Route>
                    </Routes>
                  </Suspense>
                </Router>
              </PrinterProvider>
            </FilterProvider>
          </BranchProvider>
        </OrganizationProvider>
      </DataProvider>
    </AuthProvider >
  );
}

export default App;
