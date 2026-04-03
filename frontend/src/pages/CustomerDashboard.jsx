import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import CustomerDashboardLayout from '../components/customer/CustomerDashboardLayout';
import CustomerDashboardHome from './customer/CustomerDashboardHome';
import RecordsPage from './customer/RecordsPage';
import PaymentsPage from './customer/PaymentsPage';
import ProductsPage from './customer/ProductsPage';
import OrdersPage from './customer/OrdersPage';
import DisputesPage from './customer/DisputesPage';
import ProfilePage from './customer/ProfilePage';

/**
 * Main Customer Dashboard - routes for all customer sections
 */
function CustomerDashboard() {
  const location = useLocation();

  const getPageTitle = () => {
    const path = location.pathname;
    if (path === '/customer-dashboard') return 'Dashboard';
    if (path === '/customer-dashboard/records') return 'Delivery History';
    if (path === '/customer-dashboard/payments') return 'Payments & Balance';
    if (path === '/customer-dashboard/products') return 'Products & Orders';
    if (path === '/customer-dashboard/orders') return 'My Orders';
    if (path === '/customer-dashboard/disputes') return 'Disputes';
    if (path === '/customer-dashboard/profile') return 'Profile';
    return 'Dashboard';
  };

  return (
    <CustomerDashboardLayout pageTitle={getPageTitle()}>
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
    </CustomerDashboardLayout>
  );
}

export default CustomerDashboard;
