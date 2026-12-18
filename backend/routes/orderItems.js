const { db } = require('../db');
const { sendJson, sendError, parseBody, toInt } = require('../httpUtils');

function recalcOrderTotals(orderId) {
  const row = db
    .prepare('SELECT COALESCE(SUM(line_total), 0) AS sub FROM order_items WHERE order_id = ?')
    .get(orderId);
  const subtotal = Number(Number(row.sub).toFixed(2));
  const taxAmount = Number((subtotal * 0.05).toFixed(2));
  const totalAmount = Number((subtotal + taxAmount).toFixed(2));
  db.prepare('UPDATE orders SET subtotal = ?, tax_amount = ?, total_amount = ? WHERE order_id = ?')
    .run(subtotal, taxAmount, totalAmount, orderId);
}

async function handleOrderItems(req, res, pathname, searchParams) {
  const parts = pathname.split('/').filter(Boolean); // ['api', 'order-items', ':id']
  const id = parts[2] ? toInt(parts[2]) : null;

  if (req.method === 'GET' && parts.length === 2) {
    const orderId = searchParams.get('order_id');
    const whereSql = orderId && toInt(orderId) ? 'WHERE oi.order_id = ?' : '';
    const params = orderId && toInt(orderId) ? [toInt(orderId)] : [];

    const rows = db.prepare(`
      SELECT
        oi.*,
        o.order_number,
        o.order_status,
        f.food_name,
        c.category_name
      FROM order_items oi
      INNER JOIN orders o ON oi.order_id = o.order_id
      INNER JOIN food_items f ON oi.food_id = f.food_id
      INNER JOIN categories c ON f.category_id = c.category_id
      ${whereSql}
      ORDER BY oi.order_item_id DESC
    `).all(...params);
    return sendJson(res, 200, rows);
  }

  if (req.method === 'POST' && parts.length === 2) {
    const body = await parseBody(req);
    const orderId = toInt(body.order_id);
    const foodId = toInt(body.food_id);
    const quantity = toInt(body.quantity);

    if (!orderId || !foodId || !quantity) {
      return sendError(res, 400, 'Valid order_id, food_id, and positive quantity are required');
    }

    const order = db.prepare('SELECT order_id FROM orders WHERE order_id = ?').get(orderId);
    if (!order) return sendError(res, 404, 'Order not found');

    const food = db.prepare('SELECT food_id, price FROM food_items WHERE food_id = ?').get(foodId);
    if (!food) return sendError(res, 404, 'Dish not found');

    const unitPrice = body.unit_price !== undefined && Number.isFinite(Number(body.unit_price))
      ? Number(Number(body.unit_price).toFixed(2))
      : food.price;
    const lineTotal = Number((unitPrice * quantity).toFixed(2));

    db.exec('BEGIN;');
    try {
      const info = db.prepare(`
        INSERT INTO order_items (order_id, food_id, quantity, unit_price, line_total)
        VALUES (?, ?, ?, ?, ?)
      `).run(orderId, foodId, quantity, unitPrice, lineTotal);
      recalcOrderTotals(orderId);
      db.exec('COMMIT;');

      const created = db.prepare(`
        SELECT oi.*, o.order_number, o.order_status, f.food_name, c.category_name
        FROM order_items oi
        INNER JOIN orders o ON oi.order_id = o.order_id
        INNER JOIN food_items f ON oi.food_id = f.food_id
        INNER JOIN categories c ON f.category_id = c.category_id
        WHERE oi.order_item_id = ?
      `).get(info.lastInsertRowid);
      return sendJson(res, 201, created);
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  }

  if (req.method === 'PUT' && id && parts.length === 3) {
    const existing = db.prepare('SELECT * FROM order_items WHERE order_item_id = ?').get(id);
    if (!existing) return sendError(res, 404, 'Order item not found');

    const body = await parseBody(req);
    const foodId = body.food_id !== undefined ? toInt(body.food_id) : existing.food_id;
    const quantity = body.quantity !== undefined ? toInt(body.quantity) : existing.quantity;
    if (!foodId || !quantity) return sendError(res, 400, 'Valid food_id and positive quantity are required');

    let unitPrice = existing.unit_price;
    if (body.unit_price !== undefined && Number.isFinite(Number(body.unit_price))) {
      unitPrice = Number(Number(body.unit_price).toFixed(2));
    } else if (foodId !== existing.food_id) {
      const food = db.prepare('SELECT price FROM food_items WHERE food_id = ?').get(foodId);
      if (!food) return sendError(res, 404, 'Dish not found');
      unitPrice = food.price;
    }
    const lineTotal = Number((unitPrice * quantity).toFixed(2));

    db.exec('BEGIN;');
    try {
      db.prepare(`
        UPDATE order_items SET food_id = ?, quantity = ?, unit_price = ?, line_total = ?
        WHERE order_item_id = ?
      `).run(foodId, quantity, unitPrice, lineTotal, id);
      recalcOrderTotals(existing.order_id);
      db.exec('COMMIT;');

      const updated = db.prepare(`
        SELECT oi.*, o.order_number, o.order_status, f.food_name, c.category_name
        FROM order_items oi
        INNER JOIN orders o ON oi.order_id = o.order_id
        INNER JOIN food_items f ON oi.food_id = f.food_id
        INNER JOIN categories c ON f.category_id = c.category_id
        WHERE oi.order_item_id = ?
      `).get(id);
      return sendJson(res, 200, updated);
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  }

  if (req.method === 'DELETE' && id && parts.length === 3) {
    const existing = db.prepare('SELECT * FROM order_items WHERE order_item_id = ?').get(id);
    if (!existing) return sendError(res, 404, 'Order item not found');

    db.exec('BEGIN;');
    try {
      db.prepare('DELETE FROM order_items WHERE order_item_id = ?').run(id);
      recalcOrderTotals(existing.order_id);
      db.exec('COMMIT;');
      return sendJson(res, 200, { deleted: true, order_item_id: id });
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  }

  return sendError(res, 404, 'Order items endpoint not found');
}

module.exports = { handleOrderItems, recalcOrderTotals };
