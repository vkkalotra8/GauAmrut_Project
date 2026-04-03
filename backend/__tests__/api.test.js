/**
 * GauAmrut API Test Suite
 * Comprehensive automated tests for all endpoints
 * Run with: npm test
 */

const axios = require('axios');

const API_BASE_URL = 'http://localhost:5000/api';

// Test data
const testData = {
  milkman: {
    full_name: 'Test Milkman',
    mobile_number: '9876543210',
    email: `testmilkman${Date.now()}@example.com`,
    password: 'TestPass123@',
    business_name: `Test Dairy ${Date.now()}`
  },
  customer: {
    full_name: 'Test Customer',
    mobile_number: '9123456789',
    email: `testcustomer${Date.now()}@example.com`,
    password: 'CustomerPass123@'
  }
};

// Shared test state
let milkmanId = null;
let milkmanToken = null;
let milkmanCode = null;
let customerId = null;
let customerToken = null;
let milkRecordId = null;

// Utility function for API calls
const apiCall = async (method, endpoint, data = null, token = null) => {
  try {
    const config = {
      method,
      url: `${API_BASE_URL}${endpoint}`,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }

    if (data) {
      config.data = data;
    }

    const response = await axios(config);
    return { success: true, data: response.data, status: response.status };
  } catch (error) {
    return {
      success: false,
      error: error.response ? error.response.data : error.message,
      status: error.response ? error.response.status : null
    };
  }
};

