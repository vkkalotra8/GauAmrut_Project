import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock3, X } from 'lucide-react';
import { adminApi } from '../../services/api';

function DisputesPage() {
  const [filters, setFilters] = useState({ status: 'all', priority: 'all' });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState({ list: [], summary: {}, pagination: { total: 0, total_pages: 1 } });
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ status: 'under_review', priority: 'normal', escalated: false, resolution_notes: '' });
  const [refreshKey, setRefreshKey] = useState(0);
  const pageSize = 25;

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        setLoading(true);
        setError('');
        const response = await adminApi.getDisputes({ ...filters, page, limit: pageSize });
        if (!cancelled) setData(response.data || { list: [], summary: {}, pagination: { total: 0, total_pages: 1 } });
      } catch (err) {
        if (!cancelled) setError(err.message || 'Failed to load disputes');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [filters, page, refreshKey]);

  useEffect(() => setPage(1), [filters]);

  const openCase = (dispute) => {
    setSelected(dispute);
    setForm({
      status: dispute.status === 'open' ? 'under_review' : dispute.status,
      priority: dispute.priority || 'normal',
      escalated: Boolean(dispute.escalated),
      resolution_notes: ''
    });
  };

  const saveCase = async () => {
    try {
      setSaving(true);
      setError('');
      await adminApi.updateDispute(selected.id, { ...form, assign_to_me: true });
      setSelected(null);
      setRefreshKey((key) => key + 1);
    } catch (err) {
      setError(err.message || 'Failed to update dispute');
    } finally {
      setSaving(false);
    }
  };

  const summary = data.summary || {};
  const total = data.pagination?.total || 0;
  const totalPages = data.pagination?.total_pages || 1;
  const startIndex = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(page * pageSize, total);

  return (
    <div className="space-y-6">
      {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-700">{error}</div>}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Card title="Open" value={summary.open_count || 0} />
        <Card title="Under Review" value={summary.under_review_count || 0} />
        <Card title="Resolved" value={summary.resolved_count || 0} />
        <Card title="Over 24 hours" value={summary.overdue_count || 0} tone={summary.overdue_count ? 'red' : 'green'} />
        <Card title="Escalated" value={summary.escalated_count || 0} tone={summary.escalated_count ? 'amber' : 'default'} />
      </div>

      <div className="flex flex-wrap gap-3 rounded-lg border border-gray-200 bg-white p-4">
        <select value={filters.status} onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))} className="w-full rounded-lg border border-gray-300 px-3 py-2 sm:w-56">
          <option value="all">All statuses</option><option value="open">Open</option><option value="under_review">Under review</option><option value="resolved">Resolved</option><option value="cancelled">Cancelled</option>
        </select>
        <select value={filters.priority} onChange={(e) => setFilters((p) => ({ ...p, priority: e.target.value }))} className="w-full rounded-lg border border-gray-300 px-3 py-2 sm:w-56">
          <option value="all">All priorities</option><option value="urgent">Urgent</option><option value="high">High</option><option value="normal">Normal</option><option value="low">Low</option>
        </select>
      </div>

      <div className="overflow-auto rounded-lg border border-gray-200 bg-white">
        <table className="w-full min-w-[1050px]">
          <thead><tr className="border-b border-gray-200 bg-gray-50"><Th>Case</Th><Th>Priority</Th><Th>Customer</Th><Th>Milkman</Th><Th>Status</Th><Th>Age / SLA</Th><Th>Description</Th><Th>Action</Th></tr></thead>
          <tbody>
            {!loading && data.list.length === 0 && <tr><td colSpan={8} className="px-4 py-10 text-center text-gray-500"><CheckCircle2 className="mx-auto mb-2 text-green-600" size={22} />No disputes found.</td></tr>}
            {loading && <tr><td colSpan={8} className="px-4 py-10 text-center text-gray-500">Loading disputes...</td></tr>}
            {!loading && data.list.map((d) => (
              <tr key={d.id} className="border-b border-gray-100 align-top hover:bg-gray-50">
                <Td><p className="font-medium">#{d.id}</p><p className="mt-1 text-xs capitalize text-gray-500">{String(d.dispute_type).replace('_', ' ')}</p></Td>
                <Td><Priority value={d.priority} escalated={d.escalated} /></Td>
                <Td>{d.customer_name}</Td><Td>{d.milkman_name}</Td>
                <Td><span className="capitalize">{String(d.status).replace('_', ' ')}</span>{d.assigned_admin_email && <p className="mt-1 max-w-44 truncate text-xs text-gray-500">{d.assigned_admin_email}</p>}</Td>
                <Td><span className={d.sla_status === 'overdue' ? 'font-medium text-red-700' : 'text-gray-700'}>{d.age_hours}h</span><p className="mt-1 text-xs text-gray-500">{d.sla_status === 'overdue' ? 'Overdue' : 'Within 24h'}</p></Td>
                <Td><p className="max-w-xs line-clamp-2">{d.description}</p></Td>
                <Td><button type="button" onClick={() => openCase(d)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100">Review</button></Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {total > 0 && <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-4 py-3"><p className="text-sm text-gray-600">Showing {startIndex} to {endIndex} of {total} disputes</p><div className="flex items-center gap-2"><button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="rounded border border-gray-300 px-3 py-1 disabled:opacity-50">Previous</button><span className="px-2 text-sm">{page} / {totalPages}</span><button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="rounded border border-gray-300 px-3 py-1 disabled:opacity-50">Next</button></div></div>}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null); }}>
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg bg-white shadow-xl">
            <div className="flex items-start justify-between border-b border-gray-200 px-5 py-4">
              <div><h2 className="font-semibold text-gray-900">Dispute #{selected.id}</h2><p className="mt-1 text-sm text-gray-500">{selected.customer_name} / {selected.milkman_name}</p></div>
              <button type="button" onClick={() => setSelected(null)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100" title="Close"><X size={18} /></button>
            </div>
            <div className="space-y-5 p-5">
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-4"><p className="text-xs font-medium uppercase text-gray-500">{String(selected.dispute_type).replace('_', ' ')}</p><p className="mt-2 text-sm text-gray-800">{selected.description}</p>{selected.resolution_notes && <div className="mt-4 border-t border-gray-200 pt-3"><p className="text-xs font-medium text-gray-500">Conversation / resolution</p><p className="mt-1 whitespace-pre-line text-sm text-gray-700">{selected.resolution_notes}</p></div>}</div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium text-gray-700">Status<select value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"><option value="open">Open</option><option value="under_review">Under review</option><option value="resolved">Resolved</option><option value="cancelled">Cancelled</option></select></label>
                <label className="text-sm font-medium text-gray-700">Priority<select value={form.priority} onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></label>
              </div>
              <label className="flex items-center gap-3 text-sm font-medium text-gray-700"><input type="checkbox" checked={form.escalated} onChange={(e) => setForm((p) => ({ ...p, escalated: e.target.checked }))} className="h-4 w-4" />Escalate for immediate attention</label>
              <label className="block text-sm font-medium text-gray-700">Support note{['resolved', 'cancelled'].includes(form.status) && <span className="text-red-600"> *</span>}<textarea rows={4} value={form.resolution_notes} onChange={(e) => setForm((p) => ({ ...p, resolution_notes: e.target.value }))} placeholder="Record the investigation, response, or resolution" className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2" /></label>
            </div>
            <div className="flex justify-end gap-3 border-t border-gray-200 px-5 py-4"><button type="button" onClick={() => setSelected(null)} className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium">Cancel</button><button type="button" onClick={saveCase} disabled={saving || (['resolved', 'cancelled'].includes(form.status) && !form.resolution_notes.trim() && !selected.resolution_notes)} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50">{saving ? 'Saving...' : 'Save case'}</button></div>
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 text-xs text-gray-500"><Clock3 size={14} />Open cases are flagged after 24 hours. Closing actions require a resolution note and are written to the activity log.</div>
    </div>
  );
}

function Card({ title, value, tone = 'default' }) { const color = tone === 'red' ? 'text-red-700' : tone === 'amber' ? 'text-amber-700' : tone === 'green' ? 'text-green-700' : 'text-gray-900'; return <div className="rounded-lg border border-gray-200 bg-white p-4"><p className="text-sm text-gray-600">{title}</p><p className={`mt-1 text-2xl font-bold ${color}`}>{value}</p></div>; }
function Priority({ value = 'normal', escalated }) { const urgent = ['urgent', 'high'].includes(value); return <div><span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium capitalize ${urgent ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-700'}`}>{urgent && <AlertTriangle size={12} />}{value}</span>{escalated && <p className="mt-1 text-xs font-medium text-amber-700">Escalated</p>}</div>; }
function Th({ children }) { return <th className="px-4 py-3 text-left text-sm font-semibold text-gray-800">{children}</th>; }
function Td({ children }) { return <td className="px-4 py-3 text-sm text-gray-700">{children}</td>; }

export default DisputesPage;
