import React, { useMemo, useState } from 'react';
import { Minus, Plus, ReceiptText, Search, ShoppingBag, Trash2 } from 'lucide-react';
import {
  Category,
  Customer,
  DiningTable,
  Employee,
  FoodItem,
  OrderStatus,
  OrderSummary,
  OrderType,
  PaymentMethod,
  PaymentStatus,
} from '../types';
import { api, fmtCurrency, fmtDate } from '../api';
import { StatusBadge } from '../components/StatusBadge';

interface OrdersPageProps {
  categories: Category[];
  menu: FoodItem[];
  customers: Customer[];
  employees: Employee[];
  tables: DiningTable[];
  orders: OrderSummary[];
  onRefresh: () => Promise<void>;
  onOpenOrder: (orderId: number) => void;
  onToast: (msg: string, isError?: boolean) => void;
}

const ORDER_STATUSES: OrderStatus[] = ['Pending', 'Preparing', 'Served', 'Completed', 'Cancelled'];

export const OrdersPage: React.FC<OrdersPageProps> = ({
  categories,
  menu,
  customers,
  employees,
  tables,
  orders,
  onRefresh,
  onOpenOrder,
  onToast,
}) => {
  const [viewMode, setViewMode] = useState<'pos' | 'ledger'>('pos');

  // POS Ticket State
  const [selectedCat, setSelectedCat] = useState<number | 'all'>('all');
  const [menuSearch, setMenuSearch] = useState('');
  const [customerId, setCustomerId] = useState<string>(customers[0] ? String(customers[0].customer_id) : '');
  const [orderType, setOrderType] = useState<OrderType>('Dine-In');
  const [tableId, setTableId] = useState<string>(tables[0] ? String(tables[0].table_id) : '');
  const [employeeId, setEmployeeId] = useState<string>(employees[1] ? String(employees[1].employee_id) : '');
  const [notes, setNotes] = useState('');
  const [payNowMethod, setPayNowMethod] = useState<string>('later');
  const [cart, setCart] = useState<Record<number, number>>({});
  const [submitting, setSubmitting] = useState(false);

  // Order Ledger Filters
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [ledgerSearch, setLedgerSearch] = useState('');

  const availableMenu = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return menu.filter((m) => {
      if (!m.availability) return false;
      if (selectedCat !== 'all' && m.category_id !== selectedCat) return false;
      if (q && !m.food_name.toLowerCase().includes(q) && !m.category_name.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [menu, selectedCat, menuSearch]);

  const cartLines = useMemo(() => {
    return Object.entries(cart)
      .filter(([, qty]) => qty > 0)
      .map(([idStr, qty]) => {
        const item = menu.find((m) => m.food_id === Number(idStr));
        return item ? { item, qty, lineTotal: Number((item.price * qty).toFixed(2)) } : null;
      })
      .filter(Boolean) as Array<{ item: FoodItem; qty: number; lineTotal: number }>;
  }, [cart, menu]);

  const subtotal = useMemo(
    () => Number(cartLines.reduce((acc, l) => acc + l.lineTotal, 0).toFixed(2)),
    [cartLines]
  );
  const tax = useMemo(() => Number((subtotal * 0.05).toFixed(2)), [subtotal]); // 5% GST
  const total = useMemo(() => Number((subtotal + tax).toFixed(2)), [subtotal, tax]);

  const addItem = (foodId: number) => {
    setCart((prev) => ({ ...prev, [foodId]: (prev[foodId] || 0) + 1 }));
  };

  const adjustQty = (foodId: number, delta: number) => {
    setCart((prev) => {
      const next = (prev[foodId] || 0) + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[foodId];
        return copy;
      }
      return { ...prev, [foodId]: next };
    });
  };

  const placeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId) return onToast('Please select a guest first', true);
    if (cartLines.length === 0) return onToast('Add at least one dish to the ticket', true);

    setSubmitting(true);
    try {
      const payload: {
        customer_id: number;
        employee_id?: number;
        table_id?: number;
        order_type: string;
        notes?: string;
        items: Array<{ food_id: number; quantity: number }>;
        payment_method?: PaymentMethod;
        payment_status?: PaymentStatus;
      } = {
        customer_id: Number(customerId),
        employee_id: employeeId ? Number(employeeId) : undefined,
        table_id: orderType === 'Dine-In' && tableId ? Number(tableId) : undefined,
        order_type: orderType,
        notes,
        items: cartLines.map((l) => ({ food_id: l.item.food_id, quantity: l.qty })),
      };

      if (payNowMethod !== 'later') {
        payload.payment_method = payNowMethod as PaymentMethod;
        payload.payment_status = 'Paid';
      }

      const created = await api.createOrder(payload);
      setCart({});
      setNotes('');
      onToast(`Placed ${created.order_number} (${fmtCurrency(created.total_amount)})`);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Order creation failed', true);
    } finally {
      setSubmitting(false);
    }
  };

  const filteredOrders = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.order_status !== statusFilter) return false;
      if (typeFilter !== 'all' && o.order_type !== typeFilter) return false;
      if (q) {
        return (
          o.order_number.toLowerCase().includes(q) ||
          o.customer_name.toLowerCase().includes(q) ||
          o.steward_name.toLowerCase().includes(q) ||
          (o.table_number ? `t-${o.table_number}` : '').includes(q)
        );
      }
      return true;
    });
  }, [orders, statusFilter, typeFilter, ledgerSearch]);

  const handleStatusChange = async (orderId: number, status: OrderStatus) => {
    try {
      await api.updateOrderStatus(orderId, status);
      onToast(`Order status updated to ${status}`);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Status update failed', true);
    }
  };

  const handleDeleteOrder = async (o: OrderSummary) => {
    if (!window.confirm(`Delete order ${o.order_number}? This also removes linked order_items & payments.`)) return;
    try {
      await api.deleteOrder(o.order_id);
      onToast(`Deleted ${o.order_number}`);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Delete failed', true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DFD5C2] pb-5">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A63F20]">
            Point of Sale &amp; Kitchen Tickets
          </div>
          <h1 className="font-display text-[36px] leading-tight text-[#1C1814] mt-0.5">
            Order Management
          </h1>
          <p className="text-[13.5px] text-[#695F53] mt-1">
            Assign guests, optional tables &amp; stewards, calculate 5% GST in INR, and manage kitchen statuses.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#D4C9B5] bg-[#EEE6D7] p-1">
          <button
            onClick={() => setViewMode('pos')}
            className={`px-3.5 py-1.5 rounded-md text-[13px] font-semibold transition-colors cursor-pointer ${
              viewMode === 'pos' ? 'bg-[#FCFAF5] text-[#1C1814] shadow-xs' : 'text-[#695F53]'
            }`}
          >
            + Place New Order
          </button>
          <button
            onClick={() => setViewMode('ledger')}
            className={`px-3.5 py-1.5 rounded-md text-[13px] font-semibold transition-colors cursor-pointer ${
              viewMode === 'ledger' ? 'bg-[#FCFAF5] text-[#1C1814] shadow-xs' : 'text-[#695F53]'
            }`}
          >
            Order Ledger ({orders.length})
          </button>
        </div>
      </div>

      {viewMode === 'pos' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Menu Selector */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setSelectedCat('all')}
                  className={`px-3 py-1 rounded-full text-[12px] font-medium border cursor-pointer ${
                    selectedCat === 'all'
                      ? 'bg-[#1C1814] text-white border-[#1C1814]'
                      : 'bg-[#FCFAF5] text-[#5C5349] border-[#DFD6C5]'
                  }`}
                >
                  All Available
                </button>
                {categories.map((c) => (
                  <button
                    key={c.category_id}
                    onClick={() => setSelectedCat(c.category_id)}
                    className={`px-3 py-1 rounded-full text-[12px] font-medium border cursor-pointer ${
                      selectedCat === c.category_id
                        ? 'bg-[#1C1814] text-white border-[#1C1814]'
                        : 'bg-[#FCFAF5] text-[#5C5349] border-[#DFD6C5]'
                    }`}
                  >
                    {c.category_name}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8B8073] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={menuSearch}
                  onChange={(e) => setMenuSearch(e.target.value)}
                  placeholder="Find dish..."
                  className="pl-8 pr-3 py-1.5 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] text-[12.5px] w-44 focus:outline-none focus:border-[#A63F20]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {availableMenu.map((dish) => {
                const qty = cart[dish.food_id] || 0;
                return (
                  <div
                    key={dish.food_id}
                    onClick={() => addItem(dish.food_id)}
                    className={`ledger-card p-4 cursor-pointer transition-all hover:border-[#A63F20] flex flex-col justify-between ${
                      qty > 0 ? 'ring-1 ring-[#A63F20] bg-[#FDF8F4]' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              dish.is_veg ? 'bg-[#275E3F]' : 'bg-[#A63F20]'
                            }`}
                          />
                          <span className="font-semibold text-[14px] text-[#1C1814]">
                            {dish.food_name}
                          </span>
                        </div>
                        <span className="font-mono-num text-[13.5px] font-semibold text-[#1C1814] shrink-0">
                          {fmtCurrency(dish.price)}
                        </span>
                      </div>
                      <p className="text-[12px] text-[#695F53] mt-1 line-clamp-2">
                        {dish.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-[#EFE9DC] text-[11.5px]">
                      <span className="text-[#8B8073]">
                        {dish.category_name} · {dish.prep_time_mins}m
                      </span>
                      {qty > 0 ? (
                        <span className="font-mono-num font-semibold text-[#A63F20]">
                          {qty} on ticket
                        </span>
                      ) : (
                        <span className="font-semibold text-[#A63F20]">+ Add</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Paper Ticket Builder */}
          <form onSubmit={placeOrder} className="lg:col-span-5">
            <div className="bg-[#FCFAF5] border border-[#D4C9B5] rounded-t-xl overflow-hidden">
              <div className="px-5 py-4 bg-[#1C1814] text-[#FCFAF5] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-[#C6934B]" />
                  <span className="font-display text-[23px]">Aurelia Order Ticket</span>
                </div>
                <span className="font-mono-num text-[11.5px] text-[#C8BEB0]">
                  {cartLines.reduce((a, b) => a + b.qty, 0)} items
                </span>
              </div>

              <div className="p-5 space-y-4 text-[13px]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#695F53] mb-1">
                      Guest
                    </label>
                    <select
                      value={customerId}
                      onChange={(e) => setCustomerId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
                    >
                      {customers.map((c) => (
                        <option key={c.customer_id} value={c.customer_id}>
                          {c.customer_name} ({c.loyalty_tier})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#695F53] mb-1">
                      Order Type
                    </label>
                    <select
                      value={orderType}
                      onChange={(e) => setOrderType(e.target.value as OrderType)}
                      className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
                    >
                      <option value="Dine-In">Dine-In</option>
                      <option value="Takeaway">Takeaway</option>
                      <option value="Delivery">Delivery</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {orderType === 'Dine-In' && (
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#695F53] mb-1">
                        Dining Table (Optional)
                      </label>
                      <select
                        value={tableId}
                        onChange={(e) => setTableId(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
                      >
                        <option value="">No table assigned</option>
                        {tables.map((t) => (
                          <option key={t.table_id} value={t.table_id}>
                            Table #{String(t.table_number).padStart(2, '0')} ({t.capacity}p · {t.table_status})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className={orderType !== 'Dine-In' ? 'sm:col-span-2' : ''}>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#695F53] mb-1">
                      Steward / Captain (Optional)
                    </label>
                    <select
                      value={employeeId}
                      onChange={(e) => setEmployeeId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
                    >
                      <option value="">Unassigned / Counter</option>
                      {employees.map((emp) => (
                        <option key={emp.employee_id} value={emp.employee_id}>
                          {emp.employee_name} ({emp.role})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#695F53] mb-1">
                    Settlement
                  </label>
                  <select
                    value={payNowMethod}
                    onChange={(e) => setPayNowMethod(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
                  >
                    <option value="later">Pay Later (Open Table Tab)</option>
                    <option value="UPI">Paid via UPI</option>
                    <option value="Card">Paid via Card</option>
                    <option value="Cash">Paid via Cash</option>
                    <option value="Wallet">Paid via Wallet</option>
                  </select>
                </div>

                {/* Line Items */}
                <div className="border-t border-b border-dashed border-[#D4C9B5] py-3 space-y-2.5 min-h-[120px]">
                  {cartLines.length === 0 ? (
                    <div className="py-6 text-center text-[12.5px] text-[#8B8073]">
                      Click dishes on the left to add them to this ticket.
                    </div>
                  ) : (
                    cartLines.map(({ item, qty, lineTotal }) => (
                      <div key={item.food_id} className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-medium text-[#1C1814] truncate">{item.food_name}</div>
                          <div className="font-mono-num text-[11.5px] text-[#695F53]">
                            {fmtCurrency(item.price)} each
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="inline-flex items-center border border-[#D4C9B5] rounded-md bg-[#F4EFE6]">
                            <button
                              type="button"
                              onClick={() => adjustQty(item.food_id, -1)}
                              className="p-1 text-[#5C5349] hover:text-[#1C1814] cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="font-mono-num px-2 text-[12px] font-semibold">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => adjustQty(item.food_id, 1)}
                              className="p-1 text-[#5C5349] hover:text-[#1C1814] cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <div className="font-mono-num w-20 text-right font-semibold text-[#1C1814]">
                            {fmtCurrency(lineTotal)}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Kitchen notes (Jain prep, spice level, course timing...)"
                  className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#F8F4EC] text-[12.5px]"
                />

                {/* Totals */}
                <div className="space-y-1.5 text-[13px] pt-1">
                  <div className="flex justify-between text-[#695F53]">
                    <span>Subtotal</span>
                    <span className="font-mono-num">{fmtCurrency(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[#695F53]">
                    <span>Restaurant GST (5%)</span>
                    <span className="font-mono-num">{fmtCurrency(tax)}</span>
                  </div>
                  <div className="flex justify-between text-[16px] font-bold text-[#1C1814] pt-2 border-t border-[#E1D8C6]">
                    <span>Total Bill</span>
                    <span className="font-mono-num">{fmtCurrency(total)}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || cartLines.length === 0}
                  className="w-full py-2.5 rounded-lg bg-[#A63F20] text-[#FCFAF5] font-semibold text-[13.5px] hover:bg-[#893218] disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Submitting Ticket...' : 'Place Order'}
                </button>
              </div>
            </div>
            <div className="h-2 bg-[#FCFAF5] ticket-edge border-x border-[#D4C9B5]" />
          </form>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] text-[13px]"
              >
                <option value="all">All Statuses</option>
                {ORDER_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] text-[13px]"
              >
                <option value="all">All Channels</option>
                <option value="Dine-In">Dine-In</option>
                <option value="Takeaway">Takeaway</option>
                <option value="Delivery">Delivery</option>
              </select>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[#8B8073] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder="Search order #, guest, steward..."
                className="pl-9 pr-3 py-1.5 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] text-[13px] w-64"
              />
            </div>
          </div>

          <div className="ledger-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[#E7DFCF] bg-[#F8F4EC] text-[11px] uppercase tracking-wider text-[#695F53]">
                    <th className="py-3 px-4 font-semibold">Order #</th>
                    <th className="py-3 px-4 font-semibold">Guest</th>
                    <th className="py-3 px-4 font-semibold">Table &amp; Steward</th>
                    <th className="py-3 px-4 font-semibold">Items</th>
                    <th className="py-3 px-4 font-semibold">Order Status</th>
                    <th className="py-3 px-4 font-semibold">Payment</th>
                    <th className="py-3 px-4 font-semibold text-right">Total</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE6D8]">
                  {filteredOrders.map((ord) => (
                    <tr key={ord.order_id} className="hover:bg-[#F9F6EE]">
                      <td className="py-3 px-4">
                        <button
                          onClick={() => onOpenOrder(ord.order_id)}
                          className="font-mono-num font-semibold text-[#A63F20] hover:underline cursor-pointer"
                        >
                          {ord.order_number}
                        </button>
                        <div className="text-[11px] text-[#8B8073]">{fmtDate(ord.order_date)}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#1C1814]">{ord.customer_name}</div>
                        <div className="text-[11px] text-[#695F53]">{ord.loyalty_tier}</div>
                      </td>
                      <td className="py-3 px-4 text-[#5C5349]">
                        <div>
                          {ord.order_type}
                          {ord.table_number ? ` · T-${String(ord.table_number).padStart(2, '0')}` : ''}
                        </div>
                        <div className="text-[11px] text-[#8B8073]">{ord.steward_name}</div>
                      </td>
                      <td className="py-3 px-4 font-mono-num text-[#695F53]">
                        {ord.total_items} ({ord.distinct_dishes} dishes)
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={ord.order_status}
                          onChange={(e) => handleStatusChange(ord.order_id, e.target.value as OrderStatus)}
                          className="px-2 py-1 rounded-md border border-[#D4C9B5] bg-[#FCFAF5] text-[12px] font-medium"
                        >
                          {ORDER_STATUSES.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge value={ord.payment_status} />
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#1C1814]">
                        {fmtCurrency(ord.total_amount)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => onOpenOrder(ord.order_id)}
                            className="p-1.5 rounded-md text-[#695F53] hover:bg-[#EEE6D7] cursor-pointer"
                            title="View invoice & line items"
                          >
                            <ReceiptText className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteOrder(ord)}
                            className="p-1.5 rounded-md text-[#982F28] hover:bg-[#FAE9E7] cursor-pointer"
                            title="Delete order"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
