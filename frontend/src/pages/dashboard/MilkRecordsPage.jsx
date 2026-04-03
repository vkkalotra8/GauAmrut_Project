import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { milkmanApi, recordsApi } from '../../services/api';

const getTodayDate = () => new Date().toISOString().split('T')[0];

const isCustomerActiveOnDate = (customer, selectedDate) => {
  const startOk = !customer.start_date || customer.start_date.split('T')[0] <= selectedDate;
  const endOk = !customer.end_date || customer.end_date.split('T')[0] >= selectedDate;
  return startOk && endOk;
};

function MilkRecordsPage() {
  const { user } = useAuth();
  const [selectedDate, setSelectedDate] = useState(getTodayDate());
  const [shift, setShift] = useState('morning');
  const [searchTerm, setSearchTerm] = useState('');
  const [rows, setRows] = useState([]);
  const [existingRecords, setExistingRecords] = useState([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadData = async () => {
    if (!user?.milkman_id) return;

    try {
      setLoading(true);
      setError('');
      setMessage('');

      const [customerRes, recordRes] = await Promise.all([
        milkmanApi.getCustomers(user.milkman_id, { status: 'active' }),
        recordsApi.getByDate(user.milkman_id, { date: selectedDate, shift })
      ]);

      const customers = (customerRes.data?.customers || []).filter((c) =>
        isCustomerActiveOnDate(c, selectedDate)
      );

      const records = recordRes.data?.records || [];
      const recordMap = new Map();
      records.forEach((record) => {
        recordMap.set(`${record.customer_id}:${record.milk_type}`, record);
      });

      const mappedRows = customers.map((customer) => {
        const cowRecord = recordMap.get(`${customer.id}:cow`);
        const buffaloRecord = recordMap.get(`${customer.id}:buffalo`);
        return {
          customer_id: customer.id,
          customer_name: customer.full_name,
          customer_mobile: customer.mobile_number,
          cow_rate: Number(customer.cow_rate || 0),
          buffalo_rate: Number(customer.buffalo_rate || 0),
          cow_quantity: cowRecord ? String(cowRecord.quantity_liters) : '',
          buffalo_quantity: buffaloRecord ? String(buffaloRecord.quantity_liters) : '',
          cow_record_id: cowRecord?.id || null,
          buffalo_record_id: buffaloRecord?.id || null
        };
      });

      setRows(mappedRows);
      setExistingRecords(records);
    } catch (err) {
      setError(err.message || 'Failed to load milk records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.milkman_id, selectedDate, shift]);

  const filteredRows = useMemo(() => {
    const normalized = searchTerm.trim().toLowerCase();
    if (!normalized) return rows;
    return rows.filter(
      (row) =>
        row.customer_name.toLowerCase().includes(normalized) ||
        row.customer_mobile.includes(normalized)
    );
  }, [rows, searchTerm]);

  const handleQuantityChange = (customerId, milkType, value) => {
    setRows((prev) =>
      prev.map((row) =>
        row.customer_id === customerId
          ? {
              ...row,
              [milkType === 'cow' ? 'cow_quantity' : 'buffalo_quantity']: value
            }
          : row
      )
    );
  };

  const persistRowRecord = async (row, milkType, quantity, rate) => {
    const qtyNum = Number(quantity);
    const rateNum = Number(rate);
    if (!qtyNum || qtyNum <= 0 || !rateNum || rateNum <= 0) return;

    const recordId = milkType === 'cow' ? row.cow_record_id : row.buffalo_record_id;

    if (recordId) {
      await recordsApi.updateRecord(user.milkman_id, recordId, {
        quantity_liters: qtyNum,
        rate_per_liter: rateNum,
        milk_type: milkType,
        shift
      });
      return;
    }

    await recordsApi.addRecord(user.milkman_id, {
      customer_id: row.customer_id,
      record_date: selectedDate,
      milk_type: milkType,
      shift,
      quantity_liters: qtyNum,
      rate_per_liter: rateNum
    });
  };

  const handleSaveAll = async () => {
    if (!filteredRows.length) {
      setError('No customers available for selected date and shift');
      return;
    }

    const invalidRateCustomer = filteredRows.find(
      (row) => Number(row.cow_rate) <= 0 || Number(row.buffalo_rate) <= 0
    );
    if (invalidRateCustomer) {
      setError(
        `Invalid rates for ${invalidRateCustomer.customer_name}. Please set customer cow/buffalo rates in Customers section.`
      );
      return;
    }

    try {
      setSaving(true);
      setError('');
      setMessage('');

      for (const row of filteredRows) {
        await persistRowRecord(row, 'cow', row.cow_quantity, row.cow_rate);
        await persistRowRecord(row, 'buffalo', row.buffalo_quantity, row.buffalo_rate);
      }

      setMessage('Milk records saved successfully');
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to save milk records');
    } finally {
      setSaving(false);
    }
  };

  const summary = useMemo(() => {
    const cowLiters = filteredRows.reduce((sum, row) => sum + (Number(row.cow_quantity) || 0), 0);
    const buffaloLiters = filteredRows.reduce(
      (sum, row) => sum + (Number(row.buffalo_quantity) || 0),
      0
    );
    return {
      cowLiters,
      buffaloLiters,
      totalLiters: cowLiters + buffaloLiters
    };
  }, [filteredRows]);

  return (
    <div className="space-y-4">
      {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4">{error}</div>}
      {message && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg p-4">{message}</div>
      )}

      <div className="card">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">Milk Records</h2>
            <p className="text-slate-600 text-sm mt-1">
              Select date and shift, then enter cow/buffalo liters customer-wise.
            </p>
          </div>

          <button type="button" onClick={handleSaveAll} disabled={saving || loading} className="btn-primary">
            {saving ? 'Saving...' : 'Save Records'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-5">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Date</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="input-field"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Shift</label>
            <select value={shift} onChange={(e) => setShift(e.target.value)} className="input-field">
              <option value="morning">Morning</option>
              <option value="evening">Evening</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Search Customer</label>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Name or mobile"
              className="input-field"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card card-elevate bg-gradient-to-br from-blue-50 to-blue-100">
          <p className="text-sm text-slate-600">Cow Milk</p>
          <p className="text-3xl font-extrabold text-blue-700">{summary.cowLiters.toFixed(2)}L</p>
        </div>
        <div className="card card-elevate bg-gradient-to-br from-amber-50 to-amber-100">
          <p className="text-sm text-slate-600">Buffalo Milk</p>
          <p className="text-3xl font-extrabold text-amber-700">{summary.buffaloLiters.toFixed(2)}L</p>
        </div>
        <div className="card card-elevate bg-gradient-to-br from-emerald-50 to-emerald-100">
          <p className="text-sm text-slate-600">Total</p>
          <p className="text-3xl font-extrabold text-emerald-700">{summary.totalLiters.toFixed(2)}L</p>
        </div>
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Customer</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Mobile</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Cow Rate</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Buffalo Rate</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Cow (L)</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Buffalo (L)</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Shift</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan="7" className="px-4 py-8 text-center text-slate-600">
                    Loading customers and records...
                  </td>
                </tr>
              ) : filteredRows.length ? (
                filteredRows.map((row) => (
                  <tr key={row.customer_id}>
                    <td className="px-4 py-3 font-medium text-slate-900">{row.customer_name}</td>
                    <td className="px-4 py-3 text-slate-600">{row.customer_mobile}</td>
                    <td className="px-4 py-3 text-slate-700">₹{Number(row.cow_rate).toFixed(2)}</td>
                    <td className="px-4 py-3 text-slate-700">₹{Number(row.buffalo_rate).toFixed(2)}</td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        value={row.cow_quantity}
                        onChange={(e) =>
                          handleQuantityChange(row.customer_id, 'cow', e.target.value)
                        }
                        placeholder="0"
                        className="input-field"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        value={row.buffalo_quantity}
                        onChange={(e) =>
                          handleQuantityChange(row.customer_id, 'buffalo', e.target.value)
                        }
                        placeholder="0"
                        className="input-field"
                      />
                    </td>
                    <td className="px-4 py-3 text-slate-700 capitalize">{shift}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="px-4 py-8 text-center text-slate-500">
                    No active customers found for selected date/shift.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3 className="text-lg font-bold text-slate-900 mb-2">Existing Records ({selectedDate} - {shift})</h3>
        <p className="text-sm text-slate-600">
          Records already saved for this date and shift: <span className="font-semibold">{existingRecords.length}</span>
        </p>
      </div>
    </div>
  );
}

export default MilkRecordsPage;
