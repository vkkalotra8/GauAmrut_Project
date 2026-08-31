import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Milk, Users, Wallet, History, ShoppingBag, Menu } from 'lucide-react';
import { useTranslation } from 'react-i18next';

function MobileBottomNav({ role = 'milkman', onMore }) {
  const { t } = useTranslation();
  const items = role === 'customer'
    ? [
        { to: '/customer-dashboard', label: t('common.dashboard'), icon: LayoutDashboard, end: true },
        { to: '/customer-dashboard/records', label: t('nav.deliveryHistory'), icon: History },
        { to: '/customer-dashboard/payments', label: t('common.payments'), icon: Wallet },
        { to: '/customer-dashboard/orders', label: t('nav.myOrders'), icon: ShoppingBag }
      ]
    : [
        { to: '/dashboard', label: t('common.dashboard'), icon: LayoutDashboard, end: true },
        { to: '/dashboard/records', label: t('nav.milkRecords'), icon: Milk },
        { to: '/dashboard/customers', label: t('common.customers'), icon: Users },
        { to: '/dashboard/payments', label: t('common.payments'), icon: Wallet }
      ];

  return (
    <nav className="mobile-bottom-nav lg:hidden" aria-label="Primary mobile navigation">
      {items.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `mobile-bottom-link ${isActive ? 'mobile-bottom-link-active' : ''}`}>
          <item.icon size={21} aria-hidden />
          <span>{item.label}</span>
        </NavLink>
      ))}
      <button type="button" onClick={onMore} className="mobile-bottom-link" aria-label="Open more navigation">
        <Menu size={21} aria-hidden />
        <span>More</span>
      </button>
    </nav>
  );
}

export default MobileBottomNav;
