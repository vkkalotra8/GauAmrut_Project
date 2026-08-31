const { sequelize } = require('../config/database');
const { User, Milkman, Customer, MilkRecord, Payment, ProductOrder, Dispute, Product, WhatsAppOutbox, MonthlyBill } = require('../models');
const { QueryTypes, Op, fn, col } = require('sequelize');
const { syncPaymentLedger } = require('./paymentService');
const { getAdminRequestList } = require('./paymentRequestService');
const { ADMIN_ROLES, ROLE_PERMISSIONS, normalizeAdminRole, getAdminPermissions } = require('../config/adminPermissions');
const { isCacheReady, invalidateMilkmanCache } = require('./cacheService');

const getRangeDays = (days) => {
  const today = new Date();
  const dates = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    dates.push(d);
  }
  return dates;
};

const toDateKey = (date) => date.toISOString().split('T')[0];
const toNumber = (value, fallback = 0) => Number.parseFloat(value || fallback) || fallback;
const toInt = (value, fallback = 0) => Number.parseInt(value || fallback, 10) || fallback;

const clamp = (value, min, max, fallback) => {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, parsed));
};

const buildPagination = (query = {}) => {
  const page = clamp(query.page, 1, 100000, 1);
  const limit = clamp(query.limit, 1, 100, 20);
  const offset = (page - 1) * limit;
  return { page, limit, offset };
};

const escapeLike = (value = '') => value.replace(/[%_]/g, '\\$&');

const getAdminUserById = async (userId, transaction = null) => {
  const rows = await sequelize.query(
    `SELECT
       u.id, u.email, u.role, u.is_active, u.email_verified, u.mobile_verified, u.created_at, u.updated_at,
       m.id AS milkman_id, m.full_name AS milkman_name, m.mobile_number AS milkman_mobile,
       m.business_name, m.milkman_code, m.is_verified AS milkman_verified, m.subscription_status,
       c.id AS customer_id, c.full_name AS customer_name, c.mobile_number AS customer_mobile,
       c.address AS customer_address, c.preferred_language, c.start_date, c.end_date,
       c.is_active AS customer_active, c.is_removed AS customer_removed, c.removed_at,
       CASE
         WHEN u.role = 'milkman' THEN (SELECT COUNT(*) FROM milkmen mx WHERE mx.mobile_number = m.mobile_number)
         WHEN u.role = 'customer' THEN (SELECT COUNT(*) FROM customers cx WHERE cx.mobile_number = c.mobile_number)
         ELSE 0
       END AS duplicate_mobile_count
     FROM users u
     LEFT JOIN milkmen m ON m.user_id = u.id
     LEFT JOIN customers c ON c.user_id = u.id
     WHERE u.id = :userId
     LIMIT 1`,
    { type: QueryTypes.SELECT, replacements: { userId }, transaction }
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    status: row.is_active ? 'active' : 'inactive',
    email_verified: Boolean(row.email_verified),
    mobile_verified: Boolean(row.mobile_verified),
    created_at: row.created_at,
    updated_at: row.updated_at,
    duplicate_mobile: toInt(row.duplicate_mobile_count) > 1,
    profile: {
      id: row.role === 'milkman' ? row.milkman_id : row.customer_id,
      name: row.role === 'milkman' ? row.milkman_name : row.customer_name,
      mobile: row.role === 'milkman' ? row.milkman_mobile : row.customer_mobile,
      business_name: row.business_name || null,
      milkman_code: row.milkman_code || null,
      milkman_verified: row.milkman_verified == null ? null : Boolean(row.milkman_verified),
      subscription_status: row.subscription_status || null,
      address: row.customer_address || null,
      preferred_language: row.preferred_language || null,
      start_date: row.start_date || null,
      end_date: row.end_date || null,
      customer_active: row.customer_active == null ? null : Boolean(row.customer_active),
      customer_removed: row.customer_removed == null ? null : Boolean(row.customer_removed),
      removed_at: row.removed_at || null
    }
  };
};

