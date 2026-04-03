const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const { Milkman, Customer } = require('../models');
const { getJwtSecret } = require('../utils/helpers');

let io;

const getAllowedOrigins = () => {
  const configuredOrigins = (process.env.FRONTEND_URL || 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return Array.from(new Set([
    ...configuredOrigins,
    'http://localhost:3000',
    'http://127.0.0.1:3000'
  ]));
};

const initSocket = (server) => {
  const allowedOrigins = getAllowedOrigins();
  io = new Server(server, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }

        try {
          const parsedOrigin = new URL(origin);
          if (parsedOrigin.port === '3000') {
            return callback(null, true);
          }
        } catch (_error) {
          // Ignore invalid origin and reject below.
        }

        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true
    }
  });

  io.use(async (socket, next) => {
    try {
      const authHeader = socket.handshake.headers?.authorization;
      const tokenFromHeader = authHeader?.startsWith('Bearer ')
        ? authHeader.split(' ')[1]
        : null;
      const token = socket.handshake.auth?.token || tokenFromHeader;

      if (!token) {
        return next(new Error('UNAUTHORIZED'));
      }

      const decoded = jwt.verify(token, getJwtSecret());
      socket.data.user = decoded;

      if (decoded.role === 'milkman') {
        const milkman = await Milkman.findOne({ where: { user_id: decoded.id } });
        if (milkman) {
          socket.data.milkman_id = milkman.id;
        }
      }

      if (decoded.role === 'customer') {
        const customer = await Customer.findOne({ where: { user_id: decoded.id } });
        if (customer) {
          socket.data.customer_id = customer.id;
          socket.data.milkman_id = customer.milkman_id;
        }
      }

      return next();
    } catch (error) {
      return next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.user?.id;
    const role = socket.data.user?.role;

    if (userId) {
      socket.join(`user:${userId}`);
    }

    if (role) {
      socket.join(`role:${role}`);
    }

    if (socket.data.milkman_id) {
      socket.join(`milkman:${socket.data.milkman_id}`);
    }

    if (socket.data.customer_id) {
      socket.join(`customer:${socket.data.customer_id}`);
    }

    socket.emit('realtime:connected', { status: 'ok' });
  });

  return io;
};

const getIo = () => {
  if (!io) {
    throw new Error('Socket.io not initialized');
  }
  return io;
};

const emitToUser = (userId, event, payload) => {
  if (!io || !userId) return;
  io.to(`user:${userId}`).emit(event, payload);
};

const emitToMilkman = (milkmanId, event, payload) => {
  if (!io || !milkmanId) return;
  io.to(`milkman:${milkmanId}`).emit(event, payload);
};

const emitToCustomer = (customerId, event, payload) => {
  if (!io || !customerId) return;
  io.to(`customer:${customerId}`).emit(event, payload);
};

const emitToRole = (role, event, payload) => {
  if (!io || !role) return;
  io.to(`role:${role}`).emit(event, payload);
};

module.exports = {
  initSocket,
  getIo,
  emitToUser,
  emitToMilkman,
  emitToCustomer,
  emitToRole
};

