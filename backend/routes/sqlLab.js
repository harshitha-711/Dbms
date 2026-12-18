const { db } = require('../db');
const { sendJson, sendError, parseBody } = require('../httpUtils');

const PRESET_QUERIES = [
  {
    id: 'inner-join',
    concept: 'INNER JOIN (5-Table Join)',
    title: 'Full Order Invoice with Guest, Steward & Dishes',
    description: 'Combines orders, customers, employees, order_items, and food_items into itemized INR bills.',
    sql: `SELECT
  o.order_number,
  c.customer_name,
  COALESCE(e.employee_name, 'Counter / Self') AS steward,
  f.food_name,
  oi.quantity,
  oi.unit_price AS unit_price_inr,
  oi.line_total AS line_total_inr,
  o.order_status
FROM orders o
INNER JOIN customers c ON o.customer_id = c.customer_id
LEFT JOIN employees e ON o.employee_id = e.employee_id
INNER JOIN order_items oi ON o.order_id = oi.order_id
INNER JOIN food_items f ON oi.food_id = f.food_id
ORDER BY o.order_date DESC, o.order_number
LIMIT 25;`,
  },
  {
    id: 'left-join',
    concept: 'LEFT JOIN',
    title: 'All Menu Dishes Including Zero-Sale Items',
    description: 'Uses LEFT JOIN on order_items so dishes with zero orders still appear in the audit report.',
    sql: `SELECT
  f.food_name,
  cat.category_name,
  f.price AS price_inr,
  CASE WHEN f.availability = 1 THEN 'Available' ELSE 'Unavailable' END AS status,
  COALESCE(SUM(oi.quantity), 0) AS units_sold,
  ROUND(COALESCE(SUM(oi.line_total), 0), 2) AS revenue_inr
FROM food_items f
INNER JOIN categories cat ON f.category_id = cat.category_id
LEFT JOIN order_items oi ON f.food_id = oi.food_id
GROUP BY f.food_id
ORDER BY units_sold DESC, f.food_name ASC;`,
  },
  {
    id: 'right-join',
    concept: 'RIGHT JOIN',
    title: 'Payment Settlement Audit Across All Orders',
    description: 'Demonstrates RIGHT JOIN from payments to orders to surface orders with pending/missing payments.',
    sql: `SELECT
  o.order_number,
  o.order_type,
  o.total_amount AS order_total_inr,
  o.order_status,
  COALESCE(p.payment_method, 'Not Recorded') AS payment_method,
  COALESCE(p.payment_status, 'Unpaid') AS payment_status,
  COALESCE(p.transaction_ref, '—') AS transaction_ref
FROM payments p
RIGHT JOIN orders o ON p.order_id = o.order_id
ORDER BY o.order_date DESC;`,
  },
  {
    id: 'subquery-correlated',
    concept: 'Correlated Subquery',
    title: 'Dishes Priced Above Their Category Average',
    description: 'Uses a correlated subquery to compare each dish price against its category mean in INR.',
    sql: `SELECT
  f.food_name,
  c.category_name,
  f.price AS price_inr,
  ROUND((
    SELECT AVG(f2.price)
    FROM food_items f2
    WHERE f2.category_id = f.category_id
  ), 2) AS category_avg_inr
FROM food_items f
INNER JOIN categories c ON f.category_id = c.category_id
WHERE f.price > (
  SELECT AVG(f3.price)
  FROM food_items f3
  WHERE f3.category_id = f.category_id
)
ORDER BY c.category_name, f.price DESC;`,
  },
  {
    id: 'subquery-in',
    concept: 'Nested Scalar Subquery',
    title: 'High-Value Guests (Above Average Order Total)',
    description: 'Filters orders whose total exceeds the restaurant-wide average order value using a scalar subquery.',
    sql: `SELECT
  c.customer_name,
  c.loyalty_tier,
  COUNT(o.order_id) AS high_value_orders,
  ROUND(SUM(o.total_amount), 2) AS total_spent_inr,
  ROUND(AVG(o.total_amount), 2) AS avg_ticket_inr
FROM customers c
INNER JOIN orders o ON c.customer_id = o.customer_id
WHERE o.order_status != 'Cancelled'
  AND o.total_amount > (
    SELECT AVG(total_amount) FROM orders WHERE order_status != 'Cancelled'
  )
GROUP BY c.customer_id
ORDER BY total_spent_inr DESC;`,
  },
  {
    id: 'aggregates',
    concept: 'Aggregates (COUNT, SUM, AVG, MIN, MAX)',
    title: 'Category Pricing & Revenue Statistics',
    description: 'Demonstrates all five standard SQL aggregate functions with GROUP BY and HAVING.',
    sql: `SELECT
  c.category_name,
  COUNT(DISTINCT f.food_id) AS dish_count,
  MIN(f.price) AS min_price_inr,
  MAX(f.price) AS max_price_inr,
  ROUND(AVG(f.price), 2) AS avg_price_inr,
  COALESCE(SUM(oi.quantity), 0) AS total_units_sold,
  ROUND(COALESCE(SUM(oi.line_total), 0), 2) AS gross_sales_inr
FROM categories c
INNER JOIN food_items f ON c.category_id = f.category_id
LEFT JOIN order_items oi ON f.food_id = oi.food_id
GROUP BY c.category_id
HAVING COUNT(DISTINCT f.food_id) >= 2
ORDER BY gross_sales_inr DESC;`,
  },
  {
    id: 'view-order-summary',
    concept: 'SQL VIEW (v_order_summary)',
    title: 'Unified Order, Table, Steward & Payment View',
    description: 'Reads directly from stored SQL VIEW v_order_summary across orders, customers, employees, tables, and payments.',
    sql: `SELECT
  order_number,
  customer_name,
  steward_name,
  table_number,
  order_type,
  order_status,
  total_amount,
  paid_amount,
  payment_status
FROM v_order_summary
ORDER BY order_date DESC;`,
  },
  {
    id: 'view-staff-service',
    concept: 'SQL VIEW (v_staff_service)',
    title: 'Employee Salary & Service Revenue Performance',
    description: 'Reads from v_staff_service joining employees and orders.',
    sql: `SELECT
  employee_name,
  role,
  salary AS salary_inr,
  orders_handled,
  revenue_served AS revenue_served_inr
FROM v_staff_service
ORDER BY revenue_served DESC, salary DESC;`,
  },
];

