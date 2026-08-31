const { User, Milkman, Customer, MilkRecord } = require('../src/models');
const { registerCustomer } = require('../src/services/authService');

describe('customer history claiming', () => {
  const suffix = Date.now().toString().slice(-6);
  const milkmanEmail = `claim-milkman-${suffix}@example.com`;
  const claimedEmail = `claimed-${suffix}@example.com`;
  const rejectedEmail = `rejected-${suffix}@example.com`;
  const duplicateEmail = `duplicate-${suffix}@example.com`;
  let milkman;
  let existingCustomer;
  let unverifiedCustomer;
  let record;

  beforeAll(async () => {
    const milkmanUser = await User.create({
      email: milkmanEmail,
      password_hash: 'not-used-in-this-test',
      role: 'milkman',
      is_active: true
    });
    milkman = await Milkman.create({
      user_id: milkmanUser.id,
      full_name: 'History Test Milkman',
      mobile_number: `91${suffix.padStart(8, '0')}`.slice(-10),
      business_name: 'History Test Dairy',
      milkman_code: `HC${suffix}`,
      is_verified: true,
      subscription_status: 'active'
    });
    existingCustomer = await Customer.create({
      milkman_id: milkman.id,
      full_name: 'Existing Offline Customer',
      mobile_number: '9876500001',
      address: 'Original address',
      cow_rate: 70,
      buffalo_rate: 80,
      start_date: '2026-01-01',
      is_active: true
    });
    unverifiedCustomer = await Customer.create({
      milkman_id: milkman.id,
      full_name: 'Unverified Offline Customer',
      mobile_number: '9876500002',
      cow_rate: 70,
      buffalo_rate: 80,
      start_date: '2026-01-01',
      is_active: true
    });
    record = await MilkRecord.create({
      milkman_id: milkman.id,
      customer_id: existingCustomer.id,
      record_date: '2026-08-01',
      milk_type: 'cow',
      shift: 'morning',
      quantity_liters: 1.5,
      rate_per_liter: 70,
      total_amount: 105
    });
  });

  afterAll(async () => {
    await MilkRecord.scope('withDeleted').destroy({ where: { milkman_id: milkman.id }, force: true });
    await Customer.destroy({ where: { milkman_id: milkman.id }, force: true });
    await Milkman.destroy({ where: { id: milkman.id } });
    await User.destroy({ where: { email: [milkmanEmail, claimedEmail, rejectedEmail, duplicateEmail] } });
    await Customer.sequelize.close();
  });

  test('verified registration attaches to the existing customer and preserves history', async () => {
    const result = await registerCustomer(
      'Different Submitted Name',
      '9876500001',
      claimedEmail,
      'StrongPassword123',
      milkman.milkman_code,
      '2026-08-01',
      'hi',
      { emailVerified: true, mobileVerified: true }
    );

    expect(result.linked_existing_customer).toBe(true);
    expect(result.user.customer_id).toBe(existingCustomer.id);
    expect(await Customer.count({ where: { milkman_id: milkman.id } })).toBe(2);
    expect((await existingCustomer.reload()).user_id).toBe(result.user.id);
    expect((await record.reload()).customer_id).toBe(existingCustomer.id);
    expect(existingCustomer.address).toBe('Original address');
  });

  test('email-only verification cannot claim existing mobile history', async () => {
    await expect(registerCustomer(
      'Unverified Claim',
      '9876500002',
      rejectedEmail,
      'StrongPassword123',
      milkman.milkman_code,
      '2026-08-01',
      'en',
      { emailVerified: true, mobileVerified: false }
    )).rejects.toMatchObject({ statusCode: 403 });

    expect((await unverifiedCustomer.reload()).user_id).toBeNull();
    expect(await User.findOne({ where: { email: rejectedEmail } })).toBeNull();
  });

  test('an already claimed history cannot be linked to a second account', async () => {
    await expect(registerCustomer(
      'Second Claim',
      '9876500001',
      duplicateEmail,
      'StrongPassword123',
      milkman.milkman_code,
      '2026-08-01',
      'en',
      { emailVerified: true, mobileVerified: true }
    )).rejects.toMatchObject({ statusCode: 409 });

    expect(await User.findOne({ where: { email: duplicateEmail } })).toBeNull();
  });
});
