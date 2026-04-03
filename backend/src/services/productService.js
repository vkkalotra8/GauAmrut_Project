/**
 * Product Service
 * Business logic for milk product management
 */

const { Product, ProductOrder, Customer, Milkman } = require('../models');
const { ORDER_STATUS, ERROR_MESSAGES, SUCCESS_MESSAGES } = require('../config/constants');
const sequelize = require('sequelize');

/**
 * Get all products for a milkman
 */
const getMilkmanProducts = async (milkmanId, filters = {}) => {
  try {
    const where = { milkman_id: milkmanId };
    const parsedLimit = Number.parseInt(filters.limit, 10);
    const parsedOffset = Number.parseInt(filters.offset, 10);

    if (filters.availability !== undefined) {
      where.is_available = filters.availability;
    }

    const products = await Product.findAll({
      where,
      order: [['created_at', 'DESC']],
      limit: Number.isNaN(parsedLimit) ? 50 : parsedLimit,
      offset: Number.isNaN(parsedOffset) ? 0 : parsedOffset
    });

    // Calculate product stats
    const stats = await Promise.all(
      products.map(async (product) => ({
        ...product.dataValues,
        total_orders: await ProductOrder.count({
          where: { product_id: product.id }
        })
      }))
    );

    return stats;
  } catch (error) {
    throw new Error(`Error fetching products: ${error.message}`);
  }
};

/**
 * Get product by ID
 */
const getProductById = async (milkmanId, productId) => {
  try {
    const product = await Product.findOne({
      where: { id: productId, milkman_id: milkmanId }
    });

    if (!product) {
      throw new Error(ERROR_MESSAGES.PRODUCT_NOT_FOUND);
    }

    // Get order statistics
    const orders = await ProductOrder.findAll({
      where: { product_id: productId }
    });

    const totalOrders = orders.length;
    const totalQuantity = orders.reduce((sum, o) => sum + (parseInt(o.quantity) || 0), 0);
    const totalRevenue = orders.reduce((sum, o) => sum + (parseFloat(o.total_price) || 0), 0);

    return {
      ...product.dataValues,
      stats: {
        total_orders: totalOrders,
        total_quantity: totalQuantity,
        total_revenue: parseFloat(totalRevenue.toFixed(2))
      }
    };
  } catch (error) {
    throw new Error(`Error fetching product: ${error.message}`);
  }
};

/**
 * Add new product
 */
const addProduct = async (milkmanId, productData) => {
  try {
    // Verify milkman exists
    const milkman = await Milkman.findOne({
      where: { id: milkmanId }
    });

    if (!milkman) {
      throw new Error(ERROR_MESSAGES.MILKMAN_NOT_FOUND);
    }

    const product = await Product.create({
      milkman_id: milkmanId,
      product_name: productData.product_name,
      product_type: productData.product_type, // ghee, chhass, dahi, butter, paneer, other
      price: parseFloat(productData.price),
      unit: productData.unit || 'liter', // liter, kg, piece, etc.
      is_available: productData.is_available !== false, // default true
      description: productData.description || null
    });

    return product;
  } catch (error) {
    throw new Error(`Error adding product: ${error.message}`);
  }
};

/**
 * Update product
 */
const updateProduct = async (milkmanId, productId, updateData) => {
  try {
    const product = await Product.findOne({
      where: { id: productId, milkman_id: milkmanId }
    });

    if (!product) {
      throw new Error(ERROR_MESSAGES.PRODUCT_NOT_FOUND);
    }

    // Update whitelist fields only
    const allowedFields = ['product_name', 'product_type', 'price', 'unit', 'is_available', 'description'];
    const updates = {};

    allowedFields.forEach(field => {
      if (updateData[field] !== undefined) {
        updates[field] = updateData[field];
      }
    });

    // Convert price to proper format
    if (updates.price) {
      updates.price = parseFloat(updates.price);
    }

    await product.update(updates);
    return product;
  } catch (error) {
    throw new Error(`Error updating product: ${error.message}`);
  }
};

/**
 * Delete/deactivate product
 */
