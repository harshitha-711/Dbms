const { db } = require('../db');
const { sendJson } = require('../httpUtils');

function handleReports(req, res) {
  const salesSummary = db.prepare(`
    SELECT
      COUNT(CASE WHEN order_status != 'Cancelled' THEN 1 END) AS valid_orders,
      COUNT(CASE WHEN order_status = 'Cancelled' THEN 1 END) AS cancelled_orders,
      ROUND(COALESCE(SUM(CASE WHEN order_status != 'Cancelled' THEN subtotal ELSE 0 END), 0), 2) AS net_sales,
      ROUND(COALESCE(SUM(CASE WHEN order_status != 'Cancelled' THEN tax_amount ELSE 0 END), 0), 2) AS total_tax,
      ROUND(COALESCE(SUM(CASE WHEN order_status != 'Cancelled' THEN total_amount ELSE 0 END), 0), 2) AS gross_revenue,
      ROUND(COALESCE(AVG(CASE WHEN order_status != 'Cancelled' THEN total_amount END), 0), 2) AS avg_ticket,
      ROUND(COALESCE(MIN(CASE WHEN order_status != 'Cancelled' THEN total_amount END), 0), 2) AS min_ticket,
      ROUND(COALESCE(MAX(CASE WHEN order_status != 'Cancelled' THEN total_amount END), 0), 2) AS max_ticket
    FROM orders
  `).get();

  const dailySales = db.prepare(`
    SELECT
      date(order_date) AS sale_date,
      COUNT(*) AS order_count,
      ROUND(SUM(total_amount), 2) AS revenue,
      ROUND(AVG(total_amount), 2) AS avg_order
    FROM orders
    WHERE order_status != 'Cancelled'
    GROUP BY date(order_date)
    ORDER BY sale_date ASC
  `).all();

  const popularDishes = db.prepare(`
    SELECT * FROM v_menu_performance
    ORDER BY total_qty_sold DESC, total_revenue DESC
  `).all();

  const categoryBreakdown = db.prepare(`
    SELECT * FROM v_category_sales
    ORDER BY gross_revenue DESC
  `).all();

  const paymentMethods = db.prepare(`
    SELECT
      payment_method,
      COUNT(*) AS txn_count,
      ROUND(SUM(CASE WHEN payment_status = 'Paid' THEN amount ELSE 0 END), 2) AS paid_amount,
      ROUND(SUM(amount), 2) AS total_amount
    FROM payments
    GROUP BY payment_method
    ORDER BY paid_amount DESC
  `).all();

  const orderTypes = db.prepare(`
    SELECT
      order_type,
      COUNT(*) AS order_count,
      ROUND(SUM(total_amount), 2) AS revenue,
      ROUND(AVG(total_amount), 2) AS avg_ticket
    FROM orders
    WHERE order_status != 'Cancelled'
    GROUP BY order_type
    ORDER BY revenue DESC
  `).all();

  const orderHistory = db.prepare(`
    SELECT * FROM v_order_summary
    ORDER BY order_date DESC, order_id DESC
  `).all();

  sendJson(res, 200, {
    salesSummary,
    dailySales,
    popularDishes,
    categoryBreakdown,
    paymentMethods,
    orderTypes,
    orderHistory,
  });
}

module.exports = { handleReports };
