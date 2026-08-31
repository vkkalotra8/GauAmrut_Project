import axios from 'axios';
import store from '../redux/store';
import { logout } from '../redux/slices/authSlice';
import { getAuthToken } from '../utils/authStorage';

const resolveApiUrl = () => {
  const configuredUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

  if (typeof window === 'undefined') {
    return configuredUrl;
  }

  const browserHost = window.location.hostname;
  const isLanAccess = browserHost && browserHost !== 'localhost' && browserHost !== '127.0.0.1';

  if (!isLanAccess) {
    return configuredUrl;
  }

  try {
    const parsedUrl = new URL(configuredUrl);
    if (parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1') {
      parsedUrl.hostname = browserHost;
      return parsedUrl.toString();
    }
  } catch (_error) {
    return configuredUrl;
  }

  return configuredUrl;
};

const API_URL = resolveApiUrl();

const apiClient = axios.create({
  baseURL: API_URL,
  timeout: parseInt(import.meta.env.VITE_API_TIMEOUT || 30000),
  headers: {
    'Content-Type': 'application/json'
  }
});

apiClient.interceptors.request.use(
  (config) => {
    const token = getAuthToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (error.response?.status === 401) {
      store.dispatch(logout());
      window.location.href = '/auth/login';
    }

    const errorMessage = error.response?.data?.message || error.message || 'An error occurred';
    return Promise.reject({
      status: error.response?.status || 500,
      message: errorMessage,
      data: error.response?.data,
      isNetworkError: !error.response
    });
  }
);

export const authApi = {
  login: (credentials) => apiClient.post('/auth/login', credentials),
  registerMilkman: (data) => apiClient.post('/auth/register/milkman', data),
  registerCustomer: (data) => apiClient.post('/auth/register/customer', data),
  verify: () => apiClient.get('/auth/verify'),
  logout: () => apiClient.post('/auth/logout')
};

export const milkmanApi = {
  getProfile: (milkmanId) => apiClient.get(`/milkmen/${milkmanId}`),
  updateProfile: (milkmanId, data) => apiClient.put(`/milkmen/${milkmanId}`, data),
  regenerateCode: (milkmanId) => apiClient.post(`/milkmen/${milkmanId}/regenerate-code`),
  getDashboard: (milkmanId) => apiClient.get(`/milkmen/${milkmanId}/dashboard`),
  getCustomers: (milkmanId, params = {}) => apiClient.get(`/milkmen/${milkmanId}/customers`, { params }),
  saveCustomerRouteOrder: (milkmanId, data) => apiClient.put(`/milkmen/${milkmanId}/customers/route-order`, data),
  addCustomer: (milkmanId, data) => apiClient.post(`/milkmen/${milkmanId}/customers`, data),
  updateCustomer: (milkmanId, customerId, data) => apiClient.put(`/milkmen/${milkmanId}/customers/${customerId}`, data),
  deactivateCustomer: (milkmanId, customerId) => apiClient.delete(`/milkmen/${milkmanId}/customers/${customerId}`),
  reactivateCustomer: (milkmanId, customerId) => apiClient.patch(`/milkmen/${milkmanId}/customers/${customerId}/reactivate`),
  removeCustomerPermanently: (milkmanId, customerId) => apiClient.delete(`/milkmen/${milkmanId}/customers/${customerId}/permanent`),
  getDisputes: (milkmanId, params = {}) => apiClient.get(`/milkmen/${milkmanId}/disputes`, { params }),
  updateDispute: (milkmanId, disputeId, data) => apiClient.patch(`/milkmen/${milkmanId}/disputes/${disputeId}`, data)
};

export const recordsApi = {
  addRecord: (milkmanId, data) => apiClient.post(`/records/milkmen/${milkmanId}`, data),
  saveBatch: (milkmanId, data) => apiClient.post(`/records/milkmen/${milkmanId}/batch`, data),
  getTodayRecords: (milkmanId, params = {}) => apiClient.get(`/records/milkmen/${milkmanId}/today`, { params }),
  getByDate: (milkmanId, params = {}) => apiClient.get(`/records/milkmen/${milkmanId}/by-date`, { params }),
  getCustomerRecords: (milkmanId, customerId, params = {}) => apiClient.get(`/records/milkmen/${milkmanId}/customers/${customerId}`, { params }),
  getMonthlySummary: (milkmanId, customerId, params = {}) => apiClient.get(`/records/milkmen/${milkmanId}/customers/${customerId}/monthly`, { params }),
  updateRecord: (milkmanId, recordId, data) => apiClient.put(`/records/milkmen/${milkmanId}/records/${recordId}`, data),
  deleteRecord: (milkmanId, recordId) => apiClient.delete(`/records/milkmen/${milkmanId}/records/${recordId}`)
};

