import { describe, it, expect, beforeEach, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/utils';
import RegisterPage from './RegisterPage';
import * as api from '../../services/api';

// Mock the API module
vi.mock('../../services/api', () => ({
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
    useNavigate: () => mockNavigate
  };
});

describe('RegisterPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  describe('Form Rendering', () => {
    it('should render registration form with all fields', () => {
      renderWithProviders(<RegisterPage />);

      expect(screen.getByRole('heading', { name: /create account/i })).toBeInTheDocument();
      expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/phone number/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/account type/i)).toBeInTheDocument();
      expect(screen.getByLabelText('Password')).toBeInTheDocument();
      expect(screen.getByLabelText(/confirm password/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument();
    });

    it('should display customer-specific field by default', () => {
      renderWithProviders(<RegisterPage />);
      expect(screen.getByLabelText(/milkman code/i)).toBeInTheDocument();
    });

    it('should display milkman-specific field when milkman role selected', async () => {
      const user = userEvent.setup();
      renderWithProviders(<RegisterPage />);

      const roleSelect = screen.getByLabelText(/account type/i);
      await user.selectOptions(roleSelect, 'milkman');

      expect(screen.getByLabelText(/business name/i)).toBeInTheDocument();
      expect(screen.queryByLabelText(/milkman code/i)).not.toBeInTheDocument();
    });

    it('should show link to login page', () => {
      renderWithProviders(<RegisterPage />);
      const loginLink = screen.getByRole('link', { name: /login here/i });
      expect(loginLink).toHaveAttribute('href', '/auth/login');
    });
  });

  describe('Form Validation', () => {
    it('should show validation errors for empty required fields', async () => {
      const user = userEvent.setup();
      renderWithProviders(<RegisterPage />);

      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/full name is required/i)).toBeInTheDocument();
        expect(screen.getByText(/email is required/i)).toBeInTheDocument();
        expect(screen.getByText(/phone number is required/i)).toBeInTheDocument();
        expect(screen.getByText(/password is required/i)).toBeInTheDocument();
      });
    });

    it('should validate email format', async () => {
      const user = userEvent.setup();
      renderWithProviders(<RegisterPage />);

      const emailInput = screen.getByLabelText(/email address/i);
      await user.type(emailInput, 'invalidemail');

      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/invalid email format/i)).toBeInTheDocument();
      });
    });

    it('should validate phone number format', async () => {
      const user = userEvent.setup();
      renderWithProviders(<RegisterPage />);

      const phoneInput = screen.getByLabelText(/phone number/i);
      await user.type(phoneInput, '123');

      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/phone number must be 10 digits/i)).toBeInTheDocument();
      });
    });

    it('should validate password strength', async () => {
      const user = userEvent.setup();
      renderWithProviders(<RegisterPage />);

      const passwordInput = screen.getByLabelText('Password');
      await user.type(passwordInput, 'weak');

      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/password must be at least 8 characters/i)).toBeInTheDocument();
      });
    });

    it('should validate password confirmation', async () => {
      const user = userEvent.setup();
      renderWithProviders(<RegisterPage />);

      const passwordInput = screen.getByLabelText('Password');
      const confirmPasswordInput = screen.getByLabelText(/confirm password/i);

      await user.type(passwordInput, 'Password123');
      await user.type(confirmPasswordInput, 'Password456');

      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
      });
    });

    it('should validate terms acceptance', async () => {
      const user = userEvent.setup();
      renderWithProviders(<RegisterPage />);

      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/you must accept the terms and conditions/i)).toBeInTheDocument();
      });
    });

    it('should validate business name for milkman role', async () => {
      const user = userEvent.setup();
      renderWithProviders(<RegisterPage />);

      const roleSelect = screen.getByLabelText(/account type/i);
      await user.selectOptions(roleSelect, 'milkman');

      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/business name is required/i)).toBeInTheDocument();
      });
    });

    it('should validate milkman code for customer role', async () => {
      const user = userEvent.setup();
      renderWithProviders(<RegisterPage />);

      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/milkman code is required/i)).toBeInTheDocument();
      });
    });

    it('should clear field error when user starts typing', async () => {
      const user = userEvent.setup();
      renderWithProviders(<RegisterPage />);

      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/full name is required/i)).toBeInTheDocument();
      });

      const nameInput = screen.getByLabelText(/full name/i);
      await user.type(nameInput, 'John');

      expect(screen.queryByText(/full name is required/i)).not.toBeInTheDocument();
    });
  });

  describe('Successful Registration', () => {
    it('should register customer successfully and navigate to customer dashboard', async () => {
      const user = userEvent.setup();
      const mockResponse = {
        data: {
          data: {
            user: { 
              id: 1, 
              customer_id: 100,
              name: 'John Doe', 
              email: 'john@example.com',
              role: 'customer' 
            },
            token: 'mock-token-123'
          }
        }
      };
      api.default.post.mockResolvedValueOnce(mockResponse);

      renderWithProviders(<RegisterPage />);

      await user.type(screen.getByLabelText(/full name/i), 'John Doe');
      await user.type(screen.getByLabelText(/email address/i), 'john@example.com');
      await user.type(screen.getByLabelText(/phone number/i), '9876543210');
      await user.type(screen.getByLabelText(/milkman code/i), 'MM7K9X2L');
      await user.type(screen.getByLabelText('Password'), 'Password123');
      await user.type(screen.getByLabelText(/confirm password/i), 'Password123');
      await user.click(screen.getByLabelText(/i agree to the/i));

      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(api.default.post).toHaveBeenCalledWith('/auth/register/customer', {
          full_name: 'John Doe',
          mobile_number: '9876543210',
          email: 'john@example.com',
          password: 'Password123',
          milkman_code: 'MM7K9X2L',
          start_date: expect.any(String)
        });
        expect(mockNavigate).toHaveBeenCalledWith('/customer/100/dashboard');
      });
    });

    it('should register milkman successfully and navigate to milkman dashboard', async () => {
      const user = userEvent.setup();
      const mockResponse = {
        data: {
          data: {
            user: { 
              id: 2, 
              milkman_id: 200,
              name: 'Mike Owner', 
              email: 'mike@example.com',
              role: 'milkman' 
            },
            token: 'mock-token-456'
          }
        }
      };
      api.default.post.mockResolvedValueOnce(mockResponse);

      renderWithProviders(<RegisterPage />);

      await user.type(screen.getByLabelText(/full name/i), 'Mike Owner');
      await user.type(screen.getByLabelText(/email address/i), 'mike@example.com');
      await user.type(screen.getByLabelText(/phone number/i), '9876543210');
      
      const roleSelect = screen.getByLabelText(/account type/i);
      await user.selectOptions(roleSelect, 'milkman');
      
      await user.type(screen.getByLabelText(/business name/i), 'Fresh Dairy');
      await user.type(screen.getByLabelText('Password'), 'Password123');
      await user.type(screen.getByLabelText(/confirm password/i), 'Password123');
      await user.click(screen.getByLabelText(/i agree to the/i));

      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(api.default.post).toHaveBeenCalledWith('/auth/register/milkman', {
          full_name: 'Mike Owner',
          mobile_number: '9876543210',
          email: 'mike@example.com',
          password: 'Password123',
          business_name: 'Fresh Dairy'
        });
        expect(mockNavigate).toHaveBeenCalledWith('/milkman/200/dashboard');
      });
    });

    it('should store token and user in localStorage on successful registration', async () => {
      const user = userEvent.setup();
      const mockResponse = {
        data: {
          data: {
            user: { 
              id: 1, 
              customer_id: 100,
              name: 'John Doe', 
              email: 'john@example.com',
              role: 'customer' 
            },
            token: 'mock-token-123'
          }
        }
      };
      api.default.post.mockResolvedValueOnce(mockResponse);

      renderWithProviders(<RegisterPage />);

      await user.type(screen.getByLabelText(/full name/i), 'John Doe');
      await user.type(screen.getByLabelText(/email address/i), 'john@example.com');
      await user.type(screen.getByLabelText(/phone number/i), '9876543210');
      await user.type(screen.getByLabelText(/milkman code/i), 'MM7K9X2L');
      await user.type(screen.getByLabelText('Password'), 'Password123');
      await user.type(screen.getByLabelText(/confirm password/i), 'Password123');
      await user.click(screen.getByLabelText(/i agree to the/i));

      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(localStorage.getItem('token')).toBe('mock-token-123');
        const storedUser = JSON.parse(localStorage.getItem('user'));
        expect(storedUser.email).toBe('john@example.com');
      });
    });
  });

  describe('Registration Error Handling', () => {
    it('should display error message on failed registration', async () => {
      const user = userEvent.setup();
      api.default.post.mockRejectedValueOnce({
        response: {
          data: {
            message: 'Email already exists'
          }
        }
      });

      renderWithProviders(<RegisterPage />);

      await user.type(screen.getByLabelText(/full name/i), 'John Doe');
      await user.type(screen.getByLabelText(/email address/i), 'john@example.com');
      await user.type(screen.getByLabelText(/phone number/i), '9876543210');
      await user.type(screen.getByLabelText(/milkman code/i), 'MM7K9X2L');
      await user.type(screen.getByLabelText('Password'), 'Password123');
      await user.type(screen.getByLabelText(/confirm password/i), 'Password123');
      await user.click(screen.getByLabelText(/i agree to the/i));

      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/email already exists/i)).toBeInTheDocument();
      });
    });

    it('should display generic error message when error details not available', async () => {
      const user = userEvent.setup();
      api.default.post.mockRejectedValueOnce(new Error('Network error'));

      renderWithProviders(<RegisterPage />);

      await user.type(screen.getByLabelText(/full name/i), 'John Doe');
      await user.type(screen.getByLabelText(/email address/i), 'john@example.com');
      await user.type(screen.getByLabelText(/phone number/i), '9876543210');
      await user.type(screen.getByLabelText(/milkman code/i), 'MM7K9X2L');
      await user.type(screen.getByLabelText('Password'), 'Password123');
      await user.type(screen.getByLabelText(/confirm password/i), 'Password123');
      await user.click(screen.getByLabelText(/i agree to the/i));

      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/registration failed/i)).toBeInTheDocument();
      });
    });
  });

  describe('Loading State', () => {
    it('should show loading state during registration', async () => {
      const user = userEvent.setup();
      api.default.post.mockImplementation(() => new Promise(() => {})); // Never resolves

      renderWithProviders(<RegisterPage />);

      await user.type(screen.getByLabelText(/full name/i), 'John Doe');
      await user.type(screen.getByLabelText(/email address/i), 'john@example.com');
      await user.type(screen.getByLabelText(/phone number/i), '9876543210');
      await user.type(screen.getByLabelText(/milkman code/i), 'MM7K9X2L');
      await user.type(screen.getByLabelText('Password'), 'Password123');
      await user.type(screen.getByLabelText(/confirm password/i), 'Password123');
      await user.click(screen.getByLabelText(/i agree to the/i));

      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/processing/i)).toBeInTheDocument();
      });
    });
  });

  describe('Role Switching', () => {
    it('should clear role-specific validation errors when switching roles', async () => {
      const user = userEvent.setup();
      renderWithProviders(<RegisterPage />);

      // Submit with customer role to trigger milkman code error
      const submitButton = screen.getByRole('button', { name: /create account/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/milkman code is required/i)).toBeInTheDocument();
      });

      // Switch to milkman role
      const roleSelect = screen.getByLabelText(/account type/i);
      await user.selectOptions(roleSelect, 'milkman');

      // Customer field should be hidden
      expect(screen.queryByLabelText(/milkman code/i)).not.toBeInTheDocument();
      
      // Now submit to trigger business name error
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/business name is required/i)).toBeInTheDocument();
      });
    });
  });
});
