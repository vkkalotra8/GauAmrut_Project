const User = require('./User');
const Milkman = require('./Milkman');
const Customer = require('./Customer');
const MilkRecord = require('./MilkRecord');
const Payment = require('./Payment');
const Product = require('./Product');
const ProductOrder = require('./ProductOrder');
const Dispute = require('./Dispute');
const Notification = require('./Notification');
const RegistrationOtp = require('./RegistrationOtp');
const DeliveryAdjustment = require('./DeliveryAdjustment');
const MonthlyBill = require('./MonthlyBill');
const IdempotencyKey = require('./IdempotencyKey');
const WhatsAppOutbox = require('./WhatsAppOutbox');
const PaymentRequest = require('./PaymentRequest');
const AdminSetting = require('./AdminSetting');

// Define Associations

// User -> Milkman (1-to-1)
User.hasOne(Milkman, { foreignKey: 'user_id' });
Milkman.belongsTo(User, { foreignKey: 'user_id' });

// User -> Customer (1-to-1)
User.hasOne(Customer, { foreignKey: 'user_id' });
Customer.belongsTo(User, { foreignKey: 'user_id' });

// Milkman -> Customer (1-to-many)
Milkman.hasMany(Customer, { foreignKey: 'milkman_id' });
Customer.belongsTo(Milkman, { foreignKey: 'milkman_id' });

// Milkman -> MilkRecord (1-to-many)
Milkman.hasMany(MilkRecord, { foreignKey: 'milkman_id' });
MilkRecord.belongsTo(Milkman, { foreignKey: 'milkman_id' });

// Customer -> MilkRecord (1-to-many)
Customer.hasMany(MilkRecord, { foreignKey: 'customer_id' });
MilkRecord.belongsTo(Customer, { foreignKey: 'customer_id' });

// Milkman -> Payment (1-to-many)
Milkman.hasMany(Payment, { foreignKey: 'milkman_id' });
Payment.belongsTo(Milkman, { foreignKey: 'milkman_id' });

// Customer -> Payment (1-to-many)
Customer.hasMany(Payment, { foreignKey: 'customer_id' });
Payment.belongsTo(Customer, { foreignKey: 'customer_id' });

// Milkman -> Product (1-to-many)
Milkman.hasMany(Product, { foreignKey: 'milkman_id' });
Product.belongsTo(Milkman, { foreignKey: 'milkman_id' });

// Customer -> ProductOrder (1-to-many)
Customer.hasMany(ProductOrder, { foreignKey: 'customer_id' });
ProductOrder.belongsTo(Customer, { foreignKey: 'customer_id' });

// Product -> ProductOrder (1-to-many)
Product.hasMany(ProductOrder, { foreignKey: 'product_id' });
ProductOrder.belongsTo(Product, { foreignKey: 'product_id' });

// Customer -> Dispute (1-to-many)
Customer.hasMany(Dispute, { foreignKey: 'customer_id' });
Dispute.belongsTo(Customer, { foreignKey: 'customer_id' });

// Milkman -> Dispute (1-to-many)
Milkman.hasMany(Dispute, { foreignKey: 'milkman_id' });
Dispute.belongsTo(Milkman, { foreignKey: 'milkman_id' });

// MilkRecord -> Dispute (1-to-many)
MilkRecord.hasMany(Dispute, { foreignKey: 'milk_record_id' });
Dispute.belongsTo(MilkRecord, { foreignKey: 'milk_record_id', allowNull: true });

// User -> Notification (1-to-many)
User.hasMany(Notification, { foreignKey: 'recipient_user_id' });
Notification.belongsTo(User, { foreignKey: 'recipient_user_id' });

Customer.hasMany(DeliveryAdjustment, { foreignKey: 'customer_id' });
DeliveryAdjustment.belongsTo(Customer, { foreignKey: 'customer_id' });
Milkman.hasMany(DeliveryAdjustment, { foreignKey: 'milkman_id' });
DeliveryAdjustment.belongsTo(Milkman, { foreignKey: 'milkman_id' });

Customer.hasMany(MonthlyBill, { foreignKey: 'customer_id' });
MonthlyBill.belongsTo(Customer, { foreignKey: 'customer_id' });
Milkman.hasMany(MonthlyBill, { foreignKey: 'milkman_id' });
MonthlyBill.belongsTo(Milkman, { foreignKey: 'milkman_id' });

Customer.hasMany(PaymentRequest, { foreignKey: 'customer_id' });
PaymentRequest.belongsTo(Customer, { foreignKey: 'customer_id' });
Milkman.hasMany(PaymentRequest, { foreignKey: 'milkman_id' });
PaymentRequest.belongsTo(Milkman, { foreignKey: 'milkman_id' });

module.exports = {
  User,
  Milkman,
  Customer,
  MilkRecord,
  Payment,
  Product,
  ProductOrder,
  Dispute,
  Notification,
  RegistrationOtp,
  DeliveryAdjustment,
  MonthlyBill,
  IdempotencyKey,
  WhatsAppOutbox,
  PaymentRequest,
  AdminSetting
};
