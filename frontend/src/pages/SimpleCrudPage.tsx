import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  Category,
  Customer,
  DiningTable,
  Employee,
  FoodItem,
  OrderItemLine,
  OrderSummary,
  PaymentRecord,
  Reservation,
} from '../types';
import { api, fmtCurrency } from '../api';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';

type EntityKey =
  | 'categories'
  | 'food_items'
  | 'customers'
  | 'employees'
  | 'dining_tables'
  | 'reservations'
  | 'orders'
  | 'order_items'
  | 'payments';

interface SimpleCrudPageProps {
  categories: Category[];
  menu: FoodItem[];
  customers: Customer[];
  employees: Employee[];
  tables: DiningTable[];
  reservations: Reservation[];
  orders: OrderSummary[];
  orderItems: OrderItemLine[];
  payments: PaymentRecord[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
}

const ENTITIES: Array<{ key: EntityKey; label: string; singular: string }> = [
  { key: 'categories', label: 'Categories', singular: 'Category' },
  { key: 'food_items', label: 'Food Items', singular: 'Food Item' },
  { key: 'customers', label: 'Customers', singular: 'Customer' },
  { key: 'employees', label: 'Employees', singular: 'Employee' },
  { key: 'dining_tables', label: 'Dining Tables', singular: 'Table' },
  { key: 'reservations', label: 'Reservations', singular: 'Reservation' },
  { key: 'orders', label: 'Orders', singular: 'Order' },
  { key: 'order_items', label: 'Order Items', singular: 'Order Item' },
  { key: 'payments', label: 'Payments', singular: 'Payment' },
];

export const SimpleCrudPage: React.FC<SimpleCrudPageProps> = ({
  categories,
  menu,
  customers,
  employees,
  tables,
  reservations,
  orders,
  orderItems,
  payments,
  onRefresh,
  onToast,
}) => {
  const [activeEntity, setActiveEntity] = useState<EntityKey>('food_items');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<Record<string, string | boolean>>({});
  const [busy, setBusy] = useState(false);

  const counts: Record<EntityKey, number> = {
    categories: categories.length,
    food_items: menu.length,
    customers: customers.length,
    employees: employees.length,
    dining_tables: tables.length,
    reservations: reservations.length,
    orders: orders.length,
    order_items: orderItems.length,
    payments: payments.length,
  };

  const activeMeta = ENTITIES.find((e) => e.key === activeEntity)!;

  const openCreate = () => {
    setEditingId(null);
    if (activeEntity === 'categories') {
      setForm({ category_name: '', description: '', display_order: String(categories.length + 1) });
    } else if (activeEntity === 'food_items') {
      setForm({
        food_name: '',
        category_id: categories[0] ? String(categories[0].category_id) : '',
        price: '250',
        prep_time_mins: '15',
        description: '',
        is_veg: true,
        availability: true,
      });
    } else if (activeEntity === 'customers') {
      setForm({ customer_name: '', phone: '+91-98', email: '', loyalty_tier: 'Regular' });
    } else if (activeEntity === 'employees') {
      setForm({ employee_name: '', role: 'Steward', phone: '+91-98', salary: '30000' });
    } else if (activeEntity === 'dining_tables') {
      const nextNum = tables.length ? Math.max(...tables.map((t) => t.table_number)) + 1 : 1;
      setForm({ table_number: String(nextNum), capacity: '4', table_status: 'Available' });
    } else if (activeEntity === 'reservations') {
      setForm({
        customer_id: customers[0] ? String(customers[0].customer_id) : '',
        table_id: tables[0] ? String(tables[0].table_id) : '',
        reservation_date: new Date().toISOString().slice(0, 10),
        reservation_time: '20:00',
        guests: '2',
        reservation_status: 'Confirmed',
        notes: '',
      });
    } else if (activeEntity === 'orders') {
      setForm({
        customer_id: customers[0] ? String(customers[0].customer_id) : '',
        employee_id: employees[0] ? String(employees[0].employee_id) : '',
        table_id: tables[0] ? String(tables[0].table_id) : '',
        order_type: 'Dine-In',
        order_status: 'Pending',
        food_id: menu[0] ? String(menu[0].food_id) : '',
        quantity: '1',
        notes: '',
      });
    } else if (activeEntity === 'order_items') {
      setForm({
        order_id: orders[0] ? String(orders[0].order_id) : '',
        food_id: menu[0] ? String(menu[0].food_id) : '',
        quantity: '1',
      });
    } else if (activeEntity === 'payments') {
      setForm({
        order_id: orders[0] ? String(orders[0].order_id) : '',
        payment_method: 'UPI',
        payment_status: 'Paid',
        amount: orders[0] ? String(orders[0].total_amount) : '0',
        transaction_ref: `UPI-AUR-${Math.floor(10000 + Math.random() * 89999)}`,
      });
    }
    setModalOpen(true);
  };

  const openEdit = (row: Record<string, unknown>) => {
    if (activeEntity === 'categories') {
      setEditingId(Number(row.category_id));
      setForm({
        category_name: String(row.category_name || ''),
        description: String(row.description || ''),
        display_order: String(row.display_order ?? 0),
      });
    } else if (activeEntity === 'food_items') {
      setEditingId(Number(row.food_id));
      setForm({
        food_name: String(row.food_name || ''),
        category_id: String(row.category_id),
        price: String(row.price),
        prep_time_mins: String(row.prep_time_mins ?? 15),
        description: String(row.description || ''),
        is_veg: Boolean(row.is_veg),
        availability: Boolean(row.availability),
      });
    } else if (activeEntity === 'customers') {
      setEditingId(Number(row.customer_id));
      setForm({
        customer_name: String(row.customer_name || ''),
        phone: String(row.phone || ''),
        email: String(row.email || ''),
        loyalty_tier: String(row.loyalty_tier || 'Regular'),
      });
    } else if (activeEntity === 'employees') {
      setEditingId(Number(row.employee_id));
      setForm({
        employee_name: String(row.employee_name || ''),
        role: String(row.role || ''),
        phone: String(row.phone || ''),
        salary: String(row.salary ?? 0),
      });
    } else if (activeEntity === 'dining_tables') {
      setEditingId(Number(row.table_id));
      setForm({
        table_number: String(row.table_number),
        capacity: String(row.capacity),
        table_status: String(row.table_status || 'Available'),
      });
    } else if (activeEntity === 'reservations') {
      setEditingId(Number(row.reservation_id));
      setForm({
        customer_id: String(row.customer_id),
        table_id: String(row.table_id),
        reservation_date: String(row.reservation_date || ''),
        reservation_time: String(row.reservation_time || ''),
        guests: String(row.guests ?? 2),
        reservation_status: String(row.reservation_status || 'Confirmed'),
        notes: String(row.notes || ''),
      });
    } else if (activeEntity === 'orders') {
      setEditingId(Number(row.order_id));
      setForm({
        customer_id: String(row.customer_id),
        employee_id: row.employee_id ? String(row.employee_id) : '',
        table_id: row.table_id ? String(row.table_id) : '',
        order_type: String(row.order_type || 'Dine-In'),
        order_status: String(row.order_status || 'Pending'),
        notes: String(row.notes || ''),
      });
    } else if (activeEntity === 'order_items') {
      setEditingId(Number(row.order_item_id));
      setForm({
        order_id: String(row.order_id),
        food_id: String(row.food_id),
        quantity: String(row.quantity),
      });
    } else if (activeEntity === 'payments') {
      setEditingId(Number(row.payment_id));
      setForm({
        order_id: String(row.order_id),
        payment_method: String(row.payment_method || 'UPI'),
        payment_status: String(row.payment_status || 'Paid'),
        amount: String(row.amount ?? 0),
        transaction_ref: String(row.transaction_ref || ''),
      });
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (activeEntity === 'categories') {
        const p = {
          category_name: String(form.category_name).trim(),
          description: String(form.description || '').trim(),
          display_order: Number(form.display_order || 0),
        };
        if (editingId) await api.updateCategory(editingId, p);
        else await api.createCategory(p);
      } else if (activeEntity === 'food_items') {
        const p = {
          food_name: String(form.food_name).trim(),
          category_id: Number(form.category_id),
          price: Number(form.price),
          prep_time_mins: Number(form.prep_time_mins || 15),
          description: String(form.description || '').trim(),
          is_veg: Boolean(form.is_veg),
          availability: Boolean(form.availability),
        };
        if (editingId) await api.updateFoodItem(editingId, p);
        else await api.createFoodItem(p);
      } else if (activeEntity === 'customers') {
        const p = {
          customer_name: String(form.customer_name).trim(),
          phone: String(form.phone).trim(),
          email: String(form.email).trim(),
          loyalty_tier: String(form.loyalty_tier || 'Regular'),
        };
        if (editingId) await api.updateCustomer(editingId, p);
        else await api.createCustomer(p);
      } else if (activeEntity === 'employees') {
        const p = {
          employee_name: String(form.employee_name).trim(),
          role: String(form.role).trim(),
          phone: String(form.phone).trim(),
          salary: Number(form.salary),
        };
        if (editingId) await api.updateEmployee(editingId, p);
        else await api.createEmployee(p);
      } else if (activeEntity === 'dining_tables') {
        const p = {
          table_number: Number(form.table_number),
          capacity: Number(form.capacity),
          table_status: String(form.table_status || 'Available'),
        };
        if (editingId) await api.updateTable(editingId, p);
        else await api.createTable(p);
      } else if (activeEntity === 'reservations') {
        const p = {
          customer_id: Number(form.customer_id),
          table_id: Number(form.table_id),
          reservation_date: String(form.reservation_date),
          reservation_time: String(form.reservation_time),
          guests: Number(form.guests),
          reservation_status: String(form.reservation_status || 'Confirmed'),
          notes: String(form.notes || '').trim(),
        };
        if (editingId) await api.updateReservation(editingId, p);
        else await api.createReservation(p);
      } else if (activeEntity === 'orders') {
        if (editingId) {
          await api.updateOrder(editingId, {
            customer_id: Number(form.customer_id),
            employee_id: form.employee_id ? Number(form.employee_id) : null,
            table_id: form.order_type === 'Dine-In' && form.table_id ? Number(form.table_id) : null,
            order_type: String(form.order_type),
            order_status: String(form.order_status),
            notes: String(form.notes || '').trim(),
          });
        } else {
          await api.createOrder({
            customer_id: Number(form.customer_id),
            employee_id: form.employee_id ? Number(form.employee_id) : undefined,
            table_id: form.order_type === 'Dine-In' && form.table_id ? Number(form.table_id) : undefined,
            order_type: String(form.order_type),
            notes: String(form.notes || '').trim(),
            items: [{ food_id: Number(form.food_id), quantity: Number(form.quantity || 1) }],
          });
        }
      } else if (activeEntity === 'order_items') {
        if (editingId) {
          await api.updateOrderItem(editingId, {
            food_id: Number(form.food_id),
            quantity: Number(form.quantity),
          });
        } else {
          await api.createOrderItem({
            order_id: Number(form.order_id),
            food_id: Number(form.food_id),
            quantity: Number(form.quantity),
          });
        }
      } else if (activeEntity === 'payments') {
        if (editingId) {
          await api.updatePayment(editingId, {
            payment_method: String(form.payment_method),
            payment_status: String(form.payment_status),
            amount: Number(form.amount),
            transaction_ref: String(form.transaction_ref),
          });
        } else {
          await api.createPayment({
            order_id: Number(form.order_id),
            payment_method: String(form.payment_method),
            payment_status: String(form.payment_status),
            amount: Number(form.amount),
            transaction_ref: String(form.transaction_ref),
          });
        }
      }

      onToast(`${editingId ? 'Updated' : 'Created'} ${activeMeta.singular}`);
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Save failed', true);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: number, label: string) => {
    if (!window.confirm(`Delete ${activeMeta.singular} "${label}"?`)) return;
    try {
      if (activeEntity === 'categories') await api.deleteCategory(id);
      else if (activeEntity === 'food_items') await api.deleteFoodItem(id);
      else if (activeEntity === 'customers') await api.deleteCustomer(id);
      else if (activeEntity === 'employees') await api.deleteEmployee(id);
      else if (activeEntity === 'dining_tables') await api.deleteTable(id);
      else if (activeEntity === 'reservations') await api.deleteReservation(id);
      else if (activeEntity === 'orders') await api.deleteOrder(id);
      else if (activeEntity === 'order_items') await api.deleteOrderItem(id);
      else if (activeEntity === 'payments') await api.deletePayment(id);

      onToast(`Deleted ${activeMeta.singular} "${label}"`);
      await onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Delete failed';
      const supportsCascade = ['categories', 'food_items', 'customers', 'dining_tables'].includes(activeEntity);
      if (supportsCascade && (msg.includes('Force Delete') || msg.includes('linked') || msg.includes('past order'))) {
        if (window.confirm(`${msg}\n\nProceed with Cascade Delete (removes linked child rows too)?`)) {
          try {
            if (activeEntity === 'categories') await api.deleteCategory(id, true);
            else if (activeEntity === 'food_items') await api.deleteFoodItem(id, true);
            else if (activeEntity === 'customers') await api.deleteCustomer(id, true);
            else if (activeEntity === 'dining_tables') await api.deleteTable(id, true);
            onToast(`Deleted ${activeMeta.singular} "${label}" (with linked rows)`);
            await onRefresh();
            return;
          } catch (err2) {
            onToast(err2 instanceof Error ? err2.message : 'Cascade delete failed', true);
            return;
          }
        }
      }
      onToast(msg, true);
    }
  };

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const match = (vals: Array<string | number | null | undefined>) =>
      !q || vals.some((v) => String(v ?? '').toLowerCase().includes(q));

    if (activeEntity === 'categories') {
      return categories.filter((r) => match([r.category_id, r.category_name, r.description]));
    }
    if (activeEntity === 'food_items') {
      return menu.filter((r) => match([r.food_id, r.food_name, r.category_name, r.price]));
    }
    if (activeEntity === 'customers') {
      return customers.filter((r) => match([r.customer_id, r.customer_name, r.phone, r.email, r.loyalty_tier]));
    }
    if (activeEntity === 'employees') {
      return employees.filter((r) => match([r.employee_id, r.employee_name, r.role, r.phone]));
    }
    if (activeEntity === 'dining_tables') {
      return tables.filter((r) => match([r.table_id, r.table_number, r.table_status, r.capacity]));
    }
    if (activeEntity === 'reservations') {
      return reservations.filter((r) => match([r.reservation_id, r.customer_name, r.table_number, r.reservation_status]));
    }
    if (activeEntity === 'orders') {
      return orders.filter((r) => match([r.order_id, r.order_number, r.customer_name, r.order_status, r.steward_name]));
    }
    if (activeEntity === 'order_items') {
      return orderItems.filter((r) => match([r.order_item_id, r.order_number, r.food_name, r.category_name]));
    }
    return payments.filter((r) => match([r.payment_id, r.transaction_ref, r.order_number, r.customer_name, r.payment_status]));
  }, [activeEntity, search, categories, menu, customers, employees, tables, reservations, orders, orderItems, payments]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DFD5C2] pb-5">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A63F20]">
            All 9 Database Tables · One Place
          </div>
          <h1 className="font-display text-[36px] leading-tight text-[#1C1814] mt-0.5">
            Simple CRUD Console
          </h1>
          <p className="text-[13.5px] text-[#695F53] mt-1">
            Pick any SQL table below to Create, Read, Update, or Delete records cleanly.
          </p>
        </div>

        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#A63F20] text-[#FCFAF5] text-[13.5px] font-semibold hover:bg-[#893218] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add {activeMeta.singular}
        </button>
      </div>

