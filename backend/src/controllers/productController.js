/**
 * Product Controller
 * HTTP handlers for product operations
 */

const productService = require('../services/productService');
const { ERROR_MESSAGES, SUCCESS_MESSAGES, NOTIFICATION_TYPES } = require('../config/constants');
const { Customer } = require('../models');
const { createNotification } = require('../services/notificationService');
const { emitToMilkman, emitToCustomer } = require('../realtime/socket');

/**
 * Get all products for a milkman
 */
const getProducts = async (req, res) => {
  try {
    const { milkman_id } = req.params;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const filters = {
      availability: req.query.available !== undefined ? req.query.available === 'true' : undefined,
      limit: req.query.limit,
      offset: req.query.offset
    };

    const products = await productService.getMilkmanProducts(parseInt(milkman_id), filters);

    res.json({
      success: true,
      message: SUCCESS_MESSAGES.PRODUCTS_FETCHED,
      data: {
        products,
        total_count: products.length
      }
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * Get product by ID
 */
const getProduct = async (req, res) => {
  try {
    const { milkman_id, product_id } = req.params;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const product = await productService.getProductById(
      parseInt(milkman_id),
      parseInt(product_id)
    );

    res.json({
      success: true,
      message: SUCCESS_MESSAGES.PRODUCT_FETCHED,
      data: product
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * Add new product
 */
const addProduct = async (req, res) => {
  try {
    const { milkman_id } = req.params;
    const { product_name, product_type, price, unit, is_available, description } = req.body;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    // Validation
    if (!product_name || !String(product_name).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Product name is required'
      });
    }

    if (!product_type) {
      return res.status(400).json({
        success: false,
        message: 'Product type is required'
      });
    }

    if (price === undefined || price < 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid price is required'
      });
    }

    const productData = {
      product_name: String(product_name).trim(),
      product_type,
      price: parseFloat(price),
      unit: unit || 'liter',
      is_available: is_available !== false,
      description
    };

    const product = await productService.addProduct(parseInt(milkman_id), productData);

    res.status(201).json({
      success: true,
      message: SUCCESS_MESSAGES.PRODUCT_ADDED,
      data: product
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * Update product
 */
const updateProduct = async (req, res) => {
  try {
    const { milkman_id, product_id } = req.params;
    const { product_name, product_type, price, unit, is_available, description } = req.body;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const updateData = {
      product_name,
      product_type,
      price,
      unit,
      is_available,
      description
    };

    const product = await productService.updateProduct(
      parseInt(milkman_id),
      parseInt(product_id),
      updateData
    );

    res.json({
      success: true,
      message: SUCCESS_MESSAGES.PRODUCT_UPDATED,
      data: product
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * Delete product
 */
const deleteProduct = async (req, res) => {
  try {
    const { milkman_id, product_id } = req.params;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const result = await productService.deleteProduct(
      parseInt(milkman_id),
      parseInt(product_id)
    );

    res.json({
      success: true,
      message: result.message,
      data: result
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * Create product order
 */
const createProductOrder = async (req, res) => {
  try {
    const { milkman_id, customer_id } = req.params;
    const { product_id, quantity, delivery_date, delivery_address } = req.body;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    // Validation
    if (!product_id) {
      return res.status(400).json({
        success: false,
        message: 'Product ID is required'
      });
    }

    if (!quantity || quantity <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid quantity is required'
      });
    }

    const orderData = {
      product_id: parseInt(product_id),
      quantity: parseInt(quantity),
      delivery_date: delivery_date || new Date(),
      delivery_address: delivery_address ? String(delivery_address).trim() : null
    };

    const order = await productService.createProductOrder(
      parseInt(milkman_id),
      parseInt(customer_id),
      orderData
    );

    res.status(201).json({
      success: true,
      message: SUCCESS_MESSAGES.ORDER_CREATED,
      data: order
    });

    const customer = await Customer.findByPk(customer_id);
    if (customer) {
      await createNotification({
        recipientUserId: customer.user_id,
        recipientRole: 'customer',
        notificationType: NOTIFICATION_TYPES.ORDER_UPDATE,
        title: 'New order created',
        message: 'A new product order was created for you.',
        relatedEntityId: order.id
      });

      emitToCustomer(customer.id, 'tracking:order', {
        order_id: order.id,
        customer_id: customer.id,
        milkman_id: parseInt(milkman_id),
        order_status: order.order_status
      });
    }

    emitToMilkman(parseInt(milkman_id), 'tracking:order', {
      order_id: order.id,
      customer_id: parseInt(customer_id),
      milkman_id: parseInt(milkman_id),
      order_status: order.order_status
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * Get product orders for milkman
 */
const getProductOrders = async (req, res) => {
  try {
    const { milkman_id } = req.params;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const filters = {
      status: req.query.status,
      product_id: req.query.product_id,
      limit: req.query.limit,
      offset: req.query.offset
    };

    const result = await productService.getMilkmanProductOrders(
      parseInt(milkman_id),
      filters
    );

    res.json({
      success: true,
      message: SUCCESS_MESSAGES.ORDERS_FETCHED,
      data: result
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * Get customer product orders
 */
const getCustomerProductOrders = async (req, res) => {
  try {
    const { milkman_id, customer_id } = req.params;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const orders = await productService.getCustomerProductOrders(
      parseInt(milkman_id),
      parseInt(customer_id)
    );

    res.json({
      success: true,
      message: SUCCESS_MESSAGES.ORDERS_FETCHED,
      data: {
        orders,
        total_count: orders.length
      }
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * Update product order status
 */
const updateProductOrder = async (req, res) => {
  try {
    const { milkman_id, order_id } = req.params;
    const { order_status, delivery_stage } = req.body;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    // Validation
    if (!order_status) {
      return res.status(400).json({
        success: false,
        message: 'Order status is required'
      });
    }

    const statusData = { order_status, delivery_stage };

    const order = await productService.updateProductOrder(
      parseInt(milkman_id),
      parseInt(order_id),
      statusData
    );

    res.json({
      success: true,
      message: SUCCESS_MESSAGES.ORDER_UPDATED,
      data: order
    });

    const customer = await Customer.findByPk(order.customer_id);
    if (customer) {
      await createNotification({
        recipientUserId: customer.user_id,
        recipientRole: 'customer',
        notificationType: NOTIFICATION_TYPES.ORDER_UPDATE,
        title: 'Order status updated',
        message: `Your order status was updated to ${order.order_status}.`,
        relatedEntityId: order.id
      });

      emitToCustomer(customer.id, 'tracking:order', {
        order_id: order.id,
        customer_id: customer.id,
        milkman_id: parseInt(milkman_id),
        order_status: order.order_status
      });
    }

    emitToMilkman(parseInt(milkman_id), 'tracking:order', {
      order_id: order.id,
      customer_id: order.customer_id,
      milkman_id: parseInt(milkman_id),
      order_status: order.order_status
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * Get product sales summary
 */
const getProductSalesSummary = async (req, res) => {
  try {
    const { milkman_id } = req.params;

    // Authorization check
    if (req.user.milkman_id !== parseInt(milkman_id)) {
      return res.status(403).json({
        success: false,
        message: ERROR_MESSAGES.ACCESS_DENIED
      });
    }

    const summary = await productService.getProductSalesSummary(parseInt(milkman_id));

    res.json({
      success: true,
      message: SUCCESS_MESSAGES.SUMMARY_GENERATED,
      data: summary
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  getProducts,
  getProduct,
  addProduct,
  updateProduct,
  deleteProduct,
  createProductOrder,
  getProductOrders,
  getCustomerProductOrders,
  updateProductOrder,
  getProductSalesSummary
};
