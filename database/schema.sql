-- GauAmrut Database Schema
-- Multi-Tenant Milk Management System

-- Create Database
CREATE DATABASE IF NOT EXISTS gauamrut;
USE gauamrut;

-- ===========================
-- 1. USERS TABLE (Core User Management)
-- ===========================
CREATE TABLE users (
  id INT PRIMARY KEY AUTO_INCREMENT,
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'milkman', 'customer') NOT NULL,
  admin_role ENUM('super_admin', 'operations', 'finance', 'support') NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  is_active BOOLEAN DEFAULT TRUE,
  email_verified BOOLEAN DEFAULT FALSE,
  mobile_verified BOOLEAN DEFAULT FALSE
);

CREATE TABLE registration_otps (
  id VARCHAR(36) PRIMARY KEY,
  email VARCHAR(150) NOT NULL,
  mobile_number VARCHAR(20) NOT NULL,
  email_otp_hash VARCHAR(64) NOT NULL,
  whatsapp_otp_hash VARCHAR(64),
  whatsapp_required BOOLEAN NOT NULL DEFAULT FALSE,
  attempts INT NOT NULL DEFAULT 0,
  expires_at TIMESTAMP NOT NULL,
  consumed_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_registration_identity (email, mobile_number),
  INDEX idx_registration_expiry (expires_at)
);

CREATE TABLE idempotency_keys (
  id INT PRIMARY KEY AUTO_INCREMENT,
  owner_scope VARCHAR(100) NOT NULL,
  idempotency_key VARCHAR(100) NOT NULL,
  request_hash VARCHAR(64) NOT NULL,
  status ENUM('processing', 'completed', 'failed') NOT NULL DEFAULT 'processing',
  response_status INT,
  response_body JSON,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_idempotency_scope_key (owner_scope, idempotency_key),
  INDEX idx_idempotency_expiry (expires_at)
);

CREATE TABLE whatsapp_outbox (
  id INT PRIMARY KEY AUTO_INCREMENT,
  event_key VARCHAR(150) UNIQUE NOT NULL,
  mobile_number VARCHAR(20) NOT NULL,
  template_name VARCHAR(100) NOT NULL,
  parameters JSON NOT NULL,
  status ENUM('pending', 'sending', 'sent', 'failed') NOT NULL DEFAULT 'pending',
  attempts INT NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  sent_at TIMESTAMP NULL,
  last_error VARCHAR(500),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_whatsapp_outbox_pending (status, next_attempt_at)
);

-- ===========================
-- 2. MILKMEN TABLE (Milkman Profile)
-- ===========================
CREATE TABLE milkmen (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT UNIQUE,
  full_name VARCHAR(100) NOT NULL,
  mobile_number VARCHAR(20) NOT NULL UNIQUE,
  business_name VARCHAR(150) NOT NULL,
  upi_id VARCHAR(100),
  milkman_code VARCHAR(10) UNIQUE NOT NULL,
  is_verified BOOLEAN DEFAULT FALSE,
  subscription_status ENUM('active', 'inactive', 'expired') DEFAULT 'active',
  subscription_plan INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_milkman_code (milkman_code),
  INDEX idx_business_name (business_name),
  INDEX idx_mobile (mobile_number)
);

-- ===========================
-- 3. CUSTOMERS TABLE (Customer Profile)
-- ===========================
CREATE TABLE customers (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT UNIQUE,
  milkman_id INT NOT NULL,
  full_name VARCHAR(100) NOT NULL,
  mobile_number VARCHAR(20) NOT NULL,
  address VARCHAR(255),
  cow_rate DECIMAL(8, 2) NOT NULL DEFAULT 0.00,
  buffalo_rate DECIMAL(8, 2) NOT NULL DEFAULT 0.00,
  default_morning_cow_qty DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
  default_morning_buffalo_qty DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
  default_evening_cow_qty DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
  default_evening_buffalo_qty DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
  preferred_language VARCHAR(10) NOT NULL DEFAULT 'en',
  morning_route_order INT NOT NULL DEFAULT 2147483647,
  evening_route_order INT NOT NULL DEFAULT 2147483647,
  start_date DATE NOT NULL,
  end_date DATE,
  is_active BOOLEAN DEFAULT TRUE,
  is_removed BOOLEAN DEFAULT FALSE,
  removed_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (milkman_id) REFERENCES milkmen(id) ON DELETE CASCADE,
  INDEX idx_milkman_id (milkman_id),
  INDEX idx_active_customer (is_active, milkman_id),
  INDEX idx_removed_customer (is_removed, milkman_id)
);

