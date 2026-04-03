import React, { useEffect, useState } from 'react';
import LoadingButton from '../../components/auth/LoadingButton';
import { useAuth } from '../../hooks/useAuth';
import { milkmanApi } from '../../services/api';

const formatDisputeType = (value) =>
  String(value || '')
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

function DisputesPage() {
  const { user } = useAuth();
  const [disputes, setDisputes] = useState([]);
  const [summary, setSummary] = useState({});
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedDispute, setSelectedDispute] = useState(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadDisputes = async (silent = false) => {
    if (!user?.milkman_id) return;
    try {
      if (!silent) setLoading(true);
      setError('');
      const response = await milkmanApi.getDisputes(user.milkman_id, { status: statusFilter });
      setDisputes(response.data?.disputes || []);
      setSummary(response.data?.summary || {});
    } catch (err) {
      setError(err.message || 'Failed to fetch disputes');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadDisputes();
  }, [user?.milkman_id, statusFilter]);

  useEffect(() => {
    if (!user?.milkman_id) return undefined;

    const intervalId = setInterval(() => {
      loadDisputes(true);
    }, 10000);

    const handleFocusRefresh = () => loadDisputes(true);
    window.addEventListener('focus', handleFocusRefresh);
    document.addEventListener('visibilitychange', handleFocusRefresh);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', handleFocusRefresh);
      document.removeEventListener('visibilitychange', handleFocusRefresh);
    };
  }, [user?.milkman_id, statusFilter]);

  const handleUpdateDispute = async (status) => {
    if (!selectedDispute || !user?.milkman_id) return;
    try {
      setSubmitting(true);
      setError('');
      await milkmanApi.updateDispute(user.milkman_id, selectedDispute.id, {
        status,
        resolution_notes: resolutionNotes || undefined
      });
      setSelectedDispute(null);
      setResolutionNotes('');
      await loadDisputes();
    } catch (err) {
      setError(err.message || 'Failed to update dispute');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendReply = async () => {
    if (!selectedDispute || !user?.milkman_id || !resolutionNotes.trim()) return;
    try {
      setSubmitting(true);
      setError('');
      await milkmanApi.updateDispute(user.milkman_id, selectedDispute.id, {
        resolution_notes: resolutionNotes.trim()
      });
      await loadDisputes();
      setSelectedDispute((prev) => (prev ? { ...prev, resolution_notes: resolutionNotes.trim() } : prev));
    } catch (err) {
      setError(err.message || 'Failed to send reply');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="text-gray-600">Loading disputes...</div>;
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">{error}</div>
      )}

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div className="flex flex-col md:flex-row md:items-end gap-4">
          <div className="flex-1">
            <h2 className="text-2xl font-bold text-gray-900 mb-3">Customer Disputes</h2>
            <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full md:w-80 px-3 py-2 border border-gray-300 rounded-lg"
            >
              <option value="all">All</option>
              <option value="open">Open</option>
              <option value="under_review">Under Review</option>
              <option value="resolved">Resolved</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
            <Metric label="Total" value={summary.total || 0} />
            <Metric label="Open" value={summary.open || 0} />
            <Metric label="Review" value={summary.under_review || 0} />
            <Metric label="Resolved" value={summary.resolved || 0} />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Customer</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Type</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Description</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Status</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Created</th>
                <th className="px-6 py-3 text-right text-sm font-semibold text-gray-900">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {disputes.length ? disputes.map((dispute) => (
                <tr key={dispute.id}>
                  <td className="px-6 py-4 text-sm text-gray-900">
                    <p className="font-medium">{dispute.Customer?.full_name || 'Unknown'}</p>
                    <p className="text-xs text-gray-500">{dispute.Customer?.mobile_number || '-'}</p>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-700">{formatDisputeType(dispute.dispute_type)}</td>
                  <td className="px-6 py-4 text-sm text-gray-700 max-w-md truncate">{dispute.description}</td>
                  <td className="px-6 py-4 text-sm capitalize">{dispute.status.replace('_', ' ')}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{new Date(dispute.created_at).toLocaleDateString()}</td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => {
                        setSelectedDispute(dispute);
                        setResolutionNotes(dispute.resolution_notes || '');
                      }}
                      className="px-3 py-1 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 text-sm font-medium"
                    >
                      Handle
                    </button>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan="6" className="px-6 py-8 text-center text-gray-500">No disputes found</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedDispute && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg w-full max-w-2xl p-6 space-y-4">
            <h3 className="text-xl font-bold text-gray-900">Handle Dispute #{selectedDispute.id}</h3>
            <p className="text-sm text-gray-600">{selectedDispute.description}</p>
            {selectedDispute.resolution_notes && (
              <div className="rounded-lg border border-green-200 bg-green-50 px-3 py-2">
                <p className="text-xs font-medium text-green-700">Current Reply</p>
                <p className="text-sm text-green-800 whitespace-pre-line">{selectedDispute.resolution_notes}</p>
              </div>
            )}
            <textarea
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              rows="4"
              placeholder="Add notes for customer..."
              className="w-full border border-gray-300 rounded-lg px-3 py-2"
            />
            <div className="flex flex-wrap gap-3">
              <LoadingButton
                type="button"
                loading={submitting}
                onClick={handleSendReply}
                disabled={!resolutionNotes.trim()}
              >
                Send Reply
              </LoadingButton>
              <LoadingButton type="button" loading={submitting} onClick={() => handleUpdateDispute('under_review')}>
                Mark Under Review
              </LoadingButton>
              <LoadingButton type="button" loading={submitting} onClick={() => handleUpdateDispute('resolved')}>
                Mark Resolved
              </LoadingButton>
              <button
                type="button"
                onClick={() => {
                  setSelectedDispute(null);
                  setResolutionNotes('');
                }}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Metric({ label, value }) {
  return (
    <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-center">
      <p className="text-gray-500 text-xs">{label}</p>
      <p className="text-lg font-bold text-slate-900">{value}</p>
    </div>
  );
}

export default DisputesPage;
