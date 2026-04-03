import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../../services/api';
import StatCard from '../../components/dashboard/StatCard';

function AdminDashboardHome() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dashboard, setDashboard] = useState({
    metrics: {
      total_users: 0,
      active_milkmen: 0,
      active_customers: 0,
      total_transactions: 0,
      monthly_revenue: 0,
      pending_disputes: 0,
      new_registrations: 0,
      active_deliveries: 0
    },
    weekly_revenue: [],
    top_milkmen: [],
    recent_activities: []
  });

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        setLoading(true);
        setError('');
        const response = await adminApi.getDashboard();
        setDashboard(response.data || dashboard);
      } catch (err) {
        setError(err.message || 'Failed to load admin dashboard');
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, []);

  const maxRevenue = useMemo(() => {
    const values = dashboard.weekly_revenue.map((x) => Number(x.revenue || 0));
    return values.length ? Math.max(...values, 1) : 1;
  }, [dashboard.weekly_revenue]);

  if (loading) {
    return <div className="text-gray-600">Loading admin dashboard...</div>;
  }

  return (
    <div className="page-stack">
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
          {error}
        </div>
      )}

      <div className="surface-header">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-indigo-600">Overview</p>
            <h1 className="mt-3 text-3xl font-semibold text-slate-950 md:text-4xl">Admin Dashboard</h1>
            <p className="mt-3 text-sm text-slate-500 md:text-base">Live platform metrics from database.</p>
          </div>
          <div className="flex gap-3">
            <Link to="/admin/users" className="btn-secondary">
              Manage Users
            </Link>
            <Link to="/admin/disputes" className="btn-primary">
              Pending Disputes ({dashboard.metrics.pending_disputes})
            </Link>
          </div>
        </div>
      </div>

      <div className="stats-grid">
        <StatCard title="Total Users" value={dashboard.metrics.total_users} />
        <StatCard title="Active Milkmen" value={dashboard.metrics.active_milkmen} />
        <StatCard title="Active Customers" value={dashboard.metrics.active_customers} />
        <StatCard title="Transactions" value={dashboard.metrics.total_transactions} />
        <StatCard title="Monthly Revenue" value={`Rs ${Number(dashboard.metrics.monthly_revenue || 0).toLocaleString()}`} />
        <StatCard title="Pending Disputes" value={dashboard.metrics.pending_disputes} />
        <StatCard title="New Registrations (7d)" value={dashboard.metrics.new_registrations} />
        <StatCard title="Active Deliveries (Today)" value={dashboard.metrics.active_deliveries} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Weekly Revenue</h3>
          <div className="space-y-3">
            {dashboard.weekly_revenue.length ? dashboard.weekly_revenue.map((row) => (
              <div key={row.date}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-700">{row.day}</span>
                  <span className="text-gray-600">Rs {Number(row.revenue || 0).toLocaleString()}</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-indigo-600 h-2 rounded-full"
                    style={{ width: `${Math.min((Number(row.revenue || 0) / maxRevenue) * 100, 100)}%` }}
                  />
                </div>
              </div>
            )) : (
              <p className="text-sm text-gray-500">No revenue activity found.</p>
            )}
          </div>
        </div>

        <div className="card">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Top Milkmen By Revenue</h3>
          <div className="space-y-2">
            {dashboard.top_milkmen.length ? dashboard.top_milkmen.map((m, idx) => (
              <div key={m.id || idx} className="flex items-center justify-between p-3 rounded-xl bg-gray-50">
                <div>
                  <p className="font-medium text-gray-900">{m.name}</p>
                  <p className="text-xs text-gray-500">{m.customers} customers</p>
                </div>
                <p className="text-sm font-semibold text-gray-900">Rs {Number(m.revenue || 0).toLocaleString()}</p>
              </div>
            )) : (
              <p className="text-sm text-gray-500">No milkman revenue data found.</p>
            )}
          </div>
        </div>
      </div>

      <div className="card">
        <h3 className="text-lg font-bold text-gray-900 mb-4">Recent Activity</h3>
        <div className="space-y-3">
          {dashboard.recent_activities.length ? dashboard.recent_activities.map((activity) => (
            <div key={activity.id} className="flex justify-between gap-3 pb-3 border-b border-gray-100 last:border-0">
              <div>
                <p className="text-sm font-medium text-gray-900">{activity.user} - {activity.action}</p>
                {activity.details && <p className="text-xs text-gray-500">{activity.details}</p>}
              </div>
              <p className="text-xs text-gray-500 whitespace-nowrap">
                {activity.timestamp ? new Date(activity.timestamp).toLocaleString() : '-'}
              </p>
            </div>
          )) : (
            <p className="text-sm text-gray-500">No activity logs found.</p>
          )}
        </div>
      </div>
    </div>
  );
}

export default AdminDashboardHome;
