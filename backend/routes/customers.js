const { db } = require('../db');
const { sendJson, sendError, parseBody, toInt } = require('../httpUtils');

const VALID_TIERS = new Set(['Regular', 'Silver', 'Gold', 'VIP']);

async function handleCustomers(req, res, pathname, searchParams) {
  const parts = pathname.split('/').filter(Boolean); // ['api', 'customers', ':id', 'orders']
  const id = parts[2] ? toInt(parts[2]) : null;

  if (req.method === 'GET' && parts.length === 2) {
    const search = (searchParams.get('search') || '').trim();
    const tier = (searchParams.get('tier') || '').trim();
    const where = [];
    const params = [];

    if (search) {
      where.push('(customer_name LIKE ? OR phone LIKE ? OR email LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    if (tier && VALID_TIERS.has(tier)) {
      where.push('loyalty_tier = ?');
      params.push(tier);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const rows = db.prepare(`
      SELECT * FROM v_customer_ltv
      ${whereSql}
      ORDER BY lifetime_spend DESC, customer_name ASC
    `).all(...params);

    return sendJson(res, 200, rows);
  }

  if (req.method === 'GET' && id && parts[3] === 'orders') {
    const customer = db.prepare('SELECT * FROM v_customer_ltv WHERE customer_id = ?').get(id);
    if (!customer) return sendError(res, 404, 'Customer not found');

    const orders = db.prepare(`
      SELECT * FROM v_order_summary
      WHERE customer_id = ?
      ORDER BY order_date DESC
    `).all(id);

    return sendJson(res, 200, { customer, orders });
  }

  if (req.method === 'POST' && parts.length === 2) {
    const body = await parseBody(req);
    const customerName = String(body.customer_name || '').trim();
    const phone = String(body.phone || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const tier = VALID_TIERS.has(body.loyalty_tier) ? body.loyalty_tier : 'Regular';
    const regOn = String(body.registered_on || '').trim() || new Date().toISOString().slice(0, 10);

    if (!customerName) return sendError(res, 400, 'Customer name is required');
    if (!phone) return sendError(res, 400, 'Phone number is required');
    if (!email || !email.includes('@')) return sendError(res, 400, 'Valid email address is required');

    try {
      const info = db.prepare(
        'INSERT INTO customers (customer_name, phone, email, registered_on, loyalty_tier) VALUES (?, ?, ?, ?, ?)'
      ).run(customerName, phone, email, regOn, tier);
      const created = db.prepare('SELECT * FROM v_customer_ltv WHERE customer_id = ?').get(info.lastInsertRowid);
      return sendJson(res, 201, created);
    } catch (err) {
      if (String(err.message).includes('UNIQUE')) {
        return sendError(res, 409, 'A guest with this phone or email already exists');
      }
      throw err;
    }
  }

  if (req.method === 'PUT' && id && parts.length === 3) {
    const existing = db.prepare('SELECT * FROM customers WHERE customer_id = ?').get(id);
    if (!existing) return sendError(res, 404, 'Customer not found');

    const body = await parseBody(req);
    const customerName = body.customer_name !== undefined ? String(body.customer_name).trim() : existing.customer_name;
    const phone = body.phone !== undefined ? String(body.phone).trim() : existing.phone;
    const email = body.email !== undefined ? String(body.email).trim().toLowerCase() : existing.email;
    const tier = body.loyalty_tier !== undefined
      ? (VALID_TIERS.has(body.loyalty_tier) ? body.loyalty_tier : existing.loyalty_tier)
      : existing.loyalty_tier;

    if (!customerName || !phone || !email) {
      return sendError(res, 400, 'Name, phone, and email are required');
    }

    try {
      db.prepare(
        'UPDATE customers SET customer_name = ?, phone = ?, email = ?, loyalty_tier = ? WHERE customer_id = ?'
      ).run(customerName, phone, email, tier, id);
      const updated = db.prepare('SELECT * FROM v_customer_ltv WHERE customer_id = ?').get(id);
      return sendJson(res, 200, updated);
    } catch (err) {
      if (String(err.message).includes('UNIQUE')) {
        return sendError(res, 409, 'Another guest already uses that phone or email');
      }
      throw err;
    }
  }

  if (req.method === 'DELETE' && id && parts.length === 3) {
    const existing = db.prepare('SELECT * FROM customers WHERE customer_id = ?').get(id);
    if (!existing) return sendError(res, 404, 'Customer not found');

    const cascade = searchParams && searchParams.get('cascade') === 'true';
    if (cascade) {
      db.exec('BEGIN;');
      try {
        db.prepare('DELETE FROM reservations WHERE customer_id = ?').run(id);
        db.prepare('DELETE FROM orders WHERE customer_id = ?').run(id);
        db.prepare('DELETE FROM customers WHERE customer_id = ?').run(id);
        db.exec('COMMIT;');
        return sendJson(res, 200, { deleted: true, customer_id: id, cascaded: true });
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }
    }

    try {
      db.prepare('DELETE FROM customers WHERE customer_id = ?').run(id);
      return sendJson(res, 200, { deleted: true, customer_id: id });
    } catch (err) {
      if (String(err.message).includes('FOREIGN KEY')) {
        return sendError(
          res,
          409,
          'Guest has existing orders or reservations. Confirm Force Delete to remove linked history too.'
        );
      }
      throw err;
    }
  }

  return sendError(res, 404, 'Customers endpoint not found');
}

module.exports = { handleCustomers };
