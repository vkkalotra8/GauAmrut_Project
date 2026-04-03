import React, { useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { customerApi } from '../../services/api';
import FormInput from '../../components/auth/FormInput';

/**
 * Disputes Page for Customers
 * Raise disputes, view dispute history, and track resolution
 */
function DisputesPage() {
  const { user } = useAuth();
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedDispute, setSelectedDispute] = useState(null);
  const [showDisputeDetail, setShowDisputeDetail] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all');
  const [submitLoading, setSubmitLoading] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [replySubmitting, setReplySubmitting] = useState(false);
  const [formData, setFormData] = useState({
    dispute_type: '',
    dispute_description: '',
    related_record_id: '',
    amount_involved: ''
  });

  const loadDisputes = async (status = filterStatus, silent = false) => {
    if (!user?.customer_id) return [];

    try {
      if (!silent) setLoading(true);
      setError(null);
      const params = {};
      if (status !== 'all') params.status = status;

      const response = await customerApi.getDisputes(user.customer_id, params);
      const rows = response.data?.disputes || [];
      setDisputes(rows);
      return rows;
    } catch (err) {
      console.error('Error fetching disputes:', err);
      setError(err.message || 'Failed to load disputes');
      return [];
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadDisputes(filterStatus);
  }, [user?.customer_id, filterStatus]);

  useEffect(() => {
    if (!user?.customer_id) return undefined;

    const intervalId = setInterval(() => {
      loadDisputes(filterStatus, true);
    }, 10000);

    const handleFocusRefresh = () => loadDisputes(filterStatus, true);
    window.addEventListener('focus', handleFocusRefresh);
    document.addEventListener('visibilitychange', handleFocusRefresh);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', handleFocusRefresh);
      document.removeEventListener('visibilitychange', handleFocusRefresh);
    };
  }, [user?.customer_id, filterStatus]);

  const filteredDisputes = disputes;

  const getStatusColor = (status) => {
    const colors = {
      open: 'bg-red-100 text-red-800 border-red-300',
      under_review: 'bg-yellow-100 text-yellow-800 border-yellow-300',
      resolved: 'bg-green-100 text-green-800 border-green-300'
    };
    return colors[status] || 'bg-gray-100 text-gray-800 border-gray-300';
  };

  const getStatusIcon = (status) => {
    const icons = {
      open: 'O',
      under_review: '!',
      resolved: 'OK'
    };
    return icons[status] || '?';
  };

  const handleCreateDispute = async () => {
    if (!formData.dispute_type || !formData.dispute_description) {
      alert('Please fill in all required fields');
      return;
    }

    try {
      setSubmitLoading(true);
      await customerApi.createDispute(user.customer_id, {
        dispute_type: formData.dispute_type,
        dispute_description: formData.dispute_description,
        related_record_id: formData.related_record_id || null,
        amount_involved: formData.amount_involved || null
      });
      alert('Dispute created successfully!');
      setShowCreateForm(false);
      setFormData({ dispute_type: '', dispute_description: '', related_record_id: '', amount_involved: '' });
      await loadDisputes(filterStatus);
    } catch (err) {
      console.error('Error creating dispute:', err);
      alert(err.message || 'Failed to create dispute');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handlePostReply = async () => {
    if (!selectedDispute?.id || !replyText.trim()) return;

    try {
      setReplySubmitting(true);
      await customerApi.replyToDispute(user.customer_id, selectedDispute.id, {
        reply: replyText.trim()
      });
      setReplyText('');
      const latestDisputes = await loadDisputes(filterStatus);
      const refreshedSelected = latestDisputes.find((dispute) => dispute.id === selectedDispute.id);
      if (refreshedSelected) setSelectedDispute(refreshedSelected);
    } catch (err) {
      console.error('Error posting dispute reply:', err);
      alert(err.message || 'Failed to post reply');
    } finally {
      setReplySubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">Loading disputes...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
        <p className="text-red-600">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">Disputes & Complaints</h2>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Status</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Disputes</option>
              <option value="open">Open</option>
              <option value="under_review">In Review</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>
          <button
            onClick={() => setShowCreateForm(true)}
            className="px-6 py-2 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition mt-4 sm:mt-0"
          >
            + Raise New Dispute
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
          <p className="text-sm text-gray-600 mb-1">Total Disputes</p>
          <p className="text-2xl font-bold text-gray-900">{disputes.length}</p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
          <p className="text-sm text-gray-600 mb-1">Open</p>
          <p className="text-2xl font-bold text-red-600">{disputes.filter((d) => d.status === 'open').length}</p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
          <p className="text-sm text-gray-600 mb-1">In Progress</p>
          <p className="text-2xl font-bold text-yellow-600">{disputes.filter((d) => d.status === 'under_review').length}</p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
          <p className="text-sm text-gray-600 mb-1">Resolved</p>
          <p className="text-2xl font-bold text-green-600">{disputes.filter((d) => d.status === 'resolved').length}</p>
        </div>
      </div>

      <div className="space-y-4">
        {filteredDisputes.length > 0 ? (
          filteredDisputes.map((dispute) => (
            <div key={dispute.id} className="bg-white rounded-lg border border-gray-200 p-4 hover:shadow-md transition">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span>{getStatusIcon(dispute.status)}</span>
                    <span className={`inline-block px-2 py-1 rounded text-xs font-medium border ${getStatusColor(dispute.status)}`}>
                      {dispute.status === 'under_review'
                        ? 'In Review'
                        : dispute.status?.charAt(0).toUpperCase() + dispute.status?.slice(1)}
                    </span>
                    <span className="text-xs text-gray-500">{new Date(dispute.created_at).toLocaleDateString()}</span>
                  </div>
                  <h3 className="text-lg font-bold text-gray-900 mb-1">{dispute.dispute_type}</h3>
                  <p className="text-sm text-gray-600 mb-2">{dispute.description}</p>
                  <div className="flex flex-wrap gap-4 text-xs text-gray-600">
                    {dispute.milk_record_id && (
                      <span>Record: <span className="font-medium">{dispute.milk_record_id}</span></span>
                    )}
                    <span>Last Update: <span className="font-medium">{new Date(dispute.updated_at).toLocaleDateString()}</span></span>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setSelectedDispute(dispute);
                    setReplyText('');
                    setShowDisputeDetail(true);
                  }}
                  className="px-4 py-2 rounded border border-blue-300 text-blue-600 font-medium hover:bg-blue-50 transition whitespace-nowrap"
                >
                  View Details
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="bg-gray-50 rounded-lg border border-gray-200 p-6 text-center">
            <p className="text-gray-600 mb-4">No disputes found for the selected filter</p>
            <button
              onClick={() => setShowCreateForm(true)}
              className="px-6 py-2 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition"
            >
              Create First Dispute
            </button>
          </div>
        )}
      </div>

      {showCreateForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-96 overflow-y-auto">
            <div className="flex justify-between items-center bg-gradient-to-r from-red-600 to-red-700 text-white px-6 py-4 sticky top-0">
              <h3 className="text-lg font-bold">Raise a New Dispute</h3>
              <button
                onClick={() => setShowCreateForm(false)}
                className="text-white hover:opacity-80 text-2xl font-bold"
              >
                x
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Dispute Type *</label>
                <select
                  value={formData.dispute_type}
                  onChange={(e) => setFormData({ ...formData, dispute_type: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                >
                  <option value="">Select a type...</option>
                  <option value="quality_issue">Quality Issue</option>
                  <option value="quantity_mismatch">Short Delivery</option>
                  <option value="billing_error">Payment Error</option>
                  <option value="wrong_item_delivered">Wrong Item Delivered</option>
                  <option value="delivery_delay">Delivery Delay</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Related Record ID (Optional)</label>
                <FormInput
                  placeholder="e.g., 123"
                  value={formData.related_record_id}
                  onChange={(e) => setFormData({ ...formData, related_record_id: e.target.value })}
                  type="text"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Description *</label>
                <textarea
                  placeholder="Describe the issue in detail..."
                  value={formData.dispute_description}
                  onChange={(e) => setFormData({ ...formData, dispute_description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  rows="4"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Amount Involved (Optional)</label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-gray-600">Rs</span>
                  <input
                    type="number"
                    placeholder="0"
                    value={formData.amount_involved}
                    onChange={(e) => setFormData({ ...formData, amount_involved: e.target.value })}
                    className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </div>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-sm text-blue-700">
                  <strong>Tip:</strong> Our support team will review your dispute and get back to you within 24 hours.
                </p>
              </div>

              <div className="flex gap-3 pt-4 border-t border-gray-200">
                <button
                  onClick={() => setShowCreateForm(false)}
                  disabled={submitLoading}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateDispute}
                  disabled={submitLoading}
                  className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition disabled:opacity-50"
                >
                  {submitLoading ? 'Submitting...' : 'Submit Dispute'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showDisputeDetail && selectedDispute && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-96 overflow-y-auto">
            <div className="flex justify-between items-center bg-gray-50 border-b border-gray-200 px-6 py-4 sticky top-0">
              <div>
                <h3 className="text-lg font-bold text-gray-900">{selectedDispute.id}</h3>
                <p className="text-sm text-gray-600">{selectedDispute.dispute_type}</p>
              </div>
              <button
                onClick={() => setShowDisputeDetail(false)}
                className="text-gray-500 hover:text-gray-700 text-2xl font-bold"
              >
                x
              </button>
            </div>

            <div className="p-6 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Status</p>
                  <span className={`inline-block px-2 py-1 rounded text-xs font-medium border ${getStatusColor(selectedDispute.status)}`}>
                    {selectedDispute.status === 'under_review'
                      ? 'In Review'
                      : selectedDispute.status.charAt(0).toUpperCase() + selectedDispute.status.slice(1)}
                  </span>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Type</p>
                  <p className="font-medium text-gray-900">{selectedDispute.dispute_type}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Related Order</p>
                  <p className="font-medium text-blue-600">{selectedDispute.milk_record_id || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Amount</p>
                  <p className="font-medium text-gray-900">N/A</p>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-bold text-gray-900 mb-2">Issue Description</h4>
                <p className="text-sm text-gray-600">{selectedDispute.description}</p>
              </div>

              <div>
                <h4 className="text-sm font-bold text-gray-900 mb-3">Conversation</h4>
                <div className="space-y-3 bg-gray-50 rounded-lg p-4">
                  <div className="bg-white rounded p-3 border-l-4 border-blue-500">
                    <p className="text-xs text-gray-600 mb-1">You</p>
                    <p className="text-sm text-gray-900">{selectedDispute.description}</p>
                  </div>
                  {selectedDispute.resolution_notes ? (
                    <div className="bg-white rounded p-3 border-l-4 border-green-500">
                      <p className="text-xs text-gray-600 mb-1">Latest Conversation Update</p>
                      <p className="text-sm text-gray-900 whitespace-pre-line">{selectedDispute.resolution_notes}</p>
                    </div>
                  ) : (
                    <div className="bg-white rounded p-3 border-l-4 border-gray-300">
                      <p className="text-xs text-gray-600 mb-1">Latest Conversation Update</p>
                      <p className="text-sm text-gray-600">No reply yet.</p>
                    </div>
                  )}
                </div>
              </div>

              {selectedDispute.status !== 'resolved' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Add Reply</label>
                  <textarea
                    placeholder="Share any additional information..."
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    rows="2"
                  />
                  <button
                    onClick={handlePostReply}
                    disabled={replySubmitting || !replyText.trim()}
                    className="mt-2 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition disabled:opacity-60"
                  >
                    {replySubmitting ? 'Posting...' : 'Post Reply'}
                  </button>
                </div>
              )}

              <button
                onClick={() => setShowDisputeDetail(false)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition"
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

export default DisputesPage;