describe('GauAmrut API Test Suite', () => {
  describe('Health Check', () => {
    test('Should return health status', async () => {
      const result = await apiCall('GET', '/health');
      expect(result.success).toBe(true);
      expect(result.status).toBe(200);
    });
  });

  describe('Authentication API', () => {
    test('Should register a milkman', async () => {
      const result = await apiCall('POST', '/auth/register/milkman', testData.milkman);
      
      expect(result.success).toBe(true);
      expect(result.status).toBe(201);
      expect(result.data.data).toHaveProperty('user_id');
      expect(result.data.data).toHaveProperty('milkman_id');
      expect(result.data.data).toHaveProperty('milkman_code');
      expect(result.data.data).toHaveProperty('token');
      expect(result.data.data.business_name).toBe(testData.milkman.business_name);

      // Store for later tests
      milkmanId = result.data.data.milkman_id;
      milkmanToken = result.data.data.token;
      milkmanCode = result.data.data.milkman_code;
    });

    test('Should reject duplicate milkman email', async () => {
      const result = await apiCall('POST', '/auth/register/milkman', testData.milkman);
      
      expect(result.success).toBe(false);
      expect(result.status).toBe(400);
      expect(result.error.message).toContain('already exists');
    });

    test('Should login milkman with correct credentials', async () => {
      const result = await apiCall('POST', '/auth/login', {
        email: testData.milkman.email,
        password: testData.milkman.password
      });

      expect(result.success).toBe(true);
      expect(result.status).toBe(200);
      expect(result.data.data).toHaveProperty('token');
      expect(result.data.data).toHaveProperty('business_name');
    });

    test('Should reject login with wrong password', async () => {
      const result = await apiCall('POST', '/auth/login', {
        email: testData.milkman.email,
        password: 'WrongPassword123@'
      });

      expect(result.success).toBe(false);
      expect(result.status).toBe(401);
    });

    test('Should register customer with valid milkman code', async () => {
      const customer = {
        ...testData.customer,
        milkman_code: milkmanCode,
        start_date: new Date().toISOString().split('T')[0]
      };

      const result = await apiCall('POST', '/auth/register/customer', customer);

      expect(result.success).toBe(true);
      expect(result.status).toBe(201);
      expect(result.data.data).toHaveProperty('customer_id');
      expect(result.data.data).toHaveProperty('business_name');
      expect(result.data.data.business_name).toBe(testData.milkman.business_name);

      customerId = result.data.data.customer_id;
      customerToken = result.data.data.token;
    });

    test('Should reject registration with invalid milkman code', async () => {
      const customer = {
        ...testData.customer,
        email: `customer2${Date.now()}@example.com`,
        milkman_code: 'INVALID12',
        start_date: new Date().toISOString().split('T')[0]
      };

      const result = await apiCall('POST', '/auth/register/customer', customer);

      expect(result.success).toBe(false);
      expect(result.status).toBe(404);
    });

    test('Should verify valid token', async () => {
      const result = await apiCall('GET', '/auth/verify', null, milkmanToken);

      expect(result.success).toBe(true);
      expect(result.status).toBe(200);
      expect(result.data.data).toHaveProperty('user_id');
      expect(result.data.data).toHaveProperty('role');
    });

    test('Should reject request without token', async () => {
      const result = await apiCall('GET', '/auth/verify');

      expect(result.success).toBe(false);
      expect(result.status).toBe(401);
    });

    test('Should logout successfully', async () => {
      const result = await apiCall('POST', '/auth/logout', {}, milkmanToken);

      expect(result.success).toBe(true);
      expect(result.status).toBe(200);
    });
  });

  describe('Milkman Profile API', () => {
    test('Should get milkman profile', async () => {
      const result = await apiCall('GET', `/milkmen/${milkmanId}`, null, milkmanToken);

      expect(result.success).toBe(true);
      expect(result.status).toBe(200);
      expect(result.data.data).toHaveProperty('full_name');
      expect(result.data.data).toHaveProperty('business_name');
      expect(result.data.data).toHaveProperty('milkman_code');
      expect(result.data.data.business_name).toBe(testData.milkman.business_name);
    });

    test('Should update milkman profile', async () => {
      const updateData = {
        business_name: `Updated Dairy ${Date.now()}`
      };

      const result = await apiCall('PUT', `/milkmen/${milkmanId}`, updateData, milkmanToken);

      expect(result.success).toBe(true);
      expect(result.status).toBe(200);
      expect(result.data.data.business_name).toBe(updateData.business_name);
    });

    test('Should reject unauthorized profile access', async () => {
      const result = await apiCall('GET', `/milkmen/${milkmanId}`, null, null);

      expect(result.success).toBe(false);
      expect(result.status).toBe(401);
    });

    test('Should reject profile access from wrong user', async () => {
      const result = await apiCall('GET', `/milkmen/999`, null, milkmanToken);

      expect(result.success).toBe(false);
      expect(result.status).toBe(403);
    });

    test('Should regenerate milkman code', async () => {
      const result = await apiCall('POST', `/milkmen/${milkmanId}/regenerate-code`, {}, milkmanToken);

      expect(result.success).toBe(true);
      expect(result.status).toBe(200);
      expect(result.data.data).toHaveProperty('old_code');
      expect(result.data.data).toHaveProperty('new_code');
      expect(result.data.data.new_code).not.toBe(result.data.data.old_code);

      milkmanCode = result.data.data.new_code;
    });

    test('Should get dashboard statistics', async () => {
      const result = await apiCall('GET', `/milkmen/${milkmanId}/dashboard`, null, milkmanToken);

      expect(result.success).toBe(true);
      expect(result.status).toBe(200);
      expect(result.data.data).toHaveProperty('total_customers');
      expect(result.data.data).toHaveProperty('active_customers');
      expect(result.data.data).toHaveProperty('subscription_status');
    });
  });

  describe('Customer Management API', () => {
    test('Should get milkman customers list', async () => {
      const result = await apiCall('GET', `/milkmen/${milkmanId}/customers?status=active`, null, milkmanToken);

      expect(result.success).toBe(true);
      expect(result.status).toBe(200);
      expect(result.data.data).toHaveProperty('customers');
      expect(Array.isArray(result.data.data.customers)).toBe(true);
      expect(result.data.data).toHaveProperty('total_count');
    });

    test('Should add new customer', async () => {
      const newCustomer = {
        full_name: `Customer ${Date.now()}`,
        mobile_number: `989${Math.random().toString().substring(2, 8)}`,
        address: 'Test Address',
        start_date: new Date().toISOString().split('T')[0]
      };

      const result = await apiCall('POST', `/milkmen/${milkmanId}/customers`, newCustomer, milkmanToken);

      expect(result.success).toBe(true);
      expect(result.status).toBe(201);
      expect(result.data.data).toHaveProperty('id');
      expect(result.data.data.full_name).toBe(newCustomer.full_name);
    });

    test('Should prevent duplicate customer (same name & mobile)', async () => {
      const duplicate = {
        full_name: testData.customer.full_name,
        mobile_number: testData.customer.mobile_number,
        start_date: new Date().toISOString().split('T')[0]
      };

      const result = await apiCall('POST', `/milkmen/${milkmanId}/customers`, duplicate, milkmanToken);

      expect(result.success).toBe(false);
      expect(result.status).toBe(400);
    });

    test('Should update customer', async () => {
      const updateData = {
        full_name: `Updated Customer ${Date.now()}`,
        address: 'Updated Address'
      };

      const result = await apiCall('PUT', `/milkmen/${milkmanId}/customers/${customerId}`, updateData, milkmanToken);

      expect(result.success).toBe(true);
      expect(result.status).toBe(200);
      expect(result.data.data.full_name).toBe(updateData.full_name);
    });

    test('Should deactivate customer', async () => {
      const result = await apiCall('DELETE', `/milkmen/${milkmanId}/customers/${customerId}`, {}, milkmanToken);

      expect(result.success).toBe(true);
      expect(result.status).toBe(200);
      expect(result.data.message).toContain('deactivated');
    });
  });

  describe('Milk Records API', () => {
    beforeAll(async () => {
      // Re-activate customer for milk record tests
      const newCustomer = {
        full_name: `Milk Test Customer ${Date.now()}`,
        mobile_number: `989${Math.random().toString().substring(2, 8)}`,
        address: 'Test Address',
        start_date: new Date().toISOString().split('T')[0]
      };

      const result = await apiCall('POST', `/milkmen/${milkmanId}/customers`, newCustomer, milkmanToken);
      if (result.success) {
        customerId = result.data.data.id;
      }
    });

    test('Should add milk record', async () => {
      const today = new Date().toISOString().split('T')[0];
      const milkRecord = {
        customer_id: customerId,
        record_date: today,
        milk_type: 'cow',
        shift: 'morning',
        quantity_liters: '5.5',
        rate_per_liter: '45.50'
      };

      const result = await apiCall('POST', `/records/milkmen/${milkmanId}`, milkRecord, milkmanToken);

      expect(result.success).toBe(true);
      expect(result.status).toBe(201);
      expect(result.data.data).toHaveProperty('id');
      expect(result.data.data.quantity_liters).toBe('5.5');
      expect(parseFloat(result.data.data.total_amount)).toBe(5.5 * 45.50);

      milkRecordId = result.data.data.id;
    });

    test('Should get today milk records', async () => {
      const result = await apiCall('GET', `/records/milkmen/${milkmanId}/today`, null, milkmanToken);

      expect(result.success).toBe(true);
      expect(result.status).toBe(200);
      expect(result.data.data).toHaveProperty('total_records');
      expect(Array.isArray(result.data.data.records)).toBe(true);
    });

    test('Should get customer milk records', async () => {
      const result = await apiCall('GET', `/records/milkmen/${milkmanId}/customers/${customerId}`, null, milkmanToken);

      expect(result.success).toBe(true);
      expect(result.status).toBe(200);
      expect(result.data.data).toHaveProperty('total_records');
      expect(Array.isArray(result.data.data.records)).toBe(true);
    });

    test('Should get records by specific date', async () => {
      const today = new Date().toISOString().split('T')[0];
      const result = await apiCall('GET', `/records/milkmen/${milkmanId}/by-date?date=${today}`, null, milkmanToken);

      expect(result.success).toBe(true);
      expect(result.status).toBe(200);
      expect(result.data.data).toHaveProperty('total_records');
    });

    test('Should get monthly milk summary', async () => {
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');

      const result = await apiCall(
        'GET',
        `/records/milkmen/${milkmanId}/customers/${customerId}/monthly?year=${year}&month=${month}`,
        null,
        milkmanToken
      );

      expect(result.success).toBe(true);
      expect(result.status).toBe(200);
      expect(result.data.data).toHaveProperty('total_quantity');
      expect(result.data.data).toHaveProperty('total_amount');
      expect(result.data.data).toHaveProperty('shift_breakdown');
      expect(result.data.data).toHaveProperty('milk_type_breakdown');
    });

    test('Should validate monthly summary breakdown', async () => {
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');

      const result = await apiCall(
        'GET',
        `/records/milkmen/${milkmanId}/customers/${customerId}/monthly?year=${year}&month=${month}`,
        null,
        milkmanToken
      );

      expect(result.success).toBe(true);
      const data = result.data.data;
      expect(data.shift_breakdown).toHaveProperty('morning');
      expect(data.shift_breakdown).toHaveProperty('evening');
      expect(data.milk_type_breakdown).toHaveProperty('cow');
      expect(data.milk_type_breakdown).toHaveProperty('buffalo');
    });

    test('Should update milk record', async () => {
      const updateData = {
        quantity_liters: '6.0',
        rate_per_liter: '46.00'
      };

      const result = await apiCall(
        'PUT',
        `/records/milkmen/${milkmanId}/records/${milkRecordId}`,
        updateData,
        milkmanToken
      );

      expect(result.success).toBe(true);
      expect(result.status).toBe(200);
      expect(result.data.data.quantity_liters).toBe('6.0');
      expect(parseFloat(result.data.data.total_amount)).toBe(6.0 * 46.00);
    });

    test('Should add buffalo milk record (evening)', async () => {
      const today = new Date().toISOString().split('T')[0];
      const milkRecord = {
        customer_id: customerId,
        record_date: today,
        milk_type: 'buffalo',
        shift: 'evening',
        quantity_liters: '3.0',
        rate_per_liter: '50.00'
      };

      const result = await apiCall('POST', `/records/milkmen/${milkmanId}`, milkRecord, milkmanToken);

      expect(result.success).toBe(true);
      expect(result.data.data.milk_type).toBe('buffalo');
      expect(result.data.data.shift).toBe('evening');
    });

    test('Should delete milk record', async () => {
      const result = await apiCall(
        'DELETE',
        `/records/milkmen/${milkmanId}/records/${milkRecordId}`,
        {},
        milkmanToken
      );

      expect(result.success).toBe(true);
      expect(result.status).toBe(200);
    });

    test('Should reject unauthorized milk record access', async () => {
      const result = await apiCall(
        'GET',
        `/records/milkmen/${milkmanId}/customers/${customerId}`,
        null,
        null
      );

      expect(result.success).toBe(false);
      expect(result.status).toBe(401);
    });
  });

  describe('Error Handling', () => {
    test('Should return 404 for non-existent endpoint', async () => {
      const result = await apiCall('GET', '/nonexistent', null, milkmanToken);

      expect(result.success).toBe(false);
      expect(result.status).toBe(404);
    });

    test('Should return 400 for invalid request data', async () => {
      const invalidData = {
        full_name: '',
        mobile_number: 'invalid',
        email: 'not-an-email'
      };

      const result = await apiCall('POST', `/milkmen/${milkmanId}/customers`, invalidData, milkmanToken);

      expect(result.success).toBe(false);
      expect(result.status).toBe(400);
    });

    test('Should return 403 for forbidden access', async () => {
      const result = await apiCall('GET', `/milkmen/999`, null, milkmanToken);

      expect(result.success).toBe(false);
      expect(result.status).toBe(403);
    });
  });

  describe('Data Validation', () => {
    test('Should validate email format', async () => {
      const result = await apiCall('POST', '/auth/register/milkman', {
        ...testData.milkman,
        email: 'invalid-email'
      });

      expect(result.success).toBe(false);
      expect(result.status).toBe(400);
      expect(result.error.message).toContain('email');
    });

    test('Should validate password strength', async () => {
      const result = await apiCall('POST', '/auth/register/milkman', {
        ...testData.milkman,
        password: 'weak'
      });

      expect(result.success).toBe(false);
      expect(result.status).toBe(400);
      expect(result.error.message).toContain('password');
    });

    test('Should validate mobile number format', async () => {
      const result = await apiCall('POST', '/auth/register/milkman', {
        ...testData.milkman,
        mobile_number: 'invalid'
      });

      expect(result.success).toBe(false);
      expect(result.status).toBe(400);
    });

    test('Should validate date format in milk record', async () => {
      const result = await apiCall('POST', `/records/milkmen/${milkmanId}`, {
        customer_id: customerId,
        record_date: 'invalid-date',
        milk_type: 'cow',
        shift: 'morning',
        quantity_liters: '5.5',
        rate_per_liter: '45.50'
      }, milkmanToken);

      expect(result.success).toBe(false);
      expect(result.status).toBe(400);
    });
  });

  describe('Business Logic', () => {
    test('Should calculate total_amount correctly', async () => {
      const today = new Date().toISOString().split('T')[0];
      const testRecord = {
        customer_id: customerId,
        record_date: today,
        milk_type: 'cow',
        shift: 'morning',
        quantity_liters: '10',
        rate_per_liter: '50'
      };

      const result = await apiCall('POST', `/records/milkmen/${milkmanId}`, testRecord, milkmanToken);

      expect(result.success).toBe(true);
      expect(parseFloat(result.data.data.total_amount)).toBe(500);
    });

    test('Should generate unique milkman code', async () => {
      const milkman1 = await apiCall('POST', '/auth/register/milkman', {
        ...testData.milkman,
        email: `unique1${Date.now()}@example.com`,
        business_name: `Business 1 ${Date.now()}`
      });

      const milkman2 = await apiCall('POST', '/auth/register/milkman', {
        ...testData.milkman,
        email: `unique2${Date.now()}@example.com`,
        business_name: `Business 2 ${Date.now()}`
      });

      expect(milkman1.data.data.milkman_code).not.toBe(milkman2.data.data.milkman_code);
    });

    test('Should enforce multi-tenant isolation', async () => {
      // Create different milkman with own customer
      const otherMilkman = await apiCall('POST', '/auth/register/milkman', {
        ...testData.milkman,
        email: `other${Date.now()}@example.com`,
        mobile_number: '9111111111',
        business_name: `Other Business ${Date.now()}`
      });

      const otherMilkmanId = otherMilkman.data.data.milkman_id;
      const otherToken = otherMilkman.data.data.token;

      // Try to access milkman1's customer with milkman2's token
      const result = await apiCall(
        'GET',
        `/records/milkmen/${otherMilkmanId}/customers/${customerId}`,
        null,
        otherToken
      );

      // Should either fail with 403 or return empty (depends on implementation)
      // The important thing is that data is isolated
      expect(result.success === false || result.status === 403 || result.data.data.records.length === 0).toBe(true);
    });
  });
});
