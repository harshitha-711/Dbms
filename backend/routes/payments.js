const { db } = require('../db');
const { sendJson, sendError, parseBody, toInt } = require('../httpUtils');

const VALID_METHODS = new Set(['Card', 'Cash', 'UPI', 'Wallet']);
const VALID_STATUSES = new Set(['Pending', 'Paid', 'Refunded', 'Failed']);

async function handlePayments(req, res, pathname, searchParams) {
  const parts = pathname.split('/').filter(Boolean); // ['api', 'payments', ':id']
  const id = parts[2] ? toInt(parts[2]) : null;

  if (req.method === 'GET' && parts.length === 2) {
    const status = (searchParams.get('status') || '').trim();
    const method = (searchParams.get('method') || '').trim();
    const where = [];
    const params = [];

    if (status && VALID_STATUSES.has(status)) {
      where.push('p.payment_status = ?');
      params.push(status);
    }
    if (method && VALID_METHODS.has(method)) {
      where.push('p.payment_method = ?');
      params.push(method);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const rows = db.prepare(`
      SELECT
        p.*,
        o.order_number,
        o.order_type,
        dt.table_number,
        o.order_status,
        o.order_date,
        c.customer_name,
        c.phone AS customer_phone
      FROM payments p
      INNER JOIN orders o ON p.order_id = o.order_id
      INNER JOIN customers c ON o.customer_id = c.customer_id
      LEFT JOIN dining_tables dt ON o.table_id = dt.table_id
      ${whereSql}
      ORDER BY p.payment_date DESC, p.payment_id DESC
    `).all(...params);

    const unpaidOrders = db.prepare(`
      SELECT
        o.order_id,
        o.order_number,
        o.total_amount,
        ROUND(o.total_amount - COALESCE(SUM(CASE WHEN p.payment_status = 'Paid' THEN p.amount ELSE 0 END), 0), 2) AS balance_due,
        o.order_type,
        o.order_status,
        c.customer_name
      FROM orders o
      INNER JOIN customers c ON o.customer_id = c.customer_id
      LEFT JOIN payments p ON o.order_id = p.order_id
      WHERE o.order_status != 'Cancelled'
      GROUP BY o.order_id
      HAVING balance_due > 0.01
      ORDER BY o.order_date DESC
    `).all();

    return sendJson(res, 200, { payments: rows, unpaidOrders });
  }

  if (req.method === 'POST' && parts.length === 2) {
    const body = await parseBody(req);
    const orderId = toInt(body.order_id);
    const method = VALID_METHODS.has(body.payment_method) ? body.payment_method : 'UPI';
    const status = VALID_STATUSES.has(body.payment_status) ? body.payment_status : 'Paid';
    const txnRef = String(body.transaction_ref || '').trim() || `UPI-AUR-${Math.floor(10000 + Math.random() * 89999)}`;

    if (!orderId) return sendError(res, 400, 'Valid order_id is required');
    const order = db.prepare('SELECT * FROM orders WHERE order_id = ?').get(orderId);
    if (!order) return sendError(res, 404, 'Order not found');

    const amount = body.amount !== undefined && Number.isFinite(Number(body.amount))
      ? Number(Number(body.amount).toFixed(2))
      : order.total_amount;

    const info = db.prepare(`
      INSERT INTO payments (order_id, payment_method, amount, payment_status, transaction_ref)
      VALUES (?, ?, ?, ?, ?)
    `).run(orderId, method, amount, status, txnRef);

    const created = db.prepare(`
      SELECT p.*, o.order_number, c.customer_name
      FROM payments p
      INNER JOIN orders o ON p.order_id = o.order_id
      INNER JOIN customers c ON o.customer_id = c.customer_id
      WHERE p.payment_id = ?
    `).get(info.lastInsertRowid);

    return sendJson(res, 201, created);
  }

  if (req.method === 'PUT' && id && parts.length === 3) {
    const existing = db.prepare('SELECT * FROM payments WHERE payment_id = ?').get(id);
    if (!existing) return sendError(res, 404, 'Payment record not found');

    const body = await parseBody(req);
    const method = body.payment_method && VALID_METHODS.has(body.payment_method)
      ? body.payment_method
      : existing.payment_method;
    const status = body.payment_status && VALID_STATUSES.has(body.payment_status)
      ? body.payment_status
      : existing.payment_status;
    const txnRef = body.transaction_ref !== undefined
      ? (String(body.transaction_ref).trim() || existing.transaction_ref)
      : existing.transaction_ref;
    const amount = body.amount !== undefined && Number.isFinite(Number(body.amount))
      ? Number(Number(body.amount).toFixed(2))
      : existing.amount;

    db.prepare(`
      UPDATE payments
      SET amount = ?, payment_method = ?, payment_status = ?, transaction_ref = ?
      WHERE payment_id = ?
    `).run(amount, method, status, txnRef, id);

    const updated = db.prepare(`
      SELECT p.*, o.order_number, o.order_type, o.order_status, c.customer_name
      FROM payments p
      INNER JOIN orders o ON p.order_id = o.order_id
      INNER JOIN customers c ON o.customer_id = c.customer_id
      WHERE p.payment_id = ?
    `).get(id);

    return sendJson(res, 200, updated);
  }

  if (req.method === 'DELETE' && id && parts.length === 3) {
    const existing = db.prepare('SELECT * FROM payments WHERE payment_id = ?').get(id);
    if (!existing) return sendError(res, 404, 'Payment record not found');

    db.prepare('DELETE FROM payments WHERE payment_id = ?').run(id);
    return sendJson(res, 200, { deleted: true, payment_id: id });
  }

  return sendError(res, 404, 'Payments endpoint not found');
}

module.exports = { handlePayments };
