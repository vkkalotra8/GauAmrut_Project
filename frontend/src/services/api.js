import axios from 'axios';
import store from '../redux/store';
import { logout } from '../redux/slices/authSlice';
import { getAuthToken } from '../utils/authStorage';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Create axios instance
const apiClient = axios.create({
  baseURL: API_URL,
  timeout: parseInt(import.meta.env.VITE_API_TIMEOUT || 30000),
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request interceptor - Add token to headers
apiClient.interceptors.request.use(
  (config) => {
    const token = getAuthToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor - Handle errors
apiClient.interceptors.response.use(
  (response) => {
    return response.data;
  },
  (error) => {
    // Handle 401 Unauthorized - Token expired
    if (error.response?.status === 401) {
      store.dispatch(logout());
      window.location.href = '/auth/login';
    }

    // Return error in consistent format
    const errorMessage = error.response?.data?.message || error.message || 'An error occurred';
    return Promise.reject({
      status: error.response?.status || 500,
      message: errorMessage,
      data: error.response?.data
    });
  }
);

/**
 * Authentication APIs
 */
export const authApi = {
  login: (credentials) => apiClient.post('/auth/login', credentials),

  registerMilkman: (data) => apiClient.post('/auth/register/milkman', data),

  registerCustomer: (data) => apiClient.post('/auth/register/customer', data),

  verify: () => apiClient.get('/auth/verify'),

  logout: () => apiClient.post('/auth/logout')
};

/**
 * Milkman APIs
 */
export const milkmanApi = {
  getProfile: (milkmanId) => apiClient.get(`/milkmen/${milkmanId}`),

  updateProfile: (milkmanId, data) => apiClient.put(`/milkmen/${milkmanId}`, data),

  regenerateCode: (milkmanId) => apiClient.post(`/milkmen/${milkmanId}/regenerate-code`),

  getDashboard: (milkmanId) => apiClient.get(`/milkmen/${milkmanId}/dashboard`),

  getCustomers: (milkmanId, params = {}) =>
    apiClient.get(`/milkmen/${milkmanId}/customers`, { params }),

  addCustomer: (milkmanId, data) => apiClient.post(`/milkmen/${milkmanId}/customers`, data),

  updateCustomer: (milkmanId, customerId, data) =>
    apiClient.put(`/milkmen/${milkmanId}/customers/${customerId}`, data),

  deactivateCustomer: (milkmanId, customerId) =>
    apiClient.delete(`/milkmen/${milkmanId}/customers/${customerId}`),

  reactivateCustomer: (milkmanId, customerId) =>
    apiClient.patch(`/milkmen/${milkmanId}/customers/${customerId}/reactivate`),

  removeCustomerPermanently: (milkmanId, customerId) =>
    apiClient.delete(`/milkmen/${milkmanId}/customers/${customerId}/permanent`),

  getDisputes: (milkmanId, params = {}) =>
    apiClient.get(`/milkmen/${milkmanId}/disputes`, { params }),

  updateDispute: (milkmanId, disputeId, data) =>
    apiClient.patch(`/milkmen/${milkmanId}/disputes/${disputeId}`, data)
};

/**
 * Milk Records APIs
 */
export const recordsApi = {
  addRecord: (milkmanId, data) => apiClient.post(`/records/milkmen/${milkmanId}`, data),

  getTodayRecords: (milkmanId, params = {}) =>
    apiClient.get(`/records/milkmen/${milkmanId}/today`, { params }),

  getByDate: (milkmanId, params = {}) =>
    apiClient.get(`/records/milkmen/${milkmanId}/by-date`, { params }),

  getCustomerRecords: (milkmanId, customerId, params = {}) =>
    apiClient.get(`/records/milkmen/${milkmanId}/customers/${customerId}`, { params }),

  getMonthlySummary: (milkmanId, customerId, params = {}) =>
    apiClient.get(`/records/milkmen/${milkmanId}/customers/${customerId}/monthly`, { params }),

  updateRecord: (milkmanId, recordId, data) =>
    apiClient.put(`/records/milkmen/${milkmanId}/records/${recordId}`, data),

  deleteRecord: (milkmanId, recordId) =>
    apiClient.delete(`/records/milkmen/${milkmanId}/records/${recordId}`)
};

/**
 * Payments APIs
 */
export const paymentsApi = {
  getPayments: (milkmanId, params = {}) =>
    apiClient.get(`/payments/milkmen/${milkmanId}`, { params }),

  getCustomerPayments: (milkmanId, customerId, params = {}) =>
    apiClient.get(`/payments/milkmen/${milkmanId}/customers/${customerId}`, { params }),

  recordPayment: (milkmanId, data) => apiClient.post(`/payments/milkmen/${milkmanId}`, data),

  updatePayment: (milkmanId, paymentId, data) =>
    apiClient.put(`/payments/milkmen/${milkmanId}/${paymentId}`, data),

  deletePayment: (milkmanId, paymentId) =>
    apiClient.delete(`/payments/milkmen/${milkmanId}/${paymentId}`),

  getSummary: (milkmanId, params = {}) =>
    apiClient.get(`/payments/milkmen/${milkmanId}/summary`, { params }),

  getOutstanding: (milkmanId, params = {}) =>
    apiClient.get(`/payments/milkmen/${milkmanId}/outstanding`, { params })
};

/**
 * Products APIs
 */
export const productsApi = {
  getProducts: (milkmanId, params = {}) =>
    apiClient.get(`/products/milkmen/${milkmanId}`, { params }),

  getProduct: (milkmanId, productId) =>
    apiClient.get(`/products/milkmen/${milkmanId}/${productId}`),

  addProduct: (milkmanId, data) => apiClient.post(`/products/milkmen/${milkmanId}`, data),

  updateProduct: (milkmanId, productId, data) =>
    apiClient.put(`/products/milkmen/${milkmanId}/${productId}`, data),

  deleteProduct: (milkmanId, productId) =>
    apiClient.delete(`/products/milkmen/${milkmanId}/${productId}`),

  getOrders: (milkmanId, params = {}) =>
    apiClient.get(`/products/milkmen/${milkmanId}/orders`, { params }),

  getCustomerOrders: (milkmanId, customerId, params = {}) =>
    apiClient.get(`/products/milkmen/${milkmanId}/customers/${customerId}/orders`, { params }),

  createOrder: (milkmanId, customerId, data) =>
    apiClient.post(`/products/milkmen/${milkmanId}/customers/${customerId}/orders`, data),

  updateOrder: (milkmanId, orderId, data) =>
    apiClient.put(`/products/milkmen/${milkmanId}/orders/${orderId}`, data),

  getSalesSummary: (milkmanId, params = {}) =>
    apiClient.get(`/products/milkmen/${milkmanId}/sales-summary`, { params })
};

/**
 * Reports APIs
 */
export const reportsApi = {
  getMonthlySummary: (milkmanId, params = {}) =>
    apiClient.get(`/reports/milkmen/${milkmanId}/summary`, { params }),

  getCustomerReport: (milkmanId, customerId, params = {}) =>
    apiClient.get(`/reports/milkmen/${milkmanId}/customers/${customerId}`, { params }),

  getAllCustomerReports: (milkmanId, params = {}) =>
    apiClient.get(`/reports/milkmen/${milkmanId}/all-customers`, { params }),

  getPaymentHistory: (milkmanId, customerId, params = {}) =>
    apiClient.get(`/reports/milkmen/${milkmanId}/payment-history/${customerId}`, { params }),

  getProductSalesReport: (milkmanId, params = {}) =>
    apiClient.get(`/reports/milkmen/${milkmanId}/product-sales`, { params }),

  getAvailableReports: (milkmanId, params = {}) =>
    apiClient.get(`/reports/milkmen/${milkmanId}/available`, { params }),

  exportPDF: (milkmanId, params = {}) =>
    apiClient.get(`/reports/milkmen/${milkmanId}/export-pdf`, { params }),

  exportPDFBlob: (milkmanId, params = {}) =>
    apiClient.get(`/reports/milkmen/${milkmanId}/export-pdf`, {
      params,
      responseType: 'blob'
    }),

  exportCSV: (milkmanId, params = {}) =>
    apiClient.get(`/reports/milkmen/${milkmanId}/export-csv`, { params })
};

/**
 * Customer APIs
 */
export const customerApi = {
  getDashboard: (customerId) => apiClient.get(`/customers/${customerId}/dashboard`),

  getRecords: (customerId, params = {}) =>
    apiClient.get(`/customers/${customerId}/records`, { params }),

  getPayments: (customerId, params = {}) =>
    apiClient.get(`/customers/${customerId}/payments`, { params }),

  getProducts: (customerId) => apiClient.get(`/customers/${customerId}/products`),

  getOrders: (customerId, params = {}) =>
    apiClient.get(`/customers/${customerId}/orders`, { params }),

  createOrder: (customerId, data) => apiClient.post(`/customers/${customerId}/orders`, data),

  cancelOrder: (customerId, orderId) =>
    apiClient.patch(`/customers/${customerId}/orders/${orderId}/cancel`),

  getDisputes: (customerId, params = {}) =>
    apiClient.get(`/customers/${customerId}/disputes`, { params }),

  createDispute: (customerId, data) => apiClient.post(`/customers/${customerId}/disputes`, data),

  replyToDispute: (customerId, disputeId, data) =>
    apiClient.patch(`/customers/${customerId}/disputes/${disputeId}/reply`, data),

  getProfile: (customerId) => apiClient.get(`/customers/${customerId}/profile`),

  updateProfile: (customerId, data) => apiClient.put(`/customers/${customerId}/profile`, data)
};

/**
 * Notifications APIs
 */
export const notificationsApi = {
  list: (params = {}) => apiClient.get('/notifications', { params }),
  markRead: (notificationId) => apiClient.patch(`/notifications/${notificationId}/read`),
  markAllRead: () => apiClient.patch('/notifications/read-all')
};

export const adminApi = {
  getDashboard: () => apiClient.get('/admin/dashboard'),
  getUsers: (params = {}) => apiClient.get('/admin/users', { params }),
  getPayments: (params = {}) => apiClient.get('/admin/payments', { params }),
  getProducts: (params = {}) => apiClient.get('/admin/products', { params }),
  getDisputes: (params = {}) => apiClient.get('/admin/disputes', { params }),
  getActivityLogs: (params = {}) => apiClient.get('/admin/activity-logs', { params }),
  getAnalytics: () => apiClient.get('/admin/analytics')
};

export default apiClient;