function isReadOnlySelect(sqlText) {
  const cleaned = sqlText
    .replace(/--.*$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .trim();

  if (!cleaned) return { ok: false, reason: 'SQL query is empty' };

  const withoutTrailingSemi = cleaned.replace(/;+\s*$/, '');
  if (withoutTrailingSemi.includes(';')) {
    return { ok: false, reason: 'Only a single SQL statement may be executed at a time in the Query Lab.' };
  }

  const firstWord = withoutTrailingSemi.split(/\s+/)[0].toUpperCase();
  if (!['SELECT', 'WITH', 'PRAGMA', 'EXPLAIN'].includes(firstWord)) {
    return {
      ok: false,
      reason: 'Query Lab is read-only (SELECT / WITH / PRAGMA / EXPLAIN). Use the CRUD UI pages for INSERT/UPDATE/DELETE.',
    };
  }

  const forbidden = /\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|REPLACE|TRUNCATE|ATTACH|DETACH|VACUUM|REINDEX)\b/i;
  if (forbidden.test(withoutTrailingSemi)) {
    return {
      ok: false,
      reason: 'Write or DDL keywords are not permitted in the read-only Query Lab.',
    };
  }

  return { ok: true, sql: withoutTrailingSemi };
}

async function handleSqlLab(req, res, pathname) {
  if (req.method === 'GET' && pathname === '/api/sql/presets') {
    return sendJson(res, 200, PRESET_QUERIES);
  }

  if (req.method === 'GET' && pathname === '/api/sql/schema') {
    const tables = db
      .prepare(`SELECT name, type, sql FROM sqlite_master WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite_%' ORDER BY type, name`)
      .all();

    const enriched = tables.map((entry) => {
      const columns = db.prepare(`PRAGMA table_info("${entry.name}")`).all();
      const foreignKeys = entry.type === 'table' ? db.prepare(`PRAGMA foreign_key_list("${entry.name}")`).all() : [];
      const countRow = db.prepare(`SELECT COUNT(*) AS cnt FROM "${entry.name}"`).get();
      return {
        name: entry.name,
        type: entry.type,
        rowCount: countRow.cnt,
        columns,
        foreignKeys,
        ddl: entry.sql,
      };
    });

    const sqliteVersion = db.prepare('SELECT sqlite_version() AS version').get().version;
    return sendJson(res, 200, { engine: `SQLite ${sqliteVersion} (9-Entity 3NF)`, objects: enriched });
  }

  if (req.method === 'POST' && pathname === '/api/sql/execute') {
    const body = await parseBody(req);
    const rawSql = String(body.sql || '');
    const check = isReadOnlySelect(rawSql);
    if (!check.ok) {
      return sendError(res, 400, check.reason);
    }

    const start = performance.now();
    try {
      const stmt = db.prepare(check.sql);
      const rows = stmt.all();
      const durationMs = Number((performance.now() - start).toFixed(2));
      const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
      return sendJson(res, 200, {
        columns,
        rows: rows.slice(0, 200),
        totalRows: rows.length,
        truncated: rows.length > 200,
        durationMs,
      });
    } catch (err) {
      return sendError(res, 400, `SQL Error: ${err.message}`);
    }
  }

  return sendError(res, 404, 'SQL Lab endpoint not found');
}

module.exports = { handleSqlLab };
