const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');

const { db, initDatabase } = require('./db');
const { sendJson, sendError } = require('./httpUtils');
const { getRequestRole, checkPermission, handlePublicBooking, handleRolesEndpoint } = require('./roles');
const { handleDashboard } = require('./routes/dashboard');
const { handleCategories } = require('./routes/categories');
const { handleMenu } = require('./routes/menu');
const { handleCustomers } = require('./routes/customers');
const { handleEmployees } = require('./routes/employees');
const { handleTables, handleReservations } = require('./routes/tables');
const { handleOrders } = require('./routes/orders');
const { handleOrderItems } = require('./routes/orderItems');
const { handlePayments } = require('./routes/payments');
const { handleReports } = require('./routes/reports');
const { handleSqlLab } = require('./routes/sqlLab');

initDatabase();

const PORT = Number(process.env.PORT || 3005);
const DIST_DIR = path.resolve(__dirname, '..', 'frontend', 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

function serveStatic(req, res, pathname) {
  if (!fs.existsSync(DIST_DIR)) {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Backend API is running. Build frontend with "npm run build:frontend" to serve the UI.');
    return;
  }

  const safePath = pathname === '/' ? '/index.html' : pathname;
  const fullPath = path.resolve(DIST_DIR, `.${safePath}`);
  if (!fullPath.startsWith(DIST_DIR)) {
    return sendError(res, 403, 'Forbidden');
  }

  const target = fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()
    ? fullPath
    : path.join(DIST_DIR, 'index.html');

  const ext = path.extname(target).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(target).pipe(res);
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Aurelia-Role');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;
  const searchParams = parsedUrl.searchParams;

  try {
    const role = getRequestRole(req);
    if (pathname.startsWith('/api/')) {
      const perm = checkPermission(role, pathname, req.method);
      if (!perm.ok) {
        return sendError(res, 403, perm.message);
      }
    }

    if (pathname === '/api/health' && req.method === 'GET') {
      const ver = db.prepare('SELECT sqlite_version() AS v').get().v;
      return sendJson(res, 200, { ok: true, engine: `SQLite ${ver}` });
    }
    if (pathname === '/api/auth/roles' && req.method === 'GET') {
      return handleRolesEndpoint(req, res);
    }
    if (pathname === '/api/public/book' && req.method === 'POST') {
      return await handlePublicBooking(req, res);
    }
    if (pathname === '/api/dashboard' && req.method === 'GET') {
      return handleDashboard(req, res);
    }
    if (pathname.startsWith('/api/categories')) {
      return await handleCategories(req, res, pathname, searchParams);
    }
    if (pathname.startsWith('/api/menu')) {
      return await handleMenu(req, res, pathname, searchParams);
    }
    if (pathname.startsWith('/api/customers')) {
      return await handleCustomers(req, res, pathname, searchParams);
    }
    if (pathname.startsWith('/api/employees')) {
      return await handleEmployees(req, res, pathname);
    }
    if (pathname.startsWith('/api/tables')) {
      return await handleTables(req, res, pathname, searchParams);
    }
    if (pathname.startsWith('/api/reservations')) {
      return await handleReservations(req, res, pathname);
    }
    if (pathname.startsWith('/api/orders')) {
      return await handleOrders(req, res, pathname, searchParams);
    }
    if (pathname.startsWith('/api/order-items')) {
      return await handleOrderItems(req, res, pathname, searchParams);
    }
    if (pathname.startsWith('/api/payments')) {
      return await handlePayments(req, res, pathname, searchParams);
    }
    if (pathname === '/api/reports/overview' && req.method === 'GET') {
      return handleReports(req, res);
    }
    if (pathname.startsWith('/api/sql')) {
      return await handleSqlLab(req, res, pathname);
    }
    if (pathname.startsWith('/api/')) {
      return sendError(res, 404, 'API route not found');
    }

    return serveStatic(req, res, pathname);
  } catch (err) {
    console.error('Server error:', err);
    return sendError(res, 500, err.message || 'Internal server error');
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Aurelia server running at http://localhost:${PORT}`);
});
