import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AdminDashboardLayout from '../components/admin/AdminDashboardLayout';
import RouteLoader from '../components/common/RouteLoader';
import { useSelector } from 'react-redux';

const AdminDashboardHome = lazy(() => import('./admin/AdminDashboardHome'));
const UsersPage = lazy(() => import('./admin/UsersPage'));
const PaymentsPage = lazy(() => import('./admin/PaymentsPage'));
const AnalyticsPage = lazy(() => import('./admin/AnalyticsPage'));
const ProductsPage = lazy(() => import('./admin/ProductsPage'));
const DisputesPage = lazy(() => import('./admin/DisputesPage'));
const SettingsPage = lazy(() => import('./admin/SettingsPage'));
const ActivityLogPage = lazy(() => import('./admin/ActivityLogPage'));
const AccessControlPage = lazy(() => import('./admin/AccessControlPage'));
const OperationsPage = lazy(() => import('./admin/OperationsPage'));

function PermissionRoute({ permission, children }) {
  const user = useSelector((state) => state.auth.user);
  const allowed = !user?.admin_role || user.admin_role === 'super_admin' || user.permissions?.includes(permission);
  return allowed ? children : <Navigate to="/admin" replace />;
}

/**
 * Main Admin Dashboard - routes for all admin sections
 */
function AdminDashboard() {
  const { t } = useTranslation();
  const location = useLocation();

  const getPageTitle = () => {
    const path = location.pathname;
    if (path === '/admin') return t('common.dashboard');
    if (path === '/admin/users') return t('common.users');
    if (path === '/admin/payments') return t('common.payments');
    if (path === '/admin/operations') return 'Dairy Operations';
    if (path === '/admin/analytics') return t('common.analytics');
    if (path === '/admin/products') return t('common.products');
    if (path === '/admin/disputes') return t('common.disputes');
    if (path === '/admin/settings') return t('common.settings');
    if (path === '/admin/activity-log') return t('nav.activityLog');
    if (path === '/admin/access-control') return 'Access Control';
    return t('common.dashboard');
  };

  return (
    <AdminDashboardLayout pageTitle={getPageTitle()}>
      <Suspense fallback={<RouteLoader />}>
        <Routes>
        <Route index element={<AdminDashboardHome />} />
        <Route path="users" element={<PermissionRoute permission="users.read"><UsersPage /></PermissionRoute>} />
        <Route path="payments" element={<PermissionRoute permission="payments.read"><PaymentsPage /></PermissionRoute>} />
        <Route path="operations" element={<PermissionRoute permission="operations.read"><OperationsPage /></PermissionRoute>} />
        <Route path="analytics" element={<PermissionRoute permission="analytics.read"><AnalyticsPage /></PermissionRoute>} />
        <Route path="products" element={<PermissionRoute permission="products.read"><ProductsPage /></PermissionRoute>} />
        <Route path="disputes" element={<PermissionRoute permission="disputes.read"><DisputesPage /></PermissionRoute>} />
        <Route path="settings" element={<PermissionRoute permission="settings.read"><SettingsPage /></PermissionRoute>} />
        <Route path="activity-log" element={<PermissionRoute permission="audit.read"><ActivityLogPage /></PermissionRoute>} />
        <Route path="access-control" element={<PermissionRoute permission="access.manage"><AccessControlPage /></PermissionRoute>} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </Suspense>
    </AdminDashboardLayout>
  );
}

export default AdminDashboard;
