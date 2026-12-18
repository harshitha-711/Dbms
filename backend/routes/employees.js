const { db } = require('../db');
const { sendJson, sendError, parseBody, toInt } = require('../httpUtils');

async function handleEmployees(req, res, pathname) {
  const parts = pathname.split('/').filter(Boolean); // ['api', 'employees', ':id']
  const id = parts[2] ? toInt(parts[2]) : null;

  if (req.method === 'GET' && parts.length === 2) {
    const rows = db.prepare(`
      SELECT * FROM v_staff_service
      ORDER BY salary DESC, employee_name ASC
    `).all();
    return sendJson(res, 200, rows);
  }

  if (req.method === 'POST' && parts.length === 2) {
    const body = await parseBody(req);
    const name = String(body.employee_name || '').trim();
    const role = String(body.role || '').trim();
    const phone = String(body.phone || '').trim();
    const salary = Number(body.salary);

    if (!name || !role || !phone) {
      return sendError(res, 400, 'Employee name, role, and phone are required');
    }
    if (!Number.isFinite(salary) || salary < 0) {
      return sendError(res, 400, 'Valid non-negative salary is required');
    }

    try {
      const info = db.prepare(
        'INSERT INTO employees (employee_name, role, phone, salary) VALUES (?, ?, ?, ?)'
      ).run(name, role, phone, Number(salary.toFixed(2)));
      const created = db.prepare('SELECT * FROM v_staff_service WHERE employee_id = ?').get(info.lastInsertRowid);
      return sendJson(res, 201, created);
    } catch (err) {
      if (String(err.message).includes('UNIQUE')) {
        return sendError(res, 409, 'An employee with this phone number already exists');
      }
      throw err;
    }
  }

  if (req.method === 'PUT' && id && parts.length === 3) {
    const existing = db.prepare('SELECT * FROM employees WHERE employee_id = ?').get(id);
    if (!existing) return sendError(res, 404, 'Employee not found');

    const body = await parseBody(req);
    const name = body.employee_name !== undefined ? String(body.employee_name).trim() : existing.employee_name;
    const role = body.role !== undefined ? String(body.role).trim() : existing.role;
    const phone = body.phone !== undefined ? String(body.phone).trim() : existing.phone;
    const salary = body.salary !== undefined ? Number(body.salary) : existing.salary;

    if (!name || !role || !phone || !Number.isFinite(salary) || salary < 0) {
      return sendError(res, 400, 'Valid employee name, role, phone, and salary are required');
    }

    try {
      db.prepare(
        'UPDATE employees SET employee_name = ?, role = ?, phone = ?, salary = ? WHERE employee_id = ?'
      ).run(name, role, phone, Number(salary.toFixed(2)), id);
      const updated = db.prepare('SELECT * FROM v_staff_service WHERE employee_id = ?').get(id);
      return sendJson(res, 200, updated);
    } catch (err) {
      if (String(err.message).includes('UNIQUE')) {
        return sendError(res, 409, 'Another employee already uses that phone number');
      }
      throw err;
    }
  }

  if (req.method === 'DELETE' && id && parts.length === 3) {
    const existing = db.prepare('SELECT * FROM employees WHERE employee_id = ?').get(id);
    if (!existing) return sendError(res, 404, 'Employee not found');

    db.prepare('DELETE FROM employees WHERE employee_id = ?').run(id);
    return sendJson(res, 200, { deleted: true, employee_id: id });
  }

  return sendError(res, 404, 'Employees endpoint not found');
}

module.exports = { handleEmployees };
