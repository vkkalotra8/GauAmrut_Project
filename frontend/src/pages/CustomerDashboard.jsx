import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import CustomerDashboardLayout from '../components/customer/CustomerDashboardLayout';
import RouteLoader from '../components/common/RouteLoader';

const CustomerDashboardHome = lazy(() => import('./customer/CustomerDashboardHome'));
const RecordsPage = lazy(() => import('./customer/RecordsPage'));
const PaymentsPage = lazy(() => import('./customer/PaymentsPage'));
const ProductsPage = lazy(() => import('./customer/ProductsPage'));
const OrdersPage = lazy(() => import('./customer/OrdersPage'));
const DisputesPage = lazy(() => import('./customer/DisputesPage'));
const ProfilePage = lazy(() => import('./customer/ProfilePage'));

/**
 * Main Customer Dashboard - routes for all customer sections
 */
function CustomerDashboard() {
  const { t } = useTranslation();
  const location = useLocation();

  const getPageTitle = () => {
    const path = location.pathname;
    if (path === '/customer-dashboard') return t('common.dashboard');
    if (path === '/customer-dashboard/records') return t('nav.deliveryHistory');
    if (path === '/customer-dashboard/payments') return t('common.payments');
    if (path === '/customer-dashboard/products') return t('common.products');
    if (path === '/customer-dashboard/orders') return t('nav.myOrders');
    if (path === '/customer-dashboard/disputes') return t('common.disputes');
    if (path === '/customer-dashboard/profile') return t('common.profile');
    return t('common.dashboard');
  };

  return (
    <CustomerDashboardLayout pageTitle={getPageTitle()}>
      <Suspense fallback={<RouteLoader />}>
        <Routes>
        <Route index element={<CustomerDashboardHome />} />
        <Route path="records" element={<RecordsPage />} />
        <Route path="payments" element={<PaymentsPage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="disputes" element={<DisputesPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="*" element={<Navigate to="/customer-dashboard" replace />} />
        </Routes>
      </Suspense>
    </CustomerDashboardLayout>
  );
}

export default CustomerDashboard;
