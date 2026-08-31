import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { AlertTriangle, CheckCircle2, Clock3, Database, RefreshCw, Server, WifiOff } from 'lucide-react';
import { adminApi } from '../../services/api';
import StatCard from '../../components/dashboard/StatCard';

function AdminDashboardHome() {
  const user = useSelector((state) => state.auth.user);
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
      active_deliveries: 0,
      month_milk_liters: 0,
      payment_outstanding_total: 0
    },
    weekly_revenue: [],
    top_milkmen: [],
    recent_activities: [],
    operational: { pending_payment_requests: 0, whatsapp_outbox: { pending: 0, sending: 0, sent: 0, failed: 0 } },
    system_health: { overall: 'healthy', services: [], process: {}, jobs: [] },
    alerts: [],
    generated_at: null
  });

  const canAccess = (permission) => !user?.admin_role || user.admin_role === 'super_admin' || user.permissions?.includes(permission);
  const loadDashboard = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      setError('');
      const response = await adminApi.getDashboard();
      setDashboard((current) => response.data || current);
    } catch (err) {
      setError(err.message || 'Failed to load admin dashboard');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
    const refreshTimer = window.setInterval(() => loadDashboard({ silent: true }), 60000);
    return () => window.clearInterval(refreshTimer);
  }, [loadDashboard]);

  const maxRevenue = useMemo(() => {
    const values = dashboard.weekly_revenue.map((x) => Number(x.revenue || 0));
    return values.length ? Math.max(...values, 1) : 1;
  }, [dashboard.weekly_revenue]);

  const formatUptime = (seconds = 0) => {
    const hours = Math.floor(Number(seconds) / 3600);
    const minutes = Math.floor((Number(seconds) % 3600) / 60);
    return hours ? `${hours}h ${minutes}m` : `${minutes}m`;
  };
  const targetPermission = (target) => ({
    '/admin/users': 'users.read',
    '/admin/payments': 'payments.read',
    '/admin/disputes': 'disputes.read',
    '/admin/settings': 'settings.read'
  }[target]);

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
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => loadDashboard()} className="btn-secondary inline-flex items-center gap-2">
              <RefreshCw size={16} /> Refresh
            </button>
            {canAccess('users.read') && <Link to="/admin/users" className="btn-secondary">
              Manage Users
            </Link>}
            {canAccess('disputes.read') && <Link to="/admin/disputes" className="btn-primary">
              Pending Disputes ({dashboard.metrics.pending_disputes})
            </Link>}
          </div>
        </div>
        <p className="mt-5 flex items-center gap-2 text-xs text-slate-500"><Clock3 size={14} /> Last refreshed {dashboard.generated_at ? new Date(dashboard.generated_at).toLocaleString() : '-'}</p>
      </div>

      <section className="border-y border-slate-200 bg-white py-5">
        <div className="flex flex-col gap-4 px-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase text-slate-500">Platform Health</p>
            <div className="mt-2 flex items-center gap-2">
              {dashboard.system_health.overall === 'healthy' ? <CheckCircle2 className="text-emerald-600" size={22} /> : <AlertTriangle className="text-amber-600" size={22} />}
              <h2 className="text-lg font-semibold capitalize text-slate-900">{dashboard.system_health.overall}</h2>
            </div>
          </div>
          <div className="grid flex-1 gap-3 sm:grid-cols-3 lg:max-w-3xl">
            {(dashboard.system_health.services || []).map((service) => (
              <div key={service.id} className="border-l-2 border-slate-200 pl-4">
                <div className="flex items-center gap-2">
                  {service.id === 'database' ? <Database size={15} /> : service.status === 'degraded' ? <WifiOff size={15} /> : <Server size={15} />}
                  <p className="text-sm font-medium text-slate-900">{service.name}</p>
                </div>
                <p className={`mt-1 text-xs font-semibold uppercase ${service.status === 'healthy' ? 'text-emerald-700' : service.status === 'disabled' ? 'text-slate-500' : 'text-amber-700'}`}>{service.status}</p>
                <p className="mt-1 truncate text-xs text-slate-500">{service.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {dashboard.alerts.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-semibold text-slate-900">Needs Attention</h2><span className="text-sm text-slate-500">{dashboard.alerts.length} active</span></div>
          <div className="divide-y divide-slate-200 border-y border-slate-200 bg-white">
            {dashboard.alerts.map((alert, index) => (
              <div key={`${alert.title}-${index}`} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div><p className="text-sm font-medium text-slate-900">{alert.title}</p><p className="mt-1 text-sm text-slate-600">{alert.message}</p></div>
                {alert.target && canAccess(targetPermission(alert.target)) && <Link to={alert.target} className="text-sm font-semibold text-indigo-700">Review</Link>}
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="stats-grid">
        <StatCard title="Total Users" value={dashboard.metrics.total_users} />
        <StatCard title="Active Milkmen" value={dashboard.metrics.active_milkmen} />
        <StatCard title="Active Customers" value={dashboard.metrics.active_customers} />
        <StatCard title="Transactions" value={dashboard.metrics.total_transactions} />
        <StatCard
          title="Milk Delivered (This Month)"
          value={`${Number(dashboard.metrics.month_milk_liters || 0).toLocaleString()} L`}
        />
        <StatCard
          title="Outstanding Balances (All)"
          value={`Rs ${Number(dashboard.metrics.payment_outstanding_total || 0).toLocaleString()}`}
        />
        <StatCard title="Payments Collected (Month)" value={`Rs ${Number(dashboard.metrics.monthly_revenue || 0).toLocaleString()}`} />
        <StatCard title="Pending Disputes" value={dashboard.metrics.pending_disputes} />
        <StatCard title="New Registrations (7d)" value={dashboard.metrics.new_registrations} />
        <StatCard title="Delivery Records (Today)" value={dashboard.metrics.active_deliveries} />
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

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h3 className="text-lg font-bold text-gray-900">Operational Queues</h3>
          <div className="mt-4 divide-y divide-gray-100">
            <div className="flex justify-between py-3 text-sm"><span className="text-gray-600">Payment requests awaiting review</span><strong>{dashboard.operational.pending_payment_requests || 0}</strong></div>
            <div className="flex justify-between py-3 text-sm"><span className="text-gray-600">WhatsApp pending</span><strong>{dashboard.operational.whatsapp_outbox?.pending || 0}</strong></div>
            <div className="flex justify-between py-3 text-sm"><span className="text-gray-600">WhatsApp failed</span><strong className={dashboard.operational.whatsapp_outbox?.failed ? 'text-red-700' : ''}>{dashboard.operational.whatsapp_outbox?.failed || 0}</strong></div>
            <div className="flex justify-between py-3 text-sm"><span className="text-gray-600">Last billing month</span><strong>{dashboard.operational.last_billing_month || 'Not generated'}</strong></div>
          </div>
        </section>

        <section className="card">
          <h3 className="text-lg font-bold text-gray-900">Runtime & Scheduled Jobs</h3>
          <div className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3 text-sm">
            <span className="text-gray-600">API uptime</span><strong className="text-right">{formatUptime(dashboard.system_health.process?.uptime_seconds)}</strong>
            <span className="text-gray-600">Memory RSS</span><strong className="text-right">{dashboard.system_health.process?.memory_rss_mb || 0} MB</strong>
            <span className="text-gray-600">Node version</span><strong className="text-right">{dashboard.system_health.process?.node_version || '-'}</strong>
            <span className="text-gray-600">Environment</span><strong className="text-right capitalize">{dashboard.system_health.process?.environment || '-'}</strong>
          </div>
          <div className="mt-5 divide-y divide-gray-100 border-t border-gray-200">
            {(dashboard.system_health.jobs || []).map((job) => (
              <div key={job.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div><p className="font-medium text-gray-900">{job.name}</p><p className="mt-1 text-xs text-gray-500">{job.schedule} · {job.timezone}</p></div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${job.enabled ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'}`}>{job.enabled ? 'Enabled' : 'Disabled'}</span>
              </div>
            ))}
          </div>
        </section>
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
