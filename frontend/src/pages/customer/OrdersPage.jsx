import React, { useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { customerApi } from '../../services/api';

/**
 * Orders Tracking Page for Customers
 * View order history, track order status, and manage orders
 */
function OrdersPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showOrderDetail, setShowOrderDetail] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState({});
  const [actionLoading, setActionLoading] = useState(false);
  const itemsPerPage = 5;

  const fetchOrders = async (silent = false) => {
    if (!user?.customer_id) return;

    try {
      if (!silent) setLoading(true);
      setError(null);
      const params = { page: currentPage, limit: itemsPerPage };
      if (filterStatus !== 'all') params.status = filterStatus;

      const response = await customerApi.getOrders(user.customer_id, params);
      setOrders(response.data?.orders || []);
      setPagination(response.data?.pagination || {});
    } catch (err) {
      console.error('Error fetching orders:', err);
      setError(err.message || 'Failed to load orders');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [user?.customer_id, currentPage, filterStatus]);

  useEffect(() => {
    if (!user?.customer_id) return undefined;

    const intervalId = setInterval(() => {
      fetchOrders(true);
    }, 10000);

    const handleFocusRefresh = () => fetchOrders(true);
    window.addEventListener('focus', handleFocusRefresh);
    document.addEventListener('visibilitychange', handleFocusRefresh);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', handleFocusRefresh);
      document.removeEventListener('visibilitychange', handleFocusRefresh);
    };
  }, [user?.customer_id, currentPage, filterStatus]);

  const getDisplayStatus = (order) => {
    if (!order) return '';
    if (order.order_status === 'confirmed' && order.delivery_stage === 'out_for_delivery') {
      return 'out_for_delivery';
    }
    return order.order_status;
  };

  const getStatusColor = (status) => {
    const colors = {
      pending: 'bg-blue-100 text-blue-800 border-blue-300',
      confirmed: 'bg-blue-100 text-blue-800 border-blue-300',
      out_for_delivery: 'bg-indigo-100 text-indigo-800 border-indigo-300',
      delivered: 'bg-green-100 text-green-800 border-green-300',
      cancelled: 'bg-red-100 text-red-800 border-red-300'
    };
    return colors[status] || 'bg-gray-100 text-gray-800 border-gray-300';
  };

  const getStatusIcon = (status) => {
    const icons = {
      pending: 'P',
      confirmed: 'C',
      out_for_delivery: 'OFD',
      delivered: 'D',
      cancelled: 'X'
    };
    return icons[status] || '?';
  };

  const downloadInvoice = (order) => {
    const lines = [
      'GauAmrut - Invoice',
      `Order ID: ORD-${order.id}`,
      `Date: ${new Date(order.created_at).toLocaleString()}`,
      `Product: ${order.Product?.product_name || 'N/A'}`,
      `Quantity: ${order.quantity}`,
      `Unit Price: Rs ${parseFloat(order.unit_price || 0).toFixed(2)}`,
      `Total: Rs ${parseFloat(order.total_price || 0).toFixed(2)}`,
      `Status: ${getDisplayStatus(order).replaceAll('_', ' ')}`,
      `Delivery Address: ${order.delivery_address || 'N/A'}`
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `invoice-ORD-${order.id}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleCancelOrder = async (order) => {
    if (!order || !user?.customer_id) return;
    if (!window.confirm(`Cancel order ORD-${order.id}?`)) return;

    try {
      setActionLoading(true);
      await customerApi.cancelOrder(user.customer_id, order.id);
      await fetchOrders(true);
      setSelectedOrder((prev) => (prev ? { ...prev, order_status: 'cancelled', delivery_stage: 'cancelled' } : prev));
    } catch (err) {
      alert(err.message || 'Failed to cancel order');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">Loading orders...</p>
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
        <h2 className="text-2xl font-bold text-gray-900 mb-4">Order Tracking</h2>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Status</label>
            <select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Orders</option>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="delivered">Delivered</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          <div className="text-right mt-6 sm:mt-0">
            <p className="text-sm text-gray-600">Total Orders</p>
            <p className="text-3xl font-bold text-gray-900">{pagination.total || 0}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
          <p className="text-sm text-gray-600 mb-1">Total Orders</p>
          <p className="text-2xl font-bold text-gray-900">{pagination.total || 0}</p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
          <p className="text-sm text-gray-600 mb-1">Delivered</p>
          <p className="text-2xl font-bold text-green-600">{orders.filter((o) => o.order_status === 'delivered').length}</p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
          <p className="text-sm text-gray-600 mb-1">In Progress</p>
          <p className="text-2xl font-bold text-yellow-600">
            {orders.filter((o) => o.order_status === 'confirmed' || o.order_status === 'pending').length}
          </p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
          <p className="text-sm text-gray-600 mb-1">Cancelled</p>
          <p className="text-2xl font-bold text-red-600">{orders.filter((o) => o.order_status === 'cancelled').length}</p>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Order ID</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Date</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Products</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Status</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Total</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Action</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-6 py-8 text-center text-gray-500">No orders found</td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id} className="border-b border-gray-200 hover:bg-gray-50 transition">
                    <td className="px-6 py-4 text-sm font-medium text-blue-600">ORD-{order.id}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{new Date(order.created_at).toLocaleDateString()}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{order.Product?.product_name || 'N/A'} x{order.quantity}</td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full border text-xs font-medium ${getStatusColor(getDisplayStatus(order))}`}>
                        <span>{getStatusIcon(getDisplayStatus(order))}</span>
                        <span className="capitalize">{getDisplayStatus(order).replaceAll('_', ' ')}</span>
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm font-medium text-gray-900">Rs {parseFloat(order.total_price || 0).toFixed(2)}</td>
                    <td className="px-6 py-4 text-sm">
                      <button
                        onClick={() => {
                          setSelectedOrder(order);
                          setShowOrderDetail(true);
                        }}
                        className="px-3 py-1 rounded text-blue-600 font-medium hover:bg-blue-50 transition"
                      >
                        Track
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200 bg-gray-50">
            <button
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              className="px-3 py-1 rounded border border-gray-300 text-sm font-medium text-gray-700 hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              Previous
            </button>
            <span className="text-sm text-gray-600">
              Page <span className="font-medium">{currentPage}</span> of <span className="font-medium">{pagination.totalPages}</span>
            </span>
            <button
              onClick={() => setCurrentPage((prev) => Math.min(pagination.totalPages, prev + 1))}
              disabled={currentPage === pagination.totalPages}
              className="px-3 py-1 rounded border border-gray-300 text-sm font-medium text-gray-700 hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              Next
            </button>
          </div>
        )}
      </div>

      {showOrderDetail && selectedOrder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-96 overflow-y-auto">
            <div className="flex justify-between items-center bg-gray-50 border-b border-gray-200 px-6 py-4 sticky top-0">
              <h3 className="text-lg font-bold text-gray-900">Order Details - ORD-{selectedOrder.id}</h3>
              <button onClick={() => setShowOrderDetail(false)} className="text-gray-500 hover:text-gray-700 text-2xl font-bold">x</button>
            </div>

            <div className="p-6 space-y-6">
              <div>
                <h4 className="text-sm font-bold text-gray-900 mb-4">Order Status Timeline</h4>
                <div className="space-y-3">
                  {selectedOrder.order_status === 'delivered' && (
                    <>
                      <div className="flex gap-3 items-start">
                        <div className="w-8 h-8 rounded-full bg-green-100 text-green-600 flex items-center justify-center font-bold text-sm">OK</div>
                        <div>
                          <p className="text-sm font-medium text-gray-900">Order Confirmed</p>
                          <p className="text-xs text-gray-500">Completed</p>
                        </div>
                      </div>
                      <div className="flex gap-3 items-start">
                        <div className="w-8 h-8 rounded-full bg-green-100 text-green-600 flex items-center justify-center font-bold text-sm">OK</div>
                        <div>
                          <p className="text-sm font-medium text-gray-900">Out for Delivery</p>
                          <p className="text-xs text-gray-500">Completed</p>
                        </div>
                      </div>
                      <div className="flex gap-3 items-start">
                        <div className="w-8 h-8 rounded-full bg-green-100 text-green-600 flex items-center justify-center font-bold text-sm">OK</div>
                        <div>
                          <p className="text-sm font-medium text-gray-900">Delivered</p>
                          <p className="text-xs text-gray-500">Completed</p>
                        </div>
                      </div>
                    </>
                  )}
                  {selectedOrder.order_status === 'confirmed' && (
                    <div className="flex gap-3 items-start">
                      <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-sm">C</div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {selectedOrder.delivery_stage === 'out_for_delivery' ? 'Out for Delivery' : 'Order Confirmed'}
                        </p>
                        <p className="text-xs text-gray-500">{new Date(selectedOrder.updated_at || selectedOrder.created_at).toLocaleString()}</p>
                      </div>
                    </div>
                  )}
                  {selectedOrder.order_status === 'pending' && (
                    <div className="flex gap-3 items-start">
                      <div className="w-8 h-8 rounded-full bg-yellow-100 text-yellow-600 flex items-center justify-center font-bold text-sm">P</div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">Order Pending</p>
                        <p className="text-xs text-gray-500">{new Date(selectedOrder.created_at).toLocaleString()}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                <h4 className="text-sm font-bold text-gray-900 mb-3">Order Summary</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Products:</span>
                    <span className="text-gray-900 font-medium">{selectedOrder.Product?.product_name || 'N/A'} x{selectedOrder.quantity}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Subtotal:</span>
                    <span className="text-gray-900 font-medium">Rs {parseFloat(selectedOrder.total_price || 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Delivery Charge:</span>
                    <span className="text-green-600 font-medium">Free</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-gray-300">
                    <span className="text-gray-900 font-bold">Total:</span>
                    <span className="text-gray-900 font-bold">Rs {parseFloat(selectedOrder.total_price || 0).toFixed(2)}</span>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-bold text-gray-900 mb-2">Delivery Address</h4>
                {selectedOrder.delivery_address ? (
                  <p className="text-sm text-gray-600 whitespace-pre-line">{selectedOrder.delivery_address}</p>
                ) : (
                  <p className="text-sm text-gray-500">No delivery address provided.</p>
                )}
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => downloadInvoice(selectedOrder)}
                  disabled={selectedOrder.order_status !== 'delivered'}
                  className="flex-1 px-4 py-2 bg-gray-200 text-gray-900 rounded-lg font-medium hover:bg-gray-300 transition disabled:opacity-50"
                >
                  Download Invoice
                </button>
                {selectedOrder.order_status !== 'delivered' && selectedOrder.order_status !== 'cancelled' && (
                  <button
                    onClick={() => handleCancelOrder(selectedOrder)}
                    disabled={actionLoading}
                    className="flex-1 px-4 py-2 border border-red-300 text-red-600 rounded-lg font-medium hover:bg-red-50 transition disabled:opacity-50"
                  >
                    Cancel Order
                  </button>
                )}
                <button
                  onClick={() => setShowOrderDetail(false)}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default OrdersPage;
