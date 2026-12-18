-- ============================================================================
-- Virasat — DBMS Micro Project Showcase Queries (9 Entities, INR Currency)
-- ============================================================================

-- 1. INNER JOIN (5-Table Join): Full Order Invoice with Guest, Steward & Dishes
SELECT
    o.order_number,
    c.customer_name,
    COALESCE(e.employee_name, 'Self / Counter') AS steward,
    f.food_name,
    oi.quantity,
    oi.unit_price AS unit_price_inr,
    oi.line_total AS line_total_inr,
    o.order_status
FROM orders o
INNER JOIN customers c ON o.customer_id = c.customer_id
LEFT JOIN employees e ON o.employee_id = e.employee_id
INNER JOIN order_items oi ON o.order_id = oi.order_id
INNER JOIN food_items f ON oi.food_id = f.food_id
ORDER BY o.order_date DESC, o.order_number;

-- 2. LEFT JOIN: All Dishes Including Zero-Sale Menu Items
SELECT
    f.food_name,
    cat.category_name,
    f.price AS price_inr,
    CASE WHEN f.availability = 1 THEN 'Available' ELSE 'Unavailable' END AS availability,
    COALESCE(SUM(oi.quantity), 0) AS units_sold,
    ROUND(COALESCE(SUM(oi.line_total), 0), 2) AS revenue_inr
FROM food_items f
INNER JOIN categories cat ON f.category_id = cat.category_id
LEFT JOIN order_items oi ON f.food_id = oi.food_id
GROUP BY f.food_id
ORDER BY units_sold DESC, f.food_name ASC;

-- 3. RIGHT JOIN: Payment Settlement Audit Across All Orders
SELECT
    o.order_number,
    o.total_amount AS order_total_inr,
    o.order_status,
    COALESCE(p.payment_method, 'Not Recorded') AS method,
    COALESCE(p.payment_status, 'Unpaid') AS payment_status,
    COALESCE(p.transaction_ref, '—') AS transaction_ref
FROM payments p
RIGHT JOIN orders o ON p.order_id = o.order_id
ORDER BY o.order_date DESC;

-- 4. CORRELATED SUBQUERY: Dishes Priced Above Their Category Average
SELECT
    f.food_name,
    c.category_name,
    f.price AS price_inr,
    ROUND((
        SELECT AVG(f2.price)
        FROM food_items f2
        WHERE f2.category_id = f.category_id
    ), 2) AS category_avg_inr
FROM food_items f
INNER JOIN categories c ON f.category_id = c.category_id
WHERE f.price > (
    SELECT AVG(f3.price)
    FROM food_items f3
    WHERE f3.category_id = f.category_id
)
ORDER BY c.category_name, f.price DESC;

-- 5. SUBQUERY + AGGREGATE: Staff Handling Revenue Above Average Employee Salary
SELECT
    e.employee_name,
    e.role,
    e.salary AS monthly_salary_inr,
    COUNT(o.order_id) AS orders_served,
    ROUND(COALESCE(SUM(o.total_amount), 0), 2) AS revenue_served_inr
FROM employees e
LEFT JOIN orders o ON e.employee_id = o.employee_id AND o.order_status != 'Cancelled'
WHERE e.salary >= (SELECT AVG(salary) FROM employees)
GROUP BY e.employee_id
ORDER BY e.salary DESC;

-- 6. AGGREGATES (COUNT, SUM, AVG, MIN, MAX) with GROUP BY & HAVING
SELECT
    c.category_name,
    COUNT(DISTINCT f.food_id) AS total_dishes,
    MIN(f.price) AS min_price_inr,
    MAX(f.price) AS max_price_inr,
    ROUND(AVG(f.price), 2) AS avg_price_inr,
    COALESCE(SUM(oi.quantity), 0) AS units_sold,
    ROUND(COALESCE(SUM(oi.line_total), 0), 2) AS gross_sales_inr
FROM categories c
INNER JOIN food_items f ON c.category_id = f.category_id
LEFT JOIN order_items oi ON f.food_id = oi.food_id
GROUP BY c.category_id
HAVING COUNT(DISTINCT f.food_id) >= 2
ORDER BY gross_sales_inr DESC;

-- 7. SQL VIEW: Customer Lifetime Value Leaderboard
SELECT * FROM v_customer_ltv ORDER BY lifetime_spend DESC;
