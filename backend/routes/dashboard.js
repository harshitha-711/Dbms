const { db } = require('../db');
const { sendJson } = require('../httpUtils');

function handleDashboard(req, res) {
  const kpis = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM orders WHERE order_status != 'Cancelled') AS total_orders,
      (SELECT COUNT(*) FROM orders WHERE order_status IN ('Pending', 'Preparing', 'Served')) AS active_orders,
      (SELECT COUNT(*) FROM customers) AS total_customers,
      (SELECT COUNT(*) FROM food_items) AS total_food_items,
      (SELECT COUNT(*) FROM food_items WHERE availability = 1) AS available_food_items,
      (SELECT COUNT(*) FROM dining_tables WHERE table_status = 'Available') AS available_tables,
      (SELECT COUNT(*) FROM dining_tables) AS total_tables,
      (SELECT COUNT(*) FROM reservations WHERE reservation_status IN ('Confirmed', 'Seated')) AS active_reservations,
      (SELECT COUNT(*) FROM employees) AS total_employees,
      ROUND(COALESCE((SELECT SUM(total_amount) FROM orders WHERE order_status != 'Cancelled'), 0), 2) AS total_revenue,
      ROUND(COALESCE((SELECT AVG(total_amount) FROM orders WHERE order_status != 'Cancelled'), 0), 2) AS avg_order_value,
      ROUND(COALESCE((SELECT SUM(amount) FROM payments WHERE payment_status = 'Paid'), 0), 2) AS collected_payments,
      (SELECT COUNT(*) FROM orders o LEFT JOIN payments p ON o.order_id = p.order_id AND p.payment_status = 'Paid'
       WHERE o.order_status != 'Cancelled' AND p.payment_id IS NULL) AS unpaid_orders
  `).get();

  const recentOrders = db.prepare(`
    SELECT * FROM v_order_summary
    ORDER BY order_date DESC, order_id DESC
    LIMIT 8
  `).all();

  const activeQueue = db.prepare(`
    SELECT * FROM v_order_summary
    WHERE order_status IN ('Pending', 'Preparing', 'Served')
    ORDER BY order_date ASC
  `).all();

  const topDishes = db.prepare(`
    SELECT * FROM v_menu_performance
    WHERE total_qty_sold > 0
    ORDER BY total_revenue DESC, total_qty_sold DESC
    LIMIT 6
  `).all();

  const categorySales = db.prepare(`
    SELECT * FROM v_category_sales
    ORDER BY gross_revenue DESC
  `).all();

  const recentPayments = db.prepare(`
    SELECT p.*, o.order_number, c.customer_name
    FROM payments p
    INNER JOIN orders o ON p.order_id = o.order_id
    INNER JOIN customers c ON o.customer_id = c.customer_id
    ORDER BY p.payment_date DESC, p.payment_id DESC
    LIMIT 5
  `).all();

  sendJson(res, 200, {
    kpis,
    recentOrders,
    activeQueue,
    topDishes,
    categorySales,
    recentPayments,
  });
}

module.exports = { handleDashboard };
