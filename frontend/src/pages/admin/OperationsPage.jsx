import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Droplets, RefreshCw } from 'lucide-react';
import { adminApi } from '../../services/api';

const today = new Date().toLocaleDateString('en-CA');
const currentHour = new Date().getHours();
const defaultShift = currentHour < 18 ? 'morning' : 'all';

function OperationsPage() {
  const [filters, setFilters] = useState({ date: today, shift: defaultShift, milkman_id: 'all', issue: 'all' });
  const [data, setData] = useState({ summary: {}, milkmen: [], issues: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        setLoading(true);
        setError('');
        const params = {
          ...filters,
          milkman_id: filters.milkman_id === 'all' ? undefined : filters.milkman_id
        };
        const response = await adminApi.getOperations(params);
        if (!cancelled) setData(response.data || { summary: {}, milkmen: [], issues: [] });
      } catch (err) {
        if (!cancelled) setError(err.message || 'Failed to load dairy operations');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [filters, refreshKey]);

  const summary = data.summary || {};

  return (
    <div className="space-y-6">
      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-700">{error}</div>}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Metric title="Completion" value={`${Number(summary.completion_percent || 0).toFixed(1)}%`} tone={summary.completion_percent >= 100 ? 'green' : 'amber'} />
        <Metric title="Recorded shifts" value={`${summary.recorded_customer_shifts || 0} / ${summary.expected_customer_shifts || 0}`} />
        <Metric title="Milk recorded" value={`${Number(summary.milk_liters || 0).toFixed(2)} L`} icon={<Droplets size={17} />} />
        <Metric title="Missing entries" value={summary.missing_count || 0} tone={summary.missing_count ? 'amber' : 'green'} />
        <Metric title="Critical exceptions" value={(summary.duplicate_count || 0) + (summary.quality_count || 0) + (summary.rate_count || 0)} tone={(summary.duplicate_count || 0) + (summary.quality_count || 0) + (summary.rate_count || 0) ? 'red' : 'green'} />
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-gray-200 bg-white p-4">
        <Filter label="Date">
          <input type="date" value={filters.date} onChange={(e) => setFilters((p) => ({ ...p, date: e.target.value }))} className="w-full rounded-lg border border-gray-300 px-3 py-2" />
        </Filter>
        <Filter label="Shift">
          <select value={filters.shift} onChange={(e) => setFilters((p) => ({ ...p, shift: e.target.value }))} className="w-full rounded-lg border border-gray-300 px-3 py-2">
            <option value="all">All shifts</option>
            <option value="morning">Morning</option>
            <option value="evening">Evening</option>
          </select>
        </Filter>
        <Filter label="Milkman">
          <select value={filters.milkman_id} onChange={(e) => setFilters((p) => ({ ...p, milkman_id: e.target.value }))} className="w-full rounded-lg border border-gray-300 px-3 py-2">
            <option value="all">All milkmen</option>
            {(data.milkmen || []).map((milkman) => <option key={milkman.id} value={milkman.id}>{milkman.business_name || milkman.full_name}</option>)}
          </select>
        </Filter>
        <Filter label="Exception">
          <select value={filters.issue} onChange={(e) => setFilters((p) => ({ ...p, issue: e.target.value }))} className="w-full rounded-lg border border-gray-300 px-3 py-2">
            <option value="all">All exceptions</option>
            <option value="missing">Missing delivery entry</option>
            <option value="duplicate">Duplicate record</option>
            <option value="quality">FAT / SNF review</option>
            <option value="rate">Rate mismatch</option>
          </select>
        </Filter>
        <button type="button" onClick={() => setRefreshKey((key) => key + 1)} disabled={loading} className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50 disabled:opacity-50" title="Refresh operations">
          <RefreshCw size={17} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <div className="overflow-auto rounded-lg border border-gray-200 bg-white">
        <div className="flex items-center justify-between border-b border-gray-200 px-4 py-4">
          <div>
            <h2 className="font-semibold text-gray-900">Operational exceptions</h2>
            <p className="mt-1 text-sm text-gray-500">Quality values are flagged for review, not automatically rejected.</p>
          </div>
          <span className="text-sm font-medium text-gray-600">{data.issues?.length || 0} shown</span>
        </div>
        <table className="w-full min-w-[1040px]">
          <thead className="bg-gray-50">
            <tr>
              <Th>Severity</Th><Th>Exception</Th><Th>Customer</Th><Th>Milkman / dairy</Th><Th>Shift</Th><Th>Milk</Th><Th>FAT / SNF</Th><Th>Details</Th>
            </tr>
          </thead>
          <tbody>
            {!loading && (!data.issues || data.issues.length === 0) && (
              <tr><td colSpan={8} className="px-4 py-12 text-center text-gray-500"><CheckCircle2 className="mx-auto mb-2 text-green-600" size={24} />No operational exceptions in this view.</td></tr>
            )}
            {loading && <tr><td colSpan={8} className="px-4 py-12 text-center text-gray-500">Loading operations...</td></tr>}
            {!loading && (data.issues || []).map((issue, index) => (
              <tr key={`${issue.type}-${issue.record_id || issue.customer_id}-${issue.shift}-${index}`} className="border-t border-gray-100 align-top">
                <Td><Badge severity={issue.severity} /></Td>
                <Td><span className="font-medium capitalize">{issue.type}</span></Td>
                <Td>{issue.customer_name || 'Unknown'}</Td>
                <Td><p>{issue.milkman_name || 'Unknown'}</p><p className="text-xs text-gray-500">{issue.business_name || '-'}</p></Td>
                <Td><span className="capitalize">{issue.shift || '-'}</span></Td>
                <Td>{issue.milk_type ? <><span className="capitalize">{issue.milk_type}</span><span className="block text-xs text-gray-500">{Number(issue.quantity_liters || 0).toFixed(2)} L</span></> : '-'}</Td>
                <Td>{issue.fat_percentage == null && issue.snf == null ? '-' : `${issue.fat_percentage ?? '-'} / ${issue.snf ?? '-'}`}</Td>
                <Td><span className="max-w-md text-gray-600">{issue.detail}</span></Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Count title="Duplicate records" value={summary.duplicate_count} />
        <Count title="Quality reviews" value={summary.quality_count} />
        <Count title="Rate mismatches" value={summary.rate_count} />
        <Count title="Active customers" value={summary.active_customers} />
      </div>
    </div>
  );
}

function Metric({ title, value, tone = 'default', icon }) {
  const toneClass = tone === 'red' ? 'text-red-700' : tone === 'amber' ? 'text-amber-700' : tone === 'green' ? 'text-green-700' : 'text-gray-900';
  return <div className="rounded-lg border border-gray-200 bg-white p-4"><p className="flex items-center gap-2 text-sm text-gray-600">{icon}{title}</p><p className={`mt-1 text-2xl font-bold ${toneClass}`}>{value}</p></div>;
}
function Count({ title, value }) {
  return <div className="border-l-4 border-gray-300 bg-white px-4 py-3"><p className="text-sm text-gray-500">{title}</p><p className="mt-1 text-xl font-semibold text-gray-900">{value || 0}</p></div>;
}
function Filter({ label, children }) {
  return <label className="w-full sm:w-48"><span className="mb-1 block text-sm font-medium text-gray-700">{label}</span>{children}</label>;
}
function Badge({ severity }) {
  const high = severity === 'high';
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${high ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'}`}><AlertTriangle size={12} />{high ? 'High' : 'Review'}</span>;
}
function Th({ children }) {
  return <th className="px-4 py-3 text-left text-sm font-semibold text-gray-800">{children}</th>;
}
function Td({ children }) {
  return <td className="px-4 py-3 text-sm text-gray-700">{children}</td>;
}

export default OperationsPage;
