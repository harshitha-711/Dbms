const { db } = require('../db');
const { sendJson, sendError, parseBody, toInt } = require('../httpUtils');

const VALID_TYPES = new Set(['Dine-In', 'Takeaway', 'Delivery']);
const VALID_STATUSES = new Set(['Pending', 'Preparing', 'Served', 'Completed', 'Cancelled']);
const VALID_METHODS = new Set(['Card', 'Cash', 'UPI', 'Wallet']);
const VALID_PAY_STATUS = new Set(['Pending', 'Paid', 'Refunded', 'Failed']);

function getOrderDetails(orderId) {
  const order = db.prepare(`
    SELECT
      o.*,
      c.customer_name,
      c.phone AS customer_phone,
      c.email AS customer_email,
      c.loyalty_tier,
      e.employee_name AS steward_name,
      dt.table_number
    FROM orders o
    INNER JOIN customers c ON o.customer_id = c.customer_id
    LEFT JOIN employees e ON o.employee_id = e.employee_id
    LEFT JOIN dining_tables dt ON o.table_id = dt.table_id
    WHERE o.order_id = ?
  `).get(orderId);
  if (!order) return null;

  const items = db.prepare(`
    SELECT oi.*, f.food_name, f.is_veg, cat.category_name
    FROM order_items oi
    INNER JOIN food_items f ON oi.food_id = f.food_id
    INNER JOIN categories cat ON f.category_id = cat.category_id
    WHERE oi.order_id = ?
    ORDER BY oi.order_item_id ASC
  `).all(orderId);

  const payments = db
    .prepare('SELECT * FROM payments WHERE order_id = ? ORDER BY payment_id ASC')
    .all(orderId);

  return { ...order, items, payments, payment: payments[0] || null };
}

