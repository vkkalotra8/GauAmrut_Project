import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { Provider } from 'react-redux';
import { useAuth } from './useAuth';
import { createMockStore, createMockAuthState } from '../test/utils';

describe('useAuth', () => {
  let store;

  beforeEach(() => {
    localStorage.clear();
  });

  const wrapper = ({ children, testStore }) => (
    <Provider store={testStore || store}>{children}</Provider>
  );

  describe('when user is not authenticated', () => {
    beforeEach(() => {
      store = createMockStore({
        auth: {
          isAuthenticated: false,
          user: null,
          token: null,
          loading: false,
          error: null
        },
        ui: { sidebarOpen: true, theme: 'light' }
      });
    });

    it('should return unauthenticated state', () => {
      const { result } = renderHook(() => useAuth(), { wrapper });

      expect(result.current.isAuthenticated).toBe(false);
      expect(result.current.user).toBeNull();
      expect(result.current.token).toBeNull();
      expect(result.current.loading).toBe(false);
      expect(result.current.error).toBeNull();
    });

    it('should return false for all role checks', () => {
      const { result } = renderHook(() => useAuth(), { wrapper });

      expect(result.current.isMilkman).toBe(false);
      expect(result.current.isCustomer).toBe(false);
      expect(result.current.isAdmin).toBe(false);
    });
  });

  describe('when user is authenticated as milkman', () => {
    beforeEach(() => {
      store = createMockStore(createMockAuthState({ role: 'milkman' }));
    });

    it('should return authenticated state with user data', () => {
      const { result } = renderHook(() => useAuth(), { wrapper });

      expect(result.current.isAuthenticated).toBe(true);
      expect(result.current.user).toMatchObject({
        email: 'test@example.com',
        role: 'milkman'
      });
      expect(result.current.token).toBe('mock-token-123');
    });

    it('should return true for isMilkman', () => {
      const { result } = renderHook(() => useAuth(), { wrapper });

      expect(result.current.isMilkman).toBe(true);
      expect(result.current.isCustomer).toBe(false);
      expect(result.current.isAdmin).toBe(false);
    });
  });

  describe('when user is authenticated as customer', () => {
    beforeEach(() => {
      store = createMockStore(createMockAuthState({ role: 'customer' }));
    });

    it('should return true for isCustomer', () => {
      const { result } = renderHook(() => useAuth(), { wrapper });

      expect(result.current.isCustomer).toBe(true);
      expect(result.current.isMilkman).toBe(false);
      expect(result.current.isAdmin).toBe(false);
    });
  });

  describe('when user is authenticated as admin', () => {
    beforeEach(() => {
      store = createMockStore(createMockAuthState({ role: 'admin' }));
    });

    it('should return true for isAdmin', () => {
      const { result } = renderHook(() => useAuth(), { wrapper });

      expect(result.current.isAdmin).toBe(true);
      expect(result.current.isMilkman).toBe(false);
      expect(result.current.isCustomer).toBe(false);
    });
  });

  describe('logout', () => {
    beforeEach(() => {
      store = createMockStore(createMockAuthState());
      localStorage.setItem('token', 'test-token');
      localStorage.setItem('user', JSON.stringify({ id: 1 }));
    });

    it('should clear localStorage and dispatch logout action', () => {
      const { result } = renderHook(() => useAuth(), { wrapper });

      act(() => result.current.logout());

      expect(localStorage.getItem('token')).toBeNull();
      expect(localStorage.getItem('user')).toBeNull();
      
      // Check that state was updated
      const currentState = store.getState().auth;
      expect(currentState.isAuthenticated).toBe(false);
      expect(currentState.user).toBeNull();
      expect(currentState.token).toBeNull();
    });
  });

  describe('loading and error states', () => {
    it('should return loading state when loading', () => {
      store = createMockStore({
        auth: {
          isAuthenticated: false,
          user: null,
          token: null,
          loading: true,
          error: null
        },
        ui: { sidebarOpen: true, theme: 'light' }
      });

      const { result } = renderHook(() => useAuth(), { wrapper });

      expect(result.current.loading).toBe(true);
    });

    it('should return error when error exists', () => {
      const errorMessage = 'Authentication failed';
      store = createMockStore({
        auth: {
          isAuthenticated: false,
          user: null,
          token: null,
          loading: false,
          error: errorMessage
        },
        ui: { sidebarOpen: true, theme: 'light' }
      });

      const { result } = renderHook(() => useAuth(), { wrapper });

      expect(result.current.error).toBe(errorMessage);
    });
  });
});
