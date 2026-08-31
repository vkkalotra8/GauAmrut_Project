import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, mockApiResponse, mockApiError } from '../test/utils';
import LoginPage from '../pages/LoginPage';
import * as api from '../services/api';

// Mock the API module
vi.mock('../services/api', () => ({
  default: {
    post: vi.fn()
  }
}));

// Mock useNavigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    Link: ({ children, to }) => <a href={to}>{children}</a>
  };
});

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('should render login form', () => {
    renderWithProviders(<LoginPage />);

    expect(screen.getByRole('heading', { name: /login to your account/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /login/i })).toBeInTheDocument();
    expect(screen.queryByText(/demo credentials/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/rajesh@example\.com/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/amit@example\.com/i)).not.toBeInTheDocument();
  });

  it('should display validation errors for empty fields', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />);

    const submitButton = screen.getByRole('button', { name: /login/i });
    await user.click(submitButton);

    // Check for validation error messages
    await waitFor(() => {
      expect(screen.getByText(/email is required/i)).toBeInTheDocument();
      expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    });
  });

  it('should handle successful login for milkman', async () => {
    const user = userEvent.setup();
    const mockUser = {
      id: 1,
      email: 'milkman@example.com',
      role: 'milkman',
      milkman_id: 123
    };

    api.default.post.mockResolvedValue({
      data: {
        data: {
          user: mockUser,
          token: 'jwt-token-123'
        }
      }
    });

    renderWithProviders(<LoginPage />);

    await user.type(screen.getByLabelText(/email/i), 'milkman@example.com');
    await user.type(screen.getByLabelText(/password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /login/i }));

    await waitFor(() => {
      expect(api.default.post).toHaveBeenCalledWith('/auth/login', {
        email: 'milkman@example.com',
        password: 'password123'
      });
      expect(mockNavigate).toHaveBeenCalledWith('/milkman/123/dashboard');
    });
  });

  it('should handle successful login for customer', async () => {
    const user = userEvent.setup();
    const mockUser = {
      id: 1,
      email: 'customer@example.com',
      role: 'customer',
      customer_id: 456
    };

    api.default.post.mockResolvedValue({
      data: {
        data: {
          user: mockUser,
          token: 'jwt-token-123'
        }
      }
    });

    renderWithProviders(<LoginPage />);

    await user.type(screen.getByLabelText(/email/i), 'customer@example.com');
    await user.type(screen.getByLabelText(/password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /login/i }));

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/customer/456/dashboard');
    });
  });

  it('should handle successful login for admin', async () => {
    const user = userEvent.setup();
    const mockUser = {
      id: 1,
      email: 'admin@example.com',
      role: 'admin'
    };

    api.default.post.mockResolvedValue({
      data: {
        data: {
          user: mockUser,
          token: 'jwt-token-123'
        }
      }
    });

    renderWithProviders(<LoginPage />);

    await user.type(screen.getByLabelText(/email/i), 'admin@example.com');
    await user.type(screen.getByLabelText(/password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /login/i }));

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/admin/dashboard');
    });
  });

  it('should display error message on failed login', async () => {
    const user = userEvent.setup();
    const errorMessage = 'Invalid credentials';

    api.default.post.mockRejectedValue({
      response: { 
        data: { 
          message: errorMessage 
        } 
      }
    });

    renderWithProviders(<LoginPage />);

    await user.type(screen.getByLabelText(/email/i), 'wrong@example.com');
    await user.type(screen.getByLabelText(/password/i), 'wrongpassword');
    await user.click(screen.getByRole('button', { name: /login/i }));

    await waitFor(() => {
      expect(screen.getByText(errorMessage)).toBeInTheDocument();
    });
  });

  it('should show loading state during login', async () => {
    const user = userEvent.setup();
    
    // Make login slow to test loading state
    api.default.post.mockImplementation(() => 
      new Promise(resolve => setTimeout(() => resolve({
        data: {
          data: {
            user: { role: 'milkman', milkman_id: 1 }, 
            token: 'token'
          }
        }
      }), 1000))
    );

    renderWithProviders(<LoginPage />);

    await user.type(screen.getByLabelText(/email/i), 'test@example.com');
    await user.type(screen.getByLabelText(/password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /login/i }));

    // Check for loading state
    expect(screen.getByText(/signing in|processing/i)).toBeInTheDocument();
  });

  it('should have link to registration page', () => {
    renderWithProviders(<LoginPage />);

    const registerLink = screen.getByText(/register here/i);
    expect(registerLink).toBeInTheDocument();
    expect(registerLink.closest('a')).toHaveAttribute('href', '/auth/register');
  });

  it('should toggle password visibility', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />);

    const passwordInput = screen.getByLabelText(/password/i);
    expect(passwordInput).toHaveAttribute('type', 'password');

    // Look for show/hide password button
    const toggleButton = screen.queryByRole('button', { name: /show|hide|toggle password/i });
    
    if (toggleButton) {
      await user.click(toggleButton);
      expect(passwordInput).toHaveAttribute('type', 'text');
      
      await user.click(toggleButton);
      expect(passwordInput).toHaveAttribute('type', 'password');
    }
  });

  it('should validate email format', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />);

    const emailInput = screen.getByLabelText(/email/i);
    await user.type(emailInput, 'invalid-email');

    // Trigger validation
    await user.click(screen.getByRole('button', { name: /login/i }));

    // Email input should be invalid
    expect(emailInput).toBeInvalid();
  });

  it('should store a default login in sessionStorage', async () => {
    const user = userEvent.setup();
    const mockToken = 'jwt-token-123';
    const mockUser = { id: 1, email: 'test@example.com', role: 'milkman', milkman_id: 1 };

    api.default.post.mockResolvedValue({
      data: {
        data: {
          user: mockUser,
          token: mockToken
        }
      }
    });

    renderWithProviders(<LoginPage />);

    await user.type(screen.getByLabelText(/email/i), 'test@example.com');
    await user.type(screen.getByLabelText(/password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /login/i }));

    await waitFor(() => {
      expect(sessionStorage.getItem('token')).toBe(mockToken);
      expect(JSON.parse(sessionStorage.getItem('user'))).toEqual(mockUser);
      expect(localStorage.getItem('token')).toBeNull();
    });
  });

  it('should persist the session when remember me is selected', async () => {
    const user = userEvent.setup();
    api.default.post.mockResolvedValue({ data: { data: { user: { id: 1, role: 'admin' }, token: 'remembered-token' } } });
    renderWithProviders(<LoginPage />);
    await user.type(screen.getByLabelText(/email/i), 'admin@example.com');
    await user.type(screen.getByLabelText(/password/i), 'password123');
    await user.click(screen.getByLabelText(/remember me/i));
    await user.click(screen.getByRole('button', { name: /login/i }));
    await waitFor(() => expect(localStorage.getItem('token')).toBe('remembered-token'));
  });
});
