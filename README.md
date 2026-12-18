# Aurelia — Pure Veg Multi-Cuisine Restaurant Management System

A full-stack Restaurant Management System built for relational DBMS coursework and real-world restaurant operations, featuring a **Customer View**, an **Admin Portal**, a **Simple CRUD Console** across all **9 SQL tables**, and an interactive **DBMS & SQL Query Lab**.

## Highlights
- **Two Clean Views**:
  - **Customer View**: Browse the pure-vegetarian multi-cuisine menu (`Soups`, `Starters`, `Snacks`, `Chinese`, `Italian`, `Indian Mains & Breads`, `Desserts & Coolers`) in **Indian Rupees (`₹`)** and reserve a dining table.
  - **Admin Portal**: Full access to **Simple CRUD** (9 tables), **Service Overview**, **Orders & POS**, **Tables & Bookings**, **Food Menu**, **Guests & Loyalty**, **Staff & Payroll**, **Payments Ledger**, **Sales & Reports**, and **DBMS & SQL Lab**.
- **Stack**:
  - **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4
  - **Backend**: Node.js (`node:http` REST API, zero external backend dependencies)
  - **Database**: `node:sqlite` (SQLite 3.51) + full MySQL 8.0 DDL parity in `sql/schema_mysql.sql`

## 9-Entity Relational Schema (3NF)
1. `categories` (`category_id`, `category_name`, `description`, `display_order`)
2. `food_items` (`food_id`, `food_name`, `category_id` FK, `price`, `availability`, `description`, `prep_time_mins`, `is_veg`)
3. `customers` (`customer_id`, `customer_name`, `phone`, `email`, `registered_on`, `loyalty_tier`)
4. `employees` (`employee_id`, `employee_name`, `role`, `phone`, `salary`)
5. `dining_tables` (`table_id`, `table_number`, `capacity`, `table_status`)
6. `reservations` (`reservation_id`, `customer_id` FK, `table_id` FK, `reservation_date`, `reservation_time`, `guests`, `reservation_status`, `notes`)
7. `orders` (`order_id`, `order_number`, `customer_id` FK, `employee_id` FK, `table_id` FK, `order_date`, `order_type`, `order_status`, `subtotal`, `tax_amount`, `total_amount`, `notes`)
8. `order_items` (`order_item_id`, `order_id` FK, `food_id` FK, `quantity`, `unit_price`, `line_total`)
9. `payments` (`payment_id`, `order_id` FK, `payment_date`, `payment_method`, `amount`, `payment_status`, `transaction_ref`)

### SQL Views
- `v_order_summary`
- `v_menu_performance`
- `v_customer_ltv`
- `v_category_sales`
- `v_staff_service`

## Running Locally
```bash
npm --prefix frontend install
npm run build:frontend
npm start
```
Then open `http://localhost:3005`.
