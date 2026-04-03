import { useSelector, useDispatch } from 'react-redux';
import { logout } from '../redux/slices/authSlice';
import { clearAuthSession } from '../utils/authStorage';

/**
 * Custom hook for accessing authentication state and actions
 * Provides auth state and helper functions
 */
export function useAuth() {
  const dispatch = useDispatch();
  const auth = useSelector((state) => state.auth);

  const handleLogout = () => {
    dispatch(logout());
    clearAuthSession();
  };

  return {
    isAuthenticated: auth.isAuthenticated,
    user: auth.user,
    token: auth.token,
    loading: auth.loading,
    error: auth.error,
    logout: handleLogout,
    isMilkman: auth.user?.role === 'milkman',
    isCustomer: auth.user?.role === 'customer',
    isAdmin: auth.user?.role === 'admin'
  };
}
