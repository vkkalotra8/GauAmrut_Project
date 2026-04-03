import React from 'react';

function FormErrorMessage({ message, onDismiss, type = 'error' }) {
  if (!message) return null;

  const types = {
    error: {
      bg: 'bg-red-50',
      border: 'border-red-200',
      text: 'text-red-800',
      icon: '⚠'
    },
    warning: {
      bg: 'bg-yellow-50',
      border: 'border-yellow-200',
      text: 'text-yellow-800',
      icon: '⚡'
    },
    success: {
      bg: 'bg-green-50',
      border: 'border-green-200',
      text: 'text-green-800',
      icon: '✓'
    },
    info: {
      bg: 'bg-blue-50',
      border: 'border-blue-200',
      text: 'text-blue-800',
      icon: 'ℹ'
    }
  };

  const config = types[type] || types.error;

  return (
    <div className={`mb-4 p-4 ${config.bg} border ${config.border} rounded-lg flex items-start gap-3`}>
      <div className="flex-shrink-0 text-lg">
        {config.icon}
      </div>
      
      <div className="flex-1">
        <p className={`text-sm font-medium ${config.text}`}>
          {typeof message === 'string' ? message : message.message || 'An error occurred'}
        </p>
      </div>
      
      {onDismiss && (
        <button
          onClick={onDismiss}
          className={`flex-shrink-0 ${config.text} hover:opacity-75 transition`}
        >
          ✕
        </button>
      )}
    </div>
  );
}

export default FormErrorMessage;
