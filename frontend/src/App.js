import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { MotionConfig, motion } from 'framer-motion';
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
import CheckoutPage from './pages/customer/CheckoutPage';
import OrderTrackingPage from './pages/customer/OrderTrackingPage';

import AdminLoginPage from './pages/admin/AdminLoginPage';
import AdminLayout from './components/admin/AdminLayout';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminOrdersPage from './pages/admin/AdminOrdersPage';
import AdminTablesPage from './pages/admin/AdminTablesPage';
import AdminMenuPage from './pages/admin/AdminMenuPage';
import AdminAnalyticsPage from './pages/admin/AdminAnalyticsPage';
import AdminSettingsPage from './pages/admin/AdminSettingsPage';
import AdminWhatsAppPage from './pages/admin/AdminWhatsAppPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pathname]);
  return null;
}

function CustomerShell({ onOpenCart }) {
  const { pathname } = useLocation();
  return (
    <div className="min-h-screen flex flex-col bg-ivory">
      <Navbar onOpenCart={onOpenCart} />
      <motion.main
        key={pathname}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="flex-1"
      >
        <Outlet />
      </motion.main>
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

              <Routes>
                {/* Customer Routes */}
                <Route element={<CustomerShell onOpenCart={() => setCartOpen(true)} />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/menu" element={<MenuPage onOpenCart={() => setCartOpen(true)} />} />
                  <Route path="/dine-in" element={<DineInPage onOpenCart={() => setCartOpen(true)} />} />
                  <Route path="/checkout" element={<CheckoutPage />} />
                  <Route path="/track" element={<OrderTrackingPage />} />
                  <Route path="/track/:orderNumber" element={<OrderTrackingPage />} />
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
            </AdminAuthProvider>
          </CartProvider>
        </OrderingModeProvider>
      </SettingsProvider>
    </BrowserRouter>
    </MotionConfig>
  );
}

export default App;
