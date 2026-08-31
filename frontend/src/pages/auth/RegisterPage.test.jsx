import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/utils';
import RegisterPage from './RegisterPage';
import api from '../../services/api';

vi.mock('../../services/api', () => ({ default: { post: vi.fn() } }));

const navigate = vi.fn();
vi.mock('react-router-dom', async () => ({
  ...(await vi.importActual('react-router-dom')),
  useNavigate: () => navigate
}));

const fillBaseForm = async (user, role = 'customer') => {
  await user.type(screen.getByLabelText(/full name/i), 'Test User');
  await user.type(screen.getByLabelText(/email address/i), 'test@example.com');
  await user.type(screen.getByLabelText(/phone number/i), '9876543210');
  await user.selectOptions(screen.getByLabelText(/account type/i), role);
  if (role === 'customer') await user.type(screen.getByLabelText(/milkman code/i), 'MILK1234');
  else await user.type(screen.getByLabelText(/business name/i), 'Test Dairy');
  await user.type(screen.getByLabelText(/^password/i), 'Password123');
  await user.type(screen.getByLabelText(/confirm password/i), 'Password123');
  await user.click(screen.getByLabelText(/i agree/i));
};

describe('RegisterPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('renders the first registration step and role-specific fields', async () => {
    const user = userEvent.setup();
    renderWithProviders(<RegisterPage />);
    expect(screen.getByRole('button', { name: /send verification code/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/milkman code/i)).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText(/account type/i), 'milkman');
    expect(screen.queryByLabelText(/milkman code/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/business name/i)).toBeInTheDocument();
  });

  it('shows validation errors before requesting an OTP', async () => {
    const user = userEvent.setup();
    renderWithProviders(<RegisterPage />);
    await user.click(screen.getByRole('button', { name: /send verification code/i }));
    expect(await screen.findByText(/full name is required/i)).toBeInTheDocument();
    expect(screen.getByText(/milkman code is required/i)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('requests email OTP and exposes the verification step', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({ data: { challenge_id: 'challenge-1', whatsapp_required: false } });
    renderWithProviders(<RegisterPage />);
    await fillBaseForm(user);
    await user.click(screen.getByRole('button', { name: /send verification code/i }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/auth/register/request-otp', {
      email: 'test@example.com', mobile_number: '9876543210'
    }));
    expect(await screen.findByLabelText(/email verification code/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/whatsapp verification code/i)).not.toBeInTheDocument();
  });

  it('requires WhatsApp OTP when requested by the backend', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValueOnce({ data: { challenge_id: 'challenge-2', whatsapp_required: true } });
    renderWithProviders(<RegisterPage />);
    await fillBaseForm(user);
    await user.click(screen.getByRole('button', { name: /send verification code/i }));
    expect(await screen.findByLabelText(/whatsapp verification code/i)).toBeInTheDocument();
  });

  it('registers a verified customer and stores the session', async () => {
    const user = userEvent.setup();
    api.post
      .mockResolvedValueOnce({ data: { challenge_id: 'challenge-c', whatsapp_required: false } })
      .mockResolvedValueOnce({ data: { user: { id: 9, role: 'customer' }, token: 'customer-token' } });
    renderWithProviders(<RegisterPage />);
    await fillBaseForm(user);
    await user.click(screen.getByRole('button', { name: /send verification code/i }));
    await user.type(await screen.findByLabelText(/email verification code/i), '123456');
    await user.click(screen.getByRole('button', { name: /verify & create account/i }));
    await waitFor(() => expect(api.post).toHaveBeenLastCalledWith('/auth/register/customer', expect.objectContaining({
      challenge_id: 'challenge-c', email_otp: '123456', milkman_code: 'MILK1234'
    })));
    expect(sessionStorage.getItem('token')).toBe('customer-token');
    expect(navigate).toHaveBeenCalledWith('/customer-dashboard');
  });

  it('registers a verified milkman with both verification codes', async () => {
    const user = userEvent.setup();
    api.post
      .mockResolvedValueOnce({ data: { challenge_id: 'challenge-m', whatsapp_required: true } })
      .mockResolvedValueOnce({ data: { user: { id: 4, role: 'milkman' }, token: 'milkman-token' } });
    renderWithProviders(<RegisterPage />);
    await fillBaseForm(user, 'milkman');
    await user.click(screen.getByRole('button', { name: /send verification code/i }));
    await user.type(await screen.findByLabelText(/email verification code/i), '123456');
    await user.type(screen.getByLabelText(/whatsapp verification code/i), '654321');
    await user.click(screen.getByRole('button', { name: /verify & create account/i }));
    await waitFor(() => expect(api.post).toHaveBeenLastCalledWith('/auth/register/milkman', expect.objectContaining({
      challenge_id: 'challenge-m', whatsapp_otp: '654321', business_name: 'Test Dairy'
    })));
    expect(navigate).toHaveBeenCalledWith('/dashboard');
  });

  it('shows request errors returned by the API client', async () => {
    const user = userEvent.setup();
    api.post.mockRejectedValueOnce({ message: 'Email delivery unavailable' });
    renderWithProviders(<RegisterPage />);
    await fillBaseForm(user);
    await user.click(screen.getByRole('button', { name: /send verification code/i }));
    expect(await screen.findByText(/email delivery unavailable/i)).toBeInTheDocument();
  });
});
