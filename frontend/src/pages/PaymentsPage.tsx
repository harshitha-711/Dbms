import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react';
import { PaymentMethod, PaymentRecord, PaymentStatus } from '../types';
import { api, fmtCurrency, fmtDate } from '../api';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';

interface PaymentsPageProps {
  payments: PaymentRecord[];
  unpaidOrders: Array<{
    order_id: number;
    order_number: string;
    total_amount: number;
    balance_due: number;
    order_type: string;
    order_status: string;
    customer_name: string;
  }>;
  onRefresh: () => Promise<void>;
  onOpenOrder: (orderId: number) => void;
  onToast: (msg: string, isError?: boolean) => void;
}

const METHODS: PaymentMethod[] = ['UPI', 'Card', 'Cash', 'Wallet'];
const STATUSES: PaymentStatus[] = ['Paid', 'Pending', 'Refunded', 'Failed'];

export const PaymentsPage: React.FC<PaymentsPageProps> = ({
  payments,
  unpaidOrders,
  onRefresh,
  onOpenOrder,
  onToast,
}) => {
  const [statusFilter, setStatusFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentRecord | null>(null);
  const [form, setForm] = useState({
    order_id: '',
    payment_method: 'UPI' as PaymentMethod,
    payment_status: 'Paid' as PaymentStatus,
    amount: '',
    transaction_ref: '',
  });
  const [busy, setBusy] = useState(false);

  const summary = useMemo(() => {
    let paid = 0;
    let pending = 0;
    let refunded = 0;
    for (const p of payments) {
      if (p.payment_status === 'Paid') paid += p.amount;
      else if (p.payment_status === 'Pending') pending += p.amount;
      else if (p.payment_status === 'Refunded') refunded += p.amount;
    }
    return { paid, pending, refunded };
  }, [payments]);

  const filtered = useMemo(() => {
    return payments.filter((p) => {
      if (statusFilter !== 'all' && p.payment_status !== statusFilter) return false;
      if (methodFilter !== 'all' && p.payment_method !== methodFilter) return false;
      return true;
    });
  }, [payments, statusFilter, methodFilter]);

  const openRecordForOrder = (orderId?: number, amount?: number) => {
    setEditing(null);
    const target = orderId
      ? { order_id: orderId, balance_due: amount ?? 0 }
      : unpaidOrders[0];
    setForm({
      order_id: target ? String(target.order_id) : '',
      payment_method: 'UPI',
      payment_status: 'Paid',
      amount: target ? String(target.balance_due) : '',
      transaction_ref: `UPI-AUR-${Math.floor(10000 + Math.random() * 89999)}`,
    });
    setModalOpen(true);
  };

  const openEdit = (p: PaymentRecord) => {
    setEditing(p);
    setForm({
      order_id: String(p.order_id),
      payment_method: p.payment_method,
      payment_status: p.payment_status,
      amount: String(p.amount),
      transaction_ref: p.transaction_ref,
    });
    setModalOpen(true);
  };

  const savePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (editing) {
        await api.updatePayment(editing.payment_id, {
          payment_method: form.payment_method,
          payment_status: form.payment_status,
          amount: Number(form.amount),
          transaction_ref: form.transaction_ref,
        });
        onToast(`Updated payment ${editing.transaction_ref}`);
      } else {
        await api.createPayment({
          order_id: Number(form.order_id),
          payment_method: form.payment_method,
          payment_status: form.payment_status,
          amount: Number(form.amount),
          transaction_ref: form.transaction_ref,
        });
        onToast('Payment recorded');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Payment save failed', true);
    } finally {
      setBusy(false);
    }
  };

  const quickMarkPaid = async (p: PaymentRecord) => {
    try {
      await api.updatePayment(p.payment_id, { payment_status: 'Paid' });
      onToast(`${p.order_number} marked Paid`);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Update failed', true);
    }
  };

  const handleDelete = async (p: PaymentRecord) => {
    if (!window.confirm(`Delete payment record ${p.transaction_ref}?`)) return;
    try {
      await api.deletePayment(p.payment_id);
      onToast(`Removed payment ${p.transaction_ref}`);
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
            Settlements &amp; Split Billing (1 : M)
          </div>
          <h1 className="font-display text-[36px] leading-tight text-[#1C1814] mt-0.5">
            Payment Management
          </h1>
          <p className="text-[13.5px] text-[#695F53] mt-1">
            Record UPI, Card, Cash, or split settlements in INR and reconcile pending orders.
          </p>
        </div>

        <button
          onClick={() => openRecordForOrder()}
          disabled={unpaidOrders.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#A63F20] text-[#FCFAF5] text-[13px] font-semibold hover:bg-[#893218] disabled:opacity-50 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Record Payment
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="ledger-card p-4">
          <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[#695F53]">
            Collected (Paid)
          </div>
          <div className="font-mono-num text-[26px] font-semibold text-[#275E3F] mt-1">
            {fmtCurrency(summary.paid)}
          </div>
        </div>
        <div className="ledger-card p-4">
          <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[#695F53]">
            Pending Settlement
          </div>
          <div className="font-mono-num text-[26px] font-semibold text-[#9C6214] mt-1">
            {fmtCurrency(summary.pending)}
          </div>
        </div>
        <div className="ledger-card p-4">
          <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[#695F53]">
            Refunded
          </div>
          <div className="font-mono-num text-[26px] font-semibold text-[#982F28] mt-1">
            {fmtCurrency(summary.refunded)}
          </div>
        </div>
      </div>

      {unpaidOrders.length > 0 && (
        <div className="p-4 rounded-xl border border-[#EED7A9] bg-[#FBF2E1] space-y-2.5">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#8E570E]">
            <AlertCircle className="w-4 h-4" />
            <span>
              {unpaidOrders.length} open order(s) have balance due
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {unpaidOrders.map((u) => (
              <button
                key={u.order_id}
                onClick={() => openRecordForOrder(u.order_id, u.balance_due)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FCFAF5] border border-[#E0C691] text-[12.5px] hover:border-[#A63F20] cursor-pointer"
              >
                <span className="font-mono-num font-semibold text-[#A63F20]">{u.order_number}</span>
                <span>{u.customer_name}</span>
                <span className="font-mono-num font-semibold">{fmtCurrency(u.balance_due)}</span>
                <span className="text-[#A63F20] font-semibold">+ Settle</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-1.5 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] text-[13px]"
        >
          <option value="all">All Payment Statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value)}
          className="px-3 py-1.5 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] text-[13px]"
        >
          <option value="all">All Methods</option>
          {METHODS.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </div>

      <div className="ledger-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#E7DFCF] bg-[#F8F4EC] text-[11px] uppercase tracking-wider text-[#695F53]">
                <th className="py-3 px-4 font-semibold">Transaction Ref</th>
                <th className="py-3 px-4 font-semibold">Order</th>
                <th className="py-3 px-4 font-semibold">Guest</th>
                <th className="py-3 px-4 font-semibold">Method</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Payment Date</th>
                <th className="py-3 px-4 font-semibold text-right">Amount (₹)</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE6D8]">
              {filtered.map((p) => (
                <tr key={p.payment_id} className="hover:bg-[#F9F6EE]">
                  <td className="py-3 px-4 font-mono-num font-medium text-[#1C1814]">
                    {p.transaction_ref}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      onClick={() => onOpenOrder(p.order_id)}
                      className="font-mono-num font-semibold text-[#A63F20] hover:underline cursor-pointer"
                    >
                      {p.order_number}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-[#1C1814]">{p.customer_name}</td>
                  <td className="py-3 px-4 text-[#5C5349]">{p.payment_method}</td>
                  <td className="py-3 px-4">
                    <StatusBadge value={p.payment_status} />
                  </td>
                  <td className="py-3 px-4 text-[12px] text-[#695F53]">{fmtDate(p.payment_date)}</td>
                  <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#1C1814]">
                    {fmtCurrency(p.amount)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      {p.payment_status === 'Pending' && (
                        <button
                          onClick={() => quickMarkPaid(p)}
                          className="p-1.5 rounded-md text-[#275E3F] hover:bg-[#E8F1EB] cursor-pointer"
                          title="Mark Paid"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        onClick={() => openEdit(p)}
                        className="p-1.5 rounded-md text-[#695F53] hover:bg-[#EEE6D7] cursor-pointer"
                        title="Edit payment"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(p)}
                        className="p-1.5 rounded-md text-[#982F28] hover:bg-[#FAE9E7] cursor-pointer"
                        title="Delete payment"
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
        title={editing ? `Edit Payment ${editing.transaction_ref}` : 'Record Payment'}
        subtitle="Supports 1:M split or full order settlements in SQL table payments"
      >
        <form onSubmit={savePayment} className="space-y-4 text-[13px]">
          {!editing && (
            <div>
              <label className="block font-semibold mb-1">Select Order *</label>
              <select
                required
                value={form.order_id}
                onChange={(e) => {
                  const ord = unpaidOrders.find((u) => u.order_id === Number(e.target.value));
                  setForm((f) => ({
                    ...f,
                    order_id: e.target.value,
                    amount: ord ? String(ord.balance_due) : f.amount,
                  }));
                }}
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
              >
                {unpaidOrders.map((u) => (
                  <option key={u.order_id} value={u.order_id}>
                    {u.order_number} — {u.customer_name} (Due {fmtCurrency(u.balance_due)})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold mb-1">Method</label>
              <select
                value={form.payment_method}
                onChange={(e) => setForm((f) => ({ ...f, payment_method: e.target.value as PaymentMethod }))}
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
              >
                {METHODS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Status</label>
              <select
                value={form.payment_status}
                onChange={(e) => setForm((f) => ({ ...f, payment_status: e.target.value as PaymentStatus }))}
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold mb-1">Amount (₹)</label>
              <input
                required
                type="number"
                step="0.01"
                min="0"
                value={form.amount}
                onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Transaction Ref</label>
              <input
                required
                value={form.transaction_ref}
                onChange={(e) => setForm((f) => ({ ...f, transaction_ref: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num"
              />
            </div>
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
              className="px-4 py-2 rounded-lg bg-[#A63F20] text-white font-semibold hover:bg-[#893218] cursor-pointer"
            >
              {busy ? 'Saving...' : editing ? 'Update Payment' : 'Record Payment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
