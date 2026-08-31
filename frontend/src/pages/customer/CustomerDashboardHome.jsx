import React, { useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { Link } from 'react-router-dom';
import { customerApi } from '../../services/api';

function CustomerDashboardHome() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [recentRecords, setRecentRecords] = useState([]);
  const [recentPayments, setRecentPayments] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDashboardData = async (silent = false) => {
    if (!user?.customer_id) return;

    try {
      if (!silent) setLoading(true);
      const [dashboardRes, recordsRes, paymentsRes, profileRes] = await Promise.all([
        customerApi.getDashboard(user.customer_id),
        customerApi.getRecords(user.customer_id, { page: 1, limit: 5 }),
        customerApi.getPayments(user.customer_id, { page: 1, limit: 5 }),
        customerApi.getProfile(user.customer_id)
      ]);

      setStats(dashboardRes.data || null);
      setRecentRecords(recordsRes.data?.records || []);
      setRecentPayments(paymentsRes.data?.payments || []);
      setProfile(profileRes.data?.profile || profileRes.data?.customer || null);
      setError(null);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard data');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [user?.customer_id]);

  useEffect(() => {
    if (!user?.customer_id) return undefined;

    const intervalId = setInterval(() => {
      fetchDashboardData(true);
    }, 10000);

    const handleFocusRefresh = () => fetchDashboardData(true);
    window.addEventListener('focus', handleFocusRefresh);
    document.addEventListener('visibilitychange', handleFocusRefresh);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', handleFocusRefresh);
      document.removeEventListener('visibilitychange', handleFocusRefresh);
    };
  }, [user?.customer_id]);

  if (loading) {
    return <div className="text-gray-600">Loading dashboard...</div>;
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
        <p className="text-red-800 font-medium mb-2">Failed to load dashboard</p>
        <p className="text-red-600 text-sm">{error}</p>
      </div>
    );
  }

  const milkmanInfo = {
    ...(stats?.milkman || {}),
    ...(profile?.milkman || {})
  };
  const memberSinceDate = profile?.start_date || profile?.created_at || user?.start_date || user?.created_at;

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-600 rounded-2xl p-8 text-white shadow-xl">
        <h1 className="text-3xl font-extrabold tracking-tight mb-2">Welcome back, {user?.full_name || 'Customer'}</h1>
        <p className="text-emerald-100/90">Live values from your account data</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card
          title="Today Delivery"
          value={`${Number(stats?.deliveries?.today || 0).toFixed(2)}L`}
          sub={`This month: ${Number(stats?.deliveries?.thisMonth || 0).toFixed(2)}L (same as Delivery History)`}
        />
        <Card
          title="Pending Balance"
          value={`Rs ${Number(stats?.payments?.pending ?? stats?.payments?.pending_balance ?? 0).toLocaleString()}`}
          sub="Total due across all billing months"
        />
        <Card title="Total Orders" value={stats?.orders?.total || 0} sub="Products ordered" />
        <Card
          title="This Month Bill"
          value={`Rs ${Number(stats?.payments?.thisMonth || 0).toLocaleString()}`}
          sub="Milk delivered this month (matches Delivery History)"
        />
      </div>

      <div className="card">
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900 mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <QuickLink to="/customer-dashboard/records" label="View Deliveries" />
          <QuickLink to="/customer-dashboard/payments" label="Pay Balance" />
          <QuickLink to="/customer-dashboard/products" label="Order Products" />
          <QuickLink to="/customer-dashboard/disputes" label="Raise Dispute" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Recent Deliveries</h3>
          <div className="space-y-3">
            {recentRecords.length ? recentRecords.map((record) => (
              <div key={record.id} className="flex items-center justify-between pb-3 border-b border-gray-100 last:border-0">
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    {record.record_date ? new Date(record.record_date).toLocaleDateString() : '-'}
                  </p>
                  <p className="text-xs text-gray-500">
                    {record.shift} / {record.milk_type} / {Number(record.quantity_liters || 0).toFixed(2)}L
                  </p>
                </div>
                <span className="text-sm font-semibold text-gray-900">
                  Rs {Number(record.total_amount || 0).toFixed(2)}
                </span>
              </div>
            )) : <p className="text-sm text-gray-500">No delivery records yet.</p>}
          </div>
          <Link to="/customer-dashboard/records" className="mt-4 block text-blue-600 font-medium hover:text-blue-700">
            View All Deliveries
          </Link>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Recent Payments</h3>
          <div className="space-y-3">
            {recentPayments.length ? recentPayments.map((payment) => (
              <div key={payment.id} className="flex items-center justify-between pb-3 border-b border-gray-100 last:border-0">
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    {payment.payment_month ? new Date(payment.payment_month).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : '-'}
                  </p>
                  <p className="text-xs text-gray-500 capitalize">{payment.payment_status || 'pending'}</p>
                </div>
                <span className="text-sm font-semibold text-red-600">
                  Rs {Math.max(0, Number(payment.total_amount || 0) - Number(payment.paid_amount || 0)).toFixed(2)}
                </span>
              </div>
            )) : <p className="text-sm text-gray-500">No payment records yet.</p>}
          </div>
          <Link to="/customer-dashboard/payments" className="mt-4 block text-green-600 font-medium hover:text-green-700">
            Open Payments
          </Link>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-bold text-gray-900 mb-6">Account Summary</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <p className="text-sm text-gray-600 mb-1">Milkman Name</p>
            <p className="text-base font-medium text-gray-900">{milkmanInfo.full_name || 'N/A'}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600 mb-1">Dairy Name</p>
            <p className="text-base font-medium text-gray-900">{milkmanInfo.business_name || user?.milkman_business_name || 'N/A'}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600 mb-1">Milkman Code</p>
            <p className="text-base font-medium text-gray-900">{milkmanInfo.milkman_code || 'N/A'}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600 mb-1">Milkman Mobile</p>
            <p className="text-base font-medium text-gray-900">{milkmanInfo.mobile_number || 'N/A'}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600 mb-1">Milkman Email</p>
            <p className="text-base font-medium text-gray-900">{milkmanInfo.email || 'N/A'}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600 mb-1">Member Since</p>
            <p className="text-base font-medium text-gray-900">
              {memberSinceDate ? new Date(memberSinceDate).toLocaleDateString() : '-'}
            </p>
          </div>
          <div>
            <p className="text-sm text-gray-600 mb-1">All-time delivery (totals)</p>
            <p className="text-base font-medium text-gray-900">
              {Number(stats?.deliveries?.lifetimeQuantity ?? 0).toFixed(2)}L
            </p>
            <p className="text-xs text-gray-500 mt-1">
              Rs {Number(stats?.deliveries?.lifetimeAmount ?? 0).toLocaleString()} — same basis as Delivery History (all time)
            </p>
          </div>
          <div>
            <p className="text-sm text-gray-600 mb-1">This month (calendar)</p>
            <p className="text-base font-medium text-gray-900">{Number(stats?.deliveries?.thisMonth || 0).toFixed(2)}L</p>
            <p className="text-xs text-gray-500 mt-1">Rs {Number(stats?.payments?.thisMonth || 0).toLocaleString()} billed</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Card({ title, value, sub }) {
  return (
    <div className="card card-elevate bg-gradient-to-br from-slate-50 to-slate-100">
      <p className="text-sm text-gray-600 mb-1">{title}</p>
      <p className="text-3xl font-bold text-slate-800">{value}</p>
      <p className="text-xs text-gray-500 mt-2">{sub}</p>
    </div>
  );
}

function QuickLink({ to, label }) {
  return (
    <Link
      to={to}
      className="card-elevate flex items-center justify-center p-4 rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-emerald-100 hover:from-emerald-100 hover:to-emerald-50 transition-all duration-300 text-sm font-semibold text-slate-700 text-center"
    >
      {label}
    </Link>
  );
}

export default CustomerDashboardHome;