const getAdminDashboardStats = async () => {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - 6);
  const todayKey = toDateKey(now);

  const [
    totalUsers,
    activeMilkmen,
    activeCustomers,
    totalMilkRecords,
    totalPayments,
    totalOrders,
    monthlyRevenueRaw,
    pendingDisputes,
    newRegistrations,
    activeDeliveries,
    weeklyRevenueRows,
    topMilkmenRows,
    recentActivities
  ] = await Promise.all([
    User.count(),
    Milkman.count({
      where: {
        subscription_status: 'active'
      }
    }),
    Customer.count({
      where: {
        is_active: true,
        is_removed: false
      }
    }),
    MilkRecord.count(),
    Payment.count(),
    ProductOrder.count(),
    Payment.sum('paid_amount', {
      where: {
        created_at: {
          [Op.between]: [monthStart, monthEnd]
        }
      }
    }),
    Dispute.count({
      where: {
        status: {
          [Op.in]: ['open', 'under_review']
        }
      }
    }),
    User.count({
      where: {
        created_at: {
          [Op.gte]: weekStart
        }
      }
    }),
    MilkRecord.count({
      where: sequelize.where(fn('DATE', col('record_date')), todayKey)
    }),
    Payment.findAll({
      attributes: [
        [fn('DATE', col('created_at')), 'day'],
        [fn('SUM', col('paid_amount')), 'revenue']
      ],
      where: {
        created_at: {
          [Op.gte]: weekStart
        }
      },
      group: [fn('DATE', col('created_at'))],
      raw: true
    }),
    sequelize.query(
      `
        SELECT
          m.id,
          m.full_name AS name,
          COALESCE(SUM(p.paid_amount), 0) AS revenue,
          COUNT(DISTINCT p.customer_id) AS customers
        FROM milkmen m
        LEFT JOIN payments p ON p.milkman_id = m.id
        GROUP BY m.id, m.full_name
        ORDER BY revenue DESC
        LIMIT 5
      `,
      { type: QueryTypes.SELECT }
    ),
    sequelize.query(
      `
        SELECT
          al.id,
          al.action,
          al.entity_type,
          al.entity_id,
          al.created_at,
          u.email
        FROM activity_logs al
        LEFT JOIN users u ON u.id = al.user_id
        ORDER BY al.created_at DESC
        LIMIT 10
      `,
      { type: QueryTypes.SELECT }
    )
  ]);

  const [monthMilkLitersRaw, outstandingRow, outboxRows, lastBilling, lastWhatsAppSent, pendingPaymentRequests] = await Promise.all([
    MilkRecord.sum('quantity_liters', {
      where: {
        record_date: {
          [Op.between]: [monthStart, monthEnd]
        }
      }
    }),
    sequelize.query(
      `SELECT COALESCE(SUM(GREATEST(0, total_amount - paid_amount)), 0) AS outstanding FROM payments`,
      { type: QueryTypes.SELECT, plain: true }
    ),
    WhatsAppOutbox.findAll({
      attributes: ['status', [fn('COUNT', col('id')), 'count']],
      group: ['status'],
      raw: true
    }),
    MonthlyBill.findOne({
      attributes: ['billing_month', 'generated_at'],
      order: [['generated_at', 'DESC']]
    }),
    WhatsAppOutbox.max('sent_at'),
    getAdminRequestList({ status: 'pending' })
  ]);

  const weeklyMap = new Map(
    weeklyRevenueRows.map((row) => [
      String(row.day),
      Number.parseFloat(row.revenue || 0)
    ])
  );

  const weeklyRevenue = getRangeDays(7).map((d) => {
    const key = toDateKey(d);
    return {
      date: key,
      day: d.toLocaleDateString('en-US', { weekday: 'short' }),
      revenue: Number.parseFloat((weeklyMap.get(key) || 0).toFixed(2))
    };
  });

  const outbox = outboxRows.reduce((acc, row) => {
    acc[row.status] = toInt(row.count);
    return acc;
  }, { pending: 0, sending: 0, sent: 0, failed: 0 });
  const redisConfigured = process.env.REDIS_CACHE_ENABLED !== 'false' && Boolean(process.env.REDIS_URL);
  const cacheReady = isCacheReady();
  const memory = process.memoryUsage();
  const alerts = [];

  if (outbox.failed > 0) alerts.push({ severity: 'critical', title: 'WhatsApp delivery failures', message: `${outbox.failed} message(s) require attention.`, target: '/admin/settings' });
  if (outbox.pending > 25) alerts.push({ severity: 'warning', title: 'WhatsApp queue backlog', message: `${outbox.pending} message(s) are waiting to send.`, target: '/admin/settings' });
  if (pendingDisputes > 0) alerts.push({ severity: 'warning', title: 'Unresolved disputes', message: `${pendingDisputes} dispute(s) are open or under review.`, target: '/admin/disputes' });
  if (pendingPaymentRequests.length > 0) alerts.push({ severity: 'info', title: 'Payment verification queue', message: `${pendingPaymentRequests.length} payment request(s) await review.`, target: '/admin/payments' });
  if (redisConfigured && !cacheReady) alerts.push({ severity: 'warning', title: 'Redis cache unavailable', message: 'Requests are using the MySQL fallback and may respond more slowly.', target: '/admin/settings' });

  return {
    metrics: {
      total_users: totalUsers,
      active_milkmen: activeMilkmen,
      active_customers: activeCustomers,
      total_transactions: totalMilkRecords + totalPayments + totalOrders,
      monthly_revenue: Number.parseFloat((monthlyRevenueRaw || 0).toFixed(2)),
      pending_disputes: pendingDisputes,
      new_registrations: newRegistrations,
      active_deliveries: activeDeliveries,
      month_milk_liters: Number.parseFloat(toNumber(monthMilkLitersRaw).toFixed(2)),
      payment_outstanding_total: Number.parseFloat(toNumber(outstandingRow?.outstanding).toFixed(2))
    },
    weekly_revenue: weeklyRevenue,
    top_milkmen: topMilkmenRows.map((row) => ({
      id: row.id,
      name: row.name,
      revenue: Number.parseFloat(row.revenue || 0),
      customers: Number.parseInt(row.customers || 0, 10)
    })),
    recent_activities: recentActivities.map((row) => ({
      id: row.id,
      timestamp: row.created_at,
      user: row.email || 'Unknown',
      action: row.action,
      details: [row.entity_type, row.entity_id].filter(Boolean).join(' #') || null
    })),
    operational: {
      pending_payment_requests: pendingPaymentRequests.length,
      whatsapp_outbox: outbox,
      last_whatsapp_sent_at: lastWhatsAppSent || null,
      last_billing_month: lastBilling?.billing_month || null,
      last_billing_generated_at: lastBilling?.generated_at || null
    },
    system_health: {
      overall: outbox.failed > 0 ? 'attention' : (outbox.pending > 25 || (redisConfigured && !cacheReady)) ? 'degraded' : 'healthy',
      services: [
        { id: 'api', name: 'API server', status: 'healthy', detail: `${Math.floor(process.uptime())}s uptime` },
        { id: 'database', name: 'MySQL database', status: 'healthy', detail: sequelize.config.database },
        { id: 'cache', name: 'Redis cache', status: cacheReady ? 'healthy' : redisConfigured ? 'degraded' : 'disabled', detail: cacheReady ? 'Connected' : redisConfigured ? 'MySQL fallback active' : 'Not configured' }
      ],
      process: {
        uptime_seconds: Math.floor(process.uptime()),
        memory_rss_mb: Number((memory.rss / 1024 / 1024).toFixed(1)),
        heap_used_mb: Number((memory.heapUsed / 1024 / 1024).toFixed(1)),
        node_version: process.version,
        environment: process.env.NODE_ENV || 'development'
      },
      jobs: [
        { id: 'monthly_billing', name: 'Monthly billing', enabled: process.env.MONTHLY_BILLING_ENABLED !== 'false', schedule: process.env.MONTHLY_BILLING_CRON || '5 0 1 * *', timezone: process.env.MONTHLY_BILLING_TIMEZONE || 'Asia/Kolkata' },
        { id: 'whatsapp_outbox', name: 'WhatsApp outbox', enabled: process.env.WHATSAPP_ALERTS_ENABLED !== 'false', schedule: process.env.WHATSAPP_OUTBOX_CRON || '* * * * *', timezone: process.env.MONTHLY_BILLING_TIMEZONE || 'Asia/Kolkata' }
      ]
    },
    alerts,
    generated_at: new Date().toISOString()
  };
};

