import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  History,
  Wallet,
  Package,
  ShoppingBag,
  AlertTriangle,
  User,
  X,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

function CustomerSidebar({ isOpen, onClose, isCollapsed = false, onToggleCollapse, userName }) {
  const location = useLocation();

  const navItems = [
    { label: 'Dashboard', icon: LayoutDashboard, path: '/customer-dashboard', exact: true },
    { label: 'Delivery History', icon: History, path: '/customer-dashboard/records' },
    { label: 'Payments', icon: Wallet, path: '/customer-dashboard/payments' },
    { label: 'Products', icon: Package, path: '/customer-dashboard/products' },
    { label: 'My Orders', icon: ShoppingBag, path: '/customer-dashboard/orders' },
    { label: 'Disputes', icon: AlertTriangle, path: '/customer-dashboard/disputes' },
    { label: 'Profile', icon: User, path: '/customer-dashboard/profile' }
  ];

  const isActive = (path, exact = false) => (exact ? location.pathname === path : location.pathname.startsWith(path));

  return (
    <aside
      className={`app-sidebar fixed left-0 top-0 z-30 h-screen shrink-0 overflow-y-auto transition-all duration-300 lg:sticky lg:translate-x-0 ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      } ${isCollapsed ? 'w-[88px]' : 'w-72'}`}
    >
      <div className="flex items-center justify-between border-b px-5 py-5" style={{ borderColor: 'var(--sidebar-border)' }}>
        {!isCollapsed && (
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400">GauAmrut</p>
            <h1 className="mt-2 text-xl font-semibold text-white">Customer Portal</h1>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            onClick={onClose}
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
              {userName?.charAt(0)?.toUpperCase() || 'C'}
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white">{userName || 'Customer'}</p>
                <p className="mt-1 text-xs text-slate-400">Personal workspace</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {navItems.map((item) => {
          const active = isActive(item.path, item.exact);
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={onClose}
              className={`sidebar-link ${active ? 'sidebar-link-active' : ''} ${isCollapsed ? 'justify-center px-2' : ''}`}
              title={isCollapsed ? item.label : undefined}
            >
              <span className={`sidebar-icon ${active ? 'border-slate-200 bg-slate-100 text-slate-900' : ''}`}>
                <item.icon size={17} />
              </span>
              {!isCollapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

export default CustomerSidebar;
