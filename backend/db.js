const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const DB_PATH = path.join(DATA_DIR, 'restaurant.db');
const SCHEMA_PATH = path.join(ROOT_DIR, 'sql', 'schema_sqlite.sql');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

function runSchema() {
  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  db.exec(schemaSql);
}

function seedDatabase() {
  const existing = db.prepare('SELECT COUNT(*) AS cnt FROM categories').get();
  if (existing.cnt > 0) return;

  db.exec('BEGIN;');
  try {
    // 1. Categories
    const insertCat = db.prepare(
      'INSERT INTO categories (category_name, description, display_order) VALUES (?, ?, ?)'
    );
    const categories = [
      ['Soups', 'Freshly simmered Indian, continental, and Indo-Asian soups', 1],
      ['Starters', 'Signature charcoal grills and crispy appetizers', 2],
      ['Snacks', 'Fusion chaat, tostadas, bruschetta, and steamed dimsums', 3],
      ['Chinese', 'Wok-tossed noodles, fried rice, and pan-Asian gravies', 4],
      ['Italian', 'Hand-crafted pastas, ravioli, lasagna, and flatbreads', 5],
      ['Indian Mains & Breads', 'North Indian heritage curries, dals, biryanis, and rotis', 6],
      ['Desserts & Coolers', 'Signature Mysore Pak Cheesecake, tarts, and house coolers', 7],
    ];
    for (const c of categories) insertCat.run(...c);

    const catMap = Object.fromEntries(
      db.prepare('SELECT category_id, category_name FROM categories').all().map((r) => [r.category_name, r.category_id])
    );

    // 2. Food_Items (Multi-cuisine pure-veg menu & practical INR prices)
    const insertFood = db.prepare(
      `INSERT INTO food_items (food_name, category_id, price, availability, description, prep_time_mins, is_veg)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    const items = [
      // Soups
      ['Cream of Tomato & Basil Soup', catMap['Soups'], 195, 1, 'Vine-ripened tomato velouté, roasted garlic croutons, fresh basil oil', 10, 1],
      ['Sweet Corn & Pepper Soup', catMap['Soups'], 185, 1, 'Golden sweet corn broth finished with crushed black pepper', 10, 1],
      ['Burnt Garlic Manchow Soup', catMap['Soups'], 205, 1, 'Spicy soy-ginger vegetable broth topped with crispy noodles', 10, 1],
      ['Lemon Coriander Clear Soup', catMap['Soups'], 180, 1, 'Light citrus vegetable broth infused with fresh coriander stems', 8, 1],

      // Starters
      ['Tapri Paneer Chilli', catMap['Starters'], 365, 1, 'Wok-tossed paneer cubes with peppers served in a crispy nest', 14, 1],
      ['Paneer Tikka with Chilli Caviar', catMap['Starters'], 385, 1, 'Charcoal-grilled cottage cheese skewers topped with spicy chili pearls', 16, 1],
      ['Broccoli Stuffed Cheese Fritters', catMap['Starters'], 345, 1, 'Tender broccoli florets stuffed with spiced cheddar, golden-fried', 14, 1],
      ['Crispy Lotus Stem', catMap['Starters'], 355, 1, 'Thinly sliced lotus stem tossed in honey-chili sesame glaze', 14, 1],
      ['Hara Bhara Kebab', catMap['Starters'], 310, 1, 'Spinach, green pea, and roasted cashew patties griddled in ghee', 14, 1],

      // Snacks
      ['Avocado Papdi Chaat', catMap['Snacks'], 295, 1, 'Crisp wheat wafers, whipped avocado, sweet curd, dates-tamarind glaze', 10, 1],
      ['Mini Mexican Tostadas', catMap['Snacks'], 315, 1, 'Crunchy corn tortillas layered with refried beans, salsa, and sour cream', 12, 1],
      ['Paneer Bruschetta', catMap['Snacks'], 320, 1, 'Toasted sourdough baguette topped with spiced paneer confit and basil oil', 10, 1],
      ['Makhani Momos (6 pcs)', catMap['Snacks'], 290, 1, 'Steamed vegetable dumplings simmered in rich tomato makhani sauce', 14, 1],

      // Chinese
      ['Teriyaki Dimsums (6 pcs)', catMap['Chinese'], 335, 1, 'Delicate steamed vegetable parcels glazed with sweet-savory teriyaki', 14, 1],
      ['Veg Hakka Noodles', catMap['Chinese'], 295, 1, 'High-flame wok noodles with shredded cabbage, carrots, and sesame', 14, 1],
      ['Burnt Garlic Fried Rice', catMap['Chinese'], 285, 1, 'Fragrant long-grain rice tossed with crispy golden garlic and scallions', 14, 1],
      ['Veg Manchurian Gravy', catMap['Chinese'], 315, 1, 'Crisp vegetable dumplings in classic ginger-soy-scallion gravy', 15, 1],

      // Italian
      ['Spaghetti Pesto', catMap['Italian'], 425, 1, 'Al dente spaghetti tossed in fresh basil, pine-nut, and parmesan pesto', 16, 1],
      ['Baby Spinach & Cheese Ravioli', catMap['Italian'], 455, 1, 'Hand-folded pasta pillows in velvety herb cream and tomato sauce', 18, 1],
      ['Baked Vegetable Lasagna', catMap['Italian'], 445, 1, 'Layered pasta sheets, roasted vegetables, béchamel, and mozzarella', 20, 1],
      ['Penne Arrabbiata', catMap['Italian'], 385, 1, 'Spicy San Marzano tomato-chili sauce, olives, toasted garlic bread', 15, 1],

      // Indian Mains & Breads
      ['Dal Makhani', catMap['Indian Mains & Breads'], 355, 1, 'Slow-simmered black urad lentils finished with white butter and cream', 15, 1],
      ['Veg Jwalamukhi', catMap['Indian Mains & Breads'], 395, 1, 'Fiery tandoor-roasted vegetable medley in rich spiced red gravy', 16, 1],
      ['Lucknowi Curry', catMap['Indian Mains & Breads'], 385, 1, 'Aromatic Awadhi cashew-saffron gravy with stuffed koftas and paneer', 16, 1],
      ['Kaju Gravy Masala', catMap['Indian Mains & Breads'], 410, 1, 'Roasted whole cashews simmered in velvety spiced tomato-cashew sauce', 16, 1],
      ['Butter Garlic Naan', catMap['Indian Mains & Breads'], 95, 1, 'Tandoor-baked leavened flatbread brushed with roasted garlic butter', 6, 1],
      ['Tandoori Butter Roti', catMap['Indian Mains & Breads'], 65, 1, 'Crisp whole-wheat flatbread straight from the clay oven', 5, 1],

      // Desserts & Coolers
      ['Mysore Pak Cheesecake', catMap['Desserts & Coolers'], 325, 1, 'Signature fusion cheesecake layered with warm ghee Mysore pak crumble', 6, 1],
      ['Biscoff Banana Fritters', catMap['Desserts & Coolers'], 295, 1, 'Caramelized banana fritters served with Lotus Biscoff crumble & gelato', 8, 1],
      ['Pistachio Cannoli & Gulkand Tart', catMap['Desserts & Coolers'], 310, 1, 'Crisp pastry shell filled with pistachio cream paired with rose gulkand tart', 6, 1],
      ['Fresh Lime Mint Cooler', catMap['Desserts & Coolers'], 145, 1, 'Chilled sparkling limeade muddled with garden mint', 4, 1],
      ['Rose & Pistachio Thandai', catMap['Desserts & Coolers'], 195, 0, 'Traditional chilled almond-spice milk topped with rose petals', 5, 1],
    ];
    for (const item of items) insertFood.run(...item);

    const foodMap = Object.fromEntries(
      db.prepare('SELECT food_id, food_name, price FROM food_items').all().map((r) => [r.food_name, r])
    );

    // 3. Customers
    const insertCust = db.prepare(
      'INSERT INTO customers (customer_name, phone, email, registered_on, loyalty_tier) VALUES (?, ?, ?, ?, ?)'
    );
    const customers = [
      ['Ananya Deshmukh', '+91-98450-19283', 'ananya.d@example.in', '2026-06-14', 'VIP'],
      ['Karthik Rao', '+91-99001-33480', 'karthik.rao@example.in', '2026-07-02', 'VIP'],
      ['Meera Hegde', '+91-98802-77219', 'meera.hegde@example.in', '2026-08-19', 'Gold'],
      ['Rohan Kulkarni', '+91-97654-88103', 'rohan.k@example.in', '2026-09-05', 'Gold'],
      ['Shruti Iyengar', '+91-98840-66125', 'shruti.iyengar@example.in', '2026-09-22', 'Silver'],
      ['Aditya Sharma', '+91-98711-50291', 'aditya.s@example.in', '2026-10-11', 'Gold'],
      ['Devika Menon', '+91-98952-41709', 'devika.menon@example.in', '2026-10-28', 'Silver'],
      ['Pranav Joshi', '+91-98455-29471', 'pranav.j@example.in', '2026-11-09', 'Regular'],
      ['Niharika Shetty', '+91-98301-73510', 'niharika.s@example.in', '2026-11-24', 'Regular'],
      ['Varun Murthy', '+91-98861-44102', 'varun.murthy@example.in', '2026-12-01', 'Regular'],
    ];
    for (const c of customers) insertCust.run(...c);

    const custMap = Object.fromEntries(
      db.prepare('SELECT customer_id, customer_name FROM customers').all().map((r) => [r.customer_name, r.customer_id])
    );

    // 4. Employees
    const insertEmp = db.prepare(
      'INSERT INTO employees (employee_name, role, phone, salary) VALUES (?, ?, ?, ?)'
    );
    const employees = [
      ['Chef Nagaraj Bhat', 'Head Chef', '+91-98450-10001', 85000],
      ['Arjun Gowda', 'Floor Captain', '+91-98450-10002', 42000],
      ['Priya Nair', 'Senior Steward', '+91-98450-10003', 32000],
      ['Rakesh Shetty', 'Chinese & Wok Chef', '+91-98450-10004', 48000],
      ['Kavya Prasad', 'Steward', '+91-98450-10005', 26000],
      ['Harish Kamath', 'Host & Cashier', '+91-98450-10006', 34000],
    ];
    for (const e of employees) insertEmp.run(...e);

    const empMap = Object.fromEntries(
      db.prepare('SELECT employee_id, employee_name FROM employees').all().map((r) => [r.employee_name, r.employee_id])
    );

    // 5. Dining_Tables
    const insertTable = db.prepare(
      'INSERT INTO dining_tables (table_number, capacity, table_status) VALUES (?, ?, ?)'
    );
    const tables = [
      [1, 2, 'Occupied'],
      [2, 2, 'Available'],
      [3, 4, 'Occupied'],
      [4, 4, 'Reserved'],
      [5, 4, 'Available'],
      [6, 6, 'Occupied'],
      [7, 6, 'Reserved'],
      [8, 8, 'Available'],
    ];
    for (const t of tables) insertTable.run(...t);

    const tableMap = Object.fromEntries(
      db.prepare('SELECT table_id, table_number FROM dining_tables').all().map((r) => [r.table_number, r.table_id])
    );

    // 6. Reservations
    const insertRes = db.prepare(
      `INSERT INTO reservations (customer_id, table_id, reservation_date, reservation_time, guests, reservation_status, notes)
       VALUES (?, ?, date('now', ?), ?, ?, ?, ?)`
    );
    const reservations = [
      [custMap['Meera Hegde'], tableMap[4], '0 days', '20:30', 4, 'Confirmed', 'Family dinner, Jain options'],
      [custMap['Karthik Rao'], tableMap[7], '0 days', '21:00', 5, 'Confirmed', 'Corner booth preferred'],
      [custMap['Ananya Deshmukh'], tableMap[1], '0 days', '19:30', 2, 'Seated', 'Seated near window'],
      [custMap['Aditya Sharma'], tableMap[6], '0 days', '20:00', 6, 'Seated', 'Birthday table'],
      [custMap['Rohan Kulkarni'], tableMap[5], '+1 days', '19:45', 4, 'Confirmed', 'Weekend dinner'],
      [custMap['Shruti Iyengar'], tableMap[2], '-1 days', '20:15', 2, 'Completed', 'Completed service'],
    ];
    for (const r of reservations) insertRes.run(...r);

    // 7. Orders, Order_Items & Payments
    const insertOrder = db.prepare(
      `INSERT INTO orders (order_number, customer_id, employee_id, table_id, order_date, order_type, order_status, subtotal, tax_amount, total_amount, notes)
       VALUES (?, ?, ?, ?, datetime('now', ?), ?, ?, ?, ?, ?, ?)`
    );
    const insertLine = db.prepare(
      'INSERT INTO order_items (order_id, food_id, quantity, unit_price, line_total) VALUES (?, ?, ?, ?, ?)'
    );
    const insertPayment = db.prepare(
      `INSERT INTO payments (order_id, payment_date, payment_method, amount, payment_status, transaction_ref)
       VALUES (?, datetime('now', ?), ?, ?, ?, ?)`
    );

    const seedOrders = [
      {
        num: 'AUR-1041',
        customer: 'Ananya Deshmukh',
        employee: 'Arjun Gowda',
        table: 1,
        offset: '-6 days',
        type: 'Dine-In',
        status: 'Completed',
        notes: 'Jain preparation for Dal Makhani',
        payments: [{ method: 'UPI', status: 'Paid', frac: 1 }],
        lines: [
          ['Burnt Garlic Manchow Soup', 2],
          ['Tapri Paneer Chilli', 1],
          ['Dal Makhani', 1],
          ['Butter Garlic Naan', 3],
          ['Mysore Pak Cheesecake', 1],
        ],
      },
      {
        num: 'AUR-1042',
        customer: 'Karthik Rao',
        employee: 'Priya Nair',
        table: 4,
        offset: '-5 days',
        type: 'Dine-In',
        status: 'Completed',
        notes: 'Extra crispy papdi',
        payments: [{ method: 'Card', status: 'Paid', frac: 1 }],
        lines: [
          ['Avocado Papdi Chaat', 1],
          ['Spaghetti Pesto', 1],
          ['Baby Spinach & Cheese Ravioli', 1],
          ['Fresh Lime Mint Cooler', 2],
        ],
      },
      {
        num: 'AUR-1043',
        customer: 'Meera Hegde',
        employee: null,
        table: null,
        offset: '-4 days',
        type: 'Delivery',
        status: 'Completed',
        notes: 'Deliver to main reception gate',
        payments: [{ method: 'UPI', status: 'Paid', frac: 1 }],
        lines: [
          ['Veg Hakka Noodles', 2],
          ['Veg Manchurian Gravy', 1],
          ['Teriyaki Dimsums (6 pcs)', 1],
        ],
      },
      {
        num: 'AUR-1044',
        customer: 'Rohan Kulkarni',
        employee: 'Arjun Gowda',
        table: 3,
        offset: '-3 days',
        type: 'Dine-In',
        status: 'Completed',
        notes: 'Split bill via UPI + Cash',
        payments: [
          { method: 'UPI', status: 'Paid', frac: 0.6 },
          { method: 'Cash', status: 'Paid', frac: 0.4 },
        ],
        lines: [
          ['Sweet Corn & Pepper Soup', 2],
          ['Paneer Tikka with Chilli Caviar', 1],
          ['Kaju Gravy Masala', 1],
          ['Tandoori Butter Roti', 4],
          ['Biscoff Banana Fritters', 1],
        ],
      },
      {
        num: 'AUR-1045',
        customer: 'Shruti Iyengar',
        employee: null,
        table: null,
        offset: '-2 days',
        type: 'Takeaway',
        status: 'Completed',
        notes: 'Pickup at counter',
        payments: [{ method: 'Wallet', status: 'Paid', frac: 1 }],
        lines: [
          ['Makhani Momos (6 pcs)', 2],
          ['Baked Vegetable Lasagna', 1],
          ['Mysore Pak Cheesecake', 1],
        ],
      },
      {
        num: 'AUR-1046',
        customer: 'Pranav Joshi',
        employee: 'Kavya Prasad',
        table: 5,
        offset: '-2 days',
        type: 'Dine-In',
        status: 'Cancelled',
        notes: 'Guest cancelled due to rain',
        payments: [{ method: 'UPI', status: 'Refunded', frac: 1 }],
        lines: [
          ['Penne Arrabbiata', 1],
          ['Fresh Lime Mint Cooler', 2],
        ],
      },
      {
        num: 'AUR-1047',
        customer: 'Aditya Sharma',
        employee: 'Priya Nair',
        table: 6,
        offset: '-1 days',
        type: 'Dine-In',
        status: 'Completed',
        notes: 'Birthday celebration',
        payments: [{ method: 'Card', status: 'Paid', frac: 1 }],
        lines: [
          ['Cream of Tomato & Basil Soup', 3],
          ['Broccoli Stuffed Cheese Fritters', 2],
          ['Veg Jwalamukhi', 1],
          ['Lucknowi Curry', 1],
          ['Butter Garlic Naan', 4],
          ['Mysore Pak Cheesecake', 2],
        ],
      },
      {
        num: 'AUR-1048',
        customer: 'Devika Menon',
        employee: null,
        table: null,
        offset: '-14 hours',
        type: 'Delivery',
        status: 'Completed',
        notes: '',
        payments: [{ method: 'UPI', status: 'Paid', frac: 1 }],
        lines: [
          ['Crispy Lotus Stem', 1],
          ['Burnt Garlic Fried Rice', 1],
          ['Veg Manchurian Gravy', 1],
        ],
      },
      {
        num: 'AUR-1049',
        customer: 'Ananya Deshmukh',
        employee: 'Arjun Gowda',
        table: 1,
        offset: '-40 minutes',
        type: 'Dine-In',
        status: 'Served',
        notes: 'Dessert after mains',
        payments: [{ method: 'UPI', status: 'Pending', frac: 1 }],
        lines: [
          ['Lemon Coriander Clear Soup', 2],
          ['Paneer Bruschetta', 1],
          ['Spaghetti Pesto', 1],
          ['Fresh Lime Mint Cooler', 2],
        ],
      },
      {
        num: 'AUR-1050',
        customer: 'Aditya Sharma',
        employee: 'Priya Nair',
        table: 6,
        offset: '-20 minutes',
        type: 'Dine-In',
        status: 'Preparing',
        notes: 'Medium spice on Tapri Paneer Chilli',
        payments: [],
        lines: [
          ['Tapri Paneer Chilli', 1],
          ['Mini Mexican Tostadas', 1],
          ['Veg Hakka Noodles', 2],
          ['Baked Vegetable Lasagna', 1],
        ],
      },
      {
        num: 'AUR-1051',
        customer: 'Niharika Shetty',
        employee: 'Kavya Prasad',
        table: 3,
        offset: '-10 minutes',
        type: 'Dine-In',
        status: 'Preparing',
        notes: 'Extra mint chutney',
        payments: [{ method: 'UPI', status: 'Paid', frac: 1 }],
        lines: [
          ['Hara Bhara Kebab', 1],
          ['Dal Makhani', 1],
          ['Butter Garlic Naan', 2],
        ],
      },
      {
        num: 'AUR-1052',
        customer: 'Varun Murthy',
        employee: null,
        table: null,
        offset: '-5 minutes',
        type: 'Takeaway',
        status: 'Pending',
        notes: 'Pack dessert separately',
        payments: [],
        lines: [
          ['Makhani Momos (6 pcs)', 1],
          ['Veg Jwalamukhi', 1],
          ['Pistachio Cannoli & Gulkand Tart', 1],
        ],
      },
    ];

    let txnSeq = 81400;
    for (const o of seedOrders) {
      let subtotal = 0;
      const resolved = o.lines.map(([name, qty]) => {
        const food = foodMap[name];
        const lineTotal = Number((food.price * qty).toFixed(2));
        subtotal += lineTotal;
        return { foodId: food.food_id, qty, unitPrice: food.price, lineTotal };
      });
      subtotal = Number(subtotal.toFixed(2));
      const taxAmount = Number((subtotal * 0.05).toFixed(2));
      const totalAmount = Number((subtotal + taxAmount).toFixed(2));

      const res = insertOrder.run(
        o.num,
        custMap[o.customer],
        o.employee ? empMap[o.employee] : null,
        o.table ? tableMap[o.table] : null,
        o.offset,
        o.type,
        o.status,
        subtotal,
        taxAmount,
        totalAmount,
        o.notes
      );
      const orderId = Number(res.lastInsertRowid);

      for (const line of resolved) {
        insertLine.run(orderId, line.foodId, line.qty, line.unitPrice, line.lineTotal);
      }

      let remaining = totalAmount;
      o.payments.forEach((p, idx) => {
        txnSeq += 19;
        const amt = idx === o.payments.length - 1
          ? Number(remaining.toFixed(2))
          : Number((totalAmount * p.frac).toFixed(2));
        remaining -= amt;
        insertPayment.run(
          orderId,
          o.offset,
          p.method,
          amt,
          p.status,
          `UPI-AUR-${txnSeq}`
        );
      });
    }

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

function initDatabase() {
  runSchema();
  seedDatabase();
}

module.exports = {
  db,
  DB_PATH,
  initDatabase,
  runSchema,
  seedDatabase,
};
