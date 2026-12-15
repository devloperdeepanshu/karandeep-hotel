import React, { useState, useEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { SettingsProvider } from './context/SettingsContext';
import { OrderingModeProvider } from './context/OrderingModeContext';
import { CartProvider } from './context/CartContext';
import { AdminAuthProvider } from './context/AdminAuthContext';

import Navbar from './components/customer/Navbar';
import Footer from './components/customer/Footer';
import CartDrawer from './components/customer/CartDrawer';
import ProtectedRoute from './components/common/ProtectedRoute';

import HomePage from './pages/customer/HomePage';
import MenuPage from './pages/customer/MenuPage';
import DineInPage from './pages/customer/DineInPage';
import LuxuryLoader from './components/common/LuxuryLoader';

// Code-split rarely-needed and admin pages so the customer bundle stays small
const CheckoutPage = lazy(() => import('./pages/customer/CheckoutPage'));
const OrderTrackingPage = lazy(() => import('./pages/customer/OrderTrackingPage'));
const RateOrderPage = lazy(() => import('./pages/customer/RateOrderPage'));
const AdminLoginPage = lazy(() => import('./pages/admin/AdminLoginPage'));
const AdminLayout = lazy(() => import('./components/admin/AdminLayout'));
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage'));
const AdminOrdersPage = lazy(() => import('./pages/admin/AdminOrdersPage'));
const AdminTablesPage = lazy(() => import('./pages/admin/AdminTablesPage'));
const AdminMenuPage = lazy(() => import('./pages/admin/AdminMenuPage'));
const AdminAnalyticsPage = lazy(() => import('./pages/admin/AdminAnalyticsPage'));
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminSettingsPage'));
const AdminWhatsAppPage = lazy(() => import('./pages/admin/AdminWhatsAppPage'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function CustomerShell({ onOpenCart }) {
  return (
    <div className="min-h-screen flex flex-col bg-ivory">
      <Navbar onOpenCart={onOpenCart} />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

function App() {
  const [cartOpen, setCartOpen] = useState(false);

  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <ScrollToTop />
        <SettingsProvider>
        <OrderingModeProvider>
          <CartProvider>
            <AdminAuthProvider>
              <CartDrawer isOpen={cartOpen} onClose={() => setCartOpen(false)} />

              <Suspense fallback={<LuxuryLoader label="Loading..." />}>
              <Routes>
                {/* Customer Routes */}
                <Route element={<CustomerShell onOpenCart={() => setCartOpen(true)} />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/menu" element={<MenuPage onOpenCart={() => setCartOpen(true)} />} />
                  <Route path="/dine-in" element={<DineInPage onOpenCart={() => setCartOpen(true)} />} />
                  <Route path="/checkout" element={<CheckoutPage />} />
                  <Route path="/track" element={<OrderTrackingPage />} />
                  <Route path="/track/:orderNumber" element={<OrderTrackingPage />} />
                  <Route path="/rate/:orderNumber" element={<RateOrderPage />} />
                </Route>

                {/* Admin Routes */}
                <Route path="/admin/login" element={<AdminLoginPage />} />
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute>
                      <AdminLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route
                    index
                    element={<Navigate to="/admin/orders" replace />}
                  />
                  <Route
                    path="dashboard"
                    element={
                      <ProtectedRoute allowedRoles={['OWNER', 'MANAGER']}>
                        <AdminDashboardPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="orders" element={<AdminOrdersPage />} />
                  <Route
                    path="tables"
                    element={
                      <ProtectedRoute allowedRoles={['OWNER', 'MANAGER']}>
                        <AdminTablesPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="menu"
                    element={
                      <ProtectedRoute allowedRoles={['OWNER', 'MANAGER']}>
                        <AdminMenuPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="whatsapp"
                    element={
                      <ProtectedRoute allowedRoles={['OWNER', 'MANAGER']}>
                        <AdminWhatsAppPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="analytics"
                    element={
                      <ProtectedRoute allowedRoles={['OWNER', 'MANAGER']}>
                        <AdminAnalyticsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="settings"
                    element={
                      <ProtectedRoute allowedRoles={['OWNER', 'MANAGER']}>
                        <AdminSettingsPage />
                      </ProtectedRoute>
                    }
                  />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
              </Suspense>
            </AdminAuthProvider>
          </CartProvider>
        </OrderingModeProvider>
      </SettingsProvider>
    </BrowserRouter>
    </MotionConfig>
  );
}

export default App;
