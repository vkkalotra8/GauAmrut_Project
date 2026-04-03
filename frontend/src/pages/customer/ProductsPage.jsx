import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { customerApi } from '../../services/api';
import FormInput from '../../components/auth/FormInput';

/**
 * Products & Orders Page for Customers
 * Browse available products and view orders
 */
function ProductsPage() {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [showOrderForm, setShowOrderForm] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [orderLoading, setOrderLoading] = useState(false);

  const fetchProducts = async (silent = false) => {
    if (!user?.customer_id) return;

    try {
      if (!silent) setLoading(true);
      setError(null);
      const response = await customerApi.getProducts(user.customer_id);
      setProducts(response.data?.products || []);
    } catch (err) {
      console.error('Error fetching products:', err);
      setError(err.message || 'Failed to load products');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [user?.customer_id]);

  useEffect(() => {
    if (!user?.customer_id) return undefined;

    const intervalId = setInterval(() => {
      fetchProducts(true);
    }, 10000);

    const handleFocusRefresh = () => fetchProducts(true);
    window.addEventListener('focus', handleFocusRefresh);
    document.addEventListener('visibilitychange', handleFocusRefresh);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', handleFocusRefresh);
      document.removeEventListener('visibilitychange', handleFocusRefresh);
    };
  }, [user?.customer_id]);

  const filteredProducts = products.filter(p =>
    p.product_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handlePlaceOrder = async () => {
    if (!selectedProduct) {
      alert('Please select a product');
      return;
    }

    try {
      setOrderLoading(true);
      await customerApi.createOrder(user.customer_id, {
        product_id: selectedProduct.id,
        quantity: quantity,
        delivery_date: new Date().toISOString().split('T')[0],
        delivery_address: deliveryAddress?.trim() || null
      });
      alert(`Order placed successfully for ${quantity} x ${selectedProduct.product_name}`);
      setShowOrderForm(false);
      setQuantity(1);
      setSelectedProduct(null);
      setDeliveryAddress('');
    } catch (err) {
      console.error('Error placing order:', err);
      alert(err.message || 'Failed to place order');
    } finally {
      setOrderLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">Loading products...</p>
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
      {/* Header */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">Products</h2>
        
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <FormInput
            label="Search Products"
            placeholder="Search by name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            type="text"
            className="flex-1"
          />
          <Link to="/customer-dashboard/orders" className="px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition mt-4 sm:mt-0">
            📦 My Orders
          </Link>
        </div>
      </div>

      {/* Products Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredProducts.length === 0 ? (
          <div className="col-span-full text-center py-12">
            <p className="text-gray-500">No products found</p>
          </div>
        ) : (
          filteredProducts.map((product) => (
            <div 
              key={product.id}
              className={`rounded-lg border transition ${
                product.is_available !== false
                  ? 'border-gray-200 bg-white hover:shadow-lg'
                  : 'border-gray-300 bg-gray-50 opacity-60'
              }`}
            >
              {/* Product Image */}
              <div className="w-full h-40 bg-gradient-to-br from-blue-100 to-green-100 flex items-center justify-center text-6xl">
                🥛
              </div>

              {/* Stock Badge */}
              {product.is_available === false && (
                <div className="absolute top-2 right-2 bg-red-500 text-white px-3 py-1 rounded-full text-sm font-medium">
                  Out of Stock
                </div>
              )}

              {/* Product Info */}
              <div className="p-4">
                <h3 className="text-lg font-bold text-gray-900 mb-1">{product.product_name}</h3>
                <p className="text-sm text-gray-600 mb-3">{product.description || 'No description available'}</p>

                {/* Stock Info */}
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-sm font-medium text-gray-900">{product.unit || 'unit'}</span>
                  {product.is_available !== false && (
                    <span className="text-xs text-gray-500">(Available)</span>
                  )}
                </div>

                {/* Price and Action */}
                <div className="flex items-center justify-between">
                  <span className="text-2xl font-bold text-gray-900">₹{parseFloat(product.price || 0).toFixed(2)}</span>
                  <button
                    onClick={() => {
                      setSelectedProduct(product);
                      setShowOrderForm(true);
                    }}
                    disabled={product.is_available === false}
                    className={`px-4 py-2 rounded-lg font-medium transition ${
                      product.is_available !== false
                        ? 'bg-green-600 text-white hover:bg-green-700'
                        : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    }`}
                  >
                    {product.is_available !== false ? 'Buy Now' : 'Out of Stock'}
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Order Form Modal */}
      {showOrderForm && selectedProduct && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-gray-900">Order {selectedProduct.product_name}</h3>
              <button onClick={() => setShowOrderForm(false)} className="text-gray-500 hover:text-gray-700">✕</button>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-sm text-gray-600 mb-2">Price per unit</p>
                <p className="text-2xl font-bold text-gray-900">₹{parseFloat(selectedProduct.price || 0).toFixed(2)}</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Quantity</label>
                <input
                  type="number"
                  min="1"
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                />
              </div>

              <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                <div className="flex justify-between items-center mb-2">
                  <p className="text-gray-600">Subtotal</p>
                  <p className="font-medium text-gray-900">₹{(parseFloat(selectedProduct.price || 0) * quantity).toFixed(2)}</p>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-gray-200">
                  <p className="text-gray-600">Delivery Charge</p>
                  <p className="font-medium text-gray-900">Free</p>
                </div>
                <div className="flex justify-between items-center pt-2">
                  <p className="font-medium text-gray-900">Total</p>
                  <p className="text-xl font-bold text-green-600">₹{(parseFloat(selectedProduct.price || 0) * quantity).toFixed(2)}</p>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Delivery Address (Optional)</label>
                <textarea
                  placeholder="Enter your delivery address"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                  rows="2"
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setShowOrderForm(false)}
                  disabled={orderLoading}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handlePlaceOrder}
                  disabled={orderLoading}
                  className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition disabled:opacity-50"
                >
                  {orderLoading ? 'Placing...' : 'Place Order'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Info Section */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
        <h3 className="text-lg font-bold text-blue-900 mb-2">About Our Products</h3>
        <p className="text-blue-700 mb-3">
          All products are sourced directly from your milkman and made fresh daily using the highest quality ingredients. 
          We guarantee peak freshness and taste in every delivery.
        </p>
        <ul className="text-sm text-blue-700 space-y-1">
          <li>✓ All products made fresh daily</li>
          <li>✓ Free delivery on all orders above ₹100</li>
          <li>✓ 100% money-back guarantee</li>
          <li>✓ Fast delivery within 24 hours</li>
        </ul>
      </div>
    </div>
  );
}

export default ProductsPage;
