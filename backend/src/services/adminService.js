const { sequelize } = require('../config/database');
const { User, Milkman, Customer, MilkRecord, Payment, ProductOrder, Dispute, Product } = require('../models');
const { QueryTypes, Op, fn, col } = require('sequelize');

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

  return {
    metrics: {
      total_users: totalUsers,
      active_milkmen: activeMilkmen,
      active_customers: activeCustomers,
      total_transactions: totalMilkRecords + totalPayments + totalOrders,
      monthly_revenue: Number.parseFloat((monthlyRevenueRaw || 0).toFixed(2)),
      pending_disputes: pendingDisputes,
      new_registrations: newRegistrations,
      active_deliveries: activeDeliveries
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
    }))
  };
};

module.exports = {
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
            u.created_at,
            m.id AS milkman_id,
            m.full_name AS milkman_name,
            m.mobile_number AS milkman_mobile,
            m.business_name,
            c.id AS customer_id,
            c.full_name AS customer_name,
            c.mobile_number AS customer_mobile,
            c.is_active AS customer_active,
            c.is_removed AS customer_removed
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
        created_at: row.created_at,
        profile: {
          id: row.role === 'milkman' ? row.milkman_id : row.customer_id,
          name: row.role === 'milkman' ? row.milkman_name : row.customer_name,
          mobile: row.role === 'milkman' ? row.milkman_mobile : row.customer_mobile,
          business_name: row.business_name || null,
          customer_active: row.customer_active,
          customer_removed: row.customer_removed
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

  getAdminPayments: async (query = {}) => {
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
            SUM(CASE WHEN payment_status = 'pending' THEN 1 ELSE 0 END) AS pending_count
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
        pending_count: toInt(summary.pending_count)
      },
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit) || 1
      }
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
            COUNT(po.id) AS total_orders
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
        total_orders: toInt(row.total_orders)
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

  getAdminDisputes: async (query = {}) => {
    const { page, limit, offset } = buildPagination(query);
    const status = query.status && query.status !== 'all' ? query.status : null;

    const replacements = { status, limit, offset };

    const [rows, countRows, summaryRows] = await Promise.all([
      sequelize.query(
        `
          SELECT
            d.id,
            d.dispute_type,
            d.description,
            d.status,
            d.resolution_notes,
            d.created_at,
            d.updated_at,
            c.full_name AS customer_name,
            m.full_name AS milkman_name
          FROM disputes d
          LEFT JOIN customers c ON c.id = d.customer_id
          LEFT JOIN milkmen m ON m.id = d.milkman_id
          WHERE (:status IS NULL OR d.status = :status)
          ORDER BY d.created_at DESC
          LIMIT :limit OFFSET :offset
        `,
        { type: QueryTypes.SELECT, replacements }
      ),
      sequelize.query(
        `
          SELECT COUNT(*) AS total
          FROM disputes d
          WHERE (:status IS NULL OR d.status = :status)
        `,
        { type: QueryTypes.SELECT, replacements }
      ),
      sequelize.query(
        `
          SELECT
            COUNT(*) AS total_disputes,
            SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open_count,
            SUM(CASE WHEN status = 'under_review' THEN 1 ELSE 0 END) AS under_review_count,
            SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) AS resolved_count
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
        created_at: row.created_at,
        updated_at: row.updated_at,
        customer_name: row.customer_name || 'Unknown',
        milkman_name: row.milkman_name || 'Unknown'
      })),
      summary: {
        total_disputes: toInt(summary.total_disputes),
        open_count: toInt(summary.open_count),
        under_review_count: toInt(summary.under_review_count),
        resolved_count: toInt(summary.resolved_count)
      },
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit) || 1
      }
    };
  },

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
  }
};
