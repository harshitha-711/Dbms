-- ============================================================================
-- Virasat — Fine Indian Dining (Restaurant Management System)
-- MySQL 8.0+ Relational Database Schema (9 Entities, Normalized to 3NF)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS virasat_restaurant
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE virasat_restaurant;

CREATE TABLE categories (
    category_id   INT AUTO_INCREMENT PRIMARY KEY,
    category_name VARCHAR(80) NOT NULL UNIQUE,
    description   VARCHAR(255) NOT NULL DEFAULT '',
    display_order INT NOT NULL DEFAULT 0,
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE food_items (
    food_id        INT AUTO_INCREMENT PRIMARY KEY,
    food_name      VARCHAR(120) NOT NULL UNIQUE,
    category_id    INT NOT NULL,
    price          DECIMAL(10, 2) NOT NULL CHECK (price >= 0),
    availability   BOOLEAN NOT NULL DEFAULT TRUE,
    description    VARCHAR(300) NOT NULL DEFAULT '',
    prep_time_mins INT NOT NULL DEFAULT 15 CHECK (prep_time_mins > 0),
    is_veg         BOOLEAN NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_food_category
        FOREIGN KEY (category_id) REFERENCES categories(category_id)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE customers (
    customer_id   INT AUTO_INCREMENT PRIMARY KEY,
    customer_name VARCHAR(120) NOT NULL,
    phone         VARCHAR(25) NOT NULL UNIQUE,
    email         VARCHAR(150) NOT NULL UNIQUE,
    registered_on DATE NOT NULL DEFAULT (CURRENT_DATE),
    loyalty_tier  ENUM('Regular', 'Silver', 'Gold', 'VIP') NOT NULL DEFAULT 'Regular'
) ENGINE=InnoDB;

CREATE TABLE employees (
    employee_id   INT AUTO_INCREMENT PRIMARY KEY,
    employee_name VARCHAR(120) NOT NULL,
    role          VARCHAR(60) NOT NULL,
    phone         VARCHAR(25) NOT NULL UNIQUE,
    salary        DECIMAL(10, 2) NOT NULL CHECK (salary >= 0),
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE dining_tables (
    table_id     INT AUTO_INCREMENT PRIMARY KEY,
    table_number INT NOT NULL UNIQUE,
    capacity     INT NOT NULL CHECK (capacity > 0),
    table_status ENUM('Available', 'Occupied', 'Reserved', 'Maintenance') NOT NULL DEFAULT 'Available'
) ENGINE=InnoDB;

CREATE TABLE reservations (
    reservation_id     INT AUTO_INCREMENT PRIMARY KEY,
    customer_id        INT NOT NULL,
    table_id           INT NOT NULL,
    reservation_date   DATE NOT NULL,
    reservation_time   TIME NOT NULL,
    guests             INT NOT NULL CHECK (guests > 0),
    reservation_status ENUM('Confirmed', 'Seated', 'Completed', 'Cancelled') NOT NULL DEFAULT 'Confirmed',
    notes              VARCHAR(255) NOT NULL DEFAULT '',
    CONSTRAINT fk_res_customer FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_res_table    FOREIGN KEY (table_id) REFERENCES dining_tables(table_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE orders (
    order_id     INT AUTO_INCREMENT PRIMARY KEY,
    order_number VARCHAR(30) NOT NULL UNIQUE,
    customer_id  INT NOT NULL,
    employee_id  INT NULL,
    table_id     INT NULL,
    order_date   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    order_type   ENUM('Dine-In', 'Takeaway', 'Delivery') NOT NULL DEFAULT 'Dine-In',
    order_status ENUM('Pending', 'Preparing', 'Served', 'Completed', 'Cancelled') NOT NULL DEFAULT 'Pending',
    subtotal     DECIMAL(10, 2) NOT NULL DEFAULT 0.00 CHECK (subtotal >= 0),
    tax_amount   DECIMAL(10, 2) NOT NULL DEFAULT 0.00 CHECK (tax_amount >= 0),
    total_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00 CHECK (total_amount >= 0),
    notes        VARCHAR(300) NOT NULL DEFAULT '',
    CONSTRAINT fk_order_customer FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_order_employee FOREIGN KEY (employee_id) REFERENCES employees(employee_id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT fk_order_table    FOREIGN KEY (table_id) REFERENCES dining_tables(table_id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE order_items (
    order_item_id INT AUTO_INCREMENT PRIMARY KEY,
    order_id      INT NOT NULL,
    food_id       INT NOT NULL,
    quantity      INT NOT NULL CHECK (quantity > 0),
    unit_price    DECIMAL(10, 2) NOT NULL CHECK (unit_price >= 0),
    line_total    DECIMAL(10, 2) NOT NULL CHECK (line_total >= 0),
    CONSTRAINT fk_oi_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
    CONSTRAINT fk_oi_food  FOREIGN KEY (food_id) REFERENCES food_items(food_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE payments (
    payment_id      INT AUTO_INCREMENT PRIMARY KEY,
    order_id        INT NOT NULL,
    payment_date    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    payment_method  ENUM('Card', 'Cash', 'UPI', 'Wallet') NOT NULL DEFAULT 'UPI',
    amount          DECIMAL(10, 2) NOT NULL CHECK (amount >= 0),
    payment_status  ENUM('Pending', 'Paid', 'Refunded', 'Failed') NOT NULL DEFAULT 'Pending',
    transaction_ref VARCHAR(64) NOT NULL,
    CONSTRAINT fk_payment_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE
) ENGINE=InnoDB;
