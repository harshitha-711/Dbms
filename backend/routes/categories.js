const { db } = require('../db');
const { sendJson, sendError, parseBody, toInt } = require('../httpUtils');
const { recalcOrderTotals } = require('./orderItems');

async function handleCategories(req, res, pathname, searchParams) {
  const parts = pathname.split('/').filter(Boolean); // ['api', 'categories', ':id']
  const id = parts[2] ? toInt(parts[2]) : null;

  if (req.method === 'GET' && parts.length === 2) {
    const rows = db.prepare(`
      SELECT c.*, COUNT(f.food_id) AS item_count
      FROM categories c
      LEFT JOIN food_items f ON c.category_id = f.category_id
      GROUP BY c.category_id
      ORDER BY c.display_order ASC, c.category_name ASC
    `).all();
    return sendJson(res, 200, rows);
  }

  if (req.method === 'POST' && parts.length === 2) {
    const body = await parseBody(req);
    const categoryName = String(body.category_name || '').trim();
    const description = String(body.description || '').trim();
    const displayOrder = Number.isFinite(Number(body.display_order)) ? Number(body.display_order) : 0;

    if (!categoryName) return sendError(res, 400, 'Category name is required');

    try {
      const info = db
        .prepare('INSERT INTO categories (category_name, description, display_order) VALUES (?, ?, ?)')
        .run(categoryName, description, displayOrder);
      const created = db
        .prepare('SELECT *, 0 AS item_count FROM categories WHERE category_id = ?')
        .get(info.lastInsertRowid);
      return sendJson(res, 201, created);
    } catch (err) {
      if (String(err.message).includes('UNIQUE')) {
        return sendError(res, 409, 'A category with that name already exists');
      }
      throw err;
    }
  }

  if (req.method === 'PUT' && id) {
    const existing = db.prepare('SELECT * FROM categories WHERE category_id = ?').get(id);
    if (!existing) return sendError(res, 404, 'Category not found');

    const body = await parseBody(req);
    const categoryName = body.category_name !== undefined ? String(body.category_name).trim() : existing.category_name;
    const description = body.description !== undefined ? String(body.description).trim() : existing.description;
    const displayOrder = body.display_order !== undefined ? Number(body.display_order) : existing.display_order;

    if (!categoryName) return sendError(res, 400, 'Category name cannot be empty');

    try {
      db.prepare('UPDATE categories SET category_name = ?, description = ?, display_order = ? WHERE category_id = ?')
        .run(categoryName, description, displayOrder, id);
      const updated = db.prepare(`
        SELECT c.*, COUNT(f.food_id) AS item_count
        FROM categories c
        LEFT JOIN food_items f ON c.category_id = f.category_id
        WHERE c.category_id = ?
        GROUP BY c.category_id
      `).get(id);
      return sendJson(res, 200, updated);
    } catch (err) {
      if (String(err.message).includes('UNIQUE')) {
        return sendError(res, 409, 'A category with that name already exists');
      }
      throw err;
    }
  }

  if (req.method === 'DELETE' && id) {
    const existing = db.prepare('SELECT * FROM categories WHERE category_id = ?').get(id);
    if (!existing) return sendError(res, 404, 'Category not found');

    const cascade = searchParams && searchParams.get('cascade') === 'true';
    if (cascade) {
      db.exec('BEGIN;');
      try {
        const affectedOrders = db
          .prepare(`
            SELECT DISTINCT oi.order_id FROM order_items oi
            INNER JOIN food_items f ON oi.food_id = f.food_id
            WHERE f.category_id = ?
          `)
          .all(id)
          .map((r) => r.order_id);

        db.prepare(`
          DELETE FROM order_items WHERE food_id IN (SELECT food_id FROM food_items WHERE category_id = ?)
        `).run(id);
        for (const oid of affectedOrders) recalcOrderTotals(oid);
        db.prepare('DELETE FROM food_items WHERE category_id = ?').run(id);
        db.prepare('DELETE FROM categories WHERE category_id = ?').run(id);
        db.exec('COMMIT;');
        return sendJson(res, 200, { deleted: true, category_id: id, cascaded: true });
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }
    }

    try {
      db.prepare('DELETE FROM categories WHERE category_id = ?').run(id);
      return sendJson(res, 200, { deleted: true, category_id: id });
    } catch (err) {
      if (String(err.message).includes('FOREIGN KEY')) {
        return sendError(
          res,
          409,
          'Cannot delete category while dishes belong to it. Use Force Delete to remove linked dishes too.'
        );
      }
      throw err;
    }
  }

  return sendError(res, 404, 'Categories endpoint not found');
}

module.exports = { handleCategories };