export const paymentsApi = {
  getPayments: (milkmanId, params = {}) => apiClient.get(`/payments/milkmen/${milkmanId}`, { params }),
  getCustomerPayments: (milkmanId, customerId, params = {}) => apiClient.get(`/payments/milkmen/${milkmanId}/customers/${customerId}`, { params }),
  recordPayment: (milkmanId, data) => apiClient.post(`/payments/milkmen/${milkmanId}`, data),
  updatePayment: (milkmanId, paymentId, data) => apiClient.put(`/payments/milkmen/${milkmanId}/${paymentId}`, data),
  deletePayment: (milkmanId, paymentId) => apiClient.delete(`/payments/milkmen/${milkmanId}/${paymentId}`),
  getPaymentRequests: (milkmanId, params = {}) => apiClient.get(`/payments/milkmen/${milkmanId}/requests`, { params }),
  reviewPaymentRequest: (milkmanId, requestId, data) =>
    apiClient.patch(`/payments/milkmen/${milkmanId}/requests/${requestId}`, data),
  getSummary: (milkmanId, params = {}) => apiClient.get(`/payments/milkmen/${milkmanId}/summary`, { params }),
  getOutstanding: (milkmanId, params = {}) => apiClient.get(`/payments/milkmen/${milkmanId}/outstanding`, { params })
};

export const productsApi = {
  getProducts: (milkmanId, params = {}) => apiClient.get(`/products/milkmen/${milkmanId}`, { params }),
  getProduct: (milkmanId, productId) => apiClient.get(`/products/milkmen/${milkmanId}/${productId}`),
  addProduct: (milkmanId, data) => apiClient.post(`/products/milkmen/${milkmanId}`, data),
  updateProduct: (milkmanId, productId, data) => apiClient.put(`/products/milkmen/${milkmanId}/${productId}`, data),
  deleteProduct: (milkmanId, productId) => apiClient.delete(`/products/milkmen/${milkmanId}/${productId}`),
  getOrders: (milkmanId, params = {}) => apiClient.get(`/products/milkmen/${milkmanId}/orders`, { params }),
  getCustomerOrders: (milkmanId, customerId, params = {}) => apiClient.get(`/products/milkmen/${milkmanId}/customers/${customerId}/orders`, { params }),
  createOrder: (milkmanId, customerId, data) => apiClient.post(`/products/milkmen/${milkmanId}/customers/${customerId}/orders`, data),
  updateOrder: (milkmanId, orderId, data) => apiClient.put(`/products/milkmen/${milkmanId}/orders/${orderId}`, data),
  getSalesSummary: (milkmanId, params = {}) => apiClient.get(`/products/milkmen/${milkmanId}/sales-summary`, { params })
};

export const reportsApi = {
  getMonthlySummary: (milkmanId, params = {}) => apiClient.get(`/reports/milkmen/${milkmanId}/summary`, { params }),
  getCustomerReport: (milkmanId, customerId, params = {}) => apiClient.get(`/reports/milkmen/${milkmanId}/customers/${customerId}`, { params }),
  getAllCustomerReports: (milkmanId, params = {}) => apiClient.get(`/reports/milkmen/${milkmanId}/all-customers`, { params }),
  getPaymentHistory: (milkmanId, customerId, params = {}) => apiClient.get(`/reports/milkmen/${milkmanId}/payment-history/${customerId}`, { params }),
  getProductSalesReport: (milkmanId, params = {}) => apiClient.get(`/reports/milkmen/${milkmanId}/product-sales`, { params }),
  getAvailableReports: (milkmanId, params = {}) => apiClient.get(`/reports/milkmen/${milkmanId}/available`, { params }),
  exportPDF: (milkmanId, params = {}) => apiClient.get(`/reports/milkmen/${milkmanId}/export-pdf`, { params }),
  exportPDFBlob: (milkmanId, params = {}) => apiClient.get(`/reports/milkmen/${milkmanId}/export-pdf`, {
    params,
    responseType: 'blob'
  }),
  exportCSV: (milkmanId, params = {}) => apiClient.get(`/reports/milkmen/${milkmanId}/export-csv`, { params })
};

