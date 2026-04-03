import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import { apiClient, authApi, milkmanApi, customerApi } from './api';

// Mock axios
vi.mock('axios');

describe('API Service', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  describe('apiClient interceptors', () => {
    describe('request interceptor', () => {
      it('should add Authorization header when token exists', () => {
        const token = 'test-token-123';
        localStorage.setItem('token', token);

        const config = {
          headers: {}
        };

        // Access the request interceptor
        const requestInterceptor = apiClient.interceptors.request.handlers[0];
        const result = requestInterceptor.fulfilled(config);

        expect(result.headers.Authorization).toBe(`Bearer ${token}`);
      });

      it('should not add Authorization header when token does not exist', () => {
        const config = {
          headers: {}
        };

        const requestInterceptor = apiClient.interceptors.request.handlers[0];
        const result = requestInterceptor.fulfilled(config);

        expect(result.headers.Authorization).toBeUndefined();
      });
    });
  });

  describe('authApi', () => {
    describe('login', () => {
      it('should call POST /auth/login with credentials', async () => {
        const credentials = {
          email: 'test@example.com',
          password: 'password123'
        };

        const mockResponse = {
          data: {
            user: { id: 1, email: 'test@example.com' },
            token: 'jwt-token'
          }
        };

        axios.post = vi.fn().mockResolvedValue(mockResponse);

        await authApi.login(credentials);

        expect(axios.post).toHaveBeenCalledWith(
          expect.stringContaining('/auth/login'),
          credentials
        );
      });
    });

    describe('register', () => {
      it('should call POST /auth/register with user data', async () => {
        const userData = {
          email: 'new@example.com',
          password: 'password123',
          role: 'milkman'
        };

        const mockResponse = {
          data: {
            user: { id: 1, ...userData },
            token: 'jwt-token'
          }
        };

        axios.post = vi.fn().mockResolvedValue(mockResponse);

        await authApi.register(userData);

        expect(axios.post).toHaveBeenCalledWith(
          expect.stringContaining('/auth/register'),
          userData
        );
      });
    });

    describe('logout', () => {
      it('should call POST /auth/logout', async () => {
        const mockResponse = { data: { message: 'Logged out successfully' } };

        axios.post = vi.fn().mockResolvedValue(mockResponse);

        await authApi.logout();

        expect(axios.post).toHaveBeenCalledWith(
          expect.stringContaining('/auth/logout')
        );
      });
    });
  });

  describe('customerApi', () => {
    const customerId = 1;

    describe('getDashboard', () => {
      it('should call GET /customers/:id/dashboard', async () => {
        const mockResponse = {
          data: {
            deliveries: { today: 10, month: 300 },
            payments: { pending: 500, paid: 2000 }
          }
        };

        axios.get = vi.fn().mockResolvedValue(mockResponse);

        await customerApi.getDashboard(customerId);

        expect(axios.get).toHaveBeenCalledWith(
          expect.stringContaining(`/customers/${customerId}/dashboard`)
        );
      });
    });

    describe('getRecords', () => {
      it('should call GET /customers/:id/records with params', async () => {
        const params = { page: 1, limit: 10 };
        const mockResponse = {
          data: {
            data: [],
            pagination: { page: 1, limit: 10, total: 0 }
          }
        };

        axios.get = vi.fn().mockResolvedValue(mockResponse);

        await customerApi.getRecords(customerId, params);

        expect(axios.get).toHaveBeenCalledWith(
          expect.stringContaining(`/customers/${customerId}/records`),
          { params }
        );
      });
    });

    describe('createOrder', () => {
      it('should call POST /customers/:id/orders with order data', async () => {
        const orderData = {
          product_id: 1,
          quantity: 2,
          delivery_address: '123 Street'
        };

        const mockResponse = {
          data: { order_id: 1, ...orderData }
        };

        axios.post = vi.fn().mockResolvedValue(mockResponse);

        await customerApi.createOrder(customerId, orderData);

        expect(axios.post).toHaveBeenCalledWith(
          expect.stringContaining(`/customers/${customerId}/orders`),
          orderData
        );
      });
    });

    describe('createDispute', () => {
      it('should call POST /customers/:id/disputes with dispute data', async () => {
        const disputeData = {
          dispute_type: 'Quality Issue',
          dispute_description: 'Product was damaged'
        };

        const mockResponse = {
          data: { dispute_id: 1, ...disputeData }
        };

        axios.post = vi.fn().mockResolvedValue(mockResponse);

        await customerApi.createDispute(customerId, disputeData);

        expect(axios.post).toHaveBeenCalledWith(
          expect.stringContaining(`/customers/${customerId}/disputes`),
          disputeData
        );
      });
    });

    describe('updateProfile', () => {
      it('should call PUT /customers/:id/profile with update data', async () => {
        const updateData = {
          full_name: 'John Doe',
          mobile_number: '1234567890'
        };

        const mockResponse = {
          data: { customer: { id: 1, ...updateData } }
        };

        axios.put = vi.fn().mockResolvedValue(mockResponse);

        await customerApi.updateProfile(customerId, updateData);

        expect(axios.put).toHaveBeenCalledWith(
          expect.stringContaining(`/customers/${customerId}/profile`),
          updateData
        );
      });
    });
  });

  describe('milkmanApi', () => {
    const milkmanId = 1;

    describe('getDashboard', () => {
      it('should call GET /milkmen/:id/dashboard', async () => {
        const mockResponse = {
          data: {
            customers: 50,
            todayDeliveries: 45,
            pendingPayments: 10000
          }
        };

        axios.get = vi.fn().mockResolvedValue(mockResponse);

        await milkmanApi.getDashboard(milkmanId);

        expect(axios.get).toHaveBeenCalledWith(
          expect.stringContaining(`/milkmen/${milkmanId}/dashboard`)
        );
      });
    });

    describe('getCustomers', () => {
      it('should call GET /milkmen/:id/customers', async () => {
        const mockResponse = {
          data: {
            data: [],
            pagination: {}
          }
        };

        axios.get = vi.fn().mockResolvedValue(mockResponse);

        await milkmanApi.getCustomers(milkmanId);

        expect(axios.get).toHaveBeenCalledWith(
          expect.stringContaining(`/milkmen/${milkmanId}/customers`)
        );
      });
    });

    describe('addCustomer', () => {
      it('should call POST /milkmen/:id/customers with customer data', async () => {
        const customerData = {
          full_name: 'Jane Doe',
          mobile_number: '9876543210'
        };

        const mockResponse = {
          data: { customer_id: 1, ...customerData }
        };

        axios.post = vi.fn().mockResolvedValue(mockResponse);

        await milkmanApi.addCustomer(milkmanId, customerData);

        expect(axios.post).toHaveBeenCalledWith(
          expect.stringContaining(`/milkmen/${milkmanId}/customers`),
          customerData
        );
      });
    });

    describe('recordDelivery', () => {
      it('should call POST /milkmen/:id/records with delivery data', async () => {
        const deliveryData = {
          customer_id: 1,
          quantity_liters: 2,
          milk_type: 'cow'
        };

        const mockResponse = {
          data: { record_id: 1, ...deliveryData }
        };

        axios.post = vi.fn().mockResolvedValue(mockResponse);

        await milkmanApi.recordDelivery(milkmanId, deliveryData);

        expect(axios.post).toHaveBeenCalledWith(
          expect.stringContaining(`/milkmen/${milkmanId}/records`),
          deliveryData
        );
      });
    });
  });
});
