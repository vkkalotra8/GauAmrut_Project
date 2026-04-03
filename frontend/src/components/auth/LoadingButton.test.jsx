import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LoadingButton from '../../components/auth/LoadingButton';

describe('LoadingButton', () => {
  it('should render button with children text', () => {
    render(<LoadingButton>Click Me</LoadingButton>);
    
    expect(screen.getByRole('button')).toHaveTextContent('Click Me');
  });

  it('should show loading spinner and text when loading', () => {
    render(<LoadingButton loading>Submit</LoadingButton>);
    
    expect(screen.getByText('Processing...')).toBeInTheDocument();
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('should be disabled when loading prop is true', () => {
    render(<LoadingButton loading>Submit</LoadingButton>);
    
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
    expect(button.className).toContain('disabled:opacity-60');
  });

  it('should be disabled when disabled prop is true', () => {
    render(<LoadingButton disabled>Submit</LoadingButton>);
    
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('should call onClick handler when clicked', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();
    
    render(<LoadingButton onClick={handleClick}>Click</LoadingButton>);
    
    await user.click(screen.getByRole('button'));
    
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('should not call onClick when loading', async () => {
    const user = userEvent.setup();
    const handleClick = vi.fn();
    
    render(<LoadingButton loading onClick={handleClick}>Click</LoadingButton>);
    
    await user.click(screen.getByRole('button'));
    
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('should render with primary variant by default', () => {
    render(<LoadingButton>Submit</LoadingButton>);
    
    const button = screen.getByRole('button');
    expect(button.className).toContain('bg-blue-600');
  });

  it('should render with secondary variant', () => {
    render(<LoadingButton variant="secondary">Submit</LoadingButton>);
    
    const button = screen.getByRole('button');
    expect(button.className).toContain('bg-gray-600');
  });

  it('should render with outline variant', () => {
    render(<LoadingButton variant="outline">Submit</LoadingButton>);
    
    const button = screen.getByRole('button');
    expect(button.className).toContain('bg-white');
    expect(button.className).toContain('border-gray-300');
  });

  it('should render with medium size by default', () => {
    render(<LoadingButton>Submit</LoadingButton>);
    
    const button = screen.getByRole('button');
    expect(button.className).toContain('px-4');
    expect(button.className).toContain('py-2');
  });

  it('should render with small size', () => {
    render(<LoadingButton size="sm">Submit</LoadingButton>);
    
    const button = screen.getByRole('button');
    expect(button.className).toContain('px-3');
    expect(button.className).toContain('py-1.5');
  });

  it('should render with large size', () => {
    render(<LoadingButton size="lg">Submit</LoadingButton>);
    
    const button = screen.getByRole('button');
    expect(button.className).toContain('px-6');
    expect(button.className).toContain('py-3');
  });

  it('should have submit type by default', () => {
    render(<LoadingButton>Submit</LoadingButton>);
    
    expect(screen.getByRole('button')).toHaveAttribute('type', 'submit');
  });

  it('should accept custom type', () => {
    render(<LoadingButton type="button">Click</LoadingButton>);
    
    expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
  });

  it('should apply custom className', () => {
    render(<LoadingButton className="custom-class">Submit</LoadingButton>);
    
    expect(screen.getByRole('button').className).toContain('custom-class');
  });

  it('should show spinner when loading', () => {
    const { container } = render(<LoadingButton loading>Submit</LoadingButton>);
    
    const spinner = container.querySelector('.animate-spin');
    expect(spinner).toBeInTheDocument();
  });

  it('should not show spinner when not loading', () => {
    const { container } = render(<LoadingButton>Submit</LoadingButton>);
    
    const spinner = container.querySelector('.animate-spin');
    expect(spinner).not.toBeInTheDocument();
  });
});
