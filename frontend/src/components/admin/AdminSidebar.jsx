import React from 'react';
import { NavLink } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  LayoutDashboard,
  Users,
  Wallet,
  LineChart,
  Package,
  AlertTriangle,
  Settings,
  ClipboardList,
  X,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

function AdminSidebar({
  sidebarOpen = false,
  setSidebarOpen = () => {},
  isCollapsed = false,
  onToggleCollapse = () => {}
}) {
  const { user } = useSelector((state) => state.auth);
  const displayedAdminEmail = user?.role === 'admin' ? 'gauamrut.official@gmail.com' : user?.email;

  const menuItems = [
    { path: '/admin', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/admin/users', label: 'Users', icon: Users },
    { path: '/admin/payments', label: 'Payments', icon: Wallet },
    { path: '/admin/analytics', label: 'Analytics', icon: LineChart },
    { path: '/admin/products', label: 'Products', icon: Package },
    { path: '/admin/disputes', label: 'Disputes', icon: AlertTriangle },
    { path: '/admin/settings', label: 'Settings', icon: Settings },
    { path: '/admin/activity-log', label: 'Activity Log', icon: ClipboardList }
  ];

  return (
    <aside
      className={`app-sidebar fixed left-0 top-0 z-30 h-screen shrink-0 overflow-y-auto transition-all duration-300 lg:sticky lg:translate-x-0 ${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      } ${isCollapsed ? 'w-[88px]' : 'w-72'}`}
    >
      <div className="flex items-center justify-between border-b px-5 py-5" style={{ borderColor: 'var(--sidebar-border)' }}>
        <div className={`min-w-0 ${isCollapsed ? 'hidden lg:block' : ''}`}>
          {!isCollapsed && (
            <>
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400">GauAmrut</p>
              <h1 className="mt-2 text-xl font-semibold text-white">Admin Console</h1>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-white/5 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
          <button
            onClick={onToggleCollapse}
            className="hidden rounded-xl p-2 text-slate-400 transition hover:bg-white/5 hover:text-white lg:inline-flex"
            aria-label="Toggle sidebar width"
          >
            {isCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>
      </div>

      <div className="px-4 py-4">
        <div className="sidebar-surface rounded-2xl border px-3 py-3">
          <div className={`flex items-center gap-3 ${isCollapsed ? 'justify-center' : ''}`}>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-sm font-semibold text-slate-900">
              A
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white">Administrator</p>
                <p className="mt-1 truncate text-xs text-slate-400">Admin workspace</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {menuItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/admin'}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `sidebar-link ${isActive ? 'sidebar-link-active' : ''} ${isCollapsed ? 'justify-center px-2' : ''}`
            }
            title={isCollapsed ? item.label : undefined}
          >
            {({ isActive }) => (
              <>
                <span className={`sidebar-icon ${isActive ? 'border-slate-200 bg-slate-100 text-slate-900' : ''}`}>
                  <item.icon size={17} />
                </span>
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-t px-4 py-4 text-xs text-slate-400" style={{ borderColor: 'var(--sidebar-border)' }}>
        {!isCollapsed ? (
          <>
            <p>Minimal SaaS layout</p>
            <p className="mt-1">Version 1.0</p>
          </>
        ) : (
          <p className="text-center">v1</p>
        )}
      </div>
    </aside>
  );
}

export default AdminSidebar;

