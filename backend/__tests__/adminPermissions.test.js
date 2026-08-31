const {
  ADMIN_ROLES,
  ADMIN_PERMISSIONS,
  getAdminPermissions,
  normalizeAdminRole
} = require('../src/config/adminPermissions');

describe('administrator permission boundaries', () => {
  test('super admin has every administrator permission', () => {
    expect(getAdminPermissions(ADMIN_ROLES.SUPER_ADMIN).sort())
      .toEqual(Object.values(ADMIN_PERMISSIONS).sort());
  });

  test('finance can read payments but cannot change settings or users', () => {
    const permissions = getAdminPermissions(ADMIN_ROLES.FINANCE);
    expect(permissions).toContain(ADMIN_PERMISSIONS.PAYMENTS_READ);
    expect(permissions).not.toContain(ADMIN_PERMISSIONS.SETTINGS_WRITE);
    expect(permissions).not.toContain(ADMIN_PERMISSIONS.USERS_MANAGE);
  });

  test('operations can manage daily operations but cannot run backups or access controls', () => {
    const permissions = getAdminPermissions(ADMIN_ROLES.OPERATIONS);
    expect(permissions).toContain(ADMIN_PERMISSIONS.OPERATIONS_READ);
    expect(permissions).toContain(ADMIN_PERMISSIONS.PRODUCTS_MANAGE);
    expect(permissions).not.toContain(ADMIN_PERMISSIONS.BACKUP_RUN);
    expect(permissions).not.toContain(ADMIN_PERMISSIONS.ACCESS_MANAGE);
  });

  test('support can handle disputes but cannot read payments or analytics', () => {
    const permissions = getAdminPermissions(ADMIN_ROLES.SUPPORT);
    expect(permissions).toContain(ADMIN_PERMISSIONS.DISPUTES_MANAGE);
    expect(permissions).not.toContain(ADMIN_PERMISSIONS.PAYMENTS_READ);
    expect(permissions).not.toContain(ADMIN_PERMISSIONS.ANALYTICS_READ);
  });

  test('unknown stored roles fall back to the least-privileged support role', () => {
    expect(normalizeAdminRole('unknown-role')).toBe(ADMIN_ROLES.SUPPORT);
    expect(getAdminPermissions('unknown-role')).toEqual(getAdminPermissions(ADMIN_ROLES.SUPPORT));
  });
});