const deleteProduct = async (milkmanId, productId) => {
  try {
    const product = await Product.findOne({
      where: { id: productId, milkman_id: milkmanId }
    });

    if (!product) {
      throw new Error(ERROR_MESSAGES.PRODUCT_NOT_FOUND);
    }

    // Soft delete by marking unavailable
    await product.update({ is_available: false });
    return { message: SUCCESS_MESSAGES.PRODUCT_DELETED };
  } catch (error) {
    throw new Error(`Error deleting product: ${error.message}`);
  }
};

/**
 * Create product order
 */
const createProductOrder = async (milkmanId, customerId, orderData) => {
  try {
    // Verify customer belongs to this milkman
    const customer = await Customer.findOne({
      where: { id: customerId, milkman_id: milkmanId }
    });

    if (!customer) {
      throw new Error(ERROR_MESSAGES.CUSTOMER_NOT_FOUND);
    }

    // Verify product belongs to this milkman and is available
    const product = await Product.findOne({
      where: {
        id: orderData.product_id,
        milkman_id: milkmanId,
        is_available: true
      }
    });

    if (!product) {
      throw new Error(ERROR_MESSAGES.PRODUCT_NOT_AVAILABLE);
    }

    // Calculate total price
    const quantity = parseInt(orderData.quantity);
    if (quantity <= 0) {
      throw new Error('Quantity must be greater than 0');
    }

    const unitPrice = parseFloat(product.price);
    const totalPrice = quantity * unitPrice;

    // Create order
    const order = await ProductOrder.create({
      customer_id: customerId,
      product_id: orderData.product_id,
      order_status: ORDER_STATUS.PENDING,
      delivery_stage: null,
      quantity,
      unit_price: unitPrice,
      total_price: parseFloat(totalPrice.toFixed(2)),
      delivery_date: orderData.delivery_date || new Date(),
      delivery_address: orderData.delivery_address || null
    });

    // Include product name in response
    return {
      ...order.dataValues,
      product_type: product.product_type
    };
  } catch (error) {
    throw new Error(`Error creating product order: ${error.message}`);
  }
};

/**
 * Get product orders for milkman
 */
const getMilkmanProductOrders = async (milkmanId, filters = {}) => {
  try {
    const parsedLimit = Number.parseInt(filters.limit, 10);
    const parsedOffset = Number.parseInt(filters.offset, 10);
    const parsedProductId = Number.parseInt(filters.product_id, 10);

    const customerIds = await Customer.findAll({
      where: { milkman_id: milkmanId },
      attributes: ['id']
    });

    const customerIdList = customerIds.map(c => c.id);

    if (customerIdList.length === 0) {
      return { orders: [], total_count: 0 };
    }

    const where = {
      customer_id: {
        [sequelize.Op.in]: customerIdList
      }
    };

    if (filters.status) {
      where.order_status = filters.status;
    }

    if (!Number.isNaN(parsedProductId)) {
      where.product_id = parsedProductId;
    }

    const orders = await ProductOrder.findAll({
      where,
      include: [
        {
          model: Customer,
          attributes: ['id', 'full_name', 'mobile_number'],
          required: false
        },
        {
          model: Product,
          attributes: ['id', 'product_type', 'price'],
          required: false
        }
      ],
      order: [['created_at', 'DESC']],
      limit: Number.isNaN(parsedLimit) ? 100 : parsedLimit,
      offset: Number.isNaN(parsedOffset) ? 0 : parsedOffset
    });

    return {
      orders,
      total_count: await ProductOrder.count({ where })
    };
  } catch (error) {
    throw new Error(`Error fetching product orders: ${error.message}`);
  }
};

/**
 * Get customer product orders
 */