async function handleOrders(req, res, pathname, searchParams) {
  const parts = pathname.split('/').filter(Boolean); // ['api', 'orders', ':id', 'status']
  const id = parts[2] ? toInt(parts[2]) : null;

  if (req.method === 'GET' && parts.length === 2) {
    const status = (searchParams.get('status') || '').trim();
    const orderType = (searchParams.get('order_type') || '').trim();
    const search = (searchParams.get('search') || '').trim();

    const where = [];
    const params = [];

    if (status && VALID_STATUSES.has(status)) {
      where.push('order_status = ?');
      params.push(status);
    }
    if (orderType && VALID_TYPES.has(orderType)) {
      where.push('order_type = ?');
      params.push(orderType);
    }
    if (search) {
      where.push("(order_number LIKE ? OR customer_name LIKE ? OR COALESCE(CAST(table_number AS TEXT), '') LIKE ?)");
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const rows = db.prepare(`
      SELECT * FROM v_order_summary
      ${whereSql}
      ORDER BY order_date DESC, order_id DESC
    `).all(...params);
    return sendJson(res, 200, rows);
  }

  if (req.method === 'GET' && id && parts.length === 3) {
    const details = getOrderDetails(id);
    if (!details) return sendError(res, 404, 'Order not found');
    return sendJson(res, 200, details);
  }

  if (req.method === 'POST' && parts.length === 2) {
    const body = await parseBody(req);
    const customerId = toInt(body.customer_id);
    const employeeId = body.employee_id ? toInt(body.employee_id) : null;
    const orderType = VALID_TYPES.has(body.order_type) ? body.order_type : 'Dine-In';
    const tableId = orderType === 'Dine-In' && body.table_id ? toInt(body.table_id) : null;
    const notes = String(body.notes || '').trim();
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (!customerId) return sendError(res, 400, 'Please select a guest');
    const customer = db.prepare('SELECT customer_id FROM customers WHERE customer_id = ?').get(customerId);
    if (!customer) return sendError(res, 404, 'Selected guest does not exist');
    if (rawItems.length === 0) return sendError(res, 400, 'Order must contain at least one dish');

    const getFood = db.prepare('SELECT food_id, food_name, price, availability FROM food_items WHERE food_id = ?');
    const resolvedLines = [];
    let subtotal = 0;

    for (const line of rawItems) {
      const foodId = toInt(line.food_id ?? line.item_id);
      const qty = toInt(line.quantity);
      if (!foodId || !qty) return sendError(res, 400, 'Each order item requires valid food_id and positive quantity');

      const food = getFood.get(foodId);
      if (!food) return sendError(res, 404, `Dish #${foodId} not found`);
      if (!food.availability) return sendError(res, 409, `"${food.food_name}" is currently unavailable`);

      const lineTotal = Number((food.price * qty).toFixed(2));
      subtotal += lineTotal;
      resolvedLines.push({ foodId, qty, unitPrice: food.price, lineTotal });
    }

    subtotal = Number(subtotal.toFixed(2));
    const taxAmount = Number((subtotal * 0.05).toFixed(2)); // 5% GST
    const totalAmount = Number((subtotal + taxAmount).toFixed(2));

    const maxRow = db.prepare('SELECT COALESCE(MAX(order_id), 0) AS max_id FROM orders').get();
    const orderNumber = `AUR-${1041 + Number(maxRow.max_id)}`;

    db.exec('BEGIN;');
    try {
      const orderInfo = db.prepare(`
        INSERT INTO orders (order_number, customer_id, employee_id, table_id, order_type, order_status, subtotal, tax_amount, total_amount, notes)
        VALUES (?, ?, ?, ?, ?, 'Pending', ?, ?, ?, ?)
      `).run(orderNumber, customerId, employeeId, tableId, orderType, subtotal, taxAmount, totalAmount, notes);

      const orderId = Number(orderInfo.lastInsertRowid);
      const insertLine = db.prepare(
        'INSERT INTO order_items (order_id, food_id, quantity, unit_price, line_total) VALUES (?, ?, ?, ?, ?)'
      );
      for (const l of resolvedLines) {
        insertLine.run(orderId, l.foodId, l.qty, l.unitPrice, l.lineTotal);
      }

      if (tableId) {
        db.prepare("UPDATE dining_tables SET table_status = 'Occupied' WHERE table_id = ?").run(tableId);
      }

      if (body.payment_method && VALID_METHODS.has(body.payment_method)) {
        const payStatus = VALID_PAY_STATUS.has(body.payment_status) ? body.payment_status : 'Pending';
        const txnRef = `UPI-AUR-${Math.floor(10000 + Math.random() * 89999)}`;
        db.prepare(`
          INSERT INTO payments (order_id, payment_method, amount, payment_status, transaction_ref)
          VALUES (?, ?, ?, ?, ?)
        `).run(orderId, body.payment_method, totalAmount, payStatus, txnRef);
      }

      db.exec('COMMIT;');
      return sendJson(res, 201, getOrderDetails(orderId));
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  }

  if (req.method === 'PATCH' && id && parts[3] === 'status') {
    const existing = db.prepare('SELECT * FROM orders WHERE order_id = ?').get(id);
    if (!existing) return sendError(res, 404, 'Order not found');

    const body = await parseBody(req);
    const status = String(body.order_status ?? body.status ?? '').trim();
    if (!VALID_STATUSES.has(status)) return sendError(res, 400, 'Invalid order status');

    db.prepare('UPDATE orders SET order_status = ? WHERE order_id = ?').run(status, id);
    if ((status === 'Completed' || status === 'Cancelled') && existing.table_id) {
      db.prepare("UPDATE dining_tables SET table_status = 'Available' WHERE table_id = ?").run(existing.table_id);
    }
    return sendJson(res, 200, getOrderDetails(id));
  }

  if (req.method === 'PUT' && id && parts.length === 3) {
    const existing = db.prepare('SELECT * FROM orders WHERE order_id = ?').get(id);
    if (!existing) return sendError(res, 404, 'Order not found');

    const body = await parseBody(req);
    const customerId = body.customer_id !== undefined ? toInt(body.customer_id) : existing.customer_id;
    if (!customerId) return sendError(res, 400, 'Valid customer_id is required');
    const orderType = body.order_type && VALID_TYPES.has(body.order_type) ? body.order_type : existing.order_type;
    const tableId = orderType === 'Dine-In'
      ? (body.table_id !== undefined ? (body.table_id ? toInt(body.table_id) : null) : existing.table_id)
      : null;
    const employeeId = body.employee_id !== undefined ? (body.employee_id ? toInt(body.employee_id) : null) : existing.employee_id;
    const status = body.order_status && VALID_STATUSES.has(body.order_status) ? body.order_status : existing.order_status;
    const notes = body.notes !== undefined ? String(body.notes).trim() : existing.notes;

    db.prepare(`
      UPDATE orders SET customer_id = ?, order_type = ?, table_id = ?, employee_id = ?, order_status = ?, notes = ? WHERE order_id = ?
    `).run(customerId, orderType, tableId, employeeId, status, notes, id);

    return sendJson(res, 200, getOrderDetails(id));
  }

  if (req.method === 'DELETE' && id && parts.length === 3) {
    const existing = db.prepare('SELECT * FROM orders WHERE order_id = ?').get(id);
    if (!existing) return sendError(res, 404, 'Order not found');

    db.prepare('DELETE FROM orders WHERE order_id = ?').run(id);
    return sendJson(res, 200, { deleted: true, order_id: id });
  }

  return sendError(res, 404, 'Orders endpoint not found');
}

module.exports = { handleOrders };
