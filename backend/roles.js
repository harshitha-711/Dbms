const { db } = require('./db');
const { sendJson, sendError, parseBody } = require('./httpUtils');

const ROLES = [
  {
    id: 'customer',
    label: 'Customer View',
    tagline: 'Browse the pure-veg menu, check prices, and reserve a table.',
    defaultName: 'Guest',
    allowedTabs: [],
  },
  {
    id: 'admin',
    label: 'Admin',
    tagline: 'Full access to Simple CRUD, Orders, Menu, Tables, Guests, Staff, Payments, Reports & SQL Lab.',
    defaultName: 'Aurelia Admin',
    allowedTabs: ['dashboard', 'crud', 'orders', 'tables', 'menu', 'customers', 'staff', 'payments', 'reports', 'dbms'],
  },
];

const ROLE_IDS = new Set(['customer', 'admin', 'manager']);

function getRequestRole(req) {
  const hdr = String(req.headers['x-aurelia-role'] || '').trim().toLowerCase();
  if (hdr === 'manager') return 'admin';
  return ROLE_IDS.has(hdr) ? hdr : 'admin';
}

function checkPermission(role, pathname, method) {
  if (role === 'admin' || role === 'manager') return { ok: true };

  // Customer view: read-only public menu/categories/tables + public table booking
  if (
    pathname === '/api/health' ||
    pathname.startsWith('/api/auth/') ||
    pathname === '/api/public/book'
  ) {
    return { ok: true };
  }

  if (
    method === 'GET' &&
    (pathname.startsWith('/api/menu') ||
      pathname.startsWith('/api/categories') ||
      pathname.startsWith('/api/tables'))
  ) {
    return { ok: true };
  }

  return {
    ok: false,
    message: 'Customer View is read-only. Switch to Admin to perform management or CRUD operations.',
  };
}

async function handlePublicBooking(req, res) {
  const body = await parseBody(req);
  const name = String(body.customer_name || '').trim();
  const phone = String(body.phone || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const date = String(body.reservation_date || '').trim();
  const time = String(body.reservation_time || '').trim();
  const guests = Number(body.guests);
  const notes = String(body.notes || '').trim();

  if (!name || !phone || !email || !date || !time || !Number.isInteger(guests) || guests <= 0) {
    return sendError(res, 400, 'Please enter your name, phone, email, date, time, and guest count.');
  }

  db.exec('BEGIN;');
  try {
    let cust = db.prepare('SELECT * FROM customers WHERE phone = ? OR email = ?').get(phone, email);
    if (!cust) {
      const info = db
        .prepare("INSERT INTO customers (customer_name, phone, email, registered_on, loyalty_tier) VALUES (?, ?, ?, date('now'), 'Regular')")
        .run(name, phone, email);
      cust = db.prepare('SELECT * FROM customers WHERE customer_id = ?').get(info.lastInsertRowid);
    }

    let table = db
      .prepare("SELECT * FROM dining_tables WHERE capacity >= ? AND table_status = 'Available' ORDER BY capacity ASC, table_number ASC LIMIT 1")
      .get(guests);
    if (!table) {
      table = db
        .prepare('SELECT * FROM dining_tables WHERE capacity >= ? ORDER BY capacity ASC, table_number ASC LIMIT 1')
        .get(guests);
    }
    if (!table) {
      table = db.prepare('SELECT * FROM dining_tables ORDER BY capacity DESC LIMIT 1').get();
    }

    const resInfo = db.prepare(`
      INSERT INTO reservations (customer_id, table_id, reservation_date, reservation_time, guests, reservation_status, notes)
      VALUES (?, ?, ?, ?, ?, 'Confirmed', ?)
    `).run(cust.customer_id, table.table_id, date, time, guests, notes);

    db.prepare("UPDATE dining_tables SET table_status = 'Reserved' WHERE table_id = ? AND table_status = 'Available'").run(table.table_id);
    db.exec('COMMIT;');

    const booking = db.prepare(`
      SELECT r.*, c.customer_name, dt.table_number
      FROM reservations r
      INNER JOIN customers c ON r.customer_id = c.customer_id
      INNER JOIN dining_tables dt ON r.table_id = dt.table_id
      WHERE r.reservation_id = ?
    `).get(resInfo.lastInsertRowid);

    return sendJson(res, 201, booking);
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

function handleRolesEndpoint(req, res) {
  const staff = db.prepare('SELECT employee_id, employee_name, role, phone FROM employees ORDER BY employee_id ASC').all();
  sendJson(res, 200, { roles: ROLES, staff });
}

module.exports = {
  ROLES,
  getRequestRole,
  checkPermission,
  handlePublicBooking,
  handleRolesEndpoint,
};
