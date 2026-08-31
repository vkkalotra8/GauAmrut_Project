import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import Sidebar from './Sidebar';
import Header from './Header';
import MobileBottomNav from '../common/MobileBottomNav';

/**
 * Main dashboard layout wrapper for milkman dashboard
 * Handles sidebar toggle, responsive design, and navigation
 */
function DashboardLayout({ children, pageTitle = 'Dashboard' }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { logout, user } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/auth/login');
  };

  return (
    <div className="app-shell">
      <Sidebar 
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        userRole={user?.role}
        userName={user?.full_name}
        businessName={user?.business_name}
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <Header 
          onMenuClick={() => setSidebarOpen(!sidebarOpen)}
          onLogout={handleLogout}
          userName={user?.full_name}
          userEmail={user?.email}
          pageTitle={pageTitle}
          userRole={user?.role}
          profilePath="/dashboard/profile"
        />

        <main className="min-h-0 flex-1 overflow-y-auto pb-20 lg:pb-0">
          <div className="page-wrap animate-rise-in">
            {children}
          </div>
        </main>
      </div>
      <MobileBottomNav role="milkman" onMore={() => setSidebarOpen(true)} />

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-slate-950/35 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  );
}

export default DashboardLayout;
