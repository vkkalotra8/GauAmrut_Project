import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Settings2, Zap, RotateCcw, Copy, X, Minus, Plus, Wifi, WifiOff, CloudUpload,
  GripVertical, ArrowUp, ArrowDown, Save
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { milkmanApi, recordsApi } from '../../services/api';
import {
  cacheDeliverySheet,
  flushPendingDeliveries,
  getCachedDeliverySheet,
  getPendingDeliveryBatch,
  getPendingDeliveryCount,
  queueDeliveryBatch
} from '../../services/offlineDeliveryQueue';

const getTodayDate = () => new Date().toISOString().split('T')[0];

const isCustomerActiveOnDate = (customer, selectedDate) => {
  const startOk = !customer.start_date || customer.start_date.split('T')[0] <= selectedDate;
  const endOk = !customer.end_date || customer.end_date.split('T')[0] >= selectedDate;
  return startOk && endOk;
};

const mergePendingRecords = (records, pendingBatch) => {
  if (!pendingBatch?.payload?.records) return records;
  const recordMap = new Map(records.map((record) => [
    `${record.customer_id}:${record.milk_type}`,
    record
  ]));

  pendingBatch.payload.records.forEach((record) => {
    const key = `${record.customer_id}:${record.milk_type}`;
    if (Number(record.quantity_liters) > 0) {
      recordMap.set(key, { ...record, pending_sync: true });
    } else {
      recordMap.delete(key);
    }
  });
  return Array.from(recordMap.values());
};

function MilkRecordsPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [selectedDate, setSelectedDate] = useState(getTodayDate());
  const [shift, setShift] = useState('morning');
  const [searchTerm, setSearchTerm] = useState('');
  const [rows, setRows] = useState([]);
  const [existingRecords, setExistingRecords] = useState([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [routeMode, setRouteMode] = useState(false);
  const [draggedCustomerId, setDraggedCustomerId] = useState(null);
  const [savingRoute, setSavingRoute] = useState(false);
  /** Customer missing cow/buffalo rates (save blocked until fixed). */
  const [rateIssue, setRateIssue] = useState(null);

  const applySheetData = (customers, records) => {
    const activeCustomers = customers.filter((customer) =>
      isCustomerActiveOnDate(customer, selectedDate)
    );
    const recordMap = new Map();
    records.forEach((record) => {
      recordMap.set(`${record.customer_id}:${record.milk_type}`, record);
    });

    setRows(activeCustomers.map((customer) => {
      const cowRecord = recordMap.get(`${customer.id}:cow`);
      const buffaloRecord = recordMap.get(`${customer.id}:buffalo`);
      return {
        customer_id: customer.id,
        customer_name: customer.full_name,
        customer_mobile: customer.mobile_number,
        cow_rate: Number(customer.cow_rate || 0),
        buffalo_rate: Number(customer.buffalo_rate || 0),
        default_cow_quantity: Number(customer[`default_${shift}_cow_qty`] || 0),
        default_buffalo_quantity: Number(customer[`default_${shift}_buffalo_qty`] || 0),
        vacation: (customer.delivery_adjustments || []).some((item) => item.adjustment_type === 'vacation'),
        extra_cow_quantity: (customer.delivery_adjustments || []).filter((item) => item.adjustment_type === 'extra').reduce((sum, item) => sum + Number(item.cow_quantity || 0), 0),
        extra_buffalo_quantity: (customer.delivery_adjustments || []).filter((item) => item.adjustment_type === 'extra').reduce((sum, item) => sum + Number(item.buffalo_quantity || 0), 0),
        cow_quantity: cowRecord ? String(cowRecord.quantity_liters) : '',
        buffalo_quantity: buffaloRecord ? String(buffaloRecord.quantity_liters) : '',
        cow_fat_percentage: cowRecord?.fat_percentage ?? '',
        cow_snf: cowRecord?.snf ?? '',
        buffalo_fat_percentage: buffaloRecord?.fat_percentage ?? '',
        buffalo_snf: buffaloRecord?.snf ?? '',
        cow_record_id: cowRecord?.id || null,
        buffalo_record_id: buffaloRecord?.id || null
      };
    }));
    setExistingRecords(records);
  };

  const loadData = async () => {
    if (!user?.milkman_id) return;

    try {
      setLoading(true);
      setError('');
      setMessage('');
      setRateIssue(null);

      const [customerRes, recordRes] = await Promise.all([
        milkmanApi.getCustomers(user.milkman_id, { status: 'active', shift, date: selectedDate }),
        recordsApi.getByDate(user.milkman_id, { date: selectedDate, shift })
      ]);

      const customers = customerRes.data?.customers || [];
      const records = recordRes.data?.records || [];
      applySheetData(customers, records);
      await cacheDeliverySheet(user.milkman_id, selectedDate, shift, { customers, records })
        .catch(() => undefined);
    } catch (err) {
      try {
        const cached = await getCachedDeliverySheet(user.milkman_id, selectedDate, shift);
        if (!cached) throw err;
        const pending = await getPendingDeliveryBatch(user.milkman_id, selectedDate, shift);
        applySheetData(cached.customers || [], mergePendingRecords(cached.records || [], pending));
        setMessage('Offline sheet loaded. New changes will sync when your connection returns.');
      } catch (_cacheError) {
        setError(err.message || 'Failed to load milk records');
      }
    } finally {
      setLoading(false);
    }
  };

  const refreshPendingCount = async () => {
    if (!user?.milkman_id) return;
    const count = await getPendingDeliveryCount(user.milkman_id).catch(() => 0);
    setPendingCount(count);
  };

  const syncPendingDeliveries = async (showWhenEmpty = false) => {
    if (!user?.milkman_id || !navigator.onLine || syncing) return;
    try {
      setSyncing(true);
      const result = await flushPendingDeliveries(user.milkman_id, recordsApi.saveBatch);
      await refreshPendingCount();
      if (result.synced > 0) {
        await loadData();
        setMessage(`${result.synced} offline delivery batch${result.synced === 1 ? '' : 'es'} synced successfully.`);
      } else if (result.failed > 0) {
        setError(result.error?.message || 'Offline deliveries could not be synced yet.');
      } else if (showWhenEmpty) {
        setMessage('All offline deliveries are already synced.');
      }
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.milkman_id, selectedDate, shift]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      syncPendingDeliveries();
    };
    const handleOffline = () => setIsOnline(false);

    setIsOnline(navigator.onLine);
    refreshPendingCount();
    if (navigator.onLine) syncPendingDeliveries();
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [user?.milkman_id, selectedDate, shift]);

  useEffect(() => {
    setRateIssue(null);
  }, [searchTerm]);

  useEffect(() => {
    if (!error) return undefined;
    const timer = window.setTimeout(() => setError(''), 6000);
    return () => window.clearTimeout(timer);
  }, [error]);

  useEffect(() => {
    if (!message) return undefined;
    const timer = window.setTimeout(() => setMessage(''), 6000);
    return () => window.clearTimeout(timer);
  }, [message]);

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

  const adjustQuantity = (customerId, milkType, delta) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.customer_id !== customerId) return row;
        if (row.vacation) return row;
        const field = milkType === 'cow' ? 'cow_quantity' : 'buffalo_quantity';
        const current = Number(row[field]) || 0;
        const next = Math.max(0, parseFloat((current + delta).toFixed(2)));
        return {
          ...row,
          [field]: next === 0 ? '' : String(next)
        };
      })
    );
  };

  // Fast Bulk Actions
  const handleBulkFill = (milkType, qty = 1) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.vacation) return row;
        const rate = milkType === 'cow' ? row.cow_rate : row.buffalo_rate;
        if (rate <= 0) return row;
        return {
          ...row,
          [milkType === 'cow' ? 'cow_quantity' : 'buffalo_quantity']: String(qty)
        };
      })
    );
    setMessage(`Filled ${qty}L ${milkType === 'cow' ? 'Cow' : 'Buffalo'} milk for all customers with configured rates.`);
  };

  const handleDeliverDefaults = () => {
    let configuredCustomers = 0;
    const nextRows = rows.map((row) => {
      const cowTotal = row.vacation ? 0 : row.default_cow_quantity + row.extra_cow_quantity;
      const buffaloTotal = row.vacation ? 0 : row.default_buffalo_quantity + row.extra_buffalo_quantity;
      const cowQuantity = cowTotal > 0 && row.cow_rate > 0 ? String(cowTotal) : '';
      const buffaloQuantity = buffaloTotal > 0 && row.buffalo_rate > 0 ? String(buffaloTotal) : '';
      if (cowQuantity || buffaloQuantity) configuredCustomers += 1;
      return { ...row, cow_quantity: cowQuantity, buffalo_quantity: buffaloQuantity };
    });
    setRows(nextRows);
    setMessage(configuredCustomers
      ? `Applied ${shift} defaults for ${configuredCustomers} customers. Review exceptions, then save.`
      : `No ${shift} default quantities are configured. Add them from Customers.`);
  };

  const markAbsent = (customerId) => {
    setRows((prev) => prev.map((row) => row.customer_id === customerId
      ? { ...row, cow_quantity: '', buffalo_quantity: '' } : row));
  };

  const resetCustomerDefaults = (customerId) => {
    setRows((prev) => prev.map((row) => row.customer_id === customerId
      ? {
          ...row,
          cow_quantity: !row.vacation && row.default_cow_quantity + row.extra_cow_quantity > 0 ? String(row.default_cow_quantity + row.extra_cow_quantity) : '',
          buffalo_quantity: !row.vacation && row.default_buffalo_quantity + row.extra_buffalo_quantity > 0
            ? String(row.default_buffalo_quantity + row.extra_buffalo_quantity) : ''
        }
      : row));
  };

  const moveRouteCustomer = (customerId, targetIndex) => {
    setRows((currentRows) => {
      const sourceIndex = currentRows.findIndex((row) => row.customer_id === customerId);
      if (sourceIndex < 0 || targetIndex < 0 || targetIndex >= currentRows.length) return currentRows;
      const reordered = [...currentRows];
      const [moved] = reordered.splice(sourceIndex, 1);
      reordered.splice(targetIndex, 0, moved);
      return reordered;
    });
  };

  const handleRouteDrop = (targetCustomerId) => {
    if (!draggedCustomerId || draggedCustomerId === targetCustomerId) return;
    const targetIndex = rows.findIndex((row) => row.customer_id === targetCustomerId);
    moveRouteCustomer(draggedCustomerId, targetIndex);
    setDraggedCustomerId(null);
  };

  const startRouteMode = () => {
    setSearchTerm('');
    setRouteMode(true);
  };

  const cancelRouteMode = async () => {
    setRouteMode(false);
    setDraggedCustomerId(null);
    await loadData();
  };

  const saveRouteOrder = async () => {
    try {
      setSavingRoute(true);
      setError('');
      await milkmanApi.saveCustomerRouteOrder(user.milkman_id, {
        shift,
        customer_ids: rows.map((row) => row.customer_id)
      });
      setRouteMode(false);
      await loadData();
      setMessage(t('records.routeSaved', { shift: t(`records.${shift}`) }));
    } catch (err) {
      setError(err.message || t('records.routeFailed'));
    } finally {
      setSavingRoute(false);
    }
  };

  const handleCopyYesterday = async () => {
    if (!user?.milkman_id) return;
    try {
      setLoading(true);
      const yesterday = new Date(new Date(selectedDate).getTime() - 24 * 60 * 60 * 1000)
        .toISOString()
        .split('T')[0];

      const res = await recordsApi.getByDate(user.milkman_id, { date: yesterday, shift });
      const prevRecords = res.data?.records || [];

      if (!prevRecords.length) {
        setError(`No records found for yesterday (${yesterday}, ${shift} shift) to copy.`);
        return;
      }

      const prevMap = new Map();
      prevRecords.forEach((r) => {
        prevMap.set(`${r.customer_id}:${r.milk_type}`, r.quantity_liters);
      });

      setRows((prev) =>
        prev.map((row) => {
          const cowQty = prevMap.get(`${row.customer_id}:cow`);
          const bufQty = prevMap.get(`${row.customer_id}:buffalo`);
          return {
            ...row,
            cow_quantity: cowQty !== undefined ? String(cowQty) : row.cow_quantity,
            buffalo_quantity: bufQty !== undefined ? String(bufQty) : row.buffalo_quantity
          };
        })
      );

      setMessage(`Copied delivery records from yesterday (${yesterday}, ${shift} shift).`);
    } catch (err) {
      setError(err.message || 'Failed to copy yesterday records');
    } finally {
      setLoading(false);
    }
  };

  const handleClearAll = () => {
    setRows((prev) =>
      prev.map((row) => ({
        ...row,
        cow_quantity: '',
        buffalo_quantity: ''
      }))
    );
    setMessage('Cleared all quantities for the current shift.');
  };

  // Fast Atomic Batch Save
  const handleSaveAll = async () => {
    if (!filteredRows.length) {
      setError('No customers available for selected date and shift');
      return;
    }

    const recordsPayload = [];
    for (const row of rows) {
      const cowQty = Number(row.cow_quantity);
      const bufQty = Number(row.buffalo_quantity);

      if (cowQty > 0) {
        if (Number(row.cow_rate) <= 0) {
          setRateIssue({
            customerId: row.customer_id,
            customerName: row.customer_name,
            missingCow: true,
            missingBuffalo: false
          });
          setError(`Cow milk rate is not set for "${row.customer_name}". Please set rate first.`);
          return;
        }
        recordsPayload.push({
          customer_id: row.customer_id,
          milk_type: 'cow',
          quantity_liters: cowQty,
          fat_percentage: row.cow_fat_percentage,
          snf: row.cow_snf,
          rate_per_liter: row.cow_rate
        });
      } else if (row.cow_record_id) {
        recordsPayload.push({
          customer_id: row.customer_id,
          milk_type: 'cow',
          quantity_liters: 0
        });
      }

      if (bufQty > 0) {
        if (Number(row.buffalo_rate) <= 0) {
          setRateIssue({
            customerId: row.customer_id,
            customerName: row.customer_name,
            missingCow: false,
            missingBuffalo: true
          });
          setError(`Buffalo milk rate is not set for "${row.customer_name}". Please set rate first.`);
          return;
        }
        recordsPayload.push({
          customer_id: row.customer_id,
          milk_type: 'buffalo',
          quantity_liters: bufQty,
          fat_percentage: row.buffalo_fat_percentage,
          snf: row.buffalo_snf,
          rate_per_liter: row.buffalo_rate
        });
      } else if (row.buffalo_record_id) {
        recordsPayload.push({
          customer_id: row.customer_id,
          milk_type: 'buffalo',
          quantity_liters: 0
        });
      }
    }

    const batchPayload = {
      record_date: selectedDate,
      shift,
      records: recordsPayload,
      idempotency_key: crypto.randomUUID()
    };

    const saveForSync = async () => {
      await queueDeliveryBatch(user.milkman_id, batchPayload);
      await refreshPendingCount();
      setMessage('Delivery records saved offline. They will sync automatically when you are online.');
    };

    try {
      setSaving(true);
      setError('');
      setMessage('');
      setRateIssue(null);

      if (!navigator.onLine) {
        await saveForSync();
        return;
      }

      const res = await recordsApi.saveBatch(user.milkman_id, batchPayload);

      setMessage(res.data?.message || 'Milk records saved successfully');
      await loadData();
    } catch (err) {
      if (err.isNetworkError) {
        try {
          setIsOnline(false);
          await saveForSync();
        } catch (queueError) {
          setError(queueError.message || 'Could not save records offline');
        }
      } else {
        setError(err.message || 'Failed to save milk records');
      }
    } finally {
      setSaving(false);
    }
  };

  const rateIssueMessage = useMemo(() => {
    if (!rateIssue) return '';
    const { customerName, missingCow, missingBuffalo } = rateIssue;
    if (missingCow && missingBuffalo) {
      return `You have not set the cow and buffalo rates for "${customerName}".`;
    }
    if (missingCow) {
      return `You have not set the cow milk rate for "${customerName}".`;
    }
    return `You have not set the buffalo milk rate for "${customerName}".`;
  }, [rateIssue]);

  const goSetCustomerRates = () => {
    if (!rateIssue?.customerId) return;
    navigate(`/dashboard/customers?editCustomerId=${rateIssue.customerId}`);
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
      {rateIssue && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-sm sm:text-base font-medium pr-2">{rateIssueMessage}</p>
          <button
            type="button"
            onClick={goSetCustomerRates}
            className="btn-primary shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm whitespace-nowrap"
          >
            <Settings2 size={16} aria-hidden />
            {t('records.setRates')}
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="flex items-start justify-between gap-3 bg-red-50 border border-red-200 text-red-700 rounded-lg p-4">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} aria-label={t('records.dismissError')}
            className="shrink-0 rounded-lg p-1 text-red-600 hover:bg-red-100 hover:text-red-800 transition-colors">
            <X size={18} aria-hidden />
          </button>
        </div>
      )}
      {message && (
        <div role="status" className="flex items-start justify-between gap-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg p-4">
          <span>{message}</span>
          <button type="button" onClick={() => setMessage('')} aria-label={t('records.dismissMessage')}
            className="shrink-0 rounded-lg p-1 text-emerald-600 hover:bg-emerald-100 hover:text-emerald-800 transition-colors">
            <X size={18} aria-hidden />
          </button>
        </div>
      )}

      <div className="card">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">{t('records.title')}</h2>
            <p className="text-slate-600 text-sm mt-1">
              {t('records.subtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold ${
              isOnline
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}>
              {isOnline ? <Wifi size={17} aria-hidden /> : <WifiOff size={17} aria-hidden />}
              {isOnline ? t('common.online') : t('common.offline')}
              {pendingCount > 0 && <span>· {pendingCount} {t('common.pending')}</span>}
            </div>
            {pendingCount > 0 && isOnline && (
              <button type="button" onClick={() => syncPendingDeliveries(true)} disabled={syncing}
                className="btn-secondary" title={t('records.syncTitle')}>
                <CloudUpload size={17} aria-hidden />
                {syncing ? t('records.syncing') : t('records.syncNow')}
              </button>
            )}
            {routeMode ? (
              <>
                <button type="button" onClick={cancelRouteMode} disabled={savingRoute} className="btn-secondary">
                  <X size={17} aria-hidden /> {t('records.cancel')}
                </button>
                <button type="button" onClick={saveRouteOrder} disabled={savingRoute || loading} className="btn-primary">
                  <Save size={17} aria-hidden /> {savingRoute ? t('records.savingRoute') : t('records.saveRoute')}
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={startRouteMode} disabled={loading || !rows.length} className="btn-secondary">
                  <GripVertical size={17} aria-hidden /> {t('records.arrangeRoute')}
                </button>
                <button type="button" onClick={handleSaveAll} disabled={saving || loading} className="btn-primary">
                  {saving ? t('common.saving') : isOnline ? t('records.saveRecords') : t('records.saveOffline')}
                </button>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-5">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">{t('records.date')}</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="input-field"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">{t('records.shift')}</label>
            <select value={shift} onChange={(e) => setShift(e.target.value)} className="input-field">
              <option value="morning">{t('records.morning')}</option>
              <option value="evening">{t('records.evening')}</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">{t('records.searchCustomer')}</label>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              disabled={routeMode}
              placeholder={t('records.searchPlaceholder')}
              className="input-field"
            />
          </div>
        </div>

        {/* Quick Bulk Actions */}
        <div className="flex flex-wrap items-center gap-2 mt-4 pt-4 border-t border-slate-100 text-xs">
          <span className="font-semibold text-slate-500 mr-1">{t('records.quickActions')}</span>
          <button
            type="button"
            onClick={handleDeliverDefaults}
            className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-medium rounded-lg border border-emerald-200 transition-colors inline-flex items-center gap-1.5"
          >
            <Zap size={13} />
            {t('records.deliverDefaults')}
          </button>
          <button
            type="button"
            onClick={() => handleBulkFill('cow', 1)}
            className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-medium rounded-lg border border-blue-200 transition-colors inline-flex items-center gap-1.5"
          >
            <Zap size={13} />
            {t('records.fillCow')}
          </button>
          <button
            type="button"
            onClick={() => handleBulkFill('buffalo', 1)}
            className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 font-medium rounded-lg border border-amber-200 transition-colors inline-flex items-center gap-1.5"
          >
            <Zap size={13} />
            {t('records.fillBuffalo')}
          </button>
          <button
            type="button"
            onClick={handleCopyYesterday}
            className="px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 font-medium rounded-lg border border-purple-200 transition-colors inline-flex items-center gap-1.5"
          >
            <Copy size={13} />
            {t('records.copyYesterday')}
          </button>
          <button
            type="button"
            onClick={handleClearAll}
            className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-600 font-medium rounded-lg border border-slate-200 transition-colors inline-flex items-center gap-1.5 ml-auto"
          >
            <RotateCcw size={13} />
            {t('records.clearAll')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card card-elevate bg-gradient-to-br from-blue-50 to-blue-100">
          <p className="text-sm text-slate-600">{t('records.cowMilk')}</p>
          <p className="text-3xl font-extrabold text-blue-700">{summary.cowLiters.toFixed(2)}L</p>
        </div>
        <div className="card card-elevate bg-gradient-to-br from-amber-50 to-amber-100">
          <p className="text-sm text-slate-600">{t('records.buffaloMilk')}</p>
          <p className="text-3xl font-extrabold text-amber-700">{summary.buffaloLiters.toFixed(2)}L</p>
        </div>
        <div className="card card-elevate bg-gradient-to-br from-emerald-50 to-emerald-100">
          <p className="text-sm text-slate-600">{t('common.total')}</p>
          <p className="text-3xl font-extrabold text-emerald-700">{summary.totalLiters.toFixed(2)}L</p>
        </div>
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">{t('records.route')}</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">{t('common.customers')}</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">{t('common.mobile')}</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">{t('records.cowRate')}</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">{t('records.buffaloRate')}</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">{t('records.cowLiters')}</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">{t('records.buffaloLiters')}</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Milk Quality</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">{t('records.quickException')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan="9" className="px-4 py-8 text-center text-slate-600">
                    {t('records.loadingRows')}
                  </td>
                </tr>
              ) : filteredRows.length ? (
                filteredRows.map((row, index) => (
                  <tr key={row.customer_id} draggable={routeMode}
                    onDragStart={() => setDraggedCustomerId(row.customer_id)}
                    onDragEnd={() => setDraggedCustomerId(null)}
                    onDragOver={(event) => routeMode && event.preventDefault()}
                    onDrop={() => handleRouteDrop(row.customer_id)}
                    className={draggedCustomerId === row.customer_id ? 'opacity-50' : ''}>
                    <td className="px-4 py-3">
                      <div className="flex min-w-[104px] items-center gap-1">
                        {routeMode && <GripVertical size={17} className="cursor-grab text-slate-400" aria-hidden />}
                        <span className="w-6 text-center text-sm font-semibold text-slate-600">{index + 1}</span>
                        {routeMode && (
                          <>
                            <button type="button" onClick={() => moveRouteCustomer(row.customer_id, index - 1)}
                              disabled={index === 0} title={t('records.moveEarlier')} aria-label={t('records.moveEarlier')}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-35">
                              <ArrowUp size={14} aria-hidden />
                            </button>
                            <button type="button" onClick={() => moveRouteCustomer(row.customer_id, index + 1)}
                              disabled={index === filteredRows.length - 1} title={t('records.moveLater')} aria-label={t('records.moveLater')}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-35">
                              <ArrowDown size={14} aria-hidden />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      <div>{row.customer_name}</div>
                      {row.vacation && <span className="mt-1 inline-block rounded bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">Vacation</span>}
                      {!row.vacation && (row.extra_cow_quantity > 0 || row.extra_buffalo_quantity > 0) && (
                        <span className="mt-1 inline-block rounded bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700">
                          Extra {row.extra_cow_quantity > 0 ? `Cow +${row.extra_cow_quantity}L` : ''}{row.extra_cow_quantity > 0 && row.extra_buffalo_quantity > 0 ? ', ' : ''}{row.extra_buffalo_quantity > 0 ? `Buffalo +${row.extra_buffalo_quantity}L` : ''}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{row.customer_mobile}</td>
                    <td className="px-4 py-3 text-slate-700">₹{Number(row.cow_rate).toFixed(2)}</td>
                    <td className="px-4 py-3 text-slate-700">₹{Number(row.buffalo_rate).toFixed(2)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="0"
                          step="0.25"
                          value={row.cow_quantity}
                          disabled={row.vacation}
                          onChange={(e) =>
                            handleQuantityChange(row.customer_id, 'cow', e.target.value)
                          }
                          placeholder="0"
                          className="input-field w-24"
                        />
                        <button
                          type="button"
                          onClick={() => adjustQuantity(row.customer_id, 'cow', -0.25)}
                          disabled={row.vacation}
                          title={t('records.decreaseCow')}
                          aria-label={t('records.decreaseCow')}
                          className="inline-flex h-12 w-12 items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg border border-slate-300 disabled:opacity-50"
                        >
                          <Minus size={15} aria-hidden />
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustQuantity(row.customer_id, 'cow', 0.25)}
                          disabled={row.vacation}
                          title={t('records.increaseCow')}
                          aria-label={t('records.increaseCow')}
                          className="inline-flex h-12 w-12 items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg border border-slate-300 disabled:opacity-50"
                        >
                          <Plus size={15} aria-hidden />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="0"
                          step="0.25"
                          value={row.buffalo_quantity}
                          disabled={row.vacation}
                          onChange={(e) =>
                            handleQuantityChange(row.customer_id, 'buffalo', e.target.value)
                          }
                          placeholder="0"
                          className="input-field w-24"
                        />
                        <button
                          type="button"
                          onClick={() => adjustQuantity(row.customer_id, 'buffalo', -0.25)}
                          disabled={row.vacation}
                          title={t('records.decreaseBuffalo')}
                          aria-label={t('records.decreaseBuffalo')}
                          className="inline-flex h-12 w-12 items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg border border-slate-300 disabled:opacity-50"
                        >
                          <Minus size={15} aria-hidden />
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustQuantity(row.customer_id, 'buffalo', 0.25)}
                          disabled={row.vacation}
                          title={t('records.increaseBuffalo')}
                          aria-label={t('records.increaseBuffalo')}
                          className="inline-flex h-12 w-12 items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg border border-slate-300 disabled:opacity-50"
                        >
                          <Plus size={15} aria-hidden />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="grid min-w-[176px] grid-cols-2 gap-2">
                        {['cow', 'buffalo'].map((milkType) => (
                          <div key={milkType} className="space-y-1">
                            <span className="block text-xs font-semibold capitalize text-slate-600">{milkType}</span>
                            <input type="number" min="0" max="20" step="0.1" placeholder="FAT %"
                              value={row[`${milkType}_fat_percentage`]}
                              onChange={(e) => setRows((current) => current.map((item) => item.customer_id === row.customer_id
                                ? { ...item, [`${milkType}_fat_percentage`]: e.target.value } : item))}
                              className="input-field h-9 w-20 px-2 text-xs" />
                            <input type="number" min="0" max="15" step="0.1" placeholder="SNF"
                              value={row[`${milkType}_snf`]}
                              onChange={(e) => setRows((current) => current.map((item) => item.customer_id === row.customer_id
                                ? { ...item, [`${milkType}_snf`]: e.target.value } : item))}
                              className="input-field h-9 w-20 px-2 text-xs" />
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => markAbsent(row.customer_id)}
                          className="min-h-12 px-3 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg">
                          {t('common.absent')}
                        </button>
                        <button type="button" onClick={() => resetCustomerDefaults(row.customer_id)}
                          className="min-h-12 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg">
                          {t('common.reset')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="9" className="px-4 py-8 text-center text-slate-500">
                    {t('records.noCustomers')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3 className="text-lg font-bold text-slate-900 mb-2">{t('records.existingRecords')} ({selectedDate} - {t(`records.${shift}`)})</h3>
        <p className="text-sm text-slate-600">
          {t('records.savedCount', { count: existingRecords.length })}
        </p>
      </div>
      {!routeMode && (
        <button type="button" onClick={handleSaveAll} disabled={saving || loading} className="fixed bottom-20 right-4 z-10 inline-flex min-h-14 items-center gap-2 rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white shadow-xl disabled:opacity-50 lg:hidden">
          <Save size={19} aria-hidden /> {saving ? t('common.saving') : isOnline ? t('records.saveRecords') : t('records.saveOffline')}
        </button>
      )}
    </div>
  );
}

export default MilkRecordsPage;
