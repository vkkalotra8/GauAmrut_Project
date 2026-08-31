import React, { useEffect, useState } from 'react';
import { AlertTriangle, Package, ShoppingBag } from 'lucide-react';
import { adminApi } from '../../services/api';

function ProductsPage() {
  const [tab, setTab] = useState('catalogue');
  const [filters, setFilters] = useState({ availability: 'all', search: '' });
  const [orderFilters, setOrderFilters] = useState({ status: 'all', exception: 'all', search: '' });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState({ list: [], summary: {}, pagination: { total: 0, total_pages: 1 } });
  const [selected, setSelected] = useState(null);
  const [holdReason, setHoldReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const pageSize = 25;

  useEffect(() => {
    const id = setTimeout(async () => {
      try {
        setLoading(true);
        setError('');
        const response = tab === 'catalogue'
          ? await adminApi.getProducts({ ...filters, page, limit: pageSize })
          : await adminApi.getOrders({ ...orderFilters, page, limit: pageSize });
        setData(response.data || { list: [], summary: {}, pagination: { total: 0, total_pages: 1 } });
      } catch (err) {
        setError(err.message || 'Failed to load product operations');
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(id);
  }, [tab, filters, orderFilters, page, refreshKey]);

  useEffect(() => setPage(1), [tab, filters, orderFilters]);

  const changeAvailability = async () => {
    if (!selected) return;
    const nextAvailability = !selected.is_available;
    try {
      setSaving(true);
      setError('');
      await adminApi.updateProductAvailability(selected.id, {
        is_available: nextAvailability,
        reason: nextAvailability ? 'Availability restored after administrator review' : holdReason
      });
      setSelected(null);
      setHoldReason('');
      setRefreshKey((key) => key + 1);
    } catch (err) {
      setError(err.message || 'Failed to update product availability');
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

      <div className="flex flex-wrap gap-2">
        <TabButton active={tab === 'catalogue'} onClick={() => setTab('catalogue')} icon={<Package size={16} />}>Catalogue</TabButton>
        <TabButton active={tab === 'orders'} onClick={() => setTab('orders')} icon={<ShoppingBag size={16} />}>Order oversight</TabButton>
      </div>

      {tab === 'catalogue' ? (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Card title="Total products" value={summary.total_products || 0} />
            <Card title="Available" value={summary.available_products || 0} tone="green" />
            <Card title="On hold" value={summary.unavailable_products || 0} tone={summary.unavailable_products ? 'amber' : 'default'} />
            <Card title="Active orders shown" value={(data.list || []).reduce((sum, item) => sum + Number(item.active_orders || 0), 0)} />
          </div>
          <div className="flex flex-wrap gap-3 rounded-lg border border-gray-200 bg-white p-4">
            <select value={filters.availability} onChange={(e) => setFilters((p) => ({ ...p, availability: e.target.value }))} className="rounded-lg border border-gray-300 px-3 py-2">
              <option value="all">All availability</option><option value="available">Available</option><option value="unavailable">On hold</option>
            </select>
            <input value={filters.search} onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))} placeholder="Search product, type, milkman..." className="min-w-[260px] flex-1 rounded-lg border border-gray-300 px-3 py-2" />
          </div>
          <div className="overflow-auto rounded-lg border border-gray-200 bg-white">
            <table className="w-full min-w-[1080px]">
              <thead><tr className="border-b border-gray-200 bg-gray-50"><Th>Product</Th><Th>Type</Th><Th>Price / unit</Th><Th>Milkman</Th><Th>Orders</Th><Th>Active</Th><Th>Cancelled</Th><Th>Sales</Th><Th>Availability</Th><Th>Control</Th></tr></thead>
              <tbody>
                {!loading && data.list.length === 0 && <Empty colSpan={10}>No products found.</Empty>}
                {loading && <Empty colSpan={10}>Loading catalogue...</Empty>}
                {!loading && data.list.map((p) => <tr key={p.id} className="border-b border-gray-100">
                  <Td><p className="font-medium text-gray-900">{p.product_name}</p><p className="mt-1 max-w-56 truncate text-xs text-gray-500">{p.description || 'No description'}</p></Td>
                  <Td><span className="capitalize">{p.product_type}</span></Td><Td>Rs {Number(p.price || 0).toFixed(2)} / {p.unit || '-'}</Td><Td>{p.milkman_name}</Td><Td>{p.total_orders}</Td><Td>{p.active_orders || 0}</Td><Td>{p.cancelled_orders || 0}</Td><Td>Rs {Number(p.sales_amount || 0).toFixed(2)}</Td>
                  <Td><Status active={p.is_available} /></Td><Td><button type="button" onClick={() => { setSelected(p); setHoldReason(''); }} className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium hover:bg-gray-50">{p.is_available ? 'Place hold' : 'Restore'}</button></Td>
                </tr>)}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
            <Card title="Total orders" value={summary.total_orders || 0} />
            <Card title="Pending" value={summary.pending_count || 0} />
            <Card title="Confirmed" value={summary.confirmed_count || 0} />
            <Card title="Delivered" value={summary.delivered_count || 0} tone="green" />
            <Card title="Needs attention" value={summary.attention_count || 0} tone={summary.attention_count ? 'red' : 'green'} />
            <Card title="Fulfilment" value={`${Number(summary.fulfilment_percent || 0).toFixed(1)}%`} />
          </div>
          <div className="flex flex-wrap gap-3 rounded-lg border border-gray-200 bg-white p-4">
            <select value={orderFilters.status} onChange={(e) => setOrderFilters((p) => ({ ...p, status: e.target.value }))} className="rounded-lg border border-gray-300 px-3 py-2">
              <option value="all">All statuses</option><option value="pending">Pending</option><option value="confirmed">Confirmed</option><option value="delivered">Delivered</option><option value="cancelled">Cancelled</option>
            </select>
            <select value={orderFilters.exception} onChange={(e) => setOrderFilters((p) => ({ ...p, exception: e.target.value }))} className="rounded-lg border border-gray-300 px-3 py-2">
              <option value="all">All orders</option><option value="attention">Needs attention</option>
            </select>
            <input value={orderFilters.search} onChange={(e) => setOrderFilters((p) => ({ ...p, search: e.target.value }))} placeholder="Search product, customer, milkman..." className="min-w-[280px] flex-1 rounded-lg border border-gray-300 px-3 py-2" />
          </div>
          <div className="overflow-auto rounded-lg border border-gray-200 bg-white">
            <table className="w-full min-w-[1120px]">
              <thead><tr className="border-b border-gray-200 bg-gray-50"><Th>Order</Th><Th>Product</Th><Th>Customer</Th><Th>Milkman / dairy</Th><Th>Quantity</Th><Th>Amount</Th><Th>Status</Th><Th>Age</Th><Th>Delivery</Th></tr></thead>
              <tbody>
                {!loading && data.list.length === 0 && <Empty colSpan={9}>No orders found.</Empty>}
                {loading && <Empty colSpan={9}>Loading orders...</Empty>}
                {!loading && data.list.map((order) => <tr key={order.id} className="border-b border-gray-100 align-top">
                  <Td><p className="font-medium">#{order.id}</p>{order.needs_attention && <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-red-700"><AlertTriangle size={12} />Attention</span>}</Td>
                  <Td><p className="font-medium">{order.product_name}</p><p className="text-xs capitalize text-gray-500">{order.product_type}</p></Td><Td>{order.customer_name}</Td><Td><p>{order.milkman_name}</p><p className="text-xs text-gray-500">{order.business_name || '-'}</p></Td><Td>{order.quantity}</Td><Td>Rs {Number(order.total_price || 0).toFixed(2)}</Td><Td><span className="capitalize">{order.order_status}</span><p className="text-xs text-gray-500">{order.delivery_stage || '-'}</p></Td><Td className={order.needs_attention ? 'font-medium text-red-700' : ''}>{order.age_hours}h</Td><Td>{order.delivery_date ? new Date(order.delivery_date).toLocaleString() : 'Not scheduled'}</Td>
                </tr>)}
              </tbody>
            </table>
          </div>
        </>
      )}

      {total > 0 && <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-4 py-3"><p className="text-sm text-gray-600">Showing {startIndex} to {endIndex} of {total}</p><div className="flex gap-2"><button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="rounded border border-gray-300 px-3 py-1 disabled:opacity-50">Previous</button><span className="px-2 py-1 text-sm">{page} / {totalPages}</span><button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="rounded border border-gray-300 px-3 py-1 disabled:opacity-50">Next</button></div></div>}

      {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null); }}><div className="w-full max-w-lg rounded-lg bg-white p-5 shadow-xl"><h2 className="text-lg font-semibold text-gray-900">{selected.is_available ? 'Place product on hold' : 'Restore product availability'}</h2><p className="mt-2 text-sm text-gray-600">{selected.product_name} from {selected.milkman_name}</p>{selected.is_available && <label className="mt-5 block text-sm font-medium text-gray-700">Reason for hold<textarea rows={3} value={holdReason} onChange={(e) => setHoldReason(e.target.value)} placeholder="Describe the safety, compliance, or support reason" className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2" /></label>}<p className="mt-4 text-xs text-gray-500">This changes catalogue availability only. Existing orders and financial history remain unchanged.</p><div className="mt-5 flex justify-end gap-3"><button type="button" onClick={() => setSelected(null)} className="rounded-lg border border-gray-300 px-4 py-2 text-sm">Cancel</button><button type="button" onClick={changeAvailability} disabled={saving || (selected.is_available && holdReason.trim().length < 5)} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">{saving ? 'Saving...' : selected.is_available ? 'Place hold' : 'Restore'}</button></div></div></div>}
    </div>
  );
}

function TabButton({ active, onClick, icon, children }) { return <button type="button" onClick={onClick} className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium ${active ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'}`}>{icon}{children}</button>; }
function Card({ title, value, tone = 'default' }) { const color = tone === 'red' ? 'text-red-700' : tone === 'amber' ? 'text-amber-700' : tone === 'green' ? 'text-green-700' : 'text-gray-900'; return <div className="rounded-lg border border-gray-200 bg-white p-4"><p className="text-sm text-gray-600">{title}</p><p className={`mt-1 text-2xl font-bold ${color}`}>{value}</p></div>; }
function Status({ active }) { return <span className={`rounded px-2 py-1 text-xs font-medium ${active ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-800'}`}>{active ? 'Available' : 'On hold'}</span>; }
function Empty({ colSpan, children }) { return <tr><td colSpan={colSpan} className="px-4 py-10 text-center text-gray-500">{children}</td></tr>; }
function Th({ children }) { return <th className="px-4 py-3 text-left text-sm font-semibold text-gray-800">{children}</th>; }
function Td({ children, className = '' }) { return <td className={`px-4 py-3 text-sm text-gray-700 ${className}`}>{children}</td>; }

export default ProductsPage;
