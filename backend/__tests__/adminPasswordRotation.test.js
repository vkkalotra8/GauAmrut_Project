const { validateAdminPassword } = require('../scripts/rotate-admin-password');

describe('administrator password rotation policy', () => {
  test('accepts a long password with every required character class', () => {
    expect(validateAdminPassword('New-Admin-Password-2026!')).toBe(true);
  });

  test.each([
    'Short1!',
    'all-lowercase-2026!',
    'ALL-UPPERCASE-2026!',
    'NoNumbersAllowed!',
    'NoSymbolsAllowed2026'
  ])('rejects an unsafe administrator password', (password) => {
    expect(validateAdminPassword(password)).toBe(false);
  });
});
