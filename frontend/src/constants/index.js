// User Roles
export const ROLES = {
  ADMIN: 'admin',
  MILKMAN: 'milkman',
  CUSTOMER: 'customer'
};

// Milk Types
export const MILK_TYPES = {
  COW: 'cow',
  BUFFALO: 'buffalo'
};

// Shifts
export const SHIFTS = {
  MORNING: 'morning',
  EVENING: 'evening'
};

// Payment Status
export const PAYMENT_STATUS = {
  PENDING: 'pending',
  PARTIAL: 'partial',
  PAID: 'paid'
};

// Payment Methods
export const PAYMENT_METHODS = {
  CASH: 'cash',
  ONLINE: 'online',
  OTHER: 'other'
};

// Order Status
export const ORDER_STATUS = {
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled'
};

// Product Types
export const PRODUCT_TYPES = {
  GHEE: 'ghee',
  CHHASS: 'chhass',
  DAHI: 'dahi',
  BUTTER: 'butter',
  PANEER: 'paneer',
  OTHER: 'other'
};

// API Endpoints
export const API_ENDPOINTS = {
  AUTH_LOGIN: '/auth/login',
  AUTH_REGISTER_MILKMAN: '/auth/register/milkman',
  AUTH_REGISTER_CUSTOMER: '/auth/register/customer',
  AUTH_VERIFY: '/auth/verify',
  AUTH_LOGOUT: '/auth/logout'
};

// Pagination
export const PAGINATION = {
  DEFAULT_PAGE_SIZE: parseInt(import.meta.env.VITE_DEFAULT_PAGE_SIZE || 10),
  DEFAULT_LIMIT: parseInt(import.meta.env.VITE_DEFAULT_LIMIT || 20)
};

// Messages
export const MESSAGES = {
  SUCCESS: {
    LOGIN: 'Logged in successfully',
    LOGOUT: 'Logged out successfully',
    CREATE: 'Created successfully',
    UPDATE: 'Updated successfully',
    DELETE: 'Deleted successfully'
  },
  ERROR: {
    INVALID_CREDENTIALS: 'Invalid email or password',
    NETWORK_ERROR: 'Network error. Please check your connection.',
    SERVER_ERROR: 'Server error. Please try again later.',
    UNAUTHORIZED: 'You are not authorized to perform this action'
  }
};

// Validation
export const VALIDATION = {
  PASSWORD_MIN_LENGTH: 8,
  PHONE_PATTERN: /^[0-9]{10}$/,
  EMAIL_PATTERN: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
};

// Date Formats
export const DATE_FORMATS = {
  DISPLAY: 'dd/MM/yyyy',
  DISPLAY_WITH_TIME: 'dd/MM/yyyy HH:mm',
  ISO: 'yyyy-MM-dd',
  API: 'yyyy-MM-dd'
};

// Colors for status badges
export const STATUS_COLORS = {
  [PAYMENT_STATUS.PAID]: 'bg-green-100 text-green-800',
  [PAYMENT_STATUS.PARTIAL]: 'bg-yellow-100 text-yellow-800',
  [PAYMENT_STATUS.PENDING]: 'bg-red-100 text-red-800',
  [ORDER_STATUS.DELIVERED]: 'bg-green-100 text-green-800',
  [ORDER_STATUS.CONFIRMED]: 'bg-blue-100 text-blue-800',
  [ORDER_STATUS.PENDING]: 'bg-yellow-100 text-yellow-800',
  [ORDER_STATUS.CANCELLED]: 'bg-gray-100 text-gray-800'
};
