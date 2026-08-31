const DB_NAME = 'gauamrut-offline';
const DB_VERSION = 1;
const QUEUE_STORE = 'delivery_batches';
const SHEET_STORE = 'delivery_sheets';

const openDatabase = () => new Promise((resolve, reject) => {
  if (!('indexedDB' in window)) {
    reject(new Error('Offline storage is not supported by this browser'));
    return;
  }

  const request = window.indexedDB.open(DB_NAME, DB_VERSION);
  request.onupgradeneeded = () => {
    const database = request.result;
    if (!database.objectStoreNames.contains(QUEUE_STORE)) {
      database.createObjectStore(QUEUE_STORE, { keyPath: 'id' });
    }
    if (!database.objectStoreNames.contains(SHEET_STORE)) {
      database.createObjectStore(SHEET_STORE, { keyPath: 'id' });
    }
  };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

const requestResult = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

const withStore = async (storeName, mode, operation) => {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(storeName, mode);
    return await operation(transaction.objectStore(storeName));
  } finally {
    database.close();
  }
};

export const getDeliveryKey = (milkmanId, date, shift) => `${milkmanId}:${date}:${shift}`;

export const queueDeliveryBatch = (milkmanId, payload) => withStore(
  QUEUE_STORE,
  'readwrite',
  (store) => requestResult(store.put({
    id: getDeliveryKey(milkmanId, payload.record_date, payload.shift),
    milkman_id: milkmanId,
    payload,
    queued_at: new Date().toISOString()
  }))
);

export const getPendingDeliveryBatch = (milkmanId, date, shift) => withStore(
  QUEUE_STORE,
  'readonly',
  (store) => requestResult(store.get(getDeliveryKey(milkmanId, date, shift)))
);

export const getPendingDeliveryCount = async (milkmanId) => {
  const batches = await withStore(QUEUE_STORE, 'readonly', (store) => requestResult(store.getAll()));
  return batches.filter((batch) => Number(batch.milkman_id) === Number(milkmanId)).length;
};

export const flushPendingDeliveries = async (milkmanId, saveBatch) => {
  const batches = await withStore(QUEUE_STORE, 'readonly', (store) => requestResult(store.getAll()));
  const pending = batches
    .filter((batch) => Number(batch.milkman_id) === Number(milkmanId))
    .sort((a, b) => a.queued_at.localeCompare(b.queued_at));
  let synced = 0;

  for (const batch of pending) {
    try {
      if (!batch.payload.idempotency_key) {
        batch.payload.idempotency_key = crypto.randomUUID();
        await withStore(QUEUE_STORE, 'readwrite', (store) => requestResult(store.put(batch)));
      }
      await saveBatch(batch.milkman_id, batch.payload);
      await withStore(QUEUE_STORE, 'readwrite', (store) => requestResult(store.delete(batch.id)));
      synced += 1;
    } catch (error) {
      return { synced, failed: pending.length - synced, error };
    }
  }

  return { synced, failed: 0, error: null };
};

export const cacheDeliverySheet = (milkmanId, date, shift, data) => withStore(
  SHEET_STORE,
  'readwrite',
  (store) => requestResult(store.put({
    id: getDeliveryKey(milkmanId, date, shift),
    ...data,
    cached_at: new Date().toISOString()
  }))
);

export const getCachedDeliverySheet = (milkmanId, date, shift) => withStore(
  SHEET_STORE,
  'readonly',
  (store) => requestResult(store.get(getDeliveryKey(milkmanId, date, shift)))
);
