import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import StatCard from '../../components/dashboard/StatCard';
import Button from '../../components/ui/Button';
import SurfaceCard from '../../components/ui/SurfaceCard';
import { milkmanApi, paymentsApi, recordsApi, reportsApi } from '../../services/api';
import { FilePlus2, UserPlus, WalletCards, FileText, Users, Milk, DollarSign, Gauge } from 'lucide-react';

const formatDateKey = (date) => date.toISOString().split('T')[0];

function DashboardHome() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stats, setStats] = useState({
    totalCustomers: 0,
    totalMilkCollected: 0,
    outstandingPayments: 0,
    todayCollection: 0,
    dailyTarget: 100
  });
  const [topCustomers, setTopCustomers] = useState([]);
  const [pendingPayments, setPendingPayments] = useState([]);
  const [weeklyCollection, setWeeklyCollection] = useState([]);

  const fetchDashboardStats = async (silent = false) => {
    if (!user?.milkman_id) {
      setLoading(false);
      return;
    }

    try {
      if (!silent) setLoading(true);
      setError('');

      const now = new Date();
      const month = now.getMonth() + 1;
      const year = now.getFullYear();
      const weekDates = Array.from({ length: 7 }, (_, idx) => {
        const d = new Date(now);
        d.setDate(now.getDate() - (6 - idx));
        return d;
      });

      const [
        dashboardRes,
        todayRes,
        paymentSummaryRes,
        allPaymentsRes,
        allCustomerReportsRes,
        weeklyRecordsRes
      ] = await Promise.all([
        milkmanApi.getDashboard(user.milkman_id),
        recordsApi.getTodayRecords(user.milkman_id),
        paymentsApi.getSummary(user.milkman_id),
        paymentsApi.getPayments(user.milkman_id, { limit: 500 }),
        reportsApi.getAllCustomerReports(user.milkman_id, { month, year }),
        Promise.all(
          weekDates.map((d) =>
            recordsApi.getByDate(user.milkman_id, { date: formatDateKey(d) })
          )
        )
      ]);

      const dashboardData = dashboardRes?.data || {};
      const todayRecords = todayRes?.data?.records || [];
      const paymentSummary = paymentSummaryRes?.data || {};
      const customerReports = allCustomerReportsRes?.data?.reports || [];

      const todayCollection = todayRecords.reduce(
        (sum, r) => sum + Number(r.quantity_liters || 0),
        0
      );

      const totalMilkCollected = customerReports.reduce(
        (sum, report) => sum + Number(report?.itemized?.summary?.totalQuantity || 0),
        0
      );

      const sortedCustomers = [...customerReports]
        .map((report) => ({
          id: report?.customer?.id,
          name: report?.customer?.name || 'Unknown',
          amount: Number(report?.itemized?.summary?.totalQuantity || 0)
        }))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5);

      const pendingRows = (allPaymentsRes.data || [])
        .map((payment) => ({
          id: payment.id,
          name: payment?.Customer?.full_name || 'Unknown',
          amount: Math.max(0, Number(payment.total_amount || 0) - Number(payment.paid_amount || 0))
        }))
        .filter((p) => p.amount > 0)
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5);

      const weekly = weeklyRecordsRes.map((res, idx) => {
        const d = weekDates[idx];
        const records = res?.data?.records || [];
        const liters = records.reduce((sum, r) => sum + Number(r.quantity_liters || 0), 0);
        return {
          day: d.toLocaleDateString('en-US', { weekday: 'short' }),
          liters
        };
      });

      setStats({
        totalCustomers: dashboardData.active_customers || dashboardData.total_customers || 0,
        totalMilkCollected: Number(totalMilkCollected.toFixed(2)),
        outstandingPayments: Number(
          paymentSummary.pending_amount ?? paymentSummary.pendingAmount ?? 0
        ),
        todayCollection: Number(todayCollection.toFixed(2)),
        dailyTarget: Math.max(50, Math.ceil(todayCollection * 1.2))
      });
      setTopCustomers(sortedCustomers);
      setPendingPayments(pendingRows);
      setWeeklyCollection(weekly);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard stats');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardStats();
  }, [user?.milkman_id]);

  useEffect(() => {
    if (!user?.milkman_id) return undefined;

    const intervalId = setInterval(() => {
      fetchDashboardStats(true);
    }, 10000);

    const handleFocusRefresh = () => fetchDashboardStats(true);
    window.addEventListener('focus', handleFocusRefresh);
    document.addEventListener('visibilitychange', handleFocusRefresh);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', handleFocusRefresh);
      document.removeEventListener('visibilitychange', handleFocusRefresh);
    };
  }, [user?.milkman_id]);

  const avgWeekly = useMemo(() => {
    if (!weeklyCollection.length) return 0;
    const total = weeklyCollection.reduce((sum, row) => sum + row.liters, 0);
    return total / weeklyCollection.length;
  }, [weeklyCollection]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="text-gray-600">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="page-stack">
      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-red-700">
          {error}
        </div>
      )}

      <section className="surface-header">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-indigo-600">Overview</p>
            <h1 className="mt-3 text-3xl font-semibold text-slate-950 md:text-4xl">
              Welcome back, {user?.full_name || 'Milkman'}
            </h1>
            <p className="mt-3 text-sm text-slate-500 md:text-base">
              Track customers, collection volume, and payment health from one clean operational dashboard.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => navigate('/dashboard/reports')}>
              <FileText size={16} />
              View Reports
            </Button>
            <Button onClick={() => navigate('/dashboard/records')}>
              <FilePlus2 size={16} />
              Record Milk
            </Button>
          </div>
        </div>
      </section>

      <div className="stats-grid">
        <StatCard title="Total Customers" value={stats.totalCustomers} icon={<Users size={18} />} color="blue" />
        <StatCard title="Milk Collected (This Month)" value={`${stats.totalMilkCollected} L`} icon={<Milk size={18} />} color="green" />
        <StatCard
          title="Outstanding (All Months)"
          value={`Rs ${stats.outstandingPayments.toLocaleString()}`}
          icon={<DollarSign size={18} />}
          color="amber"
        />
        <StatCard
          title="Daily Target Progress"
          value={`${Math.round((stats.todayCollection / (stats.dailyTarget || 1)) * 100)}%`}
          icon={<Gauge size={18} />}
          color="purple"
        />
      </div>

      <SurfaceCard>
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-950">Quick Actions</h2>
            <p className="mt-1 text-sm text-slate-500">Jump into the tasks you use most often.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <QuickAction title="Record Milk" icon={<FilePlus2 size={18} />} onClick={() => navigate('/dashboard/records')} />
          <QuickAction title="New Customer" icon={<UserPlus size={18} />} onClick={() => navigate('/dashboard/customers')} />
          <QuickAction title="Record Payment" icon={<WalletCards size={18} />} onClick={() => navigate('/dashboard/payments')} />
          <QuickAction title="View Reports" icon={<FileText size={18} />} onClick={() => navigate('/dashboard/reports')} />
        </div>
      </SurfaceCard>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <SurfaceCard hover>
          <h3 className="mb-4 text-lg font-semibold text-slate-950">Top Customers (Month)</h3>
          <div className="space-y-3">
            {topCustomers.length ? topCustomers.map((customer) => (
              <div key={customer.id || customer.name} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
                <span className="text-sm font-medium text-slate-800">{customer.name}</span>
                <span className="text-sm text-slate-600">{customer.amount.toFixed(2)}L</span>
              </div>
            )) : <p className="text-sm text-gray-500">No customer data found.</p>}
          </div>
        </SurfaceCard>

        <SurfaceCard hover>
          <h3 className="mb-4 text-lg font-semibold text-slate-950">Largest Balances Due</h3>
          <div className="space-y-3">
            {pendingPayments.length ? pendingPayments.map((payment) => (
              <div key={payment.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
                <p className="text-sm font-medium text-slate-800">{payment.name}</p>
                <span className="text-sm font-semibold text-red-600">Rs {payment.amount.toFixed(2)}</span>
              </div>
            )) : <p className="text-sm text-gray-500">No pending payments.</p>}
          </div>
        </SurfaceCard>

        <SurfaceCard hover>
          <h3 className="mb-4 text-lg font-semibold text-slate-950">Today Collection</h3>
          <div className="text-center py-4">
            <p className="mb-2 text-sm text-slate-500">Liters Collected</p>
            <p className="mb-4 text-4xl font-semibold text-slate-950">{stats.todayCollection.toFixed(2)}</p>
            <p className="mb-4 text-sm text-slate-500">Target: {stats.dailyTarget}L</p>
            <div className="mb-2 h-2 w-full rounded-full bg-slate-200">
              <div
                className="h-2 rounded-full bg-indigo-600 transition-all duration-500"
                style={{ width: `${Math.min((stats.todayCollection / (stats.dailyTarget || 1)) * 100, 100)}%` }}
              />
            </div>
          </div>
        </SurfaceCard>
      </div>

      <SurfaceCard>
        <h3 className="mb-4 text-lg font-semibold text-slate-950">This Week Collection</h3>
        <div className="flex items-end justify-around h-64">
          {weeklyCollection.map((row) => (
            <div key={row.day} className="flex flex-col items-center">
              <div
                className="mb-2 w-12 rounded-t-2xl bg-indigo-600 transition-all duration-300"
                style={{ height: `${Math.max(6, row.liters)}px` }}
                title={`${row.liters.toFixed(2)}L`}
              />
              <span className="text-xs text-slate-500">{row.day}</span>
            </div>
          ))}
        </div>
        <p className="mt-4 text-center text-sm text-slate-500">Average: {avgWeekly.toFixed(2)}L per day</p>
      </SurfaceCard>
    </div>
  );
}

function QuickAction({ title, icon, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-soft"
    >
      <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 transition-colors duration-200 group-hover:bg-indigo-100">
        {icon}
      </span>
      <span className="text-sm font-semibold text-slate-800">{title}</span>
    </button>
  );
}

export default DashboardHome;
