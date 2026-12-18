-- ============================================================================
-- Virasat — Fine Indian Dining (Restaurant Management System)
-- SQLite 3.51+ Relational Database Schema (9 Entities, Normalized to 3NF)
-- ============================================================================

PRAGMA foreign_keys = ON;

-- 1. Categories
CREATE TABLE IF NOT EXISTS categories (
    category_id   INTEGER PRIMARY KEY AUTOINCREMENT,
    category_name TEXT NOT NULL UNIQUE,
    description   TEXT NOT NULL DEFAULT '',
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. Food_Items
CREATE TABLE IF NOT EXISTS food_items (
    food_id        INTEGER PRIMARY KEY AUTOINCREMENT,
    food_name      TEXT NOT NULL UNIQUE,
    category_id    INTEGER NOT NULL,
    price          REAL NOT NULL CHECK (price >= 0),
    availability   INTEGER NOT NULL DEFAULT 1 CHECK (availability IN (0, 1)),
    description    TEXT NOT NULL DEFAULT '',
    prep_time_mins INTEGER NOT NULL DEFAULT 15 CHECK (prep_time_mins > 0),
    is_veg         INTEGER NOT NULL DEFAULT 1 CHECK (is_veg IN (0, 1)),
    created_at     TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (category_id) REFERENCES categories(category_id) ON UPDATE CASCADE ON DELETE RESTRICT
);

-- 3. Customers
CREATE TABLE IF NOT EXISTS customers (
    customer_id   INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_name TEXT NOT NULL,
    phone         TEXT NOT NULL UNIQUE,
    email         TEXT NOT NULL UNIQUE,
    registered_on TEXT NOT NULL DEFAULT (date('now')),
    loyalty_tier  TEXT NOT NULL DEFAULT 'Regular' CHECK (loyalty_tier IN ('Regular', 'Silver', 'Gold', 'VIP'))
);

-- 4. Employees
CREATE TABLE IF NOT EXISTS employees (
    employee_id   INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_name TEXT NOT NULL,
    role          TEXT NOT NULL,
    phone         TEXT NOT NULL UNIQUE,
    salary        REAL NOT NULL CHECK (salary >= 0),
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 5. Dining_Tables
CREATE TABLE IF NOT EXISTS dining_tables (
    table_id     INTEGER PRIMARY KEY AUTOINCREMENT,
    table_number INTEGER NOT NULL UNIQUE,
    capacity     INTEGER NOT NULL CHECK (capacity > 0),
    table_status TEXT NOT NULL DEFAULT 'Available' CHECK (table_status IN ('Available', 'Occupied', 'Reserved', 'Maintenance'))
);

-- 6. Reservations
CREATE TABLE IF NOT EXISTS reservations (
    reservation_id     INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id        INTEGER NOT NULL,
    table_id           INTEGER NOT NULL,
    reservation_date   TEXT NOT NULL,
    reservation_time   TEXT NOT NULL,
    guests             INTEGER NOT NULL CHECK (guests > 0),
    reservation_status TEXT NOT NULL DEFAULT 'Confirmed' CHECK (reservation_status IN ('Confirmed', 'Seated', 'Completed', 'Cancelled')),
    notes              TEXT NOT NULL DEFAULT '',
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (table_id)    REFERENCES dining_tables(table_id) ON UPDATE CASCADE ON DELETE RESTRICT
);

-- 7. Orders (employee_id and table_id are optional FKs)
CREATE TABLE IF NOT EXISTS orders (
    order_id     INTEGER PRIMARY KEY AUTOINCREMENT,
    order_number TEXT NOT NULL UNIQUE,
    customer_id  INTEGER NOT NULL,
    employee_id  INTEGER,
    table_id     INTEGER,
    order_date   TEXT NOT NULL DEFAULT (datetime('now')),
    order_type   TEXT NOT NULL DEFAULT 'Dine-In' CHECK (order_type IN ('Dine-In', 'Takeaway', 'Delivery')),
    order_status TEXT NOT NULL DEFAULT 'Pending' CHECK (order_status IN ('Pending', 'Preparing', 'Served', 'Completed', 'Cancelled')),
    subtotal     REAL NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
    tax_amount   REAL NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
    total_amount REAL NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
    notes        TEXT NOT NULL DEFAULT '',
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (employee_id) REFERENCES employees(employee_id) ON UPDATE CASCADE ON DELETE SET NULL,
    FOREIGN KEY (table_id)    REFERENCES dining_tables(table_id) ON UPDATE CASCADE ON DELETE SET NULL
);

-- 8. Order_Items
CREATE TABLE IF NOT EXISTS order_items (
    order_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id      INTEGER NOT NULL,
    food_id       INTEGER NOT NULL,
    quantity      INTEGER NOT NULL CHECK (quantity > 0),
    unit_price    REAL NOT NULL CHECK (unit_price >= 0),
    line_total    REAL NOT NULL CHECK (line_total >= 0),
    FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
    FOREIGN KEY (food_id)  REFERENCES food_items(food_id) ON UPDATE CASCADE ON DELETE RESTRICT
);

-- 9. Payments (1:M with orders)
CREATE TABLE IF NOT EXISTS payments (
    payment_id      INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id        INTEGER NOT NULL,
    payment_date    TEXT NOT NULL DEFAULT (datetime('now')),
    payment_method  TEXT NOT NULL DEFAULT 'UPI' CHECK (payment_method IN ('Card', 'Cash', 'UPI', 'Wallet')),
    amount          REAL NOT NULL CHECK (amount >= 0),
    payment_status  TEXT NOT NULL DEFAULT 'Pending' CHECK (payment_status IN ('Pending', 'Paid', 'Refunded', 'Failed')),
    transaction_ref TEXT NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_food_items_category ON food_items(category_id);
CREATE INDEX IF NOT EXISTS idx_reservations_cust   ON reservations(customer_id);
CREATE INDEX IF NOT EXISTS idx_reservations_table  ON reservations(table_id);
CREATE INDEX IF NOT EXISTS idx_orders_customer     ON orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_employee     ON orders(employee_id);
CREATE INDEX IF NOT EXISTS idx_orders_table        ON orders(table_id);
CREATE INDEX IF NOT EXISTS idx_orders_status       ON orders(order_status);
CREATE INDEX IF NOT EXISTS idx_order_items_order   ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_food    ON order_items(food_id);
CREATE INDEX IF NOT EXISTS idx_payments_order      ON payments(order_id);

-- ============================================================================
-- SQL VIEWS (DBMS Requirement #8)
-- ============================================================================

DROP VIEW IF EXISTS v_order_summary;
CREATE VIEW v_order_summary AS
SELECT
    o.order_id,
    o.order_number,
    o.order_type,
    o.order_status,
    o.subtotal,
    o.tax_amount,
    o.total_amount,
    o.order_date,
    c.customer_id,
    c.customer_name,
    c.phone AS customer_phone,
    c.loyalty_tier,
    e.employee_id,
    COALESCE(e.employee_name, 'Unassigned') AS steward_name,
    dt.table_id,
    dt.table_number,
    COALESCE((SELECT SUM(oi.quantity) FROM order_items oi WHERE oi.order_id = o.order_id), 0) AS total_items,
    COALESCE((SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.order_id), 0) AS distinct_dishes,
    ROUND(COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.order_id = o.order_id AND p.payment_status = 'Paid'), 0), 2) AS paid_amount,
    CASE
      WHEN EXISTS (SELECT 1 FROM payments p WHERE p.order_id = o.order_id AND p.payment_status = 'Paid') THEN 'Paid'
      WHEN EXISTS (SELECT 1 FROM payments p WHERE p.order_id = o.order_id AND p.payment_status = 'Refunded') THEN 'Refunded'
      WHEN EXISTS (SELECT 1 FROM payments p WHERE p.order_id = o.order_id AND p.payment_status = 'Pending') THEN 'Pending'
      ELSE 'Unpaid'
    END AS payment_status,
    COALESCE((SELECT p.payment_method FROM payments p WHERE p.order_id = o.order_id ORDER BY p.payment_id DESC LIMIT 1), '—') AS payment_method
FROM orders o
INNER JOIN customers c ON o.customer_id = c.customer_id
LEFT JOIN employees e ON o.employee_id = e.employee_id
LEFT JOIN dining_tables dt ON o.table_id = dt.table_id;

DROP VIEW IF EXISTS v_menu_performance;
CREATE VIEW v_menu_performance AS
SELECT
    f.food_id,
    f.food_name,
    c.category_id,
    c.category_name,
    f.price AS current_price,
    f.is_veg,
    f.availability,
    COUNT(DISTINCT CASE WHEN o.order_status != 'Cancelled' THEN oi.order_id END) AS times_ordered,
    COALESCE(SUM(CASE WHEN o.order_status != 'Cancelled' THEN oi.quantity ELSE 0 END), 0) AS total_qty_sold,
    ROUND(COALESCE(SUM(CASE WHEN o.order_status != 'Cancelled' THEN oi.line_total ELSE 0 END), 0), 2) AS total_revenue
FROM food_items f
INNER JOIN categories c ON f.category_id = c.category_id
LEFT JOIN order_items oi ON f.food_id = oi.food_id
LEFT JOIN orders o ON oi.order_id = o.order_id
GROUP BY f.food_id;

DROP VIEW IF EXISTS v_customer_ltv;
CREATE VIEW v_customer_ltv AS
SELECT
    c.customer_id,
    c.customer_name,
    c.phone,
    c.email,
    c.registered_on,
    c.loyalty_tier,
    COUNT(DISTINCT CASE WHEN o.order_status != 'Cancelled' THEN o.order_id END) AS total_orders,
    ROUND(COALESCE(SUM(CASE WHEN o.order_status != 'Cancelled' THEN o.total_amount ELSE 0 END), 0), 2) AS lifetime_spend,
    ROUND(COALESCE(AVG(CASE WHEN o.order_status != 'Cancelled' THEN o.total_amount END), 0), 2) AS avg_order_value,
    MAX(o.order_date) AS last_order_at
FROM customers c
LEFT JOIN orders o ON c.customer_id = o.customer_id
GROUP BY c.customer_id;

DROP VIEW IF EXISTS v_category_sales;
CREATE VIEW v_category_sales AS
SELECT
    c.category_id,
    c.category_name,
    COUNT(DISTINCT f.food_id) AS menu_item_count,
    COALESCE(SUM(CASE WHEN o.order_status != 'Cancelled' THEN oi.quantity ELSE 0 END), 0) AS units_sold,
    ROUND(COALESCE(SUM(CASE WHEN o.order_status != 'Cancelled' THEN oi.line_total ELSE 0 END), 0), 2) AS gross_revenue,
    ROUND(AVG(f.price), 2) AS avg_menu_price,
    MIN(f.price) AS min_menu_price,
    MAX(f.price) AS max_menu_price
FROM categories c
LEFT JOIN food_items f ON c.category_id = f.category_id
LEFT JOIN order_items oi ON f.food_id = oi.food_id
LEFT JOIN orders o ON oi.order_id = o.order_id
GROUP BY c.category_id;

DROP VIEW IF EXISTS v_staff_service;
CREATE VIEW v_staff_service AS
SELECT
    e.employee_id,
    e.employee_name,
    e.role,
    e.phone,
    e.salary,
    COUNT(DISTINCT CASE WHEN o.order_status != 'Cancelled' THEN o.order_id END) AS orders_handled,
    ROUND(COALESCE(SUM(CASE WHEN o.order_status != 'Cancelled' THEN o.total_amount ELSE 0 END), 0), 2) AS revenue_served
FROM employees e
LEFT JOIN orders o ON e.employee_id = o.employee_id
GROUP BY e.employee_id;
