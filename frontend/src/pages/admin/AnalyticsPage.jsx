import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, TrendingUp } from 'lucide-react';
import { adminApi } from '../../services/api';

function AnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [analytics, setAnalytics] = useState({
    user_growth: [],
    revenue: [],
    disputes: [],
    top_products: []
  });

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        setError('');
        const response = await adminApi.getAnalytics();
        setAnalytics(response.data || analytics);
      } catch (err) {
        setError(err.message || 'Failed to load analytics');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const totals = useMemo(() => ({
    users: analytics.user_growth.reduce((a, b) => a + Number(b.users || 0), 0),
    revenue: analytics.revenue.reduce((a, b) => a + Number(b.revenue || 0), 0),
    disputes: analytics.disputes.reduce((a, b) => a + Number(b.disputes || 0), 0)
  }), [analytics]);

  return (
    <div className="space-y-6">
      {error && <div className="p-3 border border-red-200 bg-red-50 text-red-700 rounded-lg">{error}</div>}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card title="Users (6 months total)" value={totals.users} />
        <Card title="Revenue (6 months total)" value={`Rs ${totals.revenue.toFixed(2)}`} />
        <Card title="Disputes (6 months total)" value={totals.disputes} />
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-5">
        <div className="flex items-center gap-2 text-gray-900 font-semibold mb-3"><BarChart3 size={16} /> Monthly Trends</div>
        <div className="overflow-auto">
          <table className="w-full min-w-[900px]">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <Th>Month</Th>
                <Th>New Users</Th>
                <Th>Revenue</Th>
                <Th>Disputes</Th>
                <Th>Resolved</Th>
              </tr>
            </thead>
            <tbody>
              {analytics.user_growth.map((u, idx) => (
                <tr key={u.month} className="border-b border-gray-100">
                  <Td>{u.month}</Td>
                  <Td>{u.users}</Td>
                  <Td>Rs {Number(analytics.revenue[idx]?.revenue || 0).toFixed(2)}</Td>
                  <Td>{analytics.disputes[idx]?.disputes || 0}</Td>
                  <Td>{analytics.disputes[idx]?.resolved || 0}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-5">
        <div className="flex items-center gap-2 text-gray-900 font-semibold mb-3"><TrendingUp size={16} /> Top Products By Revenue</div>
        <div className="overflow-auto">
          <table className="w-full min-w-[700px]">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <Th>Name</Th>
                <Th>Units Sold</Th>
                <Th>Revenue</Th>
              </tr>
            </thead>
            <tbody>
              {!loading && analytics.top_products.length === 0 && (
                <tr><td colSpan={3} className="px-4 py-8 text-center text-gray-500">No product sales data found</td></tr>
              )}
              {analytics.top_products.map((p) => (
                <tr key={p.id} className="border-b border-gray-100">
                  <Td>{p.name}</Td>
                  <Td>{p.units_sold}</Td>
                  <Td>Rs {Number(p.revenue || 0).toFixed(2)}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Card({ title, value }) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4">
      <div className="text-sm text-gray-600">{title}</div>
      <div className="text-2xl font-bold text-gray-900 mt-1">{value}</div>
    </div>
  );
}

function Th({ children }) { return <th className="text-left px-4 py-3 text-sm font-semibold text-gray-800">{children}</th>; }
function Td({ children }) { return <td className="px-4 py-3 text-sm text-gray-700">{children}</td>; }

export default AnalyticsPage;
