import React, { useMemo, useState } from 'react';
import { History, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Customer, LoyaltyTier, OrderSummary } from '../types';
import { api, fmtCurrency, fmtDate } from '../api';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';

interface CustomersPageProps {
  customers: Customer[];
  onRefresh: () => Promise<void>;
  onOpenOrder: (orderId: number) => void;
  onToast: (msg: string, isError?: boolean) => void;
}

const TIERS: LoyaltyTier[] = ['Regular', 'Silver', 'Gold', 'VIP'];

export const CustomersPage: React.FC<CustomersPageProps> = ({
  customers,
  onRefresh,
  onOpenOrder,
  onToast,
}) => {
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<string>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState({
    customer_name: '',
    phone: '',
    email: '',
    loyalty_tier: 'Regular' as LoyaltyTier,
  });
  const [busy, setBusy] = useState(false);

  const [historyCustomer, setHistoryCustomer] = useState<Customer | null>(null);
  const [historyOrders, setHistoryOrders] = useState<OrderSummary[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (tierFilter !== 'all' && c.loyalty_tier !== tierFilter) return false;
      if (q) {
        return (
          c.customer_name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [customers, search, tierFilter]);

  const openNew = () => {
    setEditing(null);
    setForm({ customer_name: '', phone: '', email: '', loyalty_tier: 'Regular' });
    setModalOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setForm({
      customer_name: c.customer_name,
      phone: c.phone,
      email: c.email,
      loyalty_tier: c.loyalty_tier,
    });
    setModalOpen(true);
  };

  const saveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (editing) {
        await api.updateCustomer(editing.customer_id, form);
        onToast(`Updated guest "${form.customer_name}"`);
      } else {
        await api.createCustomer(form);
        onToast(`Registered guest "${form.customer_name}"`);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Save failed', true);
    } finally {
      setBusy(false);
    }
  };

  const deleteCustomer = async (c: Customer) => {
    if (!window.confirm(`Delete guest "${c.customer_name}"?`)) return;
    try {
      await api.deleteCustomer(c.customer_id);
      onToast(`Removed "${c.customer_name}"`);
      await onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Delete failed';
      if (msg.includes('Force Delete') && window.confirm(`${msg}\n\nProceed with Cascade Delete?`)) {
        await api.deleteCustomer(c.customer_id, true);
        onToast(`Removed "${c.customer_name}" and linked history`);
        await onRefresh();
        return;
      }
      onToast(msg, true);
    }
  };

  const openHistory = async (c: Customer) => {
    setHistoryCustomer(c);
    setHistoryLoading(true);
    try {
      const res = await api.getCustomerOrders(c.customer_id);
      setHistoryOrders(res.orders);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load history', true);
    } finally {
      setHistoryLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DFD5C2] pb-5">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A63F20]">
            Guest Directory &amp; Lifetime Spend
          </div>
          <h1 className="font-display text-[36px] leading-tight text-[#1C1814] mt-0.5">
            Customer Management
          </h1>
          <p className="text-[13.5px] text-[#695F53] mt-1">
            Store guest profiles, registration dates, loyalty tiers, and lifetime INR spend via{' '}
            <code className="font-mono-num text-[12px]">v_customer_ltv</code>.
          </p>
        </div>

        <button
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#A63F20] text-[#FCFAF5] text-[13px] font-semibold hover:bg-[#893218] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Guest
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setTierFilter('all')}
            className={`px-3 py-1.5 rounded-full text-[12.5px] font-medium border cursor-pointer ${
              tierFilter === 'all'
                ? 'bg-[#1C1814] text-white border-[#1C1814]'
                : 'bg-[#FCFAF5] text-[#5C5349] border-[#DFD6C5]'
            }`}
          >
            All Tiers ({customers.length})
          </button>
          {TIERS.map((tier) => (
            <button
              key={tier}
              onClick={() => setTierFilter(tier)}
              className={`px-3 py-1.5 rounded-full text-[12.5px] font-medium border cursor-pointer ${
                tierFilter === tier
                  ? 'bg-[#1C1814] text-white border-[#1C1814]'
                  : 'bg-[#FCFAF5] text-[#5C5349] border-[#DFD6C5]'
              }`}
            >
              {tier}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#8B8073] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, email..."
            className="pl-9 pr-3 py-1.5 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] text-[13px] w-64"
          />
        </div>
      </div>

      <div className="ledger-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#E7DFCF] bg-[#F8F4EC] text-[11px] uppercase tracking-wider text-[#695F53]">
                <th className="py-3 px-4 font-semibold">Guest Name</th>
                <th className="py-3 px-4 font-semibold">Contact</th>
                <th className="py-3 px-4 font-semibold">Registered</th>
                <th className="py-3 px-4 font-semibold">Tier</th>
                <th className="py-3 px-4 font-semibold text-right">Orders</th>
                <th className="py-3 px-4 font-semibold text-right">Avg Ticket</th>
                <th className="py-3 px-4 font-semibold text-right">Lifetime Spend</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE6D8]">
              {filtered.map((c) => (
                <tr key={c.customer_id} className="hover:bg-[#F9F6EE]">
                  <td className="py-3.5 px-4 font-semibold text-[#1C1814]">{c.customer_name}</td>
                  <td className="py-3.5 px-4">
                    <div className="font-mono-num text-[12px] text-[#1C1814]">{c.phone}</div>
                    <div className="text-[12px] text-[#695F53]">{c.email}</div>
                  </td>
                  <td className="py-3.5 px-4 font-mono-num text-[12px] text-[#695F53]">
                    {c.registered_on}
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusBadge value={c.loyalty_tier} />
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-num">{c.total_orders}</td>
                  <td className="py-3.5 px-4 text-right font-mono-num text-[#695F53]">
                    {fmtCurrency(c.avg_order_value)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-[#1C1814]">
                    {fmtCurrency(c.lifetime_spend)}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        onClick={() => openHistory(c)}
                        className="p-1.5 rounded-md text-[#695F53] hover:bg-[#EEE6D7] hover:text-[#1C1814] cursor-pointer"
                        title="View order history"
                      >
                        <History className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => openEdit(c)}
                        className="p-1.5 rounded-md text-[#695F53] hover:bg-[#EEE6D7] hover:text-[#1C1814] cursor-pointer"
                        title="Edit guest"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => deleteCustomer(c)}
                        className="p-1.5 rounded-md text-[#982F28] hover:bg-[#FAE9E7] cursor-pointer"
                        title="Delete guest"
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.customer_name}` : 'Register New Guest'}
        subtitle="Persists directly to SQL table customers"
      >
        <form onSubmit={saveCustomer} className="space-y-4 text-[13px]">
          <div>
            <label className="block font-semibold mb-1">Full Name *</label>
            <input
              required
              value={form.customer_name}
              onChange={(e) => setForm((f) => ({ ...f, customer_name: e.target.value }))}
              placeholder="e.g., Ishaan Chatterjee"
              className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold mb-1">Phone *</label>
              <input
                required
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="+91-98201-55190"
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Loyalty Tier</label>
              <select
                value={form.loyalty_tier}
                onChange={(e) => setForm((f) => ({ ...f, loyalty_tier: e.target.value as LoyaltyTier }))}
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
              >
                {TIERS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Email *</label>
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="ishaan@example.in"
              className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#E7DFCF]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-[#D4C9B5] text-[#5C5349] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-[#A63F20] text-[#FCFAF5] font-semibold hover:bg-[#893218] cursor-pointer"
            >
              {busy ? 'Saving...' : editing ? 'Save Changes' : 'Create Guest'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(historyCustomer)}
        onClose={() => setHistoryCustomer(null)}
        title={historyCustomer ? `${historyCustomer.customer_name} — Order History` : ''}
        subtitle={
          historyCustomer
            ? `${historyCustomer.loyalty_tier} · Lifetime Spend ${fmtCurrency(historyCustomer.lifetime_spend)}`
            : undefined
        }
        widthClass="max-w-2xl"
      >
        {historyLoading ? (
          <div className="text-[13px] text-[#695F53]">Loading orders...</div>
        ) : historyOrders.length === 0 ? (
          <div className="text-[13px] text-[#695F53]">No orders placed yet by this guest.</div>
        ) : (
          <div className="divide-y divide-[#EDE6D8] border border-[#DFD5C2] rounded-lg overflow-hidden text-[13px]">
            {historyOrders.map((ord) => (
              <div
                key={ord.order_id}
                onClick={() => {
                  setHistoryCustomer(null);
                  onOpenOrder(ord.order_id);
                }}
                className="px-4 py-3 flex items-center justify-between hover:bg-[#F9F6EE] cursor-pointer"
              >
                <div>
                  <div className="font-mono-num font-semibold text-[#A63F20]">
                    {ord.order_number}
                  </div>
                  <div className="text-[12px] text-[#695F53]">
                    {fmtDate(ord.order_date)} · {ord.order_type} · {ord.total_items} items
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge value={ord.order_status} />
                  <span className="font-mono-num font-semibold text-[#1C1814]">
                    {fmtCurrency(ord.total_amount)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
};
