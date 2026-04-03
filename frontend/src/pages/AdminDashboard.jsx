import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import AdminDashboardLayout from '../components/admin/AdminDashboardLayout';
import AdminDashboardHome from './admin/AdminDashboardHome';
import UsersPage from './admin/UsersPage';
import PaymentsPage from './admin/PaymentsPage';
import AnalyticsPage from './admin/AnalyticsPage';
import ProductsPage from './admin/ProductsPage';
import DisputesPage from './admin/DisputesPage';
import SettingsPage from './admin/SettingsPage';
import ActivityLogPage from './admin/ActivityLogPage';

/**
 * Main Admin Dashboard - routes for all admin sections
 */
function AdminDashboard() {
  const location = useLocation();

  const getPageTitle = () => {
    const path = location.pathname;
    if (path === '/admin') return 'Dashboard';
    if (path === '/admin/users') return 'Users Management';
    if (path === '/admin/payments') return 'Payments';
    if (path === '/admin/analytics') return 'Analytics & Reports';
    if (path === '/admin/products') return 'Products Management';
    if (path === '/admin/disputes') return 'Disputes';
    if (path === '/admin/settings') return 'Settings';
    if (path === '/admin/activity-log') return 'Activity Log';
    return 'Dashboard';
  };

  return (
    <AdminDashboardLayout pageTitle={getPageTitle()}>
      <Routes>
        <Route index element={<AdminDashboardHome />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="payments" element={<PaymentsPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="disputes" element={<DisputesPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="activity-log" element={<ActivityLogPage />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </AdminDashboardLayout>
  );
}

export default AdminDashboard;