CREATE TABLE delivery_adjustments (
  id INT PRIMARY KEY AUTO_INCREMENT,
  customer_id INT NOT NULL,
  milkman_id INT NOT NULL,
  adjustment_type ENUM('vacation', 'extra') NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  shift ENUM('all', 'morning', 'evening') NOT NULL DEFAULT 'all',
  cow_quantity DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
  buffalo_quantity DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
  note VARCHAR(255),
  status ENUM('active', 'cancelled') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  FOREIGN KEY (milkman_id) REFERENCES milkmen(id) ON DELETE CASCADE,
  INDEX idx_adjustment_sheet (milkman_id, start_date, end_date, status),
  INDEX idx_adjustment_customer (customer_id, status)
);

-- ===========================
-- 4. MILK RECORDS TABLE (Daily Milk Delivery)
-- ===========================
CREATE TABLE milk_records (
  id INT PRIMARY KEY AUTO_INCREMENT,
  milkman_id INT NOT NULL,
  customer_id INT NOT NULL,
  record_date DATE NOT NULL,
  milk_type ENUM('cow', 'buffalo') NOT NULL,
  shift ENUM('morning', 'evening') NOT NULL,
  quantity_liters DECIMAL(5, 2) NOT NULL,
  fat_percentage DECIMAL(4, 2) NULL,
  snf DECIMAL(4, 2) NULL,
  rate_per_liter DECIMAL(8, 2) NOT NULL,
  total_amount DECIMAL(10, 2) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL,
  FOREIGN KEY (milkman_id) REFERENCES milkmen(id) ON DELETE CASCADE,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  INDEX idx_milkman_id (milkman_id),
  INDEX idx_customer_id (customer_id),
  INDEX idx_record_date (record_date),
  INDEX idx_milkman_date (milkman_id, record_date),
  INDEX idx_milk_records_deleted_at (deleted_at)
);

-- ===========================
-- 5. PAYMENTS TABLE
-- ===========================
CREATE TABLE payments (
  id INT PRIMARY KEY AUTO_INCREMENT,
  milkman_id INT NOT NULL,
  customer_id INT NOT NULL,
  payment_month DATE NOT NULL,
  total_amount DECIMAL(10, 2) NOT NULL,
  paid_amount DECIMAL(10, 2) DEFAULT 0,
  payment_status ENUM('pending', 'partial', 'paid') DEFAULT 'pending',
  payment_method ENUM('cash', 'online', 'other'),
  payment_source ENUM('cash', 'upi_qr', 'razorpay', 'bank_transfer'),
  upi_reference_id VARCHAR(100),
  receipt_number VARCHAR(50) UNIQUE,
  payment_date TIMESTAMP,
  notes VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL,
  FOREIGN KEY (milkman_id) REFERENCES milkmen(id) ON DELETE CASCADE,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  INDEX idx_milkman_id (milkman_id),
  INDEX idx_customer_id (customer_id),
  INDEX idx_payment_status (payment_status),
  INDEX idx_payments_deleted_at (deleted_at)
);

