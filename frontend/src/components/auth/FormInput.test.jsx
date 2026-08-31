import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FormInput from '../../components/auth/FormInput';

describe('FormInput', () => {
  const defaultProps = {
    label: 'Email',
    name: 'email',
    value: '',
    onChange: vi.fn(),
    type: 'text'
  };

  it('should render input field with label', () => {
    render(<FormInput {...defaultProps} />);
    
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toBeInTheDocument();
  });

  it('should display required asterisk when required prop is true', () => {
    render(<FormInput {...defaultProps} required />);
    
    const label = screen.getByText('Email');
    expect(label.querySelector('span')).toHaveTextContent('*');
  });

  it('should render with placeholder', () => {
    render(<FormInput {...defaultProps} placeholder="Enter your email" />);
    
    expect(screen.getByPlaceholderText('Enter your email')).toBeInTheDocument();
  });

  it('should display error message when error prop is provided', () => {
    const errorMessage = 'Email is required';
    render(<FormInput {...defaultProps} error={errorMessage} />);
    
    expect(screen.getByText(errorMessage)).toBeInTheDocument();
  });

  it('should apply error styles when error exists', () => {
    render(<FormInput {...defaultProps} error="Error message" />);
    
    const input = screen.getByRole('textbox');
    expect(input.className).toContain('border-red-500');
  });

  it('should call onChange handler when input value changes', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    
    render(<FormInput {...defaultProps} onChange={handleChange} />);
    
    const input = screen.getByRole('textbox');
    await user.type(input, 'test@example.com');
    
    expect(handleChange).toHaveBeenCalled();
  });

  it('should be disabled when disabled prop is true', () => {
    render(<FormInput {...defaultProps} disabled />);
    
    const input = screen.getByRole('textbox');
    expect(input).toBeDisabled();
    expect(input.className).toContain('bg-slate-100');
    expect(input.className).toContain('cursor-not-allowed');
  });

  it('should render with correct input type', () => {
    const { rerender } = render(<FormInput {...defaultProps} type="password" />);
    
    let input = screen.getByLabelText('Email');
    expect(input).toHaveAttribute('type', 'password');
    
    rerender(<FormInput {...defaultProps} type="email" />);
    input = screen.getByLabelText('Email');
    expect(input).toHaveAttribute('type', 'email');
  });

  it('should apply maxLength constraint', () => {
    render(<FormInput {...defaultProps} maxLength={10} />);
    
    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('maxLength', '10');
  });

  it('should apply minLength constraint', () => {
    render(<FormInput {...defaultProps} minLength={5} />);
    
    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('minLength', '5');
  });

  it('should apply pattern constraint', () => {
    const pattern = '[0-9]{10}';
    render(<FormInput {...defaultProps} pattern={pattern} />);
    
    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('pattern', pattern);
  });

  it('should render with autoComplete attribute', () => {
    render(<FormInput {...defaultProps} autoComplete="email" />);
    
    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('autoComplete', 'email');
  });

  it('should display controlled value', () => {
    render(<FormInput {...defaultProps} value="test value" />);
    
    const input = screen.getByRole('textbox');
    expect(input).toHaveValue('test value');
  });

  it('should render without label when label prop is not provided', () => {
    const { container } = render(
      <FormInput name="test" value="" onChange={vi.fn()} />
    );
    
    expect(container.querySelector('label')).not.toBeInTheDocument();
  });

  it('should have proper accessibility attributes', () => {
    render(<FormInput {...defaultProps} />);
    
    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('id', 'email');
    expect(input).toHaveAttribute('name', 'email');
  });
});
