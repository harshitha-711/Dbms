const { db } = require('../db');
const { sendJson, sendError, parseBody, toInt } = require('../httpUtils');

const VALID_TABLE_STATUS = new Set(['Available', 'Occupied', 'Reserved', 'Maintenance']);
const VALID_RES_STATUS = new Set(['Confirmed', 'Seated', 'Completed', 'Cancelled']);

async function handleTables(req, res, pathname, searchParams) {
  const parts = pathname.split('/').filter(Boolean); // ['api', 'tables', ':id']
  const id = parts[2] ? toInt(parts[2]) : null;

  if (req.method === 'GET' && parts.length === 2) {
    const rows = db.prepare(`
      SELECT
        dt.*,
        COUNT(DISTINCT CASE WHEN r.reservation_status IN ('Confirmed', 'Seated') THEN r.reservation_id END) AS active_reservations,
        COUNT(DISTINCT CASE WHEN o.order_status IN ('Pending', 'Preparing', 'Served') THEN o.order_id END) AS open_orders
      FROM dining_tables dt
      LEFT JOIN reservations r ON dt.table_id = r.table_id
      LEFT JOIN orders o ON dt.table_id = o.table_id
      GROUP BY dt.table_id
      ORDER BY dt.table_number ASC
    `).all();
    return sendJson(res, 200, rows);
  }

  if (req.method === 'POST' && parts.length === 2) {
    const body = await parseBody(req);
    const tableNum = toInt(body.table_number);
    const capacity = toInt(body.capacity);
    const status = VALID_TABLE_STATUS.has(body.table_status) ? body.table_status : 'Available';

    if (!tableNum || !capacity) {
      return sendError(res, 400, 'Positive integer table_number and capacity are required');
    }

    try {
      const info = db.prepare(
        'INSERT INTO dining_tables (table_number, capacity, table_status) VALUES (?, ?, ?)'
      ).run(tableNum, capacity, status);
      const created = db.prepare('SELECT *, 0 AS active_reservations, 0 AS open_orders FROM dining_tables WHERE table_id = ?').get(info.lastInsertRowid);
      return sendJson(res, 201, created);
    } catch (err) {
      if (String(err.message).includes('UNIQUE')) {
        return sendError(res, 409, `Table #${tableNum} already exists`);
      }
      throw err;
    }
  }

  if (req.method === 'PUT' && id && parts.length === 3) {
    const existing = db.prepare('SELECT * FROM dining_tables WHERE table_id = ?').get(id);
    if (!existing) return sendError(res, 404, 'Table not found');

    const body = await parseBody(req);
    const tableNum = body.table_number !== undefined ? toInt(body.table_number) : existing.table_number;
    const capacity = body.capacity !== undefined ? toInt(body.capacity) : existing.capacity;
    const status = body.table_status && VALID_TABLE_STATUS.has(body.table_status) ? body.table_status : existing.table_status;

    if (!tableNum || !capacity) return sendError(res, 400, 'Valid table_number and capacity are required');

    try {
      db.prepare('UPDATE dining_tables SET table_number = ?, capacity = ?, table_status = ? WHERE table_id = ?')
        .run(tableNum, capacity, status, id);
      const updated = db.prepare('SELECT * FROM dining_tables WHERE table_id = ?').get(id);
      return sendJson(res, 200, updated);
    } catch (err) {
      if (String(err.message).includes('UNIQUE')) {
        return sendError(res, 409, `Table #${tableNum} already exists`);
      }
      throw err;
    }
  }

  if (req.method === 'DELETE' && id && parts.length === 3) {
    const existing = db.prepare('SELECT * FROM dining_tables WHERE table_id = ?').get(id);
    if (!existing) return sendError(res, 404, 'Table not found');

    const cascade = searchParams && searchParams.get('cascade') === 'true';
    if (cascade) {
      db.exec('BEGIN;');
      try {
        db.prepare('DELETE FROM reservations WHERE table_id = ?').run(id);
        db.prepare('DELETE FROM dining_tables WHERE table_id = ?').run(id);
        db.exec('COMMIT;');
        return sendJson(res, 200, { deleted: true, table_id: id, cascaded: true });
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }
    }

    try {
      db.prepare('DELETE FROM dining_tables WHERE table_id = ?').run(id);
      return sendJson(res, 200, { deleted: true, table_id: id });
    } catch (err) {
      if (String(err.message).includes('FOREIGN KEY')) {
        return sendError(res, 409, 'Table has reservation records. Confirm Force Delete to remove linked bookings too.');
      }
      throw err;
    }
  }

  return sendError(res, 404, 'Tables endpoint not found');
}