CREATE TABLE payment_requests (
  id INT PRIMARY KEY AUTO_INCREMENT,
  legacy_source_id INT UNIQUE,
  customer_id INT NOT NULL,
  milkman_id INT NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  payment_source ENUM('cash', 'upi_qr', 'razorpay', 'bank_transfer') NOT NULL DEFAULT 'cash',
  reference_id VARCHAR(100),
  status ENUM('pending', 'processing', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  risk_level ENUM('normal', 'review', 'high') NOT NULL DEFAULT 'normal',
  risk_reasons JSON NOT NULL,
  customer_note VARCHAR(255),
  reviewer_note VARCHAR(500),
  reviewed_by INT,
  reviewed_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT,
  FOREIGN KEY (milkman_id) REFERENCES milkmen(id) ON DELETE RESTRICT,
  UNIQUE INDEX uq_payment_request_reference (payment_source, reference_id),
  INDEX idx_payment_request_status (milkman_id, status, created_at),
  INDEX idx_payment_request_customer (customer_id, created_at)
);

CREATE TABLE monthly_bills (
  id INT PRIMARY KEY AUTO_INCREMENT,
  milkman_id INT NOT NULL,
  customer_id INT NOT NULL,
  billing_month DATE NOT NULL,
  opening_balance DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  milk_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  paid_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  closing_balance DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (milkman_id) REFERENCES milkmen(id) ON DELETE CASCADE,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  UNIQUE KEY uniq_monthly_bill_customer_month (customer_id, billing_month),
  INDEX idx_monthly_bill_milkman_month (milkman_id, billing_month)
);

-- ===========================
-- 6. PRODUCTS TABLE (Milk-Based Products)
-- ===========================
CREATE TABLE products (
  id INT PRIMARY KEY AUTO_INCREMENT,
  milkman_id INT NOT NULL,
  product_name VARCHAR(100) NOT NULL,
  product_type ENUM('ghee', 'chhass', 'dahi', 'butter', 'paneer', 'other') NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  unit VARCHAR(50),
  description VARCHAR(255),
  is_available BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (milkman_id) REFERENCES milkmen(id) ON DELETE CASCADE,
  INDEX idx_milkman_id (milkman_id),
  INDEX idx_availability (is_available)
);

-- ===========================
-- 7. PRODUCT ORDERS TABLE
-- ===========================
CREATE TABLE product_orders (
  id INT PRIMARY KEY AUTO_INCREMENT,
  customer_id INT NOT NULL,
  product_id INT NOT NULL,
  quantity INT NOT NULL,
  unit_price DECIMAL(10, 2) NOT NULL,
  total_price DECIMAL(10, 2) NOT NULL,
  order_status ENUM('pending', 'confirmed', 'delivered', 'cancelled') DEFAULT 'pending',
  delivery_date DATE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  INDEX idx_customer_id (customer_id),
  INDEX idx_order_status (order_status)
);

-- ===========================
-- 8. DISPUTES TABLE (Customer Complaints)
-- ===========================
CREATE TABLE disputes (
  id INT PRIMARY KEY AUTO_INCREMENT,
  customer_id INT NOT NULL,
  milkman_id INT NOT NULL,
  milk_record_id INT,
  dispute_type ENUM('quantity_mismatch', 'quality_issue', 'billing_error', 'other') NOT NULL,
  description TEXT NOT NULL,
  status ENUM('open', 'under_review', 'resolved', 'cancelled') DEFAULT 'open',
  resolution_notes VARCHAR(255),
  priority ENUM('low', 'normal', 'high', 'urgent') NOT NULL DEFAULT 'normal',
  assigned_admin_id INT,
  escalated BOOLEAN NOT NULL DEFAULT FALSE,
  resolved_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  FOREIGN KEY (milkman_id) REFERENCES milkmen(id) ON DELETE CASCADE,
  FOREIGN KEY (milk_record_id) REFERENCES milk_records(id) ON DELETE SET NULL,
  INDEX idx_milkman_id (milkman_id),
  INDEX idx_status (status),
  INDEX idx_disputes_assigned_admin (assigned_admin_id)
);

-- ===========================
-- 9. NOTIFICATIONS TABLE
-- ===========================
CREATE TABLE notifications (
  id INT PRIMARY KEY AUTO_INCREMENT,
  recipient_user_id INT NOT NULL,
  recipient_role ENUM('admin', 'milkman', 'customer') NOT NULL,
  notification_type ENUM('bill_generated', 'payment_confirmed', 'order_update', 'dispute_raised', 'account_status', 'other') NOT NULL,
  title VARCHAR(150) NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN DEFAULT FALSE,
  related_entity_id INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (recipient_user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_recipient (recipient_user_id, is_read),
  INDEX idx_type (notification_type)
);

-- ===========================
-- 10. SUBSCRIPTION PLANS TABLE
-- ===========================
CREATE TABLE subscription_plans (
  id INT PRIMARY KEY AUTO_INCREMENT,
  plan_name VARCHAR(100) NOT NULL,
  description VARCHAR(255),
  monthly_price DECIMAL(10, 2) NOT NULL,
  max_customers INT,
  features JSON,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ===========================
-- 11. MILKMAN SUBSCRIPTIONS TABLE
-- ===========================
CREATE TABLE milkman_subscriptions (
  id INT PRIMARY KEY AUTO_INCREMENT,
  milkman_id INT NOT NULL UNIQUE,
  plan_id INT NOT NULL,
  subscription_start_date DATE NOT NULL,
  subscription_end_date DATE NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  auto_renew BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (milkman_id) REFERENCES milkmen(id) ON DELETE CASCADE,
  FOREIGN KEY (plan_id) REFERENCES subscription_plans(id),
  INDEX idx_subscription_status (is_active)
);

-- ===========================
-- 12. ACTIVITY LOG TABLE (For Audit)
-- ===========================
CREATE TABLE activity_logs (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(50),
  entity_id INT,
  details JSON,
  ip_address VARCHAR(45),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_created_at (created_at)
);

-- ===========================
-- INDEXES FOR PERFORMANCE
-- ===========================
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_milkmen_subscription ON milkmen(subscription_status);
CREATE INDEX idx_customers_milkman ON customers(milkman_id, is_active);
CREATE INDEX idx_milk_records_customer_month ON milk_records(customer_id, record_date);
CREATE INDEX idx_payments_month ON payments(payment_month);

-- ===========================
-- Insert Default Subscription Plans
-- ===========================
INSERT INTO subscription_plans (plan_name, description, monthly_price, max_customers, features, is_active) VALUES
('Starter', 'Basic plan for new milkmen', 499.00, 50, '{"daily_records": true, "reports": true, "customers": 50}', TRUE),
('Professional', 'Standard plan for growing businesses', 999.00, 200, '{"daily_records": true, "reports": true, "products": true, "payments": true, "customers": 200}', TRUE),
('Enterprise', 'Premium plan with all features', 1999.00, 1000, '{"daily_records": true, "reports": true, "products": true, "payments": true, "api_access": true, "customers": 1000}', TRUE);
