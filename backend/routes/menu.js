const { db } = require('../db');
const { sendJson, sendError, parseBody, toInt } = require('../httpUtils');
const { recalcOrderTotals } = require('./orderItems');

async function handleMenu(req, res, pathname, searchParams) {
  const parts = pathname.split('/').filter(Boolean); // ['api', 'menu', ':id', 'availability']
  const id = parts[2] ? toInt(parts[2]) : null;

  if (req.method === 'GET' && parts.length === 2) {
    const categoryId = searchParams.get('category_id');
    const available = searchParams.get('available');
    const search = (searchParams.get('search') || '').trim();

    const where = [];
    const params = [];

    if (categoryId && toInt(categoryId)) {
      where.push('f.category_id = ?');
      params.push(toInt(categoryId));
    }
    if (available === '1' || available === '0') {
      where.push('f.availability = ?');
      params.push(Number(available));
    }
    if (search) {
      where.push('(f.food_name LIKE ? OR f.description LIKE ? OR c.category_name LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const rows = db.prepare(`
      SELECT
        f.*,
        c.category_name,
        COALESCE(mp.total_qty_sold, 0) AS total_qty_sold,
        COALESCE(mp.total_revenue, 0) AS total_revenue
      FROM food_items f
      INNER JOIN categories c ON f.category_id = c.category_id
      LEFT JOIN v_menu_performance mp ON f.food_id = mp.food_id
      ${whereSql}
      ORDER BY c.display_order ASC, f.food_name ASC
    `).all(...params);

    return sendJson(res, 200, rows);
  }

  if (req.method === 'POST' && parts.length === 2) {
    const body = await parseBody(req);
    const categoryId = toInt(body.category_id);
    const foodName = String(body.food_name || '').trim();
    const description = String(body.description || '').trim();
    const price = Number(body.price);
    const prepTime = body.prep_time_mins !== undefined ? Number(body.prep_time_mins) : 15;
    const isVeg = body.is_veg ? 1 : 0;
    const availability = body.availability === undefined ? 1 : (body.availability ? 1 : 0);

    if (!categoryId) return sendError(res, 400, 'Valid category_id is required');
    if (!foodName) return sendError(res, 400, 'Dish name is required');
    if (!Number.isFinite(price) || price < 0) return sendError(res, 400, 'Valid non-negative price is required');
    if (!Number.isFinite(prepTime) || prepTime <= 0) return sendError(res, 400, 'Valid prep time is required');

    const cat = db.prepare('SELECT category_id FROM categories WHERE category_id = ?').get(categoryId);
    if (!cat) return sendError(res, 404, 'Referenced category does not exist');

    try {
      const info = db.prepare(`
        INSERT INTO food_items (food_name, category_id, price, availability, description, prep_time_mins, is_veg)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(foodName, categoryId, Number(price.toFixed(2)), availability, description, Math.round(prepTime), isVeg);

      const created = db.prepare(`
        SELECT f.*, c.category_name, 0 AS total_qty_sold, 0 AS total_revenue
        FROM food_items f
        INNER JOIN categories c ON f.category_id = c.category_id
        WHERE f.food_id = ?
      `).get(info.lastInsertRowid);
      return sendJson(res, 201, created);
    } catch (err) {
      if (String(err.message).includes('UNIQUE')) {
        return sendError(res, 409, 'A dish with that name already exists');
      }
      throw err;
    }
  }

  if (req.method === 'PUT' && id && parts.length === 3) {
    const existing = db.prepare('SELECT * FROM food_items WHERE food_id = ?').get(id);
    if (!existing) return sendError(res, 404, 'Menu item not found');

    const body = await parseBody(req);
    const categoryId = body.category_id !== undefined ? toInt(body.category_id) : existing.category_id;
    const foodName = body.food_name !== undefined ? String(body.food_name).trim() : existing.food_name;
    const description = body.description !== undefined ? String(body.description).trim() : existing.description;
    const price = body.price !== undefined ? Number(body.price) : existing.price;
    const prepTime = body.prep_time_mins !== undefined ? Number(body.prep_time_mins) : existing.prep_time_mins;
    const isVeg = body.is_veg !== undefined ? (body.is_veg ? 1 : 0) : existing.is_veg;
    const availability = body.availability !== undefined ? (body.availability ? 1 : 0) : existing.availability;

    if (!categoryId) return sendError(res, 400, 'Valid category_id is required');
    if (!foodName) return sendError(res, 400, 'Dish name cannot be empty');
    if (!Number.isFinite(price) || price < 0) return sendError(res, 400, 'Valid price is required');

    try {
      db.prepare(`
        UPDATE food_items
        SET food_name = ?, category_id = ?, price = ?, availability = ?, description = ?, prep_time_mins = ?, is_veg = ?
        WHERE food_id = ?
      `).run(foodName, categoryId, Number(price.toFixed(2)), availability, description, Math.round(prepTime), isVeg, id);

      const updated = db.prepare(`
        SELECT f.*, c.category_name,
          COALESCE(mp.total_qty_sold, 0) AS total_qty_sold,
          COALESCE(mp.total_revenue, 0) AS total_revenue
        FROM food_items f
        INNER JOIN categories c ON f.category_id = c.category_id
        LEFT JOIN v_menu_performance mp ON f.food_id = mp.food_id
        WHERE f.food_id = ?
      `).get(id);
      return sendJson(res, 200, updated);
    } catch (err) {
      if (String(err.message).includes('UNIQUE')) {
        return sendError(res, 409, 'Another dish already has that name');
      }
      throw err;
    }
  }

  if (req.method === 'PATCH' && id && parts[3] === 'availability') {
    const existing = db.prepare('SELECT * FROM food_items WHERE food_id = ?').get(id);
    if (!existing) return sendError(res, 404, 'Menu item not found');

    const body = await parseBody(req);
    const nextVal = body.availability !== undefined ? (body.availability ? 1 : 0) : (existing.availability ? 0 : 1);
    db.prepare('UPDATE food_items SET availability = ? WHERE food_id = ?').run(nextVal, id);

    const updated = db.prepare(`
      SELECT f.*, c.category_name
      FROM food_items f
      INNER JOIN categories c ON f.category_id = c.category_id
      WHERE f.food_id = ?
    `).get(id);
    return sendJson(res, 200, updated);
  }

  if (req.method === 'DELETE' && id && parts.length === 3) {
    const existing = db.prepare('SELECT * FROM food_items WHERE food_id = ?').get(id);
    if (!existing) return sendError(res, 404, 'Menu item not found');

    const cascade = searchParams && searchParams.get('cascade') === 'true';
    if (cascade) {
      db.exec('BEGIN;');
      try {
        const affectedOrders = db
          .prepare('SELECT DISTINCT order_id FROM order_items WHERE food_id = ?')
          .all(id)
          .map((r) => r.order_id);
        db.prepare('DELETE FROM order_items WHERE food_id = ?').run(id);
        for (const oid of affectedOrders) recalcOrderTotals(oid);
        db.prepare('DELETE FROM food_items WHERE food_id = ?').run(id);
        db.exec('COMMIT;');
        return sendJson(res, 200, { deleted: true, food_id: id, cascaded: true });
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }
    }

    try {
      db.prepare('DELETE FROM food_items WHERE food_id = ?').run(id);
      return sendJson(res, 200, { deleted: true, food_id: id });
    } catch (err) {
      if (String(err.message).includes('FOREIGN KEY')) {
        return sendError(
          res,
          409,
          'This dish appears in past order records. Mark it Unavailable or confirm Force Delete.'
        );
      }
      throw err;
    }
  }

  return sendError(res, 404, 'Menu endpoint not found');
}

module.exports = { handleMenu };