async function handleReservations(req, res, pathname) {
  const parts = pathname.split('/').filter(Boolean); // ['api', 'reservations', ':id']
  const id = parts[2] ? toInt(parts[2]) : null;

  if (req.method === 'GET' && parts.length === 2) {
    const rows = db.prepare(`
      SELECT
        r.*,
        c.customer_name,
        c.phone AS customer_phone,
        c.loyalty_tier,
        dt.table_number,
        dt.capacity AS table_capacity
      FROM reservations r
      INNER JOIN customers c ON r.customer_id = c.customer_id
      INNER JOIN dining_tables dt ON r.table_id = dt.table_id
      ORDER BY r.reservation_date DESC, r.reservation_time ASC
    `).all();
    return sendJson(res, 200, rows);
  }

  if (req.method === 'POST' && parts.length === 2) {
    const body = await parseBody(req);
    const customerId = toInt(body.customer_id);
    const tableId = toInt(body.table_id);
    const resDate = String(body.reservation_date || '').trim();
    const resTime = String(body.reservation_time || '').trim();
    const guests = toInt(body.guests);
    const status = VALID_RES_STATUS.has(body.reservation_status) ? body.reservation_status : 'Confirmed';
    const notes = String(body.notes || '').trim();

    if (!customerId || !tableId || !resDate || !resTime || !guests) {
      return sendError(res, 400, 'Customer, table, date, time, and guest count are required');
    }

    const info = db.prepare(`
      INSERT INTO reservations (customer_id, table_id, reservation_date, reservation_time, guests, reservation_status, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(customerId, tableId, resDate, resTime, guests, status, notes);

    if (status === 'Confirmed') {
      db.prepare("UPDATE dining_tables SET table_status = 'Reserved' WHERE table_id = ? AND table_status = 'Available'").run(tableId);
    } else if (status === 'Seated') {
      db.prepare("UPDATE dining_tables SET table_status = 'Occupied' WHERE table_id = ?").run(tableId);
    }

    const created = db.prepare(`
      SELECT r.*, c.customer_name, c.phone AS customer_phone, c.loyalty_tier, dt.table_number, dt.capacity AS table_capacity
      FROM reservations r
      INNER JOIN customers c ON r.customer_id = c.customer_id
      INNER JOIN dining_tables dt ON r.table_id = dt.table_id
      WHERE r.reservation_id = ?
    `).get(info.lastInsertRowid);
    return sendJson(res, 201, created);
  }

  if (req.method === 'PUT' && id && parts.length === 3) {
    const existing = db.prepare('SELECT * FROM reservations WHERE reservation_id = ?').get(id);
    if (!existing) return sendError(res, 404, 'Reservation not found');

    const body = await parseBody(req);
    const customerId = body.customer_id !== undefined ? toInt(body.customer_id) : existing.customer_id;
    const tableId = body.table_id !== undefined ? toInt(body.table_id) : existing.table_id;
    const resDate = body.reservation_date !== undefined ? String(body.reservation_date).trim() : existing.reservation_date;
    const resTime = body.reservation_time !== undefined ? String(body.reservation_time).trim() : existing.reservation_time;
    const guests = body.guests !== undefined ? toInt(body.guests) : existing.guests;
    const status = body.reservation_status && VALID_RES_STATUS.has(body.reservation_status)
      ? body.reservation_status
      : existing.reservation_status;
    const notes = body.notes !== undefined ? String(body.notes).trim() : existing.notes;

    if (!customerId || !tableId || !guests) return sendError(res, 400, 'Invalid reservation parameters');

    db.prepare(`
      UPDATE reservations
      SET customer_id = ?, table_id = ?, reservation_date = ?, reservation_time = ?, guests = ?, reservation_status = ?, notes = ?
      WHERE reservation_id = ?
    `).run(customerId, tableId, resDate, resTime, guests, status, notes, id);

    if (status === 'Seated') {
      db.prepare("UPDATE dining_tables SET table_status = 'Occupied' WHERE table_id = ?").run(tableId);
    } else if (status === 'Completed' || status === 'Cancelled') {
      db.prepare("UPDATE dining_tables SET table_status = 'Available' WHERE table_id = ?").run(tableId);
    }

    const updated = db.prepare(`
      SELECT r.*, c.customer_name, c.phone AS customer_phone, c.loyalty_tier, dt.table_number, dt.capacity AS table_capacity
      FROM reservations r
      INNER JOIN customers c ON r.customer_id = c.customer_id
      INNER JOIN dining_tables dt ON r.table_id = dt.table_id
      WHERE r.reservation_id = ?
    `).get(id);
    return sendJson(res, 200, updated);
  }

  if (req.method === 'DELETE' && id && parts.length === 3) {
    const existing = db.prepare('SELECT * FROM reservations WHERE reservation_id = ?').get(id);
    if (!existing) return sendError(res, 404, 'Reservation not found');

    db.prepare('DELETE FROM reservations WHERE reservation_id = ?').run(id);
    return sendJson(res, 200, { deleted: true, reservation_id: id });
  }

  return sendError(res, 404, 'Reservations endpoint not found');
}

module.exports = { handleTables, handleReservations };
