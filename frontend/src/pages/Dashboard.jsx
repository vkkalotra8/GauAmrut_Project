import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import DashboardLayout from '../components/dashboard/DashboardLayout';
import DashboardHome from './dashboard/DashboardHome';
import CustomersList from './dashboard/CustomersList';
import MilkRecordsPage from './dashboard/MilkRecordsPage';
import PaymentsPage from './dashboard/PaymentsPage';
import ProductsPage from './dashboard/ProductsPage';
import ReportsPage from './dashboard/ReportsPage';
import DisputesPage from './dashboard/DisputesPage';
import ProfilePage from './dashboard/ProfilePage';

/**
 * Main Dashboard Page for Milkmen
 * Handles routing for all dashboard sections
 */
function Dashboard() {
  const location = useLocation();

  // Get page title based on current route
  const getPageTitle = () => {
    const path = location.pathname;
    if (path === '/dashboard') return 'Dashboard';
    if (path === '/dashboard/customers') return 'Customers';
    if (path === '/dashboard/records') return 'Milk Records';
    if (path === '/dashboard/payments') return 'Payments';
    if (path === '/dashboard/products') return 'Products';
    if (path === '/dashboard/disputes') return 'Disputes';
    if (path === '/dashboard/reports') return 'Reports';
    if (path === '/dashboard/profile') return 'Profile';
    return 'Dashboard';
  };

  return (
    <DashboardLayout pageTitle={getPageTitle()}>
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
    </DashboardLayout>
  );
}

export default Dashboard;
