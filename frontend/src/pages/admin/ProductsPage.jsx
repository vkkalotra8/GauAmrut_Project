import React, { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import { adminApi } from '../../services/api';

function ProductsPage() {
  const [filters, setFilters] = useState({ availability: 'all', search: '' });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState({ list: [], summary: {}, pagination: { total: 0, total_pages: 1 } });
  const pageSize = 25;

  useEffect(() => {
    const id = setTimeout(async () => {
      try {
        setLoading(true);
        setError('');
        const response = await adminApi.getProducts({ ...filters, page, limit: pageSize });
        setData(response.data || { list: [], summary: {}, pagination: { total: 0, total_pages: 1 } });
      } catch (err) {
        setError(err.message || 'Failed to load products');
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(id);
  }, [filters, page]);

  useEffect(() => {
    setPage(1);
  }, [filters.availability, filters.search]);

  const summary = data.summary || {};
  const total = data.pagination?.total || 0;
  const totalPages = data.pagination?.total_pages || 1;
  const startIndex = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(page * pageSize, total);

  return (
    <div className="space-y-6">
      {error && <div className="p-3 border border-red-200 bg-red-50 text-red-700 rounded-lg">{error}</div>}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card title="Total Products" value={summary.total_products || 0} />
        <Card title="Available" value={summary.available_products || 0} />
        <Card title="Unavailable" value={summary.unavailable_products || 0} />
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-4 flex flex-wrap gap-3">
        <select
          value={filters.availability}
          onChange={(e) => setFilters((p) => ({ ...p, availability: e.target.value }))}
          className="px-3 py-2 border border-gray-300 rounded-lg"
        >
          <option value="all">All</option>
          <option value="available">Available</option>
          <option value="unavailable">Unavailable</option>
        </select>
        <input
          value={filters.search}
          onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
          placeholder="Search product, type, milkman..."
          className="flex-1 min-w-[260px] px-3 py-2 border border-gray-300 rounded-lg"
        />
      </div>

      <div className="bg-white border border-gray-200 rounded-lg overflow-auto">
        <table className="w-full min-w-[1000px]">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <Th>Name</Th>
              <Th>Type</Th>
              <Th>Price</Th>
              <Th>Unit</Th>
              <Th>Milkman</Th>
              <Th>Orders</Th>
              <Th>Units Sold</Th>
              <Th>Sales</Th>
              <Th>Status</Th>
            </tr>
          </thead>
          <tbody>
            {!loading && data.list.length === 0 && (
              <tr><td colSpan={9} className="px-4 py-8 text-center text-gray-500">No products found</td></tr>
            )}
            {data.list.map((p) => (
              <tr key={p.id} className="border-b border-gray-100">
                <Td>{p.product_name}</Td>
                <Td>{p.product_type}</Td>
                <Td>Rs {Number(p.price || 0).toFixed(2)}</Td>
                <Td>{p.unit || '-'}</Td>
                <Td>{p.milkman_name}</Td>
                <Td>{p.total_orders}</Td>
                <Td>{p.units_sold}</Td>
                <Td>Rs {Number(p.sales_amount || 0).toFixed(2)}</Td>
                <Td>
                  <span className={`px-2 py-1 text-xs rounded ${p.is_available ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}>
                    {p.is_available ? 'Available' : 'Unavailable'}
                  </span>
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {total > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg px-4 py-3 flex items-center justify-between">
          <p className="text-sm text-gray-600">
            Showing {startIndex} to {endIndex} of {total} products
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              disabled={page === 1}
              className="px-3 py-1 border border-gray-300 rounded text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-50"
            >
              Previous
            </button>
            <span className="px-3 py-1 text-sm text-gray-700">{page} / {totalPages}</span>
            <button
              type="button"
              onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={page === totalPages}
              className="px-3 py-1 border border-gray-300 rounded text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
      <div className="text-xs text-gray-500 flex items-center gap-2"><Package size={14} /> Real sales values are based on `product_orders`.</div>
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

export default ProductsPage;
