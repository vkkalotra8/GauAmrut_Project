import { describe, it, expect, beforeEach } from 'vitest';
import {
  validateEmail,
  validatePhone,
  validatePasswordStrength,
  formatCurrency,
  formatDate,
  formatPercentage,
  truncateText,
  capitalizeFirstLetter,
  getInitials,
  getDaysDifference,
  sortBy,
  groupBy,
  debounce,
  throttle,
  localStorage_
} from './helpers';

describe('Utility Helpers', () => {
  describe('validateEmail', () => {
    it('should return true for valid emails', () => {
      expect(validateEmail('test@example.com')).toBe(true);
      expect(validateEmail('user.name@example.co.uk')).toBe(true);
      expect(validateEmail('user123@subdomain.example.com')).toBe(true);
    });

    it('should return false for invalid emails', () => {
      expect(validateEmail('invalid')).toBe(false);
      expect(validateEmail('invalid@')).toBe(false);
      expect(validateEmail('@example.com')).toBe(false);
      expect(validateEmail('invalid@.com')).toBe(false);
      expect(validateEmail('')).toBe(false);
    });
  });

  describe('validatePhone', () => {
    it('should return true for valid 10-digit phone numbers', () => {
      expect(validatePhone('9876543210')).toBe(true);
      expect(validatePhone('8765432109')).toBe(true);
      expect(validatePhone('1234567890')).toBe(true);
    });

    it('should return false for invalid phone numbers', () => {
      expect(validatePhone('123')).toBe(false);
      expect(validatePhone('abcdefghij')).toBe(false);
      expect(validatePhone('')).toBe(false);
      expect(validatePhone('12345')).toBe(false);
      expect(validatePhone('+919876543210')).toBe(false); // Country code not allowed
    });
  });

  describe('validatePasswordStrength', () => {
    it('should validate strong passwords', () => {
      const result = validatePasswordStrength('Password123');
      expect(result.valid).toBe(true);
      expect(result.message).toBe('Strong password');
    });

    it('should reject passwords shorter than 8 characters', () => {
      const result = validatePasswordStrength('Pass1');
      expect(result.valid).toBe(false);
      expect(result.message).toBe('Password must be at least 8 characters');
    });

    it('should reject passwords without uppercase letters', () => {
      const result = validatePasswordStrength('password123');
      expect(result.valid).toBe(false);
      expect(result.message).toBe('Password must contain an uppercase letter');
    });

    it('should reject passwords without lowercase letters', () => {
      const result = validatePasswordStrength('PASSWORD123');
      expect(result.valid).toBe(false);
      expect(result.message).toBe('Password must contain a lowercase letter');
    });

    it('should reject passwords without numbers', () => {
      const result = validatePasswordStrength('PasswordTest');
      expect(result.valid).toBe(false);
      expect(result.message).toBe('Password must contain a number');
    });
  });

  describe('formatCurrency', () => {
    it('should format numbers as Indian Rupees', () => {
      expect(formatCurrency(1000)).toBe('₹1,000.00');
      expect(formatCurrency(50000)).toBe('₹50,000.00');
    });

    it('should handle decimal values', () => {
      const result = formatCurrency(1234.56);
      expect(result).toContain('1,234.56');
      expect(result).toContain('₹');
    });

    it('should handle zero', () => {
      expect(formatCurrency(0)).toBe('₹0.00');
    });
  });

  describe('formatDate', () => {
    it('should format dates with default format', () => {
      const formatted = formatDate('2024-01-15');
      expect(formatted).toBe('15/01/2024');
    });

    it('should handle custom formats', () => {
      expect(formatDate('2024-01-15', 'yyyy-MM-dd')).toBe('2024-01-15');
      expect(formatDate('2024-03-25', 'dd/MM/yyyy')).toBe('25/03/2024');
    });

    it('should format Date objects', () => {
      const date = new Date(2024, 0, 15); // January 15, 2024
      const formatted = formatDate(date);
      expect(formatted).toBe('15/01/2024');
    });
  });

  describe('formatPercentage', () => {
    it('should format numbers as percentages', () => {
      expect(formatPercentage(50)).toBe('50.00%');
      expect(formatPercentage(75.5)).toBe('75.50%');
    });

    it('should handle custom decimal places', () => {
      expect(formatPercentage(33.333, 1)).toBe('33.3%');
      expect(formatPercentage(66.666, 0)).toBe('67%');
    });

    it('should handle zero', () => {
      expect(formatPercentage(0)).toBe('0.00%');
    });
  });

  describe('truncateText', () => {
    it('should truncate long text with default length', () => {
      const text = 'This is a very long text that needs to be truncated for display purposes';
      const result = truncateText(text);
      expect(result.length).toBeLessThanOrEqual(53); // 50 + "..."
      expect(result).toMatch(/\.\.\.$/);
    });

    it('should not truncate short text', () => {
      const text = 'Short text';
      expect(truncateText(text, 20)).toBe('Short text');
    });

    it('should handle custom length', () => {
      const text = 'This is a long text';
      const result = truncateText(text, 10);
      expect(result).toBe('This is a ...');
    });

    it('should handle empty string', () => {
      expect(truncateText('')).toBe('');
    });
  });

  describe('capitalizeFirstLetter', () => {
    it('should capitalize first letter', () => {
      expect(capitalizeFirstLetter('hello')).toBe('Hello');
      expect(capitalizeFirstLetter('world')).toBe('World');
    });

    it('should handle already capitalized strings', () => {
      expect(capitalizeFirstLetter('Hello')).toBe('Hello');
    });

    it('should handle single character', () => {
      expect(capitalizeFirstLetter('a')).toBe('A');
    });
  });

  describe('getInitials', () => {
    it('should get initials from full name', () => {
      expect(getInitials('John Doe')).toBe('JD');
      expect(getInitials('Jane Mary Smith')).toBe('JMS');
    });

    it('should handle single name', () => {
      expect(getInitials('John')).toBe('J');
    });

    it('should convert to uppercase', () => {
      expect(getInitials('john doe')).toBe('JD');
    });
  });

  describe('getDaysDifference', () => {
    it('should calculate days difference', () => {
      const date1 = new Date('2024-01-01');
      const date2 = new Date('2024-01-11');
      expect(getDaysDifference(date1, date2)).toBe(10);
    });

    it('should handle reversed dates', () => {
      const date1 = new Date('2024-01-11');
      const date2 = new Date('2024-01-01');
      expect(getDaysDifference(date1, date2)).toBe(10);
    });

    it('should handle same date', () => {
      const date = new Date('2024-01-01');
      expect(getDaysDifference(date, date)).toBe(0);
    });
  });

  describe('sortBy', () => {
    const data = [
      { name: 'Charlie', age: 30 },
      { name: 'Alice', age: 25 },
      { name: 'Bob', age: 35 }
    ];

    it('should sort array by field in ascending order', () => {
      const result = sortBy(data, 'name');
      expect(result[0].name).toBe('Alice');
      expect(result[2].name).toBe('Charlie');
    });

    it('should sort array by field in descending order', () => {
      const result = sortBy(data, 'age', 'desc');
      expect(result[0].age).toBe(35);
      expect(result[2].age).toBe(25);
    });

    it('should not mutate original array', () => {
      const original = [...data];
      sortBy(data, 'name');
      expect(data).toEqual(original);
    });
  });

  describe('groupBy', () => {
    const data = [
      { category: 'A', value: 1 },
      { category: 'B', value: 2 },
      { category: 'A', value: 3 }
    ];

    it('should group array by field', () => {
      const result = groupBy(data, 'category');
      expect(result.A).toHaveLength(2);
      expect(result.B).toHaveLength(1);
      expect(result.A[0].value).toBe(1);
      expect(result.A[1].value).toBe(3);
    });

    it('should handle empty array', () => {
      const result = groupBy([], 'category');
      expect(result).toEqual({});
    });
  });

  describe('debounce', () => {
    it('should delay function execution', async () => {
      let callCount = 0;
      const fn = debounce(() => callCount++, 100);

      fn();
      fn();
      fn();

      expect(callCount).toBe(0);

      await new Promise(resolve => setTimeout(resolve, 150));
      expect(callCount).toBe(1);
    });

    it('should pass arguments to debounced function', async () => {
      let lastArg = null;
      const fn = debounce((arg) => { lastArg = arg; }, 50);

      fn('first');
      fn('second');
      fn('third');

      await new Promise(resolve => setTimeout(resolve, 100));
      expect(lastArg).toBe('third');
    });
  });

  describe('throttle', () => {
    it('should throttle function calls', async () => {
      let callCount = 0;
      const fn = throttle(() => callCount++, 100);

      fn();
      fn();
      fn();

      expect(callCount).toBe(1);

      await new Promise(resolve => setTimeout(resolve, 150));
      fn();
      expect(callCount).toBe(2);
    });
  });

  describe('localStorage_', () => {
    beforeEach(() => {
      localStorage.clear();
    });

    it('should set and get items', () => {
      const data = { name: 'John', age: 30 };
      localStorage_.setItem('user', data);
      const result = localStorage_.getItem('user');
      expect(result).toEqual(data);
    });

    it('should return default value when item not found', () => {
      const result = localStorage_.getItem('nonexistent', { default: true });
      expect(result).toEqual({ default: true });
    });

    it('should remove items', () => {
      localStorage_.setItem('test', 'value');
      localStorage_.removeItem('test');
      const result = localStorage_.getItem('test');
      expect(result).toBeNull();
    });

    it('should clear all items', () => {
      localStorage_.setItem('item1', 'value1');
      localStorage_.setItem('item2', 'value2');
      localStorage_.clear();
      expect(localStorage_.getItem('item1')).toBeNull();
      expect(localStorage_.getItem('item2')).toBeNull();
    });
  });
});
