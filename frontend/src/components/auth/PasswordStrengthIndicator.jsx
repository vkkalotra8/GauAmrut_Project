import React from 'react';

function PasswordStrengthIndicator({ password }) {
  if (!password) return null;

  // Calculate password strength
  const calculateStrength = (pwd) => {
    let strength = 0;
    const feedback = [];

    if (pwd.length >= 8) strength++;
    else feedback.push('At least 8 characters');

    if (pwd.length >= 12) strength++;
    else feedback.push('12+ characters for stronger password');

    if (/[a-z]/.test(pwd)) strength++;
    if (/[A-Z]/.test(pwd)) strength++; else feedback.push('Add uppercase letter');
    if (/[0-9]/.test(pwd)) strength++; else feedback.push('Add number');
    if (/[^a-zA-Z0-9]/.test(pwd)) strength++; else feedback.push('Add special character');

    const levels = {
      1: { level: 'Weak', color: 'bg-red-500', text: 'text-red-600' },
      2: { level: 'Weak', color: 'bg-red-500', text: 'text-red-600' },
      3: { level: 'Fair', color: 'bg-yellow-500', text: 'text-yellow-600' },
      4: { level: 'Good', color: 'bg-blue-500', text: 'text-blue-600' },
      5: { level: 'Strong', color: 'bg-green-500', text: 'text-green-600' },
      6: { level: 'Very Strong', color: 'bg-green-600', text: 'text-green-700' }
    };

    return {
      strength: strength,
      ...levels[strength] || levels[1],
      feedback: feedback.length > 0 ? feedback : ['Strong password!']
    };
  };

  const { strength, color, text, feedback } = calculateStrength(password);

  return (
    <div className="mt-2">
      <div className="flex justify-between items-center mb-1">
        <span className="text-xs font-medium text-gray-600">Password Strength</span>
        <span className={`text-xs font-medium ${text}`}>
          {calculateStrength(password).level}
        </span>
      </div>
      
      <div className="h-2 bg-gray-200 rounded-full overflow-hidden mb-2">
        <div
          className={`h-full transition-all duration-300 ${color}`}
          style={{ width: `${(strength / 6) * 100}%` }}
        />
      </div>
      
      <ul className="text-xs text-gray-600 space-y-1">
        {feedback.map((tip, idx) => (
          <li key={idx} className="flex items-center gap-1">
            <span className={strength >= 4 ? 'text-green-600' : 'text-gray-400'}>✓</span>
            {tip}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default PasswordStrengthIndicator;
