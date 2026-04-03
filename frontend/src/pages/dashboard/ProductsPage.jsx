import React, { useEffect, useMemo, useState } from 'react';
import FormInput from '../../components/auth/FormInput';
import ProductModal from '../../components/dashboard/ProductModal';
import { useAuth } from '../../hooks/useAuth';
import { productsApi } from '../../services/api';
import { PackagePlus, Pencil, Trash2 } from 'lucide-react';

function ProductsPage() {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [salesSummary, setSalesSummary] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState('');
  const [orderUpdatingId, setOrderUpdatingId] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const loadData = async () => {
    if (!user?.milkman_id) return;
    try {
      setFetching(true);
      setError('');
      const [productsRes, summaryRes, ordersRes] = await Promise.all([
        productsApi.getProducts(user.milkman_id),
        productsApi.getSalesSummary(user.milkman_id),
        productsApi.getOrders(user.milkman_id, { limit: 50 })
      ]);
      setProducts(productsRes.data?.products || []);
      setSalesSummary(summaryRes.data || null);
      setOrders(ordersRes.data?.orders || []);
    } catch (err) {
      setError(err.message || 'Failed to load products');
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.milkman_id]);

  const filteredProducts = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return products;
    return products.filter(
      (p) =>
        p.product_name?.toLowerCase().includes(term) ||
        p.product_type?.toLowerCase().includes(term)
    );
  }, [products, searchTerm]);

  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedProducts = filteredProducts.slice(startIndex, startIndex + itemsPerPage);

  const orderSummaryByProductId = useMemo(() => {
    const map = new Map();
    orders.forEach((order) => {
      const productId = order?.Product?.id;
      if (!productId) return;
      const existing = map.get(productId) || {
        total_orders: 0,
        total_quantity: 0,
        total_revenue: 0
      };
      existing.total_orders += 1;
      existing.total_quantity += Number(order.quantity || 0);
      existing.total_revenue += Number(order.total_price || 0);
      map.set(productId, existing);
    });
    return map;
  }, [orders]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  const handleAddProduct = () => {
    setSelectedProduct(null);
    setIsModalOpen(true);
  };

  const handleEditProduct = (product) => {
    setSelectedProduct(product);
    setIsModalOpen(true);
  };

  const handleDeleteProduct = async (id) => {
    if (!window.confirm('Deactivate this product?')) return;
    try {
      setLoading(true);
      await productsApi.deleteProduct(user.milkman_id, id);
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to deactivate product');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (formData) => {
    try {
      setLoading(true);
      setError('');
      if (selectedProduct) {
        await productsApi.updateProduct(user.milkman_id, selectedProduct.id, formData);
      } else {
        await productsApi.addProduct(user.milkman_id, formData);
      }
      setIsModalOpen(false);
      setSelectedProduct(null);
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to save product');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId, orderStatus, deliveryStage) => {
    try {
      setOrderUpdatingId(orderId);
      setError('');
      await productsApi.updateOrder(user.milkman_id, orderId, {
        order_status: orderStatus,
        delivery_stage: deliveryStage
      });
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to update order status');
    } finally {
      setOrderUpdatingId(null);
    }
  };

  const getOrderDisplayStatus = (order) => {
    if (!order) return 'pending';
    if (order.order_status === 'confirmed' && order.delivery_stage === 'out_for_delivery') {
      return 'out_for_delivery';
    }
    if (order.order_status === 'confirmed' && order.delivery_stage === 'shipped') {
      return 'shipped';
    }
    return order.order_status;
  };

  if (fetching) return <div className="text-gray-600">Loading products...</div>;

  return (
    <div className="space-y-4">
      {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4">{error}</div>}

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <h2 className="text-2xl font-bold text-gray-900">Products</h2>
          <button
            onClick={handleAddProduct}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition inline-flex items-center gap-2"
          >
            <PackagePlus size={16} />
            Add Product
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <SummaryCard title="Total Products" value={products.length} tone="blue" />
          <SummaryCard title="Total Revenue" value={`Rs ${Number(salesSummary?.total_revenue || 0).toLocaleString()}`} tone="green" />
          <SummaryCard title="Units Sold" value={Number(salesSummary?.total_quantity || 0)} tone="purple" />
          <SummaryCard title="Total Orders" value={Number(salesSummary?.total_orders || 0)} tone="amber" />
        </div>

        <FormInput
          label="Search Products"
          placeholder="Search by product name or type..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          type="text"
        />
      </div>

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Product</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Type</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Price</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Orders</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Revenue</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Status</th>
                <th className="px-6 py-3 text-right text-sm font-semibold text-gray-900">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {paginatedProducts.length > 0 ? (
                paginatedProducts.map((product) => {
                  const sales = orderSummaryByProductId.get(product.id) || {
                    total_orders: Number(product.total_orders || 0),
                    total_quantity: 0,
                    total_revenue: 0
                  };
                  return (
                    <tr key={product.id} className="hover:bg-gray-50 transition">
                      <td className="px-6 py-4">
                        <div>
                          <p className="font-medium text-gray-900">{product.product_name}</p>
                          <p className="text-sm text-gray-500">{product.description || '-'}</p>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-gray-600 capitalize">{product.product_type}</td>
                      <td className="px-6 py-4 text-gray-700">Rs {Number(product.price || 0).toFixed(2)} / {product.unit || '-'}</td>
                      <td className="px-6 py-4 text-gray-600">{Number(sales.total_orders || 0)}</td>
                      <td className="px-6 py-4 font-medium text-gray-900">Rs {Number(sales.total_revenue || 0).toFixed(2)}</td>
                      <td className="px-6 py-4">
                        <span className={`inline-block px-3 py-1 rounded-full font-medium text-sm ${
                          product.is_available ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
                        }`}>
                          {product.is_available ? 'Available' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => handleEditProduct(product)}
                            className="px-3 py-1 text-blue-600 bg-blue-50 rounded hover:bg-blue-100 transition text-sm inline-flex items-center gap-1"
                          >
                            <Pencil size={14} />
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(product.id)}
                            className="px-3 py-1 text-red-600 bg-red-50 rounded hover:bg-red-100 transition text-sm inline-flex items-center gap-1"
                            disabled={loading}
                          >
                            <Trash2 size={14} />
                            Remove
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="7" className="px-6 py-8 text-center text-gray-500">No products found</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {filteredProducts.length > 0 && (
          <div className="border-t border-gray-200 px-6 py-4 flex items-center justify-between">
            <p className="text-sm text-gray-600">
              Showing {startIndex + 1} to {Math.min(startIndex + itemsPerPage, filteredProducts.length)} of {filteredProducts.length}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1 border border-gray-300 rounded text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-50 transition"
              >
                Previous
              </button>
              <span className="px-3 py-1 text-sm text-gray-700">{currentPage} / {totalPages}</span>
              <button
                onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                className="px-3 py-1 border border-gray-300 rounded text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-50 transition"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      <ProductModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedProduct(null);
        }}
        onSubmit={handleSubmit}
        product={selectedProduct}
        loading={loading}
      />

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-bold text-gray-900">Customer Orders</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Order ID</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Customer</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Product</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Qty</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Status</th>
                <th className="px-6 py-3 text-right text-sm font-semibold text-gray-900">Handling</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {orders.length > 0 ? (
                orders.map((order) => (
                  <tr key={order.id} className="hover:bg-gray-50 transition">
                    <td className="px-6 py-4 text-sm font-medium text-gray-900">ORD-{order.id}</td>
                    <td className="px-6 py-4 text-sm text-gray-700">{order.Customer?.full_name || 'N/A'}</td>
                    <td className="px-6 py-4 text-sm text-gray-700">{order.Product?.product_name || 'N/A'}</td>
                    <td className="px-6 py-4 text-sm text-gray-700">{order.quantity}</td>
                    <td className="px-6 py-4 text-sm capitalize">{getOrderDisplayStatus(order).replaceAll('_', ' ')}</td>
                    <td className="px-6 py-4">
                      <div className="flex justify-end flex-wrap gap-2">
                        <button
                          onClick={() => handleUpdateOrderStatus(order.id, 'confirmed', 'shipped')}
                          disabled={orderUpdatingId === order.id || order.order_status !== 'pending'}
                          className="px-3 py-1 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 text-sm disabled:opacity-50"
                        >
                          Order Shipped
                        </button>
                        <button
                          onClick={() => handleUpdateOrderStatus(order.id, 'confirmed', 'out_for_delivery')}
                          disabled={orderUpdatingId === order.id || order.order_status === 'delivered' || order.order_status === 'cancelled'}
                          className="px-3 py-1 rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-sm disabled:opacity-50"
                        >
                          Out for Delivery
                        </button>
                        <button
                          onClick={() => handleUpdateOrderStatus(order.id, 'delivered', 'delivered')}
                          disabled={orderUpdatingId === order.id || order.order_status === 'delivered' || order.order_status === 'cancelled'}
                          className="px-3 py-1 rounded bg-green-50 text-green-700 hover:bg-green-100 text-sm disabled:opacity-50"
                        >
                          Delivered
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="px-6 py-8 text-center text-gray-500">No orders found</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ title, value, tone }) {
  const tones = {
    blue: 'bg-blue-50 border-blue-200 text-blue-600',
    green: 'bg-green-50 border-green-200 text-green-600',
    purple: 'bg-purple-50 border-purple-200 text-purple-600',
    amber: 'bg-amber-50 border-amber-200 text-amber-600'
  };

  return (
    <div className={`border rounded-lg p-4 ${tones[tone]}`}>
      <p className="text-sm text-gray-600 mb-1">{title}</p>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  );
}

export default ProductsPage;
