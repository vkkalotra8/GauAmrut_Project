import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import Toaster from './components/common/Toaster';
import ErrorBoundary from './components/common/ErrorBoundary';
import RouteLoader from './components/common/RouteLoader';

const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const CustomerDashboard = lazy(() => import('./pages/CustomerDashboard'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));

/**
 * Protected route wrapper - ensures user is authenticated and has required role
 */
function ProtectedRoute({ children, requiredRole }) {
  const { isAuthenticated, user } = useSelector((state) => state.auth);

  if (!isAuthenticated) {
    return <Navigate to="/auth/login" replace />;
  }

  if (requiredRole && user?.role !== requiredRole) {
    return <Navigate to="/" replace />;
  }

  return children;
}

/**
 * Main App Component
 * Routes all pages and protects dashboard routes with role-based access
 */
function App() {
  const { isAuthenticated, user } = useSelector((state) => state.auth);

  // Determine redirect for authenticated users based on role
  const getDefaultRoute = () => {
    if (!isAuthenticated) return '/auth/login';
    switch (user?.role) {
      case 'milkman':
        return '/dashboard';
      case 'customer':
        return '/customer-dashboard';
      case 'admin':
        return '/admin';
      default:
        return '/auth/login';
    }
  };

  return (
    <ErrorBoundary>
      <Router>
        <Toaster />
        <Suspense fallback={<RouteLoader />}>
          <Routes>
          {/* Public Routes */}
          <Route path="/auth/login" element={<LoginPage />} />
          <Route path="/auth/register" element={<RegisterPage />} />
          <Route path="/auth/register/:type" element={<RegisterPage />} />

          {/* Protected Dashboard Routes */}
          {isAuthenticated && (
            <>
              {/* Milkman Dashboard */}
              <Route
                path="/dashboard/*"
                element={
                  <ProtectedRoute requiredRole="milkman">
                    <Dashboard />
                  </ProtectedRoute>
                }
              />

              {/* Customer Dashboard */}
              <Route
                path="/customer-dashboard/*"
                element={
                  <ProtectedRoute requiredRole="customer">
                    <CustomerDashboard />
                  </ProtectedRoute>
                }
              />

              {/* Admin Dashboard (Placeholder) */}
              <Route
                path="/admin/*"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />
            </>
          )}

          {/* Default Route */}
          <Route 
            path="/" 
            element={<Navigate to={getDefaultRoute()} replace />} 
          />

          {/* 404 Route */}
          <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </Router>
    </ErrorBoundary>
  );
}

export default App;
