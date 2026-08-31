import React from 'react';

function FormInput({
  label,
  type = 'text',
  name,
  value,
  onChange,
  error,
  placeholder,
  disabled = false,
  required = false,
  autoComplete,
  pattern,
  maxLength,
  minLength,
  inputMode,
  min,
  max,
  step
}) {
  return (
    <div className="mb-4">
      {label && (
        <label htmlFor={name} className="mb-2 block text-sm font-medium text-slate-700">
          {label}
          {required && <span className="text-red-500">*</span>}
        </label>
      )}

      <input
        id={name}
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete={autoComplete}
        pattern={pattern}
        maxLength={maxLength}
        minLength={minLength}
        inputMode={inputMode}
        min={min}
        max={max}
        step={step}
        className={`input-field ${error ? 'border-red-400 focus:border-red-500' : ''} ${disabled ? 'bg-slate-100 cursor-not-allowed' : ''}`}
      />

      {error && (
        <p className="mt-2 flex items-center gap-1 text-sm text-red-600">
          <span>!</span>
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

export default FormInput;
