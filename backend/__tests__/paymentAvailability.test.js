const { isPaymentSourceEnabled } = require('../src/services/paymentRequestService');

describe('production payment-method availability', () => {
  const enabledSettings = { upiEnabled: true, cardEnabled: true, bankEnabled: true };

  test('cash remains available for milkman verification', () => {
    expect(isPaymentSourceEnabled('cash', {}, null)).toBe(true);
  });

  test('UPI requires both the admin toggle and a dairy UPI ID', () => {
    expect(isPaymentSourceEnabled('upi_qr', enabledSettings, { upi_id: null })).toBe(false);
    expect(isPaymentSourceEnabled('upi_qr', enabledSettings, { upi_id: 'dairy@upi' })).toBe(true);
    expect(isPaymentSourceEnabled('upi_qr', { ...enabledSettings, upiEnabled: false }, { upi_id: 'dairy@upi' })).toBe(false);
  });

  test('Razorpay cannot be enabled before signed gateway processing exists', () => {
    expect(isPaymentSourceEnabled('razorpay', enabledSettings, {})).toBe(false);
  });

  test('bank transfer follows the administrator availability toggle', () => {
    expect(isPaymentSourceEnabled('bank_transfer', enabledSettings, {})).toBe(true);
    expect(isPaymentSourceEnabled('bank_transfer', { ...enabledSettings, bankEnabled: false }, {})).toBe(false);
  });
});
