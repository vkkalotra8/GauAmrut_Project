import React from 'react';
import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../redux/slices/authSlice';
import uiReducer from '../redux/slices/uiSlice';

/**
 * Create a mock Redux store for testing
 * @param {Object} preloadedState - Initial state for the store
 * @returns {Object} Redux store
 */
export function createMockStore(preloadedState = {}) {
  return configureStore({
    reducer: {
      auth: authReducer,
      ui: uiReducer
    },
    preloadedState
  });
}

/**
 * Render a component with Redux Provider and Router
 * @param {React.ReactElement} ui - Component to render
 * @param {Object} options - Render options
 * @returns {Object} Render result
 */
export function renderWithProviders(
  ui,
  {
    preloadedState = {},
    store = createMockStore(preloadedState),
    ...renderOptions
  } = {}
) {
  function Wrapper({ children }) {
    return (
      <Provider store={store}>
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          {children}
        </BrowserRouter>
      </Provider>
    );
  }

  return { store, ...render(ui, { wrapper: Wrapper, ...renderOptions }) };
}

/**
 * Create a mock authenticated user
 * @param {Object} overrides - User properties to override
 * @returns {Object} Mock user
 */
export function createMockUser(overrides = {}) {
  return {
    id: 1,
    email: 'test@example.com',
    role: 'milkman',
    milkman_id: 1,
    customer_id: null,
    ...overrides
  };
}

/**
 * Create a mock authenticated state
 * @param {Object} userOverrides - User properties to override
 * @returns {Object} Mock auth state
 */
export function createMockAuthState(userOverrides = {}) {
  return {
    auth: {
      isAuthenticated: true,
      user: createMockUser(userOverrides),
      token: 'mock-token-123',
      loading: false,
      error: null
    },
    ui: {
      sidebarOpen: true,
      theme: 'light'
    }
  };
}

/**
 * Create mock customer user
 * @returns {Object} Mock customer user
 */
export function createMockCustomer() {
  return createMockUser({
    role: 'customer',
    customer_id: 1,
    milkman_id: 1
  });
}

/**
 * Create mock milkman user
 * @returns {Object} Mock milkman user
 */
export function createMockMilkman() {
  return createMockUser({
    role: 'milkman',
    milkman_id: 1,
    customer_id: null
  });
}

/**
 * Create mock admin user
 * @returns {Object} Mock admin user
 */
export function createMockAdmin() {
  return createMockUser({
    role: 'admin',
    milkman_id: null,
    customer_id: null
  });
}

/**
 * Mock API response
 * @param {*} data - Response data
 * @param {number} status - Response status code
 * @returns {Promise} Mock response
 */
export function mockApiResponse(data, status = 200) {
  return Promise.resolve({
    data,
    status,
    statusText: 'OK',
    headers: {},
    config: {}
  });
}

/**
 * Mock API error
 * @param {string} message - Error message
 * @param {number} status - Error status code
 * @returns {Promise} Mock error
 */
export function mockApiError(message = 'API Error', status = 500) {
  return Promise.reject({
    response: {
      data: { message },
      status,
      statusText: 'Error'
    },
    message
  });
}

/**
 * Wait for async updates
 * @param {number} ms - Milliseconds to wait
 * @returns {Promise} Promise that resolves after delay
 */
export function waitFor(ms = 0) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Re-export testing library utilities
export * from '@testing-library/react';
export { default as userEvent } from '@testing-library/user-event';
