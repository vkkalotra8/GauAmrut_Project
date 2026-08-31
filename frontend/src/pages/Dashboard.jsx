import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../components/dashboard/DashboardLayout';
import RouteLoader from '../components/common/RouteLoader';

const DashboardHome = lazy(() => import('./dashboard/DashboardHome'));
const CustomersList = lazy(() => import('./dashboard/CustomersList'));
const MilkRecordsPage = lazy(() => import('./dashboard/MilkRecordsPage'));
const PaymentsPage = lazy(() => import('./dashboard/PaymentsPage'));
const ProductsPage = lazy(() => import('./dashboard/ProductsPage'));
const ReportsPage = lazy(() => import('./dashboard/ReportsPage'));
const DisputesPage = lazy(() => import('./dashboard/DisputesPage'));
const ProfilePage = lazy(() => import('./dashboard/ProfilePage'));

/**
 * Main Dashboard Page for Milkmen
 * Handles routing for all dashboard sections
 */
function Dashboard() {
  const { t } = useTranslation();
  const location = useLocation();

  // Get page title based on current route
  const getPageTitle = () => {
    const path = location.pathname;
    if (path === '/dashboard') return t('common.dashboard');
    if (path === '/dashboard/customers') return t('common.customers');
    if (path === '/dashboard/records') return t('nav.milkRecords');
    if (path === '/dashboard/payments') return t('common.payments');
    if (path === '/dashboard/products') return t('common.products');
    if (path === '/dashboard/disputes') return t('common.disputes');
    if (path === '/dashboard/reports') return t('common.reports');
    if (path === '/dashboard/profile') return t('common.profile');
    return t('common.dashboard');
  };

  return (
    <DashboardLayout pageTitle={getPageTitle()}>
      <Suspense fallback={<RouteLoader />}>
        <Routes>
          <Route index element={<DashboardHome />} />
          <Route path="customers" element={<CustomersList />} />
          <Route path="records" element={<MilkRecordsPage />} />
          <Route path="payments" element={<PaymentsPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="disputes" element={<DisputesPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
    </DashboardLayout>
  );
}

export default Dashboard;