const getCustomerProductOrders = async (milkmanId, customerId) => {
  try {
    // Verify customer belongs to this milkman
    const customer = await Customer.findOne({
      where: { id: customerId, milkman_id: milkmanId }
    });

    if (!customer) {
      throw new Error(ERROR_MESSAGES.CUSTOMER_NOT_FOUND);
    }

    const orders = await ProductOrder.findAll({
      where: { customer_id: customerId },
      include: [
        {
          model: Product,
          attributes: ['id', 'product_type', 'price'],
          required: false
        }
      ],
      order: [['created_at', 'DESC']]
    });

    return orders;
  } catch (error) {
    throw new Error(`Error fetching customer orders: ${error.message}`);
  }
};

/**
 * Update product order status
 */
const updateProductOrder = async (milkmanId, orderId, statusData) => {
  try {
    const order = await ProductOrder.findOne({
      where: { id: orderId },
      include: [
        {
          model: Customer,
          where: { milkman_id: milkmanId },
          required: true
        }
      ]
    });

    if (!order) {
      throw new Error(ERROR_MESSAGES.ORDER_NOT_FOUND);
    }

    // Update status
    const allowedStatuses = [
      ORDER_STATUS.PENDING,
      ORDER_STATUS.CONFIRMED,
      ORDER_STATUS.DELIVERED,
      ORDER_STATUS.CANCELLED
    ];
    const allowedStages = ['shipped', 'out_for_delivery', 'delivered', 'cancelled', null, undefined];

    if (!allowedStatuses.includes(statusData.order_status)) {
      throw new Error('Invalid order status');
    }

    if (!allowedStages.includes(statusData.delivery_stage)) {
      throw new Error('Invalid delivery stage');
    }

    const updatePayload = { order_status: statusData.order_status };
    if (statusData.delivery_stage !== undefined) {
      updatePayload.delivery_stage = statusData.delivery_stage;
    }

    await order.update(updatePayload);
    return order;
  } catch (error) {
    throw new Error(`Error updating order: ${error.message}`);
  }
};

/**
 * Get product sales summary
 */
const getProductSalesSummary = async (milkmanId) => {
  try {
    const customerIds = await Customer.findAll({
      where: { milkman_id: milkmanId },
      attributes: ['id']
    });

    const customerIdList = customerIds.map(c => c.id);

    if (customerIdList.length === 0) {
      return {
        total_orders: 0,
        total_quantity: 0,
        total_revenue: 0,
        by_status: {},
        by_product: []
      };
    }

    const orders = await ProductOrder.findAll({
      where: {
        customer_id: {
          [sequelize.Op.in]: customerIdList
        }
      },
      include: [
        {
          model: Product,
          attributes: ['id', 'product_type'],
          where: { milkman_id: milkmanId },
          required: false
        }
      ]
    });

    // Calculate totals
    const totalQuantity = orders.reduce((sum, o) => sum + parseInt(o.quantity), 0);
    const totalRevenue = orders.reduce((sum, o) => sum + parseFloat(o.total_price), 0);

    // Group by status
    const byStatus = {};
    Object.values(ORDER_STATUS).forEach(status => {
      byStatus[status] = orders.filter(o => o.order_status === status).length;
    });

    // Group by product
    const byProduct = {};
    orders.forEach(order => {
      if (order.Product) {
        const productType = order.Product.product_type;
        if (!byProduct[productType]) {
          byProduct[productType] = { quantity: 0, revenue: 0 };
        }
        byProduct[productType].quantity += parseInt(order.quantity);
        byProduct[productType].revenue += parseFloat(order.total_price);
      }
    });

    return {
      total_orders: orders.length,
      total_quantity: totalQuantity,
      total_revenue: parseFloat(totalRevenue.toFixed(2)),
      by_status: byStatus,
      by_product: Object.entries(byProduct).map(([product, data]) => ({
        product_type: product,
        total_quantity: data.quantity,
        total_revenue: parseFloat(data.revenue.toFixed(2))
      }))
    };
  } catch (error) {
    throw new Error(`Error calculating sales summary: ${error.message}`);
  }
};

module.exports = {
  getMilkmanProducts,
  getProductById,
  addProduct,
  updateProduct,
  deleteProduct,
  createProductOrder,
  getMilkmanProductOrders,
  getCustomerProductOrders,
  updateProductOrder,
  getProductSalesSummary
};
