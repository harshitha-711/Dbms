export type OrderType = 'Dine-In' | 'Takeaway' | 'Delivery';
export type OrderStatus = 'Pending' | 'Preparing' | 'Served' | 'Completed' | 'Cancelled';
export type PaymentMethod = 'Card' | 'Cash' | 'UPI' | 'Wallet';
export type PaymentStatus = 'Pending' | 'Paid' | 'Refunded' | 'Failed';
export type LoyaltyTier = 'Regular' | 'Silver' | 'Gold' | 'VIP';
export type TableStatus = 'Available' | 'Occupied' | 'Reserved' | 'Maintenance';
export type ReservationStatus = 'Confirmed' | 'Seated' | 'Completed' | 'Cancelled';
export type RoleId = 'customer' | 'admin';

export interface RoleDefinition {
  id: RoleId;
  label: string;
  tagline: string;
  defaultName: string;
  allowedTabs: string[];
}

export interface Category {
  category_id: number;
  category_name: string;
  description: string;
  display_order: number;
  item_count?: number;
  created_at?: string;
}

export interface FoodItem {
  food_id: number;
  food_name: string;
  category_id: number;
  category_name: string;
  price: number;
  availability: number;
  description: string;
  prep_time_mins: number;
  is_veg: number;
  total_qty_sold?: number;
  total_revenue?: number;
  created_at?: string;
}

export interface Customer {
  customer_id: number;
  customer_name: string;
  phone: string;
  email: string;
  registered_on: string;
  loyalty_tier: LoyaltyTier;
  total_orders: number;
  lifetime_spend: number;
  avg_order_value: number;
  last_order_at: string | null;
}

export interface Employee {
  employee_id: number;
  employee_name: string;
  role: string;
  phone: string;
  salary: number;
  orders_handled: number;
  revenue_served: number;
}

export interface DiningTable {
  table_id: number;
  table_number: number;
  capacity: number;
  table_status: TableStatus;
  active_reservations?: number;
  open_orders?: number;
}

export interface Reservation {
  reservation_id: number;
  customer_id: number;
  customer_name: string;
  customer_phone: string;
  loyalty_tier: LoyaltyTier;
  table_id: number;
  table_number: number;
  table_capacity: number;
  reservation_date: string;
  reservation_time: string;
  guests: number;
  reservation_status: ReservationStatus;
  notes: string;
}

export interface OrderSummary {
  order_id: number;
  order_number: string;
  order_type: OrderType;
  order_status: OrderStatus;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  order_date: string;
  customer_id: number;
  customer_name: string;
  customer_phone: string;
  loyalty_tier: LoyaltyTier;
  employee_id: number | null;
  steward_name: string;
  table_id: number | null;
  table_number: number | null;
  total_items: number;
  distinct_dishes: number;
  paid_amount: number;
  payment_status: string;
  payment_method: string;
}

export interface OrderItemLine {
  order_item_id: number;
  order_id: number;
  order_number?: string;
  order_status?: OrderStatus;
  food_id: number;
  food_name: string;
  category_name: string;
  is_veg?: number;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface PaymentRecord {
  payment_id: number;
  order_id: number;
  order_number: string;
  order_type?: OrderType;
  table_number?: number | null;
  order_status?: OrderStatus;
  order_date?: string;
  customer_name?: string;
  customer_phone?: string;
  payment_date: string;
  payment_method: PaymentMethod;
  amount: number;
  payment_status: PaymentStatus;
  transaction_ref: string;
}

export interface OrderDetail {
  order_id: number;
  order_number: string;
  customer_id: number;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  loyalty_tier: LoyaltyTier;
  employee_id: number | null;
  steward_name: string | null;
  table_id: number | null;
  table_number: number | null;
  order_date: string;
  order_type: OrderType;
  order_status: OrderStatus;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  notes: string;
  items: OrderItemLine[];
  payments: PaymentRecord[];
  payment: PaymentRecord | null;
}

export interface DashboardPayload {
  kpis: {
    total_orders: number;
    active_orders: number;
    total_customers: number;
    total_food_items: number;
    available_food_items: number;
    available_tables: number;
    total_tables: number;
    active_reservations: number;
    total_employees: number;
    total_revenue: number;
    avg_order_value: number;
    collected_payments: number;
    unpaid_orders: number;
  };
  recentOrders: OrderSummary[];
  activeQueue: OrderSummary[];
  topDishes: Array<{
    food_id: number;
    food_name: string;
    category_name: string;
    current_price: number;
    total_qty_sold: number;
    total_revenue: number;
  }>;
  categorySales: Array<{
    category_id: number;
    category_name: string;
    menu_item_count: number;
    units_sold: number;
    gross_revenue: number;
    avg_menu_price: number;
    min_menu_price: number;
    max_menu_price: number;
  }>;
  recentPayments: PaymentRecord[];
}

export interface SqlPreset {
  id: string;
  concept: string;
  title: string;
  description: string;
  sql: string;
}

export interface SchemaObject {
  name: string;
  type: 'table' | 'view';
  rowCount: number;
  columns: Array<{
    cid: number;
    name: string;
    type: string;
    notnull: number;
    dflt_value: string | null;
    pk: number;
  }>;
  foreignKeys: Array<{
    id: number;
    seq: number;
    table: string;
    from: string;
    to: string;
    on_update: string;
    on_delete: string;
  }>;
  ddl: string;
}
