// Application Constants
const USER_ROLES = {
  ADMIN: 'admin',
  MILKMAN: 'milkman',
  CUSTOMER: 'customer'
};

const MILK_TYPES = {
  COW: 'cow',
  BUFFALO: 'buffalo'
};

const SHIFTS = {
  MORNING: 'morning',
  EVENING: 'evening'
};

const PAYMENT_STATUS = {
  PENDING: 'pending',
  PARTIAL: 'partial',
  PAID: 'paid'
};

const PAYMENT_METHODS = {
  CASH: 'cash',
  ONLINE: 'online',
  OTHER: 'other'
};

const ORDER_STATUS = {
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled'
};

const DISPUTE_STATUS = {
  OPEN: 'open',
  UNDER_REVIEW: 'under_review',
  RESOLVED: 'resolved',
  CANCELLED: 'cancelled'
};

const DISPUTE_TYPES = {
  QUANTITY_MISMATCH: 'quantity_mismatch',
  QUALITY_ISSUE: 'quality_issue',
  BILLING_ERROR: 'billing_error',
  OTHER: 'other'
};

const SUBSCRIPTION_STATUS = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  EXPIRED: 'expired'
};

const NOTIFICATION_TYPES = {
  BILL_GENERATED: 'bill_generated',
  PAYMENT_CONFIRMED: 'payment_confirmed',
  ORDER_UPDATE: 'order_update',
  DISPUTE_RAISED: 'dispute_raised',
  ACCOUNT_STATUS: 'account_status',
  OTHER: 'other'
};

const PRODUCT_TYPES = {
  GHEE: 'ghee',
  CHHASS: 'chhass',
  DAHI: 'dahi',
  BUTTER: 'butter',
  PANEER: 'paneer',
  OTHER: 'other'
};

// Milkman Code Configuration
const MILKMAN_CODE_CONFIG = {
  LENGTH: 8,
  PREFIX: 'MM',
  CHARACTERS: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
};

// Error Messages
const ERROR_MESSAGES = {
  // Auth Errors
  INVALID_CREDENTIALS: 'Invalid email or password',
  USER_NOT_FOUND: 'User not found',
  USER_ALREADY_EXISTS: 'User already exists',
  UNAUTHORIZED: 'Unauthorized access',
  TOKEN_EXPIRED: 'Token has expired',
  INVALID_TOKEN: 'Invalid token',

  // Validation Errors
  VALIDATION_ERROR: 'Validation failed',
  INVALID_EMAIL: 'Invalid email format',
  WEAK_PASSWORD: 'Password must be at least 8 characters',
  DUPLICATE_MILKMAN_CODE: 'Milkman code already exists',
  INVALID_MILKMAN_CODE: 'Invalid milkman code',

  // Business Logic Errors
  CUSTOMER_NOT_FOUND: 'Customer not found',
  MILKMAN_NOT_FOUND: 'Milkman not found',
  RECORD_NOT_FOUND: 'Record not found',
  INVALID_OPERATION: 'Invalid operation',
  ACCESS_DENIED: 'Access denied',
  DUPLICATE_CUSTOMER: 'Customer already exists for this milkman',
  CUSTOMER_ALREADY_CONNECTED: 'Customer already connected to another milkman',

  // Payment Errors
  PAYMENT_NOT_FOUND: 'Payment record not found',
  INVALID_PAYMENT_STATUS: 'Invalid payment status',
  PAYMENT_AMOUNT_EXCEEDS_DUE: 'Payment amount exceeds amount due',

  // Product Errors
  PRODUCT_NOT_FOUND: 'Product not found',
  PRODUCT_NOT_AVAILABLE: 'Product is not available',
  ORDER_NOT_FOUND: 'Product order not found',
  INVALID_ORDER_STATUS: 'Invalid order status',
  INVALID_QUANTITY: 'Quantity must be greater than 0',

  // Report Errors
  REPORT_NOT_FOUND: 'Report could not be generated',
  INVALID_REPORT_TYPE: 'Invalid report type specified',
  NO_DATA_FOR_PERIOD: 'No data available for the specified period',

  // Database Errors
  DATABASE_ERROR: 'Database error occurred',
  TRANSACTION_FAILED: 'Transaction failed',

  // Server Errors
  INTERNAL_SERVER_ERROR: 'Internal server error',
  SERVICE_UNAVAILABLE: 'Service temporarily unavailable'
};

// Success Messages
const SUCCESS_MESSAGES = {
  REGISTERED_SUCCESSFULLY: 'Registered successfully',
  LOGGED_IN_SUCCESSFULLY: 'Logged in successfully',
  LOGGED_OUT_SUCCESSFULLY: 'Logged out successfully',
  CREATED_SUCCESSFULLY: 'Created successfully',
  UPDATED_SUCCESSFULLY: 'Updated successfully',
  DELETED_SUCCESSFULLY: 'Deleted successfully',
  OPERATION_SUCCESSFUL: 'Operation completed successfully',

  // Payment Messages
  PAYMENTS_FETCHED: 'Payments fetched successfully',
  PAYMENT_RECORDED: 'Payment recorded successfully',
  PAYMENT_UPDATED: 'Payment updated successfully',
  PAYMENT_DELETED: 'Payment deleted successfully',
  OUTSTANDING_FETCHED: 'Outstanding payments fetched successfully',

  // Product Messages
  PRODUCTS_FETCHED: 'Products fetched successfully',
  PRODUCT_FETCHED: 'Product fetched successfully',
  PRODUCT_ADDED: 'Product added successfully',
  PRODUCT_UPDATED: 'Product updated successfully',
  PRODUCT_DELETED: 'Product deleted successfully',
  ORDER_CREATED: 'Product order created successfully',
  ORDERS_FETCHED: 'Product orders fetched successfully',
  ORDER_UPDATED: 'Product order updated successfully',

  // Report Messages
  REPORT_GENERATED: 'Report generated successfully',
  REPORTS_GENERATED: 'Reports generated successfully',
  AVAILABLE_REPORTS_FETCHED: 'Available reports fetched successfully',
  REPORT_EXPORTED: 'Report exported successfully',

  // Summary Messages
  SUMMARY_GENERATED: 'Summary generated successfully'
};

module.exports = {
  USER_ROLES,
  MILK_TYPES,
  SHIFTS,
  PAYMENT_STATUS,
  PAYMENT_METHODS,
  ORDER_STATUS,
  DISPUTE_STATUS,
  DISPUTE_TYPES,
  SUBSCRIPTION_STATUS,
  NOTIFICATION_TYPES,
  PRODUCT_TYPES,
  MILKMAN_CODE_CONFIG,
  ERROR_MESSAGES,
  SUCCESS_MESSAGES
};
