import { beforeEach, describe, expect, it, vi } from 'vitest';

const { client } = vi.hoisted(() => ({
  client: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() }
    }
  }
}));

vi.mock('axios', () => ({ default: { create: vi.fn(() => client) } }));

import { authApi, customerApi, milkmanApi } from './api';

describe('API service routes', () => {
  beforeEach(() => vi.clearAllMocks());

  it('uses the login and logout endpoints', async () => {
    const credentials = { email: 'test@example.com', password: 'Password123' };
    await authApi.login(credentials);
    await authApi.logout();
    expect(client.post).toHaveBeenNthCalledWith(1, '/auth/login', credentials);
    expect(client.post).toHaveBeenNthCalledWith(2, '/auth/logout');
  });

  it('uses role-specific registration endpoints', async () => {
    await authApi.registerMilkman({ email: 'milkman@example.com' });
    await authApi.registerCustomer({ email: 'customer@example.com' });
    expect(client.post).toHaveBeenCalledWith('/auth/register/milkman', { email: 'milkman@example.com' });
    expect(client.post).toHaveBeenCalledWith('/auth/register/customer', { email: 'customer@example.com' });
  });

  it('passes customer query params and payloads to the configured client', async () => {
    await customerApi.getRecords(7, { page: 2 });
    await customerApi.createOrder(7, { product_id: 4, quantity: 2 });
    expect(client.get).toHaveBeenCalledWith('/customers/7/records', { params: { page: 2 } });
    expect(client.post).toHaveBeenCalledWith('/customers/7/orders', { product_id: 4, quantity: 2 });
  });

  it('passes milkman identifiers and payloads to the configured client', async () => {
    await milkmanApi.getCustomers(3, { active: true });
    await milkmanApi.addCustomer(3, { full_name: 'Customer' });
    expect(client.get).toHaveBeenCalledWith('/milkmen/3/customers', { params: { active: true } });
    expect(client.post).toHaveBeenCalledWith('/milkmen/3/customers', { full_name: 'Customer' });
  });
});