module.exports = {
  getAdminAccessList: async () => {
    const admins = await User.findAll({
      where: { role: 'admin' },
      attributes: ['id', 'email', 'admin_role', 'is_active', 'email_verified', 'created_at', 'updated_at'],
      order: [['created_at', 'ASC']]
    });
    return {
      admins: admins.map((admin) => {
        const adminRole = normalizeAdminRole(admin.admin_role || ADMIN_ROLES.SUPER_ADMIN);
        return { ...admin.get({ plain: true }), admin_role: adminRole, permissions: getAdminPermissions(adminRole) };
      }),
      roles: Object.entries(ROLE_PERMISSIONS).map(([role, permissions]) => ({ role, permissions }))
    };
  },

  updateAdminAccessRole: async ({ actorId, targetId, adminRole }) => sequelize.transaction(async (transaction) => {
    if (!ROLE_PERMISSIONS[adminRole]) {
      const error = new Error('Invalid administrator access role.');
      error.statusCode = 400;
      throw error;
    }

    const target = await User.findOne({ where: { id: targetId, role: 'admin' }, transaction, lock: transaction.LOCK.UPDATE });
    if (!target) {
      const error = new Error('Administrator account not found.');
      error.statusCode = 404;
      throw error;
    }

    const currentRole = normalizeAdminRole(target.admin_role || ADMIN_ROLES.SUPER_ADMIN);
    if (currentRole === ADMIN_ROLES.SUPER_ADMIN && adminRole !== ADMIN_ROLES.SUPER_ADMIN) {
      const superAdminCount = await User.count({ where: { role: 'admin', admin_role: ADMIN_ROLES.SUPER_ADMIN, is_active: true }, transaction });
      if (superAdminCount <= 1) {
        const error = new Error('The last active super-admin cannot be demoted.');
        error.statusCode = 409;
        throw error;
      }
    }

    await target.update({ admin_role: adminRole, updated_at: new Date() }, { transaction });
    await sequelize.query(
      `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, created_at)
       VALUES (:actorId, :action, 'admin_access', :targetId, NOW())`,
      { replacements: { actorId, action: `changed admin role from ${currentRole} to ${adminRole}`, targetId }, transaction }
    );

    return { id: target.id, email: target.email, admin_role: adminRole, permissions: getAdminPermissions(adminRole) };
  }),

  getAdminDashboardStats,

  getAdminUsers: async (query = {}) => {
    const { page, limit, offset } = buildPagination(query);
    const role = query.role && query.role !== 'all' ? query.role : null;
    const status = query.status && query.status !== 'all' ? query.status : null;
    const search = query.search ? `%${escapeLike(query.search.trim())}%` : null;

    const where = `
      WHERE (:role IS NULL OR u.role = :role)
        AND (:status IS NULL OR u.is_active = :status)
        AND (
          :search IS NULL
          OR u.email LIKE :search ESCAPE '\\\\'
          OR m.full_name LIKE :search ESCAPE '\\\\'
          OR c.full_name LIKE :search ESCAPE '\\\\'
          OR m.mobile_number LIKE :search ESCAPE '\\\\'
          OR c.mobile_number LIKE :search ESCAPE '\\\\'
          OR m.business_name LIKE :search ESCAPE '\\\\'
        )
    `;

    const replacements = {
      role,
      status: status === null ? null : status === 'active' ? 1 : 0,
      search,
      limit,
      offset
    };

    const [rows, countRows] = await Promise.all([
      sequelize.query(
        `
          SELECT
            u.id,
            u.email,
            u.role,
            u.is_active,
            u.email_verified,
            u.mobile_verified,
            u.created_at,
            u.updated_at,
            m.id AS milkman_id,
            m.full_name AS milkman_name,
            m.mobile_number AS milkman_mobile,
            m.business_name,
            m.milkman_code,
            m.is_verified AS milkman_verified,
            m.subscription_status,
            c.id AS customer_id,
            c.full_name AS customer_name,
            c.mobile_number AS customer_mobile,
            c.address AS customer_address,
            c.preferred_language,
            c.start_date,
            c.end_date,
            c.is_active AS customer_active,
            c.is_removed AS customer_removed,
            c.removed_at,
            CASE
              WHEN u.role = 'milkman' THEN (SELECT COUNT(*) FROM milkmen mx WHERE mx.mobile_number = m.mobile_number)
              WHEN u.role = 'customer' THEN (SELECT COUNT(*) FROM customers cx WHERE cx.mobile_number = c.mobile_number)
              ELSE 0
            END AS duplicate_mobile_count
          FROM users u
          LEFT JOIN milkmen m ON m.user_id = u.id
          LEFT JOIN customers c ON c.user_id = u.id
          ${where}
          ORDER BY u.created_at DESC
          LIMIT :limit OFFSET :offset
        `,
        { type: QueryTypes.SELECT, replacements }
      ),
      sequelize.query(
        `
          SELECT COUNT(*) AS total
          FROM users u
          LEFT JOIN milkmen m ON m.user_id = u.id
          LEFT JOIN customers c ON c.user_id = u.id
          ${where}
        `,
        { type: QueryTypes.SELECT, replacements }
      )
    ]);

    const total = toInt(countRows[0]?.total, 0);

    return {
      list: rows.map((row) => ({
        id: row.id,
        email: row.email,
        role: row.role,
        status: row.is_active ? 'active' : 'inactive',
        email_verified: Boolean(row.email_verified),
        mobile_verified: Boolean(row.mobile_verified),
        created_at: row.created_at,
        updated_at: row.updated_at,
        duplicate_mobile: toInt(row.duplicate_mobile_count) > 1,
        profile: {
          id: row.role === 'milkman' ? row.milkman_id : row.customer_id,
          name: row.role === 'milkman' ? row.milkman_name : row.customer_name,
          mobile: row.role === 'milkman' ? row.milkman_mobile : row.customer_mobile,
          business_name: row.business_name || null,
          milkman_code: row.milkman_code || null,
          milkman_verified: row.milkman_verified == null ? null : Boolean(row.milkman_verified),
          subscription_status: row.subscription_status || null,
          address: row.customer_address || null,
          preferred_language: row.preferred_language || null,
          start_date: row.start_date || null,
          end_date: row.end_date || null,
          customer_active: row.customer_active,
          customer_removed: row.customer_removed,
          removed_at: row.removed_at || null
        }
      })),
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit) || 1
      }
    };
  },

  updateAdminUserLifecycle: async ({ actorId, targetId, payload = {} }) => sequelize.transaction(async (transaction) => {
    if (!Number.isInteger(targetId) || targetId <= 0) {
      const error = new Error('Valid user identifier is required.');
      error.statusCode = 400;
      throw error;
    }
    const action = String(payload.action || '').trim().toLowerCase();
    const allowedActions = ['activate', 'suspend', 'verify_email', 'verify_mobile', 'restore_customer', 'set_subscription'];
    if (!allowedActions.includes(action)) {
      const error = new Error('Invalid user lifecycle action.');
      error.statusCode = 400;
      throw error;
    }

    const user = await User.findByPk(targetId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!user) {
      const error = new Error('User account not found.');
      error.statusCode = 404;
      throw error;
    }
    if (user.role === 'admin') {
      const error = new Error('Administrator accounts must be managed from Access Control.');
      error.statusCode = 409;
      throw error;
    }

    const [milkman, customer] = await Promise.all([
      user.role === 'milkman' ? Milkman.findOne({ where: { user_id: user.id }, transaction, lock: transaction.LOCK.UPDATE }) : null,
      user.role === 'customer' ? Customer.findOne({ where: { user_id: user.id }, transaction, lock: transaction.LOCK.UPDATE }) : null
    ]);

    if (action === 'activate') {
      if (customer?.is_removed) {
        const error = new Error('Restore the removed customer before activating this account.');
        error.statusCode = 409;
        throw error;
      }
      await user.update({ is_active: true, updated_at: new Date() }, { transaction });
      if (customer) await customer.update({ is_active: true, end_date: null, updated_at: new Date() }, { transaction });
    } else if (action === 'suspend') {
      await user.update({ is_active: false, updated_at: new Date() }, { transaction });
      if (customer) await customer.update({ is_active: false, end_date: customer.end_date || new Date(), updated_at: new Date() }, { transaction });
    } else if (action === 'verify_email') {
      await user.update({ email_verified: true, updated_at: new Date() }, { transaction });
    } else if (action === 'verify_mobile') {
      await user.update({ mobile_verified: true, updated_at: new Date() }, { transaction });
      if (milkman) await milkman.update({ is_verified: true, updated_at: new Date() }, { transaction });
    } else if (action === 'restore_customer') {
      if (!customer) {
        const error = new Error('This action is available only for customer accounts.');
        error.statusCode = 409;
        throw error;
      }
      await customer.update({ is_removed: false, removed_at: null, is_active: true, end_date: null, updated_at: new Date() }, { transaction });
      await user.update({ is_active: true, updated_at: new Date() }, { transaction });
    } else if (action === 'set_subscription') {
      const subscriptionStatus = String(payload.subscription_status || '').trim().toLowerCase();
      if (!milkman || !['active', 'inactive', 'expired'].includes(subscriptionStatus)) {
        const error = new Error('A valid milkman subscription status is required.');
        error.statusCode = 400;
        throw error;
      }
      await milkman.update({ subscription_status: subscriptionStatus, updated_at: new Date() }, { transaction });
    }

    const affectedMilkmanId = customer?.milkman_id || milkman?.id;
    if (affectedMilkmanId) await invalidateMilkmanCache(affectedMilkmanId);

    await sequelize.query(
      `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, details, created_at)
       VALUES (:actorId, :action, 'user', :targetId, :details, NOW())`,
      {
        replacements: {
          actorId,
          action: `user lifecycle: ${action}`,
          targetId,
          details: JSON.stringify({ action, subscription_status: payload.subscription_status || null })
        },
        transaction
      }
    );

    return getAdminUserById(targetId, transaction);
  }),

  getAdminPayments: async (query = {}) => {
    await syncPaymentLedger();
      const { page, limit, offset } = buildPagination(query);
    const status = query.status && query.status !== 'all' ? query.status : null;
    const method = query.method && query.method !== 'all' ? query.method : null;

    const replacements = { status, method, limit, offset };

    const [rows, countRows, summaryRows] = await Promise.all([
      sequelize.query(
        `
          SELECT
            p.id,
            p.payment_month,
            p.total_amount,
            p.paid_amount,
            p.payment_status,
            p.payment_method,
            p.payment_source,
            p.upi_reference_id,
            p.receipt_number,
            p.payment_date,
            p.created_at,
            c.full_name AS customer_name,
            m.full_name AS milkman_name
          FROM payments p
          LEFT JOIN customers c ON c.id = p.customer_id
          LEFT JOIN milkmen m ON m.id = p.milkman_id
          WHERE (:status IS NULL OR p.payment_status = :status)
            AND (:method IS NULL OR p.payment_method = :method)
          ORDER BY p.created_at DESC
          LIMIT :limit OFFSET :offset
        `,
        { type: QueryTypes.SELECT, replacements }
      ),
      sequelize.query(
        `
          SELECT COUNT(*) AS total
          FROM payments p
          WHERE (:status IS NULL OR p.payment_status = :status)
            AND (:method IS NULL OR p.payment_method = :method)
        `,
        { type: QueryTypes.SELECT, replacements }
      ),
      sequelize.query(
        `
          SELECT
            COUNT(*) AS total_transactions,
            COALESCE(SUM(paid_amount), 0) AS total_collected,
            SUM(CASE WHEN payment_status = 'paid' THEN 1 ELSE 0 END) AS paid_count,
            SUM(CASE WHEN payment_status = 'partial' THEN 1 ELSE 0 END) AS partial_count,
            SUM(CASE WHEN payment_status = 'pending' THEN 1 ELSE 0 END) AS pending_count,
            COALESCE(SUM(GREATEST(total_amount - paid_amount, 0)), 0) AS outstanding_total,
            COALESCE(SUM(CASE WHEN DATEDIFF(CURDATE(), payment_month) <= 30 THEN GREATEST(total_amount - paid_amount, 0) ELSE 0 END), 0) AS age_0_30,
            COALESCE(SUM(CASE WHEN DATEDIFF(CURDATE(), payment_month) BETWEEN 31 AND 60 THEN GREATEST(total_amount - paid_amount, 0) ELSE 0 END), 0) AS age_31_60,
            COALESCE(SUM(CASE WHEN DATEDIFF(CURDATE(), payment_month) BETWEEN 61 AND 90 THEN GREATEST(total_amount - paid_amount, 0) ELSE 0 END), 0) AS age_61_90,
            COALESCE(SUM(CASE WHEN DATEDIFF(CURDATE(), payment_month) > 90 THEN GREATEST(total_amount - paid_amount, 0) ELSE 0 END), 0) AS age_over_90
          FROM payments
        `,
        { type: QueryTypes.SELECT }
      )
    ]);

    const total = toInt(countRows[0]?.total, 0);
    const summary = summaryRows[0] || {};

    return {
      list: rows.map((row) => ({
        id: row.id,
        payment_month: row.payment_month,
        total_amount: toNumber(row.total_amount),
        paid_amount: toNumber(row.paid_amount),
        payment_status: row.payment_status,
        payment_method: row.payment_method || 'other',
        payment_source: row.payment_source || row.payment_method || 'other',
        reference_id: row.upi_reference_id || null,
        receipt_number: row.receipt_number || null,
        payment_date: row.payment_date,
        created_at: row.created_at,
        customer_name: row.customer_name || 'Unknown',
        milkman_name: row.milkman_name || 'Unknown'
      })),
      summary: {
        total_transactions: toInt(summary.total_transactions),
        total_collected: toNumber(summary.total_collected),
        paid_count: toInt(summary.paid_count),
        partial_count: toInt(summary.partial_count),
        pending_count: toInt(summary.pending_count),
        outstanding_total: toNumber(summary.outstanding_total),
        age_0_30: toNumber(summary.age_0_30),
        age_31_60: toNumber(summary.age_31_60),
        age_61_90: toNumber(summary.age_61_90),
        age_over_90: toNumber(summary.age_over_90)
      },
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit) || 1
      }
    };
  },

  getAdminOperations: async (query = {}) => {
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: process.env.MONTHLY_BILLING_TIMEZONE || 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
    const recordDate = /^\d{4}-\d{2}-\d{2}$/.test(String(query.date || '')) ? String(query.date) : today;
    const shift = ['morning', 'evening'].includes(query.shift) ? query.shift : 'all';
    const milkmanId = Number.parseInt(query.milkman_id, 10) || null;
    const issueFilter = ['missing', 'duplicate', 'quality', 'rate'].includes(query.issue) ? query.issue : 'all';
    const replacements = { recordDate, milkmanId };

    const [customers, records, milkmen] = await Promise.all([
      sequelize.query(
        `SELECT c.id, c.full_name AS customer_name, c.milkman_id, c.cow_rate, c.buffalo_rate,
                m.full_name AS milkman_name, m.business_name
         FROM customers c
         JOIN milkmen m ON m.id = c.milkman_id
         WHERE c.is_active = 1 AND COALESCE(c.is_removed, 0) = 0
           AND (c.start_date IS NULL OR c.start_date <= :recordDate)
           AND (c.end_date IS NULL OR c.end_date >= :recordDate)
           AND (:milkmanId IS NULL OR c.milkman_id = :milkmanId)
         ORDER BY m.full_name, c.full_name`,
        { type: QueryTypes.SELECT, replacements }
      ),
      sequelize.query(
        `SELECT mr.id, mr.customer_id, mr.milkman_id, mr.record_date, mr.milk_type, mr.shift,
                mr.quantity_liters, mr.fat_percentage, mr.snf, mr.rate_per_liter, mr.created_at,
                c.full_name AS customer_name, c.cow_rate, c.buffalo_rate,
                m.full_name AS milkman_name, m.business_name
         FROM milk_records mr
         JOIN customers c ON c.id = mr.customer_id
         JOIN milkmen m ON m.id = mr.milkman_id
         WHERE mr.deleted_at IS NULL AND DATE(mr.record_date) = :recordDate
           AND (:milkmanId IS NULL OR mr.milkman_id = :milkmanId)
         ORDER BY m.full_name, c.full_name, mr.shift, mr.milk_type, mr.id`,
        { type: QueryTypes.SELECT, replacements }
      ),
      sequelize.query(
        `SELECT id, full_name, business_name
         FROM milkmen
         ORDER BY full_name`,
        { type: QueryTypes.SELECT }
      )
    ]);

    const selectedShifts = shift === 'all' ? ['morning', 'evening'] : [shift];
    const issues = [];
    const recordGroups = new Map();
    records.forEach((record) => {
      if (!selectedShifts.includes(record.shift)) return;
      const key = `${record.customer_id}:${record.shift}:${record.milk_type}`;
      const grouped = recordGroups.get(key) || [];
      grouped.push(record);
      recordGroups.set(key, grouped);

      const expectedRate = toNumber(record.milk_type === 'cow' ? record.cow_rate : record.buffalo_rate);
      if (Math.abs(toNumber(record.rate_per_liter) - expectedRate) > 0.01) {
        issues.push({ type: 'rate', severity: 'high', record_id: record.id, ...record, detail: `Recorded Rs ${toNumber(record.rate_per_liter).toFixed(2)}/L; configured Rs ${expectedRate.toFixed(2)}/L` });
      }

      const fat = record.fat_percentage == null ? null : toNumber(record.fat_percentage);
      const snf = record.snf == null ? null : toNumber(record.snf);
      const fatOutsideRange = fat != null && (record.milk_type === 'cow' ? fat < 3 || fat > 7 : fat < 5 || fat > 10);
      const snfOutsideRange = snf != null && (snf < 8 || snf > 12);
      if (fat == null || snf == null || fatOutsideRange || snfOutsideRange) {
        const details = [];
        if (fat == null || snf == null) details.push('FAT or SNF is missing');
        if (fatOutsideRange) details.push(`FAT ${fat.toFixed(2)}% is outside the review range`);
        if (snfOutsideRange) details.push(`SNF ${snf.toFixed(2)} is outside the review range`);
        issues.push({ type: 'quality', severity: fatOutsideRange || snfOutsideRange ? 'high' : 'review', record_id: record.id, ...record, detail: details.join('. ') });
      }
    });

    recordGroups.forEach((group) => {
      if (group.length > 1) {
        const record = group[0];
        issues.push({ type: 'duplicate', severity: 'high', record_id: record.id, ...record, detail: `${group.length} entries exist for the same customer, shift, and milk type` });
      }
    });

    customers.forEach((customer) => {
      selectedShifts.forEach((expectedShift) => {
        const hasRecord = records.some((record) => Number(record.customer_id) === Number(customer.id) && record.shift === expectedShift);
        if (!hasRecord) {
          issues.push({
            type: 'missing',
            severity: 'review',
            customer_id: customer.id,
            customer_name: customer.customer_name,
            milkman_id: customer.milkman_id,
            milkman_name: customer.milkman_name,
            business_name: customer.business_name,
            shift: expectedShift,
            record_date: recordDate,
            detail: 'No milk delivery entry was recorded for this customer and shift'
          });
        }
      });
    });

    const visibleIssues = issues
      .filter((issue) => issueFilter === 'all' || issue.type === issueFilter)
      .sort((a, b) => (a.severity === b.severity ? String(a.customer_name).localeCompare(String(b.customer_name)) : a.severity === 'high' ? -1 : 1));
    const deliveredCustomerShifts = new Set(
      records.filter((record) => selectedShifts.includes(record.shift)).map((record) => `${record.customer_id}:${record.shift}`)
    ).size;
    const expectedCustomerShifts = customers.length * selectedShifts.length;

    return {
      filters: { date: recordDate, shift, milkman_id: milkmanId, issue: issueFilter },
      summary: {
        active_customers: customers.length,
        expected_customer_shifts: expectedCustomerShifts,
        recorded_customer_shifts: deliveredCustomerShifts,
        completion_percent: expectedCustomerShifts ? Number(((deliveredCustomerShifts / expectedCustomerShifts) * 100).toFixed(1)) : 100,
        milk_liters: Number(records.filter((record) => selectedShifts.includes(record.shift)).reduce((sum, record) => sum + toNumber(record.quantity_liters), 0).toFixed(2)),
        missing_count: issues.filter((issue) => issue.type === 'missing').length,
        duplicate_count: issues.filter((issue) => issue.type === 'duplicate').length,
        quality_count: issues.filter((issue) => issue.type === 'quality').length,
        rate_count: issues.filter((issue) => issue.type === 'rate').length
      },
      milkmen,
      issues: visibleIssues
    };
  },

  getAdminProducts: async (query = {}) => {
    const { page, limit, offset } = buildPagination(query);
    const availability = query.availability && query.availability !== 'all' ? query.availability : null;
    const search = query.search ? `%${escapeLike(query.search.trim())}%` : null;

    const replacements = {
      availability: availability === null ? null : availability === 'available' ? 1 : 0,
      search,
      limit,
      offset
    };

    const [rows, countRows, summaryRows] = await Promise.all([
      sequelize.query(
        `
          SELECT
            p.id,
            p.product_name,
            p.product_type,
            p.price,
            p.unit,
            p.description,
            p.is_available,
            p.created_at,
            m.full_name AS milkman_name,
            COALESCE(SUM(po.quantity), 0) AS units_sold,
            COALESCE(SUM(po.total_price), 0) AS sales_amount,
            COUNT(po.id) AS total_orders,
            SUM(CASE WHEN po.order_status IN ('pending', 'confirmed') THEN 1 ELSE 0 END) AS active_orders,
            SUM(CASE WHEN po.order_status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_orders
          FROM products p
          LEFT JOIN milkmen m ON m.id = p.milkman_id
          LEFT JOIN product_orders po ON po.product_id = p.id
          WHERE (:availability IS NULL OR p.is_available = :availability)
            AND (
              :search IS NULL
              OR p.product_name LIKE :search ESCAPE '\\\\'
              OR p.product_type LIKE :search ESCAPE '\\\\'
              OR m.full_name LIKE :search ESCAPE '\\\\'
            )
          GROUP BY p.id, p.product_name, p.product_type, p.price, p.unit, p.description, p.is_available, p.created_at, m.full_name
          ORDER BY p.created_at DESC
          LIMIT :limit OFFSET :offset
        `,
        { type: QueryTypes.SELECT, replacements }
      ),
      sequelize.query(
        `
          SELECT COUNT(*) AS total
          FROM products p
          LEFT JOIN milkmen m ON m.id = p.milkman_id
          WHERE (:availability IS NULL OR p.is_available = :availability)
            AND (
              :search IS NULL
              OR p.product_name LIKE :search ESCAPE '\\\\'
              OR p.product_type LIKE :search ESCAPE '\\\\'
              OR m.full_name LIKE :search ESCAPE '\\\\'
            )
        `,
        { type: QueryTypes.SELECT, replacements }
      ),
      sequelize.query(
        `
          SELECT
            COUNT(*) AS total_products,
            SUM(CASE WHEN is_available = 1 THEN 1 ELSE 0 END) AS available_products,
            SUM(CASE WHEN is_available = 0 THEN 1 ELSE 0 END) AS unavailable_products
          FROM products
        `,
        { type: QueryTypes.SELECT }
      )
    ]);

    const total = toInt(countRows[0]?.total, 0);
    const summary = summaryRows[0] || {};

    return {
      list: rows.map((row) => ({
        id: row.id,
        product_name: row.product_name,
        product_type: row.product_type,
        price: toNumber(row.price),
        unit: row.unit || '-',
        description: row.description,
        is_available: !!row.is_available,
        created_at: row.created_at,
        milkman_name: row.milkman_name || 'Unknown',
        units_sold: toInt(row.units_sold),
        sales_amount: toNumber(row.sales_amount),
        total_orders: toInt(row.total_orders),
        active_orders: toInt(row.active_orders),
        cancelled_orders: toInt(row.cancelled_orders)
      })),
      summary: {
        total_products: toInt(summary.total_products),
        available_products: toInt(summary.available_products),
        unavailable_products: toInt(summary.unavailable_products)
      },
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit) || 1
      }
    };
  },

  getAdminOrders: async (query = {}) => {
    const { page, limit, offset } = buildPagination(query);
    const status = query.status && query.status !== 'all' ? query.status : null;
    const exception = query.exception === 'attention' ? 'attention' : null;
    const search = query.search ? `%${escapeLike(query.search.trim())}%` : null;
    const replacements = { status, exception, search, limit, offset };
    const where = `
      WHERE (:status IS NULL OR po.order_status = :status)
        AND (:search IS NULL OR p.product_name LIKE :search ESCAPE '\\\\' OR c.full_name LIKE :search ESCAPE '\\\\' OR m.full_name LIKE :search ESCAPE '\\\\')
        AND (
          :exception IS NULL
          OR (po.order_status = 'pending' AND TIMESTAMPDIFF(HOUR, po.created_at, NOW()) >= 24)
          OR (po.order_status = 'confirmed' AND ((po.delivery_date IS NOT NULL AND po.delivery_date < NOW()) OR TIMESTAMPDIFF(HOUR, po.created_at, NOW()) >= 48))
        )`;
    const [rows, countRows, summaryRows] = await Promise.all([
      sequelize.query(
        `SELECT po.id, po.quantity, po.unit_price, po.total_price, po.order_status, po.delivery_date,
                po.delivery_stage, po.delivery_address, po.created_at, po.updated_at,
                TIMESTAMPDIFF(HOUR, po.created_at, NOW()) AS age_hours,
                p.id AS product_id, p.product_name, p.product_type, p.is_available,
                c.full_name AS customer_name, m.full_name AS milkman_name, m.business_name
         FROM product_orders po
         JOIN products p ON p.id = po.product_id
         JOIN customers c ON c.id = po.customer_id
         JOIN milkmen m ON m.id = p.milkman_id
         ${where}
         ORDER BY FIELD(po.order_status, 'pending', 'confirmed', 'delivered', 'cancelled'), po.created_at ASC
         LIMIT :limit OFFSET :offset`,
        { type: QueryTypes.SELECT, replacements }
      ),
      sequelize.query(
        `SELECT COUNT(*) AS total
         FROM product_orders po
         JOIN products p ON p.id = po.product_id
         JOIN customers c ON c.id = po.customer_id
         JOIN milkmen m ON m.id = p.milkman_id
         ${where}`,
        { type: QueryTypes.SELECT, replacements }
      ),
      sequelize.query(
        `SELECT COUNT(*) AS total_orders,
                SUM(CASE WHEN order_status = 'pending' THEN 1 ELSE 0 END) AS pending_count,
                SUM(CASE WHEN order_status = 'confirmed' THEN 1 ELSE 0 END) AS confirmed_count,
                SUM(CASE WHEN order_status = 'delivered' THEN 1 ELSE 0 END) AS delivered_count,
                SUM(CASE WHEN order_status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_count,
                SUM(CASE WHEN order_status = 'pending' AND TIMESTAMPDIFF(HOUR, created_at, NOW()) >= 24 THEN 1
                         WHEN order_status = 'confirmed' AND ((delivery_date IS NOT NULL AND delivery_date < NOW()) OR TIMESTAMPDIFF(HOUR, created_at, NOW()) >= 48) THEN 1 ELSE 0 END) AS attention_count,
                COALESCE(SUM(CASE WHEN order_status = 'delivered' THEN total_price ELSE 0 END), 0) AS delivered_revenue
         FROM product_orders`,
        { type: QueryTypes.SELECT }
      )
    ]);
    const total = toInt(countRows[0]?.total);
    const summary = summaryRows[0] || {};
    return {
      list: rows.map((row) => {
        const ageHours = toInt(row.age_hours);
        const needsAttention = (row.order_status === 'pending' && ageHours >= 24)
          || (row.order_status === 'confirmed' && ((row.delivery_date && new Date(row.delivery_date) < new Date()) || ageHours >= 48));
        return {
          ...row,
          quantity: toInt(row.quantity),
          unit_price: toNumber(row.unit_price),
          total_price: toNumber(row.total_price),
          is_available: Boolean(row.is_available),
          age_hours: ageHours,
          needs_attention: needsAttention
        };
      }),
      summary: {
        total_orders: toInt(summary.total_orders),
        pending_count: toInt(summary.pending_count),
        confirmed_count: toInt(summary.confirmed_count),
        delivered_count: toInt(summary.delivered_count),
        cancelled_count: toInt(summary.cancelled_count),
        attention_count: toInt(summary.attention_count),
        delivered_revenue: toNumber(summary.delivered_revenue),
        fulfilment_percent: toInt(summary.total_orders) ? Number(((toInt(summary.delivered_count) / toInt(summary.total_orders)) * 100).toFixed(1)) : 100
      },
      pagination: { page, limit, total, total_pages: Math.ceil(total / limit) || 1 }
    };
  },

  updateAdminProductAvailability: async ({ actorId, productId, isAvailable, reason }) => sequelize.transaction(async (transaction) => {
    if (!Number.isInteger(productId) || productId <= 0 || typeof isAvailable !== 'boolean') {
      const error = new Error('Valid product and availability value are required.');
      error.statusCode = 400;
      throw error;
    }
    const normalizedReason = String(reason || '').trim();
    if (!isAvailable && normalizedReason.length < 5) {
      const error = new Error('A reason is required when placing a product on hold.');
      error.statusCode = 400;
      throw error;
    }
    const product = await Product.findByPk(productId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!product) {
      const error = new Error('Product not found.');
      error.statusCode = 404;
      throw error;
    }
    const previousAvailability = Boolean(product.is_available);
    await product.update({ is_available: isAvailable, updated_at: new Date() }, { transaction });
    await sequelize.query(
      `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, details, created_at)
       VALUES (:actorId, 'admin product availability', 'product', :productId, :details, NOW())`,
      {
        replacements: {
          actorId,
          productId,
          details: JSON.stringify({ previous_availability: previousAvailability, is_available: isAvailable, reason: normalizedReason || 'Availability restored after review' })
        },
        transaction
      }
    );
    await invalidateMilkmanCache(product.milkman_id);
    return { id: product.id, product_name: product.product_name, is_available: Boolean(product.is_available) };
  }),

  getAdminDisputes: async (query = {}) => {
    const { page, limit, offset } = buildPagination(query);
    const status = query.status && query.status !== 'all' ? query.status : null;
    const priority = query.priority && query.priority !== 'all' ? query.priority : null;

    const replacements = { status, priority, limit, offset };

    const [rows, countRows, summaryRows] = await Promise.all([
      sequelize.query(
        `
          SELECT
            d.id,
            d.dispute_type,
            d.description,
            d.status,
            d.resolution_notes,
            d.priority,
            d.assigned_admin_id,
            d.escalated,
            d.resolved_at,
            TIMESTAMPDIFF(HOUR, d.created_at, COALESCE(d.resolved_at, NOW())) AS age_hours,
            d.created_at,
            d.updated_at,
            c.full_name AS customer_name,
            m.full_name AS milkman_name,
            au.email AS assigned_admin_email
          FROM disputes d
          LEFT JOIN customers c ON c.id = d.customer_id
          LEFT JOIN milkmen m ON m.id = d.milkman_id
          LEFT JOIN users au ON au.id = d.assigned_admin_id
          WHERE (:status IS NULL OR d.status = :status)
            AND (:priority IS NULL OR d.priority = :priority)
          ORDER BY d.escalated DESC, FIELD(d.priority, 'urgent', 'high', 'normal', 'low'), d.created_at ASC
          LIMIT :limit OFFSET :offset
        `,
        { type: QueryTypes.SELECT, replacements }
      ),
      sequelize.query(
        `
          SELECT COUNT(*) AS total
          FROM disputes d
          WHERE (:status IS NULL OR d.status = :status)
            AND (:priority IS NULL OR d.priority = :priority)
        `,
        { type: QueryTypes.SELECT, replacements }
      ),
      sequelize.query(
        `
          SELECT
            COUNT(*) AS total_disputes,
            SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open_count,
            SUM(CASE WHEN status = 'under_review' THEN 1 ELSE 0 END) AS under_review_count,
            SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) AS resolved_count,
            SUM(CASE WHEN status IN ('open', 'under_review') AND TIMESTAMPDIFF(HOUR, created_at, NOW()) >= 24 THEN 1 ELSE 0 END) AS overdue_count,
            SUM(CASE WHEN escalated = 1 AND status IN ('open', 'under_review') THEN 1 ELSE 0 END) AS escalated_count
          FROM disputes
        `,
        { type: QueryTypes.SELECT }
      )
    ]);

    const total = toInt(countRows[0]?.total, 0);
    const summary = summaryRows[0] || {};

    return {
      list: rows.map((row) => ({
        id: row.id,
        dispute_type: row.dispute_type,
        description: row.description,
        status: row.status,
        resolution_notes: row.resolution_notes,
        priority: row.priority || 'normal',
        assigned_admin_id: row.assigned_admin_id,
        assigned_admin_email: row.assigned_admin_email || null,
        escalated: Boolean(row.escalated),
        resolved_at: row.resolved_at,
        age_hours: toInt(row.age_hours),
        sla_status: !['resolved', 'cancelled'].includes(row.status) && toInt(row.age_hours) >= 24 ? 'overdue' : 'within_sla',
        created_at: row.created_at,
        updated_at: row.updated_at,
        customer_name: row.customer_name || 'Unknown',
        milkman_name: row.milkman_name || 'Unknown'
      })),
      summary: {
        total_disputes: toInt(summary.total_disputes),
        open_count: toInt(summary.open_count),
        under_review_count: toInt(summary.under_review_count),
        resolved_count: toInt(summary.resolved_count),
        overdue_count: toInt(summary.overdue_count),
        escalated_count: toInt(summary.escalated_count)
      },
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit) || 1
      }
    };
  },

  updateAdminDispute: async ({ actorId, disputeId, payload = {} }) => sequelize.transaction(async (transaction) => {
    if (!Number.isInteger(disputeId) || disputeId <= 0) {
      const error = new Error('Valid dispute identifier is required.');
      error.statusCode = 400;
      throw error;
    }
    const dispute = await Dispute.findByPk(disputeId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!dispute) {
      const error = new Error('Dispute not found.');
      error.statusCode = 404;
      throw error;
    }

    const nextStatus = payload.status == null ? dispute.status : String(payload.status).trim().toLowerCase();
    const nextPriority = payload.priority == null ? dispute.priority : String(payload.priority).trim().toLowerCase();
    if (!['open', 'under_review', 'resolved', 'cancelled'].includes(nextStatus)) {
      const error = new Error('Invalid dispute status.');
      error.statusCode = 400;
      throw error;
    }
    if (!['low', 'normal', 'high', 'urgent'].includes(nextPriority)) {
      const error = new Error('Invalid dispute priority.');
      error.statusCode = 400;
      throw error;
    }

    const note = String(payload.resolution_notes || '').trim();
    if (['resolved', 'cancelled'].includes(nextStatus) && !note && !dispute.resolution_notes) {
      const error = new Error('A resolution note is required before closing a dispute.');
      error.statusCode = 400;
      throw error;
    }
    const nextNotes = note
      ? [dispute.resolution_notes, `Admin: ${note}`].filter(Boolean).join('\n')
      : dispute.resolution_notes;
    const nextAssignedAdminId = payload.assign_to_me === false ? null : (payload.assign_to_me || !dispute.assigned_admin_id ? actorId : dispute.assigned_admin_id);

    await dispute.update({
      status: nextStatus,
      priority: nextPriority,
      escalated: payload.escalated == null ? dispute.escalated : Boolean(payload.escalated),
      assigned_admin_id: nextAssignedAdminId,
      resolution_notes: nextNotes,
      resolved_at: ['resolved', 'cancelled'].includes(nextStatus) ? (dispute.resolved_at || new Date()) : null,
      updated_at: new Date()
    }, { transaction });

    await sequelize.query(
      `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, details, created_at)
       VALUES (:actorId, 'admin dispute update', 'dispute', :disputeId, :details, NOW())`,
      {
        replacements: {
          actorId,
          disputeId,
          details: JSON.stringify({ status: nextStatus, priority: nextPriority, escalated: Boolean(dispute.escalated), assigned_admin_id: nextAssignedAdminId, note_added: Boolean(note) })
        },
        transaction
      }
    );

    return {
      id: dispute.id,
      status: dispute.status,
      priority: dispute.priority,
      escalated: Boolean(dispute.escalated),
      assigned_admin_id: dispute.assigned_admin_id,
      resolution_notes: dispute.resolution_notes,
      resolved_at: dispute.resolved_at,
      updated_at: dispute.updated_at
    };
  }),

  getAdminActivityLogs: async (query = {}) => {
    const { page, limit, offset } = buildPagination(query);
    const search = query.search ? `%${escapeLike(query.search.trim())}%` : null;
    const moduleType = query.module && query.module !== 'all' ? query.module : null;

    const replacements = { search, moduleType, limit, offset };

    const [rows, countRows] = await Promise.all([
      sequelize.query(
        `
          SELECT
            al.id,
            al.action,
            al.entity_type,
            al.entity_id,
            al.ip_address,
            al.created_at,
            u.email,
            u.role
          FROM activity_logs al
          LEFT JOIN users u ON u.id = al.user_id
          WHERE (:moduleType IS NULL OR al.entity_type = :moduleType)
            AND (
              :search IS NULL
              OR al.action LIKE :search ESCAPE '\\\\'
              OR u.email LIKE :search ESCAPE '\\\\'
              OR al.entity_type LIKE :search ESCAPE '\\\\'
            )
          ORDER BY al.created_at DESC
          LIMIT :limit OFFSET :offset
        `,
        { type: QueryTypes.SELECT, replacements }
      ),
      sequelize.query(
        `
          SELECT COUNT(*) AS total
          FROM activity_logs al
          LEFT JOIN users u ON u.id = al.user_id
          WHERE (:moduleType IS NULL OR al.entity_type = :moduleType)
            AND (
              :search IS NULL
              OR al.action LIKE :search ESCAPE '\\\\'
              OR u.email LIKE :search ESCAPE '\\\\'
              OR al.entity_type LIKE :search ESCAPE '\\\\'
            )
        `,
        { type: QueryTypes.SELECT, replacements }
      )
    ]);

    const total = toInt(countRows[0]?.total, 0);

    return {
      list: rows.map((row) => ({
        id: row.id,
        action: row.action,
        module: row.entity_type || 'general',
        entity_id: row.entity_id,
        ip_address: row.ip_address,
        created_at: row.created_at,
        user_email: row.email || 'Unknown',
        user_role: row.role || 'unknown',
        status: 'success'
      })),
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit) || 1
      }
    };
  },

  getAdminAnalytics: async () => {
    const monthlyRows = await sequelize.query(
      `
        SELECT DATE_FORMAT(DATE_SUB(CURRENT_DATE(), INTERVAL seq MONTH), '%Y-%m') AS month_key
        FROM (
          SELECT 5 AS seq UNION ALL SELECT 4 UNION ALL SELECT 3 UNION ALL SELECT 2 UNION ALL SELECT 1 UNION ALL SELECT 0
        ) m
        ORDER BY month_key ASC
      `,
      { type: QueryTypes.SELECT }
    );

    const monthKeys = monthlyRows.map((row) => row.month_key);

    const [userGrowthRows, revenueRows, disputeRows, productRows] = await Promise.all([
      sequelize.query(
        `
          SELECT DATE_FORMAT(created_at, '%Y-%m') AS month_key, COUNT(*) AS users
          FROM users
          WHERE created_at >= DATE_SUB(CURRENT_DATE(), INTERVAL 6 MONTH)
          GROUP BY DATE_FORMAT(created_at, '%Y-%m')
        `,
        { type: QueryTypes.SELECT }
      ),
      sequelize.query(
        `
          SELECT DATE_FORMAT(created_at, '%Y-%m') AS month_key, COALESCE(SUM(paid_amount), 0) AS revenue
          FROM payments
          WHERE created_at >= DATE_SUB(CURRENT_DATE(), INTERVAL 6 MONTH)
          GROUP BY DATE_FORMAT(created_at, '%Y-%m')
        `,
        { type: QueryTypes.SELECT }
      ),
      sequelize.query(
        `
          SELECT
            DATE_FORMAT(created_at, '%Y-%m') AS month_key,
            COUNT(*) AS disputes,
            SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) AS resolved
          FROM disputes
          WHERE created_at >= DATE_SUB(CURRENT_DATE(), INTERVAL 6 MONTH)
          GROUP BY DATE_FORMAT(created_at, '%Y-%m')
        `,
        { type: QueryTypes.SELECT }
      ),
      sequelize.query(
        `
          SELECT
            p.id,
            p.product_name,
            COALESCE(SUM(po.quantity), 0) AS units_sold,
            COALESCE(SUM(po.total_price), 0) AS revenue
          FROM products p
          LEFT JOIN product_orders po ON po.product_id = p.id
          GROUP BY p.id, p.product_name
          ORDER BY revenue DESC
          LIMIT 8
        `,
        { type: QueryTypes.SELECT }
      )
    ]);

    const mapByKey = (rows, valueKey) => new Map(rows.map((r) => [r.month_key, toNumber(r[valueKey])]));
    const userMap = mapByKey(userGrowthRows, 'users');
    const revenueMap = mapByKey(revenueRows, 'revenue');
    const disputeMap = new Map(disputeRows.map((r) => [r.month_key, { disputes: toInt(r.disputes), resolved: toInt(r.resolved) }]));

    return {
      user_growth: monthKeys.map((key) => ({ month: key, users: toInt(userMap.get(key), 0) })),
      revenue: monthKeys.map((key) => ({ month: key, revenue: toNumber(revenueMap.get(key), 0) })),
      disputes: monthKeys.map((key) => {
        const item = disputeMap.get(key) || { disputes: 0, resolved: 0 };
        return { month: key, disputes: item.disputes, resolved: item.resolved };
      }),
      top_products: productRows.map((row) => ({
        id: row.id,
        name: row.product_name,
        units_sold: toInt(row.units_sold),
        revenue: toNumber(row.revenue)
      }))
    };
  },
  getAdminPaymentRequests: async (query = {}) => {
    return getAdminRequestList(query);
  }
};
