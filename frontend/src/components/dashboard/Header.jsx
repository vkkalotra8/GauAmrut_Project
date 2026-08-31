import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, PanelLeftClose, PanelLeftOpen, ChevronDown, Moon, Sun } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { setTheme } from '../../redux/slices/uiSlice';
import { useTranslation } from 'react-i18next';
import NotificationBell from '../common/NotificationBell';
import LanguageSelector from '../common/LanguageSelector';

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
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const theme = useSelector((state) => state.ui.theme);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const highContrast = theme === 'high-contrast';

  useEffect(() => {
    document.documentElement.classList.toggle('high-contrast', highContrast);
    return () => document.documentElement.classList.remove('high-contrast');
  }, [highContrast]);
  const resolvedProfilePath =
    profilePath ||
    (userRole === 'admin'
      ? '/admin/settings'
      : userRole === 'customer'
        ? '/customer-dashboard/profile'
        : '/dashboard/profile');

  const handleHelpCenter = () => {
    const supportEmail = 'gauamrut.official@gmail.com';
    const subject = encodeURIComponent(`GauAmrut Support Request - ${userRole}`);
    const body = encodeURIComponent(
      `Hello GauAmrut Support,%0D%0A%0D%0AI need help with:%0D%0A- Page: ${pageTitle}%0D%0A- Role: ${userRole}%0D%0A- User: ${userName || 'User'}%0D%0A- Email: ${userEmail || 'Not provided'}%0D%0A%0D%0APlease assist me.%0D%0A`
    );

    setUserMenuOpen(false);
    window.location.href = `mailto:${supportEmail}?subject=${subject}&body=${body}`;
  };

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/88 backdrop-blur-xl">
      <div className="flex min-h-[76px] items-center justify-between gap-4 px-4 md:px-6 xl:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            onClick={onMenuClick}
            className="touch-target inline-flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50 lg:hidden"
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
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">{t('common.workspace')}</p>
            <h2 className="truncate text-lg font-semibold text-slate-950 md:text-2xl">{pageTitle}</h2>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => dispatch(setTheme(highContrast ? 'light' : 'high-contrast'))}
            className="touch-target inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm hover:bg-slate-50"
            title={highContrast ? 'Use light mode' : 'Use early-morning high contrast'}
            aria-label={highContrast ? 'Use light mode' : 'Use high contrast mode'}
          >
            {highContrast ? <Sun size={19} /> : <Moon size={19} />}
          </button>
          <div className="hidden sm:block"><LanguageSelector /></div>
          <div className="hidden rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 md:flex md:items-center md:gap-3">
            <div className="text-right">
              <p className="text-sm font-medium text-slate-900">{userName || 'User'}</p>
              <p className="text-xs text-slate-500">{userRole}</p>
            </div>
          </div>

          <div className="hidden rounded-2xl border border-slate-200 bg-white p-1 shadow-sm sm:block">
            <NotificationBell />
          </div>

          <div className="relative">
            <button
              onClick={() => setUserMenuOpen((prev) => !prev)}
              className="touch-target inline-flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-1 shadow-sm transition hover:bg-slate-50 md:px-2.5"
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
                    {t('header.profileSettings')}
                  </Link>
                  <button
                    type="button"
                    onClick={handleHelpCenter}
                    className="block w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    {t('header.helpCenter')}
                  </button>
                  <button
                    onClick={() => {
                      setUserMenuOpen(false);
                      onLogout();
                    }}
                    className="block w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-red-600 transition hover:bg-red-50"
                  >
                    {t('header.logout')}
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
