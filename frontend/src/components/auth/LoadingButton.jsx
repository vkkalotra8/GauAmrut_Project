import React from 'react';

function LoadingButton({
  children,
  loading = false,
  disabled = false,
  type = 'submit',
  variant = 'primary',
  size = 'md',
  className = '',
  onClick
}) {
  const variants = {
    primary: 'btn-primary',
    secondary: 'btn-secondary',
    outline: 'btn-outline'
  };

  const sizes = {
    sm: 'px-3 py-2 text-xs',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-5 py-3 text-sm'
  };

  return (
    <button
      type={type}
      disabled={loading || disabled}
      className={`${variants[variant] || variants.primary} ${sizes[size] || sizes.md} w-full ${className}`}
      onClick={onClick}
    >
      {loading && (
        <span className="inline-block h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
      )}
      <span>{loading ? 'Processing...' : children}</span>
    </button>
  );
}

export default LoadingButton;
