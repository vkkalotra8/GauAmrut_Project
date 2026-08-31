import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import FormInput from '../../components/auth/FormInput';
import CustomerModal from '../../components/dashboard/CustomerModal';
import { useAuth } from '../../hooks/useAuth';
import { milkmanApi } from '../../services/api';
import { UserPlus, Pencil, UserX, RotateCcw, Trash2 } from 'lucide-react';

function CustomersList() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [customers, setCustomers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState('');

  const itemsPerPage = 10;

  const loadCustomers = async () => {
    if (!user?.milkman_id) return;

    try {
      setFetching(true);
      setError('');
      const response = await milkmanApi.getCustomers(user.milkman_id);
      setCustomers(response.data?.customers || []);
    } catch (err) {
      setError(err.message || 'Failed to load customers');
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    loadCustomers();
  }, [user?.milkman_id]);

  /** Open edit modal when linked from Milk Records (missing rates). */
  useEffect(() => {
    const raw = searchParams.get('editCustomerId');
    if (raw == null || fetching) return;

    const idNum = Number.parseInt(raw, 10);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('editCustomerId');
    setSearchParams(nextParams, { replace: true });

    if (Number.isNaN(idNum)) return;

    const customer = customers.find((c) => c.id === idNum);
    if (customer && !customer.is_removed) {
      setSelectedCustomer(customer);
      setIsModalOpen(true);
    }
  }, [fetching, customers, searchParams, setSearchParams]);

  const filteredCustomers = useMemo(() => {
    const normalized = searchTerm.trim().toLowerCase();
    if (!normalized) return customers;
    return customers.filter((customer) => (
      customer.full_name?.toLowerCase().includes(normalized) ||
      customer.mobile_number?.includes(normalized) ||
      customer.address?.toLowerCase().includes(normalized)
    ));
  }, [customers, searchTerm]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  const totalPages = Math.ceil(filteredCustomers.length / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedCustomers = filteredCustomers.slice(startIndex, startIndex + itemsPerPage);

  const handleAddCustomer = () => {
    setSelectedCustomer(null);
    setIsModalOpen(true);
  };

  const handleEditCustomer = (customer) => {
    setSelectedCustomer(customer);
    setIsModalOpen(true);
  };

  const handleDeactivateCustomer = async (id) => {
    if (!window.confirm('Deactivate this customer? Historical records will be preserved.')) {
      return;
    }

    try {
      setLoading(true);
      setError('');
      await milkmanApi.deactivateCustomer(user.milkman_id, id);
      await loadCustomers();
    } catch (err) {
      setError(err.message || 'Failed to deactivate customer');
    } finally {
      setLoading(false);
    }
  };

  const handleReactivateCustomer = async (id) => {
    if (!window.confirm('Reactivate this customer? They will be available in active customer lists.')) {
      return;
    }

    try {
      setLoading(true);
      setError('');
      await milkmanApi.reactivateCustomer(user.milkman_id, id);
      await loadCustomers();
    } catch (err) {
      setError(err.message || 'Failed to reactivate customer');
    } finally {
      setLoading(false);
    }
  };

  const handlePermanentRemoveCustomer = async (id) => {
    if (!window.confirm('Permanently remove this customer from active operations? Historical records will be preserved.')) {
      return;
    }

    try {
      setLoading(true);
      setError('');
      await milkmanApi.removeCustomerPermanently(user.milkman_id, id);
      await loadCustomers();
    } catch (err) {
      setError(err.message || 'Failed to remove customer permanently');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (formData) => {
    try {
      setLoading(true);
      setError('');

      if (selectedCustomer) {
        await milkmanApi.updateCustomer(user.milkman_id, selectedCustomer.id, {
          full_name: formData.full_name,
          mobile_number: formData.mobile_number,
          address: formData.address,
          cow_rate: Number(formData.cow_rate),
          buffalo_rate: Number(formData.buffalo_rate)
        });
      } else {
        await milkmanApi.addCustomer(user.milkman_id, {
          full_name: formData.full_name,
          mobile_number: formData.mobile_number,
          address: formData.address,
          cow_rate: Number(formData.cow_rate),
          buffalo_rate: Number(formData.buffalo_rate),
          start_date: new Date().toISOString().split('T')[0]
        });
      }

      setIsModalOpen(false);
      setSelectedCustomer(null);
      await loadCustomers();
    } catch (err) {
      setError(err.message || 'Failed to save customer');
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
    return <div className="text-gray-600">Loading customers...</div>;
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4">{error}</div>
      )}

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          <h2 className="text-2xl font-bold text-gray-900">Customers</h2>
          <button
            onClick={handleAddCustomer}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition flex items-center gap-2"
          >
            <UserPlus size={16} />
            Add Customer
          </button>
        </div>

        <FormInput
          label="Search Customers"
          placeholder="Search by name, phone, or address..."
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
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Name</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Mobile</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Address</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Cow Rate</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Buffalo Rate</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Status</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Start Date</th>
                <th className="px-6 py-3 text-right text-sm font-semibold text-gray-900">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {paginatedCustomers.length > 0 ? (
                paginatedCustomers.map((customer) => (
                  <tr key={customer.id} className="hover:bg-gray-50 transition">
                    <td className="px-6 py-4 font-medium text-gray-900">{customer.full_name}</td>
                    <td className="px-6 py-4 text-gray-700">{customer.mobile_number}</td>
                    <td className="px-6 py-4 text-gray-700">{customer.address || '-'}</td>
                    <td className="px-6 py-4 text-gray-700">Rs {Number(customer.cow_rate || 0).toFixed(2)}</td>
                    <td className="px-6 py-4 text-gray-700">Rs {Number(customer.buffalo_rate || 0).toFixed(2)}</td>
                    <td className="px-6 py-4">
                      <span className={`text-xs font-medium px-2 py-1 rounded ${
                        customer.is_removed
                          ? 'bg-red-100 text-red-700'
                          : customer.is_active
                            ? 'bg-green-100 text-green-700'
                            : 'bg-gray-100 text-gray-700'
                      }`}>
                        {customer.is_removed ? 'Removed' : customer.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-gray-700">
                      {customer.start_date ? new Date(customer.start_date).toLocaleDateString() : '-'}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => handleEditCustomer(customer)}
                          disabled={loading || customer.is_removed}
                          className="px-3 py-1 text-blue-600 bg-blue-50 rounded hover:bg-blue-100 disabled:opacity-50 transition text-sm font-medium inline-flex items-center gap-1"
                        >
                          <Pencil size={14} />
                          Edit
                        </button>

                        {customer.is_active && !customer.is_removed && (
                          <button
                            onClick={() => handleDeactivateCustomer(customer.id)}
                            disabled={loading}
                            className="px-3 py-1 text-red-600 bg-red-50 rounded hover:bg-red-100 disabled:opacity-50 transition text-sm font-medium inline-flex items-center gap-1"
                          >
                            <UserX size={14} />
                            Deactivate
                          </button>
                        )}

                        {!customer.is_active && !customer.is_removed && (
                          <>
                            <button
                              onClick={() => handleReactivateCustomer(customer.id)}
                              disabled={loading}
                              className="px-3 py-1 text-emerald-600 bg-emerald-50 rounded hover:bg-emerald-100 disabled:opacity-50 transition text-sm font-medium inline-flex items-center gap-1"
                            >
                              <RotateCcw size={14} />
                              Reactivate
                            </button>
                            <button
                              onClick={() => handlePermanentRemoveCustomer(customer.id)}
                              disabled={loading}
                              className="px-3 py-1 text-red-700 bg-red-100 rounded hover:bg-red-200 disabled:opacity-50 transition text-sm font-medium inline-flex items-center gap-1"
                            >
                              <Trash2 size={14} />
                              Remove
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="8" className="px-6 py-8 text-center text-gray-500">
                    No customers found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {filteredCustomers.length > 0 && (
          <div className="border-t border-gray-200 px-6 py-4 flex items-center justify-between">
            <p className="text-sm text-gray-600">
              Showing {startIndex + 1} to {Math.min(startIndex + itemsPerPage, filteredCustomers.length)} of {filteredCustomers.length} customers
            </p>

            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1 border border-gray-300 rounded text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-50 transition"
              >
                Previous
              </button>
              <span className="px-3 py-1 text-sm text-gray-700">
                {currentPage} / {totalPages}
              </span>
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

      <CustomerModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedCustomer(null);
        }}
        onSubmit={handleSubmit}
        customer={selectedCustomer}
        loading={loading}
      />
    </div>
  );
}

export default CustomersList;
