import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminSidebar from './AdminSidebar';
import { useAuth } from '../../hooks/useAuth';
import Header from '../dashboard/Header';

/**
 * Admin Dashboard Layout Component
 * Main wrapper for all admin dashboard pages
 */
function AdminDashboardLayout({ children, pageTitle = 'Dashboard' }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const displayedAdminEmail = user?.role === 'admin' ? 'gauamrut.official@gmail.com' : user?.email;

  const handleLogout = () => {
    logout();
    navigate('/auth/login');
  };

  return (
    <div className="app-shell">
      <AdminSidebar
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        onLogout={handleLogout}
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <Header 
          pageTitle={pageTitle}
          onMenuClick={() => setSidebarOpen(!sidebarOpen)}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          isSidebarCollapsed={sidebarCollapsed}
          onLogout={handleLogout}
          userName={user?.full_name || user?.name || 'Admin'}
          userEmail={displayedAdminEmail}
          userRole={user?.role}
          profilePath="/admin/settings"
        />

        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="page-wrap">
            {children}
          </div>
        </main>
      </div>

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-slate-950/35 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  );
}

export default AdminDashboardLayout;
