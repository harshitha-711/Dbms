const BASE = '/api';

let activeRoleHeader = 'manager';

export function setApiRole(role: string) {
  activeRoleHeader = role || 'manager';
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-Aurelia-Role': activeRoleHeader,
      ...(options?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  health: () => request<{ ok: boolean; engine: string }>('/health'),
  getRoles: () =>
    request<{
      roles: import('./types').RoleDefinition[];
      staff: Array<{ employee_id: number; employee_name: string; role: string; phone: string }>;
    }>('/auth/roles'),
  publicBook: (payload: {
    customer_name: string;
    phone: string;
    email: string;
    reservation_date: string;
    reservation_time: string;
    guests: number;
    notes?: string;
  }) =>
    request<{ reservation_id: number; customer_name: string; table_number: number }>(
      '/public/book',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  dashboard: () => request<import('./types').DashboardPayload>('/dashboard'),

  // Categories
  getCategories: () => request<import('./types').Category[]>('/categories'),
  createCategory: (payload: { category_name: string; description: string; display_order?: number }) =>
    request<import('./types').Category>('/categories', { method: 'POST', body: JSON.stringify(payload) }),
  updateCategory: (id: number, payload: Partial<import('./types').Category>) =>
    request<import('./types').Category>(`/categories/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteCategory: (id: number, cascade = false) =>
    request<{ deleted: boolean }>(`/categories/${id}${cascade ? '?cascade=true' : ''}`, { method: 'DELETE' }),

  // Food_Items
  getMenu: (params?: { category_id?: string; available?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.category_id) qs.set('category_id', params.category_id);
    if (params?.available) qs.set('available', params.available);
    if (params?.search) qs.set('search', params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<import('./types').FoodItem[]>(`/menu${suffix}`);
  },
  createFoodItem: (payload: {
    category_id: number;
    food_name: string;
    description: string;
    price: number;
    prep_time_mins: number;
    is_veg: boolean;
    availability: boolean;
  }) => request<import('./types').FoodItem>('/menu', { method: 'POST', body: JSON.stringify(payload) }),
  updateFoodItem: (id: number, payload: Record<string, unknown>) =>
    request<import('./types').FoodItem>(`/menu/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  toggleAvailability: (id: number, availability: boolean) =>
    request<import('./types').FoodItem>(`/menu/${id}/availability`, {
      method: 'PATCH',
      body: JSON.stringify({ availability }),
    }),
  deleteFoodItem: (id: number, cascade = false) =>
    request<{ deleted: boolean }>(`/menu/${id}${cascade ? '?cascade=true' : ''}`, { method: 'DELETE' }),

  // Customers
  getCustomers: (params?: { search?: string; tier?: string }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.tier) qs.set('tier', params.tier);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<import('./types').Customer[]>(`/customers${suffix}`);
  },
  getCustomerOrders: (id: number) =>
    request<{ customer: import('./types').Customer; orders: import('./types').OrderSummary[] }>(
      `/customers/${id}/orders`
    ),
  createCustomer: (payload: { customer_name: string; phone: string; email: string; loyalty_tier: string }) =>
    request<import('./types').Customer>('/customers', { method: 'POST', body: JSON.stringify(payload) }),
  updateCustomer: (id: number, payload: Record<string, unknown>) =>
    request<import('./types').Customer>(`/customers/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteCustomer: (id: number, cascade = false) =>
    request<{ deleted: boolean }>(`/customers/${id}${cascade ? '?cascade=true' : ''}`, { method: 'DELETE' }),

  // Employees
  getEmployees: () => request<import('./types').Employee[]>('/employees'),
  createEmployee: (payload: { employee_name: string; role: string; phone: string; salary: number }) =>
    request<import('./types').Employee>('/employees', { method: 'POST', body: JSON.stringify(payload) }),
  updateEmployee: (id: number, payload: Record<string, unknown>) =>
    request<import('./types').Employee>(`/employees/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteEmployee: (id: number) =>
    request<{ deleted: boolean }>(`/employees/${id}`, { method: 'DELETE' }),

  // Dining Tables & Reservations
  getTables: () => request<import('./types').DiningTable[]>('/tables'),
  createTable: (payload: { table_number: number; capacity: number; table_status: string }) =>
    request<import('./types').DiningTable>('/tables', { method: 'POST', body: JSON.stringify(payload) }),
  updateTable: (id: number, payload: Record<string, unknown>) =>
    request<import('./types').DiningTable>(`/tables/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteTable: (id: number, cascade = false) =>
    request<{ deleted: boolean }>(`/tables/${id}${cascade ? '?cascade=true' : ''}`, { method: 'DELETE' }),

  getReservations: () => request<import('./types').Reservation[]>('/reservations'),
  createReservation: (payload: {
    customer_id: number;
    table_id: number;
    reservation_date: string;
    reservation_time: string;
    guests: number;
    reservation_status?: string;
    notes?: string;
  }) => request<import('./types').Reservation>('/reservations', { method: 'POST', body: JSON.stringify(payload) }),
  updateReservation: (id: number, payload: Record<string, unknown>) =>
    request<import('./types').Reservation>(`/reservations/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteReservation: (id: number) =>
    request<{ deleted: boolean }>(`/reservations/${id}`, { method: 'DELETE' }),

  // Orders
  getOrders: (params?: { status?: string; order_type?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.order_type) qs.set('order_type', params.order_type);
    if (params?.search) qs.set('search', params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<import('./types').OrderSummary[]>(`/orders${suffix}`);
  },
  getOrderDetail: (id: number) => request<import('./types').OrderDetail>(`/orders/${id}`),
  createOrder: (payload: {
    customer_id: number;
    employee_id?: number;
    table_id?: number;
    order_type: string;
    notes?: string;
    items: Array<{ food_id: number; quantity: number }>;
    payment_method?: string;
    payment_status?: string;
  }) => request<import('./types').OrderDetail>('/orders', { method: 'POST', body: JSON.stringify(payload) }),
  updateOrder: (id: number, payload: Record<string, unknown>) =>
    request<import('./types').OrderDetail>(`/orders/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  updateOrderStatus: (id: number, order_status: string) =>
    request<import('./types').OrderDetail>(`/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ order_status }),
    }),
  deleteOrder: (id: number) =>
    request<{ deleted: boolean }>(`/orders/${id}`, { method: 'DELETE' }),

  // Order Items
  getOrderItems: (orderId?: number) =>
    request<import('./types').OrderItemLine[]>(
      orderId ? `/order-items?order_id=${orderId}` : '/order-items'
    ),
  createOrderItem: (payload: { order_id: number; food_id: number; quantity: number }) =>
    request<import('./types').OrderItemLine>('/order-items', { method: 'POST', body: JSON.stringify(payload) }),
  updateOrderItem: (id: number, payload: { food_id?: number; quantity?: number }) =>
    request<import('./types').OrderItemLine>(`/order-items/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteOrderItem: (id: number) =>
    request<{ deleted: boolean }>(`/order-items/${id}`, { method: 'DELETE' }),

  // Payments
  getPayments: (params?: { status?: string; method?: string }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.method) qs.set('method', params.method);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{
      payments: import('./types').PaymentRecord[];
      unpaidOrders: Array<{
        order_id: number;
        order_number: string;
        total_amount: number;
        balance_due: number;
        order_type: string;
        order_status: string;
        customer_name: string;
      }>;
    }>(`/payments${suffix}`);
  },
  createPayment: (payload: {
    order_id: number;
    payment_method: string;
    payment_status: string;
    amount?: number;
    transaction_ref?: string;
  }) => request<import('./types').PaymentRecord>('/payments', { method: 'POST', body: JSON.stringify(payload) }),
  updatePayment: (id: number, payload: Record<string, unknown>) =>
    request<import('./types').PaymentRecord>(`/payments/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deletePayment: (id: number) =>
    request<{ deleted: boolean }>(`/payments/${id}`, { method: 'DELETE' }),

  // Reports
  getReports: () =>
    request<{
      salesSummary: {
        valid_orders: number;
        cancelled_orders: number;
        net_sales: number;
        total_tax: number;
        gross_revenue: number;
        avg_ticket: number;
        min_ticket: number;
        max_ticket: number;
      };
      dailySales: Array<{ sale_date: string; order_count: number; revenue: number; avg_order: number }>;
      popularDishes: Array<{
        food_id: number;
        food_name: string;
        category_name: string;
        current_price: number;
        availability: number;
        times_ordered: number;
        total_qty_sold: number;
        total_revenue: number;
      }>;
      categoryBreakdown: import('./types').DashboardPayload['categorySales'];
      paymentMethods: Array<{ payment_method: string; txn_count: number; paid_amount: number; total_amount: number }>;
      orderTypes: Array<{ order_type: string; order_count: number; revenue: number; avg_ticket: number }>;
      orderHistory: import('./types').OrderSummary[];
    }>('/reports/overview'),

  // SQL Lab
  getSqlPresets: () => request<import('./types').SqlPreset[]>('/sql/presets'),
  getSqlSchema: () => request<{ engine: string; objects: import('./types').SchemaObject[] }>('/sql/schema'),
  executeSql: (sql: string) =>
    request<{
      columns: string[];
      rows: Record<string, unknown>[];
      totalRows: number;
      truncated: boolean;
      durationMs: number;
    }>('/sql/execute', { method: 'POST', body: JSON.stringify({ sql }) }),
};

export function fmtCurrency(val: number | string | null | undefined): string {
  const n = Number(val ?? 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(n) ? n : 0);
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
