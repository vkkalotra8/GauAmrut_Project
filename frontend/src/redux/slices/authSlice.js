import { createSlice } from '@reduxjs/toolkit';
import { clearAuthSession, getAuthToken, getAuthUser, setAuthSession } from '../../utils/authStorage';

const initialState = {
  isAuthenticated: !!getAuthToken(),
  user: getAuthUser(),
  token: getAuthToken() || null,
  loading: false,
  error: null
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    // Login success
    loginSuccess: (state, action) => {
      state.isAuthenticated = true;
      state.user = action.payload.user;
      state.token = action.payload.token;
      state.loading = false;
      state.error = null;
      setAuthSession({
        token: action.payload.token,
        user: action.payload.user,
        remember: Boolean(action.payload.rememberMe)
      });
    },

    // Login failure
    loginFailure: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },

    // Logout
    logout: (state) => {
      state.isAuthenticated = false;
      state.user = null;
      state.token = null;
      state.error = null;
      clearAuthSession();
    },

    // Set loading
    setLoading: (state, action) => {
      state.loading = action.payload;
    },

    // Set error
    setError: (state, action) => {
      state.error = action.payload;
    },

    // Clear error
    clearError: (state) => {
      state.error = null;
    },

    // Update user
    updateUser: (state, action) => {
      state.user = { ...state.user, ...action.payload };
      setAuthSession({ token: state.token, user: state.user });
    }
  }
});

export const { loginSuccess, loginFailure, logout, setLoading, setError, clearError, updateUser } =
  authSlice.actions;

export default authSlice.reducer;
