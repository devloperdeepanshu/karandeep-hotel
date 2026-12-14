import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAdminAuth } from '../../context/AdminAuthContext';
import LuxuryLoader from './LuxuryLoader';

function ProtectedRoute({ children, allowedRoles = ['OWNER', 'MANAGER', 'STAFF'] }) {
  const { admin, loading } = useAdminAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-ivory flex items-center justify-center">
        <LuxuryLoader label="Verifying credentials..." />
      </div>
    );
  }

  if (!admin) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  if (!allowedRoles.includes(admin.role)) {
    return <Navigate to="/admin/orders" replace />;
  }

  return children;
}

export default ProtectedRoute;
