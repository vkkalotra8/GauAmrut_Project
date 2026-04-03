import { describe, it, expect, beforeEach, vi } from 'vitest';
import authReducer, {
  loginSuccess,
  loginFailure,
  logout,
  setLoading,
  setError,
  clearError,
  updateUser
} from '../../redux/slices/authSlice';

describe('authSlice', () => {
  let initialState;

  beforeEach(() => {
    // Clear localStorage before each test
    localStorage.clear();
    
    initialState = {
      isAuthenticated: false,
      user: null,
      token: null,
      loading: false,
      error: null
    };
  });

  describe('initial state', () => {
    it('should return the initial state when localStorage is empty', () => {
      const state = authReducer(undefined, { type: 'unknown' });
      expect(state.isAuthenticated).toBe(false);
      expect(state.user).toBeNull();
      expect(state.token).toBeNull();
    });
  });

  describe('loginSuccess', () => {
    it('should handle successful login', () => {
      const mockUser = { id: 1, email: 'test@example.com', role: 'milkman' };
      const mockToken = 'test-token-123';
      
      const state = authReducer(initialState, loginSuccess({ user: mockUser, token: mockToken }));
      
      expect(state.isAuthenticated).toBe(true);
      expect(state.user).toEqual(mockUser);
      expect(state.token).toBe(mockToken);
      expect(state.loading).toBe(false);
      expect(state.error).toBeNull();
      
      // Check localStorage
      expect(localStorage.getItem('token')).toBe(mockToken);
      expect(JSON.parse(localStorage.getItem('user'))).toEqual(mockUser);
    });

    it('should clear any existing errors', () => {
      const stateWithError = { ...initialState, error: 'Previous error' };
      const state = authReducer(
        stateWithError,
        loginSuccess({ user: { id: 1 }, token: 'token' })
      );
      
      expect(state.error).toBeNull();
    });
  });

  describe('loginFailure', () => {
    it('should handle login failure', () => {
      const errorMessage = 'Invalid credentials';
      const state = authReducer(initialState, loginFailure(errorMessage));
      
      expect(state.loading).toBe(false);
      expect(state.error).toBe(errorMessage);
      expect(state.isAuthenticated).toBe(false);
    });
  });

  describe('logout', () => {
    it('should handle logout', () => {
      const authState = {
        isAuthenticated: true,
        user: { id: 1, email: 'test@example.com' },
        token: 'test-token',
        loading: false,
        error: null
      };
      
      localStorage.setItem('token', 'test-token');
      localStorage.setItem('user', JSON.stringify({ id: 1 }));
      
      const state = authReducer(authState, logout());
      
      expect(state.isAuthenticated).toBe(false);
      expect(state.user).toBeNull();
      expect(state.token).toBeNull();
      expect(state.error).toBeNull();
      
      // Check localStorage is cleared
      expect(localStorage.getItem('token')).toBeNull();
      expect(localStorage.getItem('user')).toBeNull();
    });
  });

  describe('setLoading', () => {
    it('should set loading to true', () => {
      const state = authReducer(initialState, setLoading(true));
      expect(state.loading).toBe(true);
    });

    it('should set loading to false', () => {
      const loadingState = { ...initialState, loading: true };
      const state = authReducer(loadingState, setLoading(false));
      expect(state.loading).toBe(false);
    });
  });

  describe('setError', () => {
    it('should set error message', () => {
      const errorMessage = 'Something went wrong';
      const state = authReducer(initialState, setError(errorMessage));
      expect(state.error).toBe(errorMessage);
    });
  });

  describe('clearError', () => {
    it('should clear error message', () => {
      const stateWithError = { ...initialState, error: 'Some error' };
      const state = authReducer(stateWithError, clearError());
      expect(state.error).toBeNull();
    });
  });

  describe('updateUser', () => {
    it('should update user data', () => {
      const authState = {
        ...initialState,
        isAuthenticated: true,
        user: { id: 1, email: 'old@example.com', role: 'milkman' },
        token: 'token'
      };
      
      const updates = { email: 'new@example.com', phone: '1234567890' };
      const state = authReducer(authState, updateUser(updates));
      
      expect(state.user).toEqual({
        id: 1,
        email: 'new@example.com',
        role: 'milkman',
        phone: '1234567890'
      });
      
      // Check localStorage is updated
      const storedUser = JSON.parse(localStorage.getItem('user'));
      expect(storedUser.email).toBe('new@example.com');
      expect(storedUser.phone).toBe('1234567890');
    });

    it('should preserve existing user properties', () => {
      const authState = {
        ...initialState,
        user: { id: 1, email: 'test@example.com', role: 'customer', name: 'John' }
      };
      
      const state = authReducer(authState, updateUser({ email: 'new@example.com' }));
      
      expect(state.user.id).toBe(1);
      expect(state.user.role).toBe('customer');
      expect(state.user.name).toBe('John');
      expect(state.user.email).toBe('new@example.com');
    });
  });
});