      {/* 9-Entity Switcher Pills */}
      <div className="flex flex-wrap gap-2">
        {ENTITIES.map((ent) => {
          const isCurr = ent.key === activeEntity;
          return (
            <button
              key={ent.key}
              onClick={() => {
                setActiveEntity(ent.key);
                setSearch('');
              }}
              className={`px-3.5 py-2 rounded-lg text-[12.5px] font-semibold border transition-colors cursor-pointer inline-flex items-center gap-2 ${
                isCurr
                  ? 'bg-[#1C1814] text-[#FCFAF5] border-[#1C1814]'
                  : 'bg-[#FCFAF5] text-[#5C5349] border-[#DFD5C2] hover:bg-[#EEE6D7]'
              }`}
            >
              <span>{ent.label}</span>
              <span
                className={`font-mono-num text-[11px] px-1.5 py-0.2 rounded ${
                  isCurr ? 'bg-[#A63F20] text-white' : 'bg-[#EEE6D7] text-[#5C5349]'
                }`}
              >
                {counts[ent.key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search Bar */}
      <div className="flex items-center justify-between gap-3">
        <div className="text-[13px] text-[#695F53]">
          Showing <strong className="text-[#1C1814]">{rows.length}</strong> record(s) in{' '}
          <code className="font-mono-num text-[#A63F20]">{activeEntity}</code>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-[#8B8073] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${activeMeta.label.toLowerCase()}...`}
            className="pl-9 pr-3 py-1.5 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] text-[13px] w-64 focus:outline-none focus:border-[#A63F20]"
          />
        </div>
      </div>

      {/* Dynamic Table */}
      <div className="ledger-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#E7DFCF] bg-[#F8F4EC] text-[11px] uppercase tracking-wider text-[#695F53]">
                {activeEntity === 'categories' && (
                  <>
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4 text-right">Dishes</th>
                  </>
                )}
                {activeEntity === 'food_items' && (
                  <>
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Dish Name</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4 text-right">Price</th>
                    <th className="py-3 px-4">Status</th>
                  </>
                )}
                {activeEntity === 'customers' && (
                  <>
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Phone</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Tier</th>
                  </>
                )}
                {activeEntity === 'employees' && (
                  <>
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Phone</th>
                    <th className="py-3 px-4 text-right">Salary</th>
                  </>
                )}
                {activeEntity === 'dining_tables' && (
                  <>
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Table #</th>
                    <th className="py-3 px-4">Capacity</th>
                    <th className="py-3 px-4">Status</th>
                  </>
                )}
                {activeEntity === 'reservations' && (
                  <>
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Guest</th>
                    <th className="py-3 px-4">Table</th>
                    <th className="py-3 px-4">Date &amp; Time</th>
                    <th className="py-3 px-4">Status</th>
                  </>
                )}
                {activeEntity === 'orders' && (
                  <>
                    <th className="py-3 px-4">Order #</th>
                    <th className="py-3 px-4">Guest</th>
                    <th className="py-3 px-4">Channel / Table</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Total</th>
                  </>
                )}
                {activeEntity === 'order_items' && (
                  <>
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Order #</th>
                    <th className="py-3 px-4">Dish</th>
                    <th className="py-3 px-4 text-right">Qty</th>
                    <th className="py-3 px-4 text-right">Unit Price</th>
                    <th className="py-3 px-4 text-right">Line Total</th>
                  </>
                )}
                {activeEntity === 'payments' && (
                  <>
                    <th className="py-3 px-4">Ref</th>
                    <th className="py-3 px-4">Order #</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                  </>
                )}
                <th className="py-3 px-4 text-right">CRUD Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE6D8]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#695F53]">
                    No records found. Click &quot;Add {activeMeta.singular}&quot; to create one.
                  </td>
                </tr>
              ) : (
                rows.map((raw) => {
                  const row = raw as unknown as Record<string, unknown>;
                  let pk = 0;
                  let label = '';
                  if (activeEntity === 'categories') { pk = Number(row.category_id); label = String(row.category_name); }
                  else if (activeEntity === 'food_items') { pk = Number(row.food_id); label = String(row.food_name); }
                  else if (activeEntity === 'customers') { pk = Number(row.customer_id); label = String(row.customer_name); }
                  else if (activeEntity === 'employees') { pk = Number(row.employee_id); label = String(row.employee_name); }
                  else if (activeEntity === 'dining_tables') { pk = Number(row.table_id); label = `Table #${row.table_number}`; }
                  else if (activeEntity === 'reservations') { pk = Number(row.reservation_id); label = `${row.customer_name} (${row.reservation_date})`; }
                  else if (activeEntity === 'orders') { pk = Number(row.order_id); label = String(row.order_number); }
                  else if (activeEntity === 'order_items') { pk = Number(row.order_item_id); label = `${row.order_number} · ${row.food_name}`; }
                  else { pk = Number(row.payment_id); label = String(row.transaction_ref); }

                  return (
                    <tr key={pk} className="hover:bg-[#F9F6EE]">
                      {activeEntity === 'categories' && (
                        <>
                          <td className="py-3 px-4 font-mono-num text-[#8B8073]">#{pk}</td>
                          <td className="py-3 px-4 font-semibold">{String(row.category_name)}</td>
                          <td className="py-3 px-4 text-[#695F53]">{String(row.description || '—')}</td>
                          <td className="py-3 px-4 text-right font-mono-num">{String(row.item_count ?? 0)}</td>
                        </>
                      )}
                      {activeEntity === 'food_items' && (
                        <>
                          <td className="py-3 px-4 font-mono-num text-[#8B8073]">#{pk}</td>
                          <td className="py-3 px-4 font-semibold">{String(row.food_name)}</td>
                          <td className="py-3 px-4 text-[#695F53]">{String(row.category_name)}</td>
                          <td className="py-3 px-4 text-right font-mono-num font-semibold">{fmtCurrency(Number(row.price))}</td>
                          <td className="py-3 px-4"><StatusBadge value={row.availability ? 'Available' : 'Unavailable'} /></td>
                        </>
                      )}
                      {activeEntity === 'customers' && (
                        <>
                          <td className="py-3 px-4 font-mono-num text-[#8B8073]">#{pk}</td>
                          <td className="py-3 px-4 font-semibold">{String(row.customer_name)}</td>
                          <td className="py-3 px-4 font-mono-num text-[12px]">{String(row.phone)}</td>
                          <td className="py-3 px-4 text-[#695F53]">{String(row.email)}</td>
                          <td className="py-3 px-4"><StatusBadge value={String(row.loyalty_tier)} /></td>
                        </>
                      )}
                      {activeEntity === 'employees' && (
                        <>
                          <td className="py-3 px-4 font-mono-num text-[#8B8073]">#{pk}</td>
                          <td className="py-3 px-4 font-semibold">{String(row.employee_name)}</td>
                          <td className="py-3 px-4 text-[#695F53]">{String(row.role)}</td>
                          <td className="py-3 px-4 font-mono-num text-[12px]">{String(row.phone)}</td>
                          <td className="py-3 px-4 text-right font-mono-num font-semibold">{fmtCurrency(Number(row.salary))}</td>
                        </>
                      )}
                      {activeEntity === 'dining_tables' && (
                        <>
                          <td className="py-3 px-4 font-mono-num text-[#8B8073]">#{pk}</td>
                          <td className="py-3 px-4 font-mono-num font-semibold">Table #{String(row.table_number).padStart(2, '0')}</td>
                          <td className="py-3 px-4 font-mono-num">{String(row.capacity)} seats</td>
                          <td className="py-3 px-4"><StatusBadge value={String(row.table_status)} /></td>
                        </>
                      )}
                      {activeEntity === 'reservations' && (
                        <>
                          <td className="py-3 px-4 font-mono-num text-[#8B8073]">#{pk}</td>
                          <td className="py-3 px-4 font-semibold">{String(row.customer_name)}</td>
                          <td className="py-3 px-4 font-mono-num">Table #{String(row.table_number).padStart(2, '0')}</td>
                          <td className="py-3 px-4 font-mono-num text-[12px]">{String(row.reservation_date)} · {String(row.reservation_time)}</td>
                          <td className="py-3 px-4"><StatusBadge value={String(row.reservation_status)} /></td>
                        </>
                      )}
                      {activeEntity === 'orders' && (
                        <>
                          <td className="py-3 px-4 font-mono-num font-semibold text-[#A63F20]">{String(row.order_number)}</td>
                          <td className="py-3 px-4 font-semibold">{String(row.customer_name)}</td>
                          <td className="py-3 px-4 text-[#695F53]">
                            {String(row.order_type)}{row.table_number ? ` · T-${String(row.table_number).padStart(2, '0')}` : ''}
                          </td>
                          <td className="py-3 px-4"><StatusBadge value={String(row.order_status)} /></td>
                          <td className="py-3 px-4 text-right font-mono-num font-semibold">{fmtCurrency(Number(row.total_amount))}</td>
                        </>
                      )}
                      {activeEntity === 'order_items' && (
                        <>
                          <td className="py-3 px-4 font-mono-num text-[#8B8073]">#{pk}</td>
                          <td className="py-3 px-4 font-mono-num font-semibold text-[#A63F20]">{String(row.order_number)}</td>
                          <td className="py-3 px-4 font-semibold">{String(row.food_name)}</td>
                          <td className="py-3 px-4 text-right font-mono-num">{String(row.quantity)}</td>
                          <td className="py-3 px-4 text-right font-mono-num text-[#695F53]">{fmtCurrency(Number(row.unit_price))}</td>
                          <td className="py-3 px-4 text-right font-mono-num font-semibold">{fmtCurrency(Number(row.line_total))}</td>
                        </>
                      )}
                      {activeEntity === 'payments' && (
                        <>
                          <td className="py-3 px-4 font-mono-num">{String(row.transaction_ref)}</td>
                          <td className="py-3 px-4 font-mono-num font-semibold text-[#A63F20]">{String(row.order_number)}</td>
                          <td className="py-3 px-4">{String(row.payment_method)}</td>
                          <td className="py-3 px-4"><StatusBadge value={String(row.payment_status)} /></td>
                          <td className="py-3 px-4 text-right font-mono-num font-semibold">{fmtCurrency(Number(row.amount))}</td>
                        </>
                      )}
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => openEdit(row)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#D4C9B5] bg-[#FCFAF5] text-[12px] font-medium hover:bg-[#EEE6D7] cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" /> Edit
                          </button>
                          <button
                            onClick={() => handleDelete(pk, label)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#E7C2BE] bg-[#FAE9E7] text-[#982F28] text-[12px] font-medium hover:bg-[#F5D6D2] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`${editingId ? 'Edit' : 'Add'} ${activeMeta.singular}`}
        subtitle={`Direct SQL ${editingId ? 'UPDATE' : 'INSERT'} on table "${activeEntity}"`}
      >
        <form onSubmit={handleSave} className="space-y-4 text-[13px]">
          {activeEntity === 'categories' && (
            <>
              <div>
                <label className="block font-semibold mb-1">Category Name *</label>
                <input required value={String(form.category_name || '')} onChange={(e) => setForm((f) => ({ ...f, category_name: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Description</label>
                <input value={String(form.description || '')} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]" />
              </div>
            </>
          )}

          {activeEntity === 'food_items' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Dish Name *</label>
                  <input required value={String(form.food_name || '')} onChange={(e) => setForm((f) => ({ ...f, food_name: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Category *</label>
                  <select required value={String(form.category_id || '')} onChange={(e) => setForm((f) => ({ ...f, category_id: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]">
                    {categories.map((c) => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Price (₹) *</label>
                  <input required type="number" min="0" value={String(form.price || '')} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Prep Time (mins)</label>
                  <input required type="number" min="1" value={String(form.prep_time_mins || '15')} onChange={(e) => setForm((f) => ({ ...f, prep_time_mins: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num" />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Description</label>
                <input value={String(form.description || '')} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]" />
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={Boolean(form.availability)} onChange={(e) => setForm((f) => ({ ...f, availability: e.target.checked }))} className="accent-[#A63F20]" />
                <span>Available to order</span>
              </label>
            </>
          )}

          {activeEntity === 'customers' && (
            <>
              <div>
                <label className="block font-semibold mb-1">Full Name *</label>
                <input required value={String(form.customer_name || '')} onChange={(e) => setForm((f) => ({ ...f, customer_name: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Phone *</label>
                  <input required value={String(form.phone || '')} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Loyalty Tier</label>
                  <select value={String(form.loyalty_tier || 'Regular')} onChange={(e) => setForm((f) => ({ ...f, loyalty_tier: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]">
                    {['Regular', 'Silver', 'Gold', 'VIP'].map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Email *</label>
                <input required type="email" value={String(form.email || '')} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]" />
              </div>
            </>
          )}

          {activeEntity === 'employees' && (
            <>
              <div>
                <label className="block font-semibold mb-1">Employee Name *</label>
                <input required value={String(form.employee_name || '')} onChange={(e) => setForm((f) => ({ ...f, employee_name: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Role *</label>
                  <input required value={String(form.role || '')} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Monthly Salary (₹) *</label>
                  <input required type="number" min="0" value={String(form.salary || '')} onChange={(e) => setForm((f) => ({ ...f, salary: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num" />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Phone *</label>
                <input required value={String(form.phone || '')} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num" />
              </div>
            </>
          )}

          {activeEntity === 'dining_tables' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Table Number *</label>
                  <input required type="number" min="1" value={String(form.table_number || '')} onChange={(e) => setForm((f) => ({ ...f, table_number: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Capacity *</label>
                  <input required type="number" min="1" value={String(form.capacity || '')} onChange={(e) => setForm((f) => ({ ...f, capacity: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num" />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Status</label>
                <select value={String(form.table_status || 'Available')} onChange={(e) => setForm((f) => ({ ...f, table_status: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]">
                  {['Available', 'Occupied', 'Reserved', 'Maintenance'].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </>
          )}

          {activeEntity === 'reservations' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Customer *</label>
                  <select required value={String(form.customer_id || '')} onChange={(e) => setForm((f) => ({ ...f, customer_id: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]">
                    {customers.map((c) => <option key={c.customer_id} value={c.customer_id}>{c.customer_name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Table *</label>
                  <select required value={String(form.table_id || '')} onChange={(e) => setForm((f) => ({ ...f, table_id: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]">
                    {tables.map((t) => <option key={t.table_id} value={t.table_id}>Table #{t.table_number} ({t.capacity}p)</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Date *</label>
                  <input required type="date" value={String(form.reservation_date || '')} onChange={(e) => setForm((f) => ({ ...f, reservation_date: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Time *</label>
                  <input required type="time" value={String(form.reservation_time || '')} onChange={(e) => setForm((f) => ({ ...f, reservation_time: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Guests *</label>
                  <input required type="number" min="1" value={String(form.guests || '2')} onChange={(e) => setForm((f) => ({ ...f, guests: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num" />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Status</label>
                <select value={String(form.reservation_status || 'Confirmed')} onChange={(e) => setForm((f) => ({ ...f, reservation_status: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]">
                  {['Confirmed', 'Seated', 'Completed', 'Cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </>
          )}

          {activeEntity === 'orders' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Customer *</label>
                  <select required value={String(form.customer_id || '')} onChange={(e) => setForm((f) => ({ ...f, customer_id: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]">
                    {customers.map((c) => <option key={c.customer_id} value={c.customer_id}>{c.customer_name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Order Type</label>
                  <select value={String(form.order_type || 'Dine-In')} onChange={(e) => setForm((f) => ({ ...f, order_type: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]">
                    {['Dine-In', 'Takeaway', 'Delivery'].map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Steward (Optional)</label>
                  <select value={String(form.employee_id || '')} onChange={(e) => setForm((f) => ({ ...f, employee_id: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]">
                    <option value="">Unassigned</option>
                    {employees.map((em) => <option key={em.employee_id} value={em.employee_id}>{em.employee_name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Table (Optional)</label>
                  <select value={String(form.table_id || '')} onChange={(e) => setForm((f) => ({ ...f, table_id: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]">
                    <option value="">None</option>
                    {tables.map((t) => <option key={t.table_id} value={t.table_id}>Table #{t.table_number}</option>)}
                  </select>
                </div>
              </div>
              {editingId ? (
                <div>
                  <label className="block font-semibold mb-1">Order Status</label>
                  <select value={String(form.order_status || 'Pending')} onChange={(e) => setForm((f) => ({ ...f, order_status: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]">
                    {['Pending', 'Preparing', 'Served', 'Completed', 'Cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="block font-semibold mb-1">Initial Dish *</label>
                    <select required value={String(form.food_id || '')} onChange={(e) => setForm((f) => ({ ...f, food_id: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]">
                      {menu.filter((m) => m.availability).map((m) => <option key={m.food_id} value={m.food_id}>{m.food_name} (₹{m.price})</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Qty *</label>
                    <input required type="number" min="1" value={String(form.quantity || '1')} onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num" />
                  </div>
                </div>
              )}
            </>
          )}

          {activeEntity === 'order_items' && (
            <>
              {!editingId && (
                <div>
                  <label className="block font-semibold mb-1">Order *</label>
                  <select required value={String(form.order_id || '')} onChange={(e) => setForm((f) => ({ ...f, order_id: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]">
                    {orders.map((o) => <option key={o.order_id} value={o.order_id}>{o.order_number} — {o.customer_name}</option>)}
                  </select>
                </div>
              )}
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block font-semibold mb-1">Dish *</label>
                  <select required value={String(form.food_id || '')} onChange={(e) => setForm((f) => ({ ...f, food_id: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]">
                    {menu.map((m) => <option key={m.food_id} value={m.food_id}>{m.food_name} (₹{m.price})</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Quantity *</label>
                  <input required type="number" min="1" value={String(form.quantity || '1')} onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num" />
                </div>
              </div>
              <p className="text-[12px] text-[#695F53]">
                Saving automatically recalculates the parent order&apos;s subtotal, 5% GST, and total bill.
              </p>
            </>
          )}

          {activeEntity === 'payments' && (
            <>
              {!editingId && (
                <div>
                  <label className="block font-semibold mb-1">Order *</label>
                  <select required value={String(form.order_id || '')} onChange={(e) => {
                    const ord = orders.find((o) => o.order_id === Number(e.target.value));
                    setForm((f) => ({ ...f, order_id: e.target.value, amount: ord ? String(ord.total_amount) : String(f.amount || 0) }));
                  }} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]">
                    {orders.map((o) => <option key={o.order_id} value={o.order_id}>{o.order_number} — {o.customer_name} (₹{o.total_amount})</option>)}
                  </select>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Method</label>
                  <select value={String(form.payment_method || 'UPI')} onChange={(e) => setForm((f) => ({ ...f, payment_method: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]">
                    {['UPI', 'Card', 'Cash', 'Wallet'].map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Status</label>
                  <select value={String(form.payment_status || 'Paid')} onChange={(e) => setForm((f) => ({ ...f, payment_status: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]">
                    {['Paid', 'Pending', 'Refunded', 'Failed'].map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Amount (₹) *</label>
                  <input required type="number" step="0.01" min="0" value={String(form.amount || '0')} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Transaction Ref *</label>
                  <input required value={String(form.transaction_ref || '')} onChange={(e) => setForm((f) => ({ ...f, transaction_ref: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num" />
                </div>
              </div>
            </>
          )}

          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#E7DFCF]">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border border-[#D4C9B5] cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-[#A63F20] text-white font-semibold hover:bg-[#893218] cursor-pointer">
              {busy ? 'Saving...' : editingId ? 'Save Changes' : `Create ${activeMeta.singular}`}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
