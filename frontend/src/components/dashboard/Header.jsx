import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, PanelLeftClose, PanelLeftOpen, ChevronDown } from 'lucide-react';
import NotificationBell from '../common/NotificationBell';

function Header({
  onMenuClick,
  onToggleCollapse,
  isSidebarCollapsed = false,
  onLogout,
  userName,
  userEmail,
  pageTitle = 'Dashboard',
  userRole = 'milkman',
  profilePath
}) {
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const resolvedProfilePath =
    profilePath ||
    (userRole === 'admin'
      ? '/admin/settings'
      : userRole === 'customer'
        ? '/customer-dashboard/profile'
        : '/dashboard/profile');

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/88 backdrop-blur-xl">
      <div className="flex min-h-[76px] items-center justify-between gap-4 px-4 md:px-6 xl:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            onClick={onMenuClick}
            className="inline-flex rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 lg:hidden"
            aria-label="Toggle menu"
          >
            <Menu size={18} />
          </button>

          <button
            onClick={onToggleCollapse}
            className="hidden rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 lg:inline-flex"
            aria-label="Collapse sidebar"
          >
            {isSidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>

          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">Workspace</p>
            <h2 className="truncate text-lg font-semibold text-slate-950 md:text-2xl">{pageTitle}</h2>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 md:flex md:items-center md:gap-3">
            <div className="text-right">
              <p className="text-sm font-medium text-slate-900">{userName || 'User'}</p>
              <p className="text-xs text-slate-500">{userRole}</p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-1 shadow-sm">
            <NotificationBell />
          </div>

          <div className="relative">
            <button
              onClick={() => setUserMenuOpen((prev) => !prev)}
              className="inline-flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-2.5 py-2 shadow-sm transition hover:bg-slate-50"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-600 text-sm font-semibold text-white">
                {userName?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <div className="hidden text-left md:block">
                <p className="text-sm font-medium text-slate-900">{userName || 'User'}</p>
                <p className="text-xs text-slate-500">{userEmail || 'email@example.com'}</p>
              </div>
              <ChevronDown size={16} className="hidden text-slate-500 md:block" />
            </button>

            {userMenuOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                <div className="rounded-xl bg-slate-50 px-3 py-3">
                  <p className="text-sm font-medium text-slate-900">{userName || 'User'}</p>
                  <p className="mt-1 text-xs text-slate-500">{userEmail || 'email@example.com'}</p>
                </div>

                <div className="mt-2 space-y-1">
                  <Link
                    to={resolvedProfilePath}
                    onClick={() => setUserMenuOpen(false)}
                    className="block rounded-xl px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    Profile Settings
                  </Link>
                  <button
                    type="button"
                    className="block w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    Help Center
                  </button>
                  <button
                    onClick={() => {
                      setUserMenuOpen(false);
                      onLogout();
                    }}
                    className="block w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-red-600 transition hover:bg-red-50"
                  >
                    Logout
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

export default Header;