export const customerApi = {
  getDashboard: (customerId) => apiClient.get(`/customers/${customerId}/dashboard`),
  getRecords: (customerId, params = {}) => apiClient.get(`/customers/${customerId}/records`, { params }),
  exportRecordsPdf: (customerId, params = {}) => apiClient.get(`/customers/${customerId}/records/export-pdf`, {
    params,
    responseType: 'blob'
  }),
  exportRecordsCsv: (customerId, params = {}) => apiClient.get(`/customers/${customerId}/records/export-csv`, {
    params,
    responseType: 'blob'
  }),
  getPayments: (customerId, params = {}) => apiClient.get(`/customers/${customerId}/payments`, { params }),
  getPaymentRequests: (customerId) => apiClient.get(`/customers/${customerId}/payments/requests`),
  submitOnlinePayment: (customerId, data) => apiClient.post(`/customers/${customerId}/payments/online-pay`, data),
  submitCashPayment: (customerId, data) => apiClient.post(`/customers/${customerId}/payments/cash-request`, data),
  exportPaymentInvoice: (customerId) => apiClient.get(`/customers/${customerId}/payments/export-invoice`, {
    responseType: 'blob'
  }),
  exportPaymentStatement: (customerId) => apiClient.get(`/customers/${customerId}/payments/export-statement`, {
    responseType: 'blob'
  }),
  getProducts: (customerId) => apiClient.get(`/customers/${customerId}/products`),
  getOrders: (customerId, params = {}) => apiClient.get(`/customers/${customerId}/orders`, { params }),
  createOrder: (customerId, data) => apiClient.post(`/customers/${customerId}/orders`, data),
  cancelOrder: (customerId, orderId) => apiClient.patch(`/customers/${customerId}/orders/${orderId}/cancel`),
  getDisputes: (customerId, params = {}) => apiClient.get(`/customers/${customerId}/disputes`, { params }),
  createDispute: (customerId, data) => apiClient.post(`/customers/${customerId}/disputes`, data),
  replyToDispute: (customerId, disputeId, data) => apiClient.patch(`/customers/${customerId}/disputes/${disputeId}/reply`, data),
  getProfile: (customerId) => apiClient.get(`/customers/${customerId}/profile`),
  updateProfile: (customerId, data) => apiClient.put(`/customers/${customerId}/profile`, data),
  getDeliveryAdjustments: (customerId) => apiClient.get(`/customers/${customerId}/delivery-adjustments`),
  createDeliveryAdjustment: (customerId, data) => apiClient.post(`/customers/${customerId}/delivery-adjustments`, data),
  cancelDeliveryAdjustment: (customerId, adjustmentId) => apiClient.patch(`/customers/${customerId}/delivery-adjustments/${adjustmentId}/cancel`)
};
export const notificationsApi = {
  list: (params = {}) => apiClient.get('/notifications', { params }),
  markRead: (notificationId) => apiClient.patch(`/notifications/${notificationId}/read`),
  markAllRead: () => apiClient.patch('/notifications/read-all')
};

export const adminApi = {
  getDashboard: () => apiClient.get('/admin/dashboard'),
  getUsers: (params = {}) => apiClient.get('/admin/users', { params }),
  updateUserLifecycle: (userId, data) => apiClient.patch(`/admin/users/${userId}/lifecycle`, data),
  getPayments: (params = {}) => apiClient.get('/admin/payments', { params }),
  getOperations: (params = {}) => apiClient.get('/admin/operations', { params }),
  getPaymentRequests: (params = {}) => apiClient.get('/admin/payment-requests', { params }),
  getProducts: (params = {}) => apiClient.get('/admin/products', { params }),
  updateProductAvailability: (productId, data) => apiClient.patch(`/admin/products/${productId}/availability`, data),
  getOrders: (params = {}) => apiClient.get('/admin/orders', { params }),
  getDisputes: (params = {}) => apiClient.get('/admin/disputes', { params }),
  updateDispute: (disputeId, data) => apiClient.patch(`/admin/disputes/${disputeId}`, data),
  getActivityLogs: (params = {}) => apiClient.get('/admin/activity-logs', { params }),
  getAnalytics: () => apiClient.get('/admin/analytics'),
  getSettings: () => apiClient.get('/admin/settings'),
  saveSettingsSection: (section, data) => apiClient.put(`/admin/settings/${section}`, data),
  resetSettingsSection: (section) => apiClient.post(`/admin/settings/${section}/reset`),
  runBackup: () => apiClient.post('/admin/settings/backup/run'),
  getAccessControl: () => apiClient.get('/admin/access-control'),
  updateAdminRole: (adminId, data) => apiClient.patch(`/admin/access-control/${adminId}`, data)
};

export default apiClient;
