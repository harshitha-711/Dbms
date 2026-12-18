import React, { useState } from 'react';
import { CalendarClock, CheckCircle2, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { Customer, DiningTable, Reservation, ReservationStatus, TableStatus } from '../types';
import { api } from '../api';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';

interface TablesPageProps {
  tables: DiningTable[];
  reservations: Reservation[];
  customers: Customer[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
}

const TABLE_STATUSES: TableStatus[] = ['Available', 'Occupied', 'Reserved', 'Maintenance'];
const RES_STATUSES: ReservationStatus[] = ['Confirmed', 'Seated', 'Completed', 'Cancelled'];

export const TablesPage: React.FC<TablesPageProps> = ({
  tables,
  reservations,
  customers,
  onRefresh,
  onToast,
}) => {
  const [tableModalOpen, setTableModalOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<DiningTable | null>(null);
  const [tableForm, setTableForm] = useState({
    table_number: '',
    capacity: '4',
    table_status: 'Available' as TableStatus,
  });

  const [resModalOpen, setResModalOpen] = useState(false);
  const [editingRes, setEditingRes] = useState<Reservation | null>(null);
  const [resForm, setResForm] = useState({
    customer_id: customers[0] ? String(customers[0].customer_id) : '',
    table_id: tables[0] ? String(tables[0].table_id) : '',
    reservation_date: new Date().toISOString().slice(0, 10),
    reservation_time: '20:00',
    guests: '2',
    reservation_status: 'Confirmed' as ReservationStatus,
    notes: '',
  });
  const [busy, setBusy] = useState(false);

  const openNewTable = () => {
    setEditingTable(null);
    const nextNum = tables.length > 0 ? Math.max(...tables.map((t) => t.table_number)) + 1 : 1;
    setTableForm({ table_number: String(nextNum), capacity: '4', table_status: 'Available' });
    setTableModalOpen(true);
  };

  const openEditTable = (t: DiningTable) => {
    setEditingTable(t);
    setTableForm({
      table_number: String(t.table_number),
      capacity: String(t.capacity),
      table_status: t.table_status,
    });
    setTableModalOpen(true);
  };

  const saveTable = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        table_number: Number(tableForm.table_number),
        capacity: Number(tableForm.capacity),
        table_status: tableForm.table_status,
      };
      if (editingTable) {
        await api.updateTable(editingTable.table_id, payload);
        onToast(`Updated Table ${payload.table_number}`);
      } else {
        await api.createTable(payload);
        onToast(`Added Table ${payload.table_number}`);
      }
      setTableModalOpen(false);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Table save failed', true);
    } finally {
      setBusy(false);
    }
  };

  const deleteTable = async (t: DiningTable) => {
    if (!window.confirm(`Delete Table #${t.table_number}?`)) return;
    try {
      await api.deleteTable(t.table_id);
      onToast(`Removed Table #${t.table_number}`);
      await onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Delete failed';
      if (msg.includes('Force Delete') && window.confirm(`${msg}\n\nProceed with Cascade Delete?`)) {
        await api.deleteTable(t.table_id, true);
        onToast(`Removed Table #${t.table_number} and linked bookings`);
        await onRefresh();
        return;
      }
      onToast(msg, true);
    }
  };

  const quickTableStatus = async (t: DiningTable, status: TableStatus) => {
    try {
      await api.updateTable(t.table_id, { table_status: status });
      onToast(`Table #${t.table_number} marked ${status}`);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Update failed', true);
    }
  };

  const openNewRes = () => {
    setEditingRes(null);
    setResForm({
      customer_id: customers[0] ? String(customers[0].customer_id) : '',
      table_id: tables[0] ? String(tables[0].table_id) : '',
      reservation_date: new Date().toISOString().slice(0, 10),
      reservation_time: '20:00',
      guests: '2',
      reservation_status: 'Confirmed',
      notes: '',
    });
    setResModalOpen(true);
  };

  const openEditRes = (r: Reservation) => {
    setEditingRes(r);
    setResForm({
      customer_id: String(r.customer_id),
      table_id: String(r.table_id),
      reservation_date: r.reservation_date,
      reservation_time: r.reservation_time,
      guests: String(r.guests),
      reservation_status: r.reservation_status,
      notes: r.notes,
    });
    setResModalOpen(true);
  };

  const saveRes = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        customer_id: Number(resForm.customer_id),
        table_id: Number(resForm.table_id),
        reservation_date: resForm.reservation_date,
        reservation_time: resForm.reservation_time,
        guests: Number(resForm.guests),
        reservation_status: resForm.reservation_status,
        notes: resForm.notes.trim(),
      };
      if (editingRes) {
        await api.updateReservation(editingRes.reservation_id, payload);
        onToast('Updated reservation');
      } else {
        await api.createReservation(payload);
        onToast('Booked table reservation');
      }
      setResModalOpen(false);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Reservation save failed', true);
    } finally {
      setBusy(false);
    }
  };

  const updateResStatus = async (r: Reservation, status: ReservationStatus) => {
    try {
      await api.updateReservation(r.reservation_id, { reservation_status: status });
      onToast(`Reservation marked ${status}`);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Status update failed', true);
    }
  };

  const deleteRes = async (r: Reservation) => {
    if (!window.confirm(`Delete reservation for ${r.customer_name}?`)) return;
    try {
      await api.deleteReservation(r.reservation_id);
      onToast('Deleted reservation');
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
            Dining Room &amp; Host Desk
          </div>
          <h1 className="font-display text-[36px] leading-tight text-[#1C1814] mt-0.5">
            Tables &amp; Reservations
          </h1>
          <p className="text-[13.5px] text-[#695F53] mt-1">
            Manage floor seating (`dining_tables`) and guest bookings (`reservations`) in real time.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={openNewTable}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] text-[13px] font-medium text-[#1C1814] hover:bg-[#EEE6D7] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Table
          </button>
          <button
            onClick={openNewRes}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#A63F20] text-[#FCFAF5] text-[13px] font-semibold hover:bg-[#893218] cursor-pointer"
          >
            <CalendarClock className="w-4 h-4" />
            New Reservation
          </button>
        </div>
      </div>

      {/* Floor Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[24px] text-[#1C1814]">Dining Room Floor Plan</h2>
          <span className="text-[12px] text-[#695F53]">
            {tables.filter((t) => t.table_status === 'Available').length} of {tables.length} tables available
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {tables.map((t) => (
            <div key={t.table_id} className="ledger-card p-4 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-mono-num text-[11px] uppercase tracking-wider text-[#695F53]">
                    Table
                  </div>
                  <div className="font-display text-[28px] leading-none text-[#1C1814] mt-0.5">
                    #{String(t.table_number).padStart(2, '0')}
                  </div>
                </div>
                <StatusBadge value={t.table_status} />
              </div>

              <div className="flex items-center justify-between text-[12.5px] text-[#695F53]">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  Seats {t.capacity}
                </span>
                <span className="font-mono-num text-[11.5px]">
                  {t.active_reservations ?? 0} bookings
                </span>
              </div>

              <div className="flex items-center justify-between pt-2.5 border-t border-[#EDE5D5] gap-2">
                <select
                  value={t.table_status}
                  onChange={(e) => quickTableStatus(t, e.target.value as TableStatus)}
                  className="text-[12px] px-2 py-1 rounded border border-[#D4C9B5] bg-[#FCFAF5] font-medium"
                >
                  {TABLE_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEditTable(t)}
                    className="p-1.5 rounded hover:bg-[#EEE6D7] text-[#695F53] cursor-pointer"
                    title="Edit table"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => deleteTable(t)}
                    className="p-1.5 rounded hover:bg-[#FAE9E7] text-[#982F28] cursor-pointer"
                    title="Delete table"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Reservations Ledger */}
      <div className="ledger-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E7DFCF] flex items-center justify-between bg-[#F9F5EC]">
          <h2 className="font-display text-[23px] text-[#1C1814]">Guest Reservations</h2>
          <span className="text-[12px] text-[#695F53]">Links `customers` &amp; `dining_tables`</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#E7DFCF] bg-[#F8F4EC] text-[11px] uppercase tracking-wider text-[#695F53]">
                <th className="py-3 px-4 font-semibold">Guest</th>
                <th className="py-3 px-4 font-semibold">Table</th>
                <th className="py-3 px-4 font-semibold">Date &amp; Time</th>
                <th className="py-3 px-4 font-semibold">Party</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Notes</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE6D8]">
              {reservations.map((r) => (
                <tr key={r.reservation_id} className="hover:bg-[#F9F6EE]">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[#1C1814]">{r.customer_name}</div>
                    <div className="font-mono-num text-[11.5px] text-[#695F53]">{r.customer_phone}</div>
                  </td>
                  <td className="py-3 px-4 font-mono-num font-semibold text-[#A63F20]">
                    Table #{String(r.table_number).padStart(2, '0')}
                    <span className="font-normal text-[#695F53]"> ({r.table_capacity}p)</span>
                  </td>
                  <td className="py-3 px-4 font-mono-num text-[12.5px]">
                    {r.reservation_date} · {r.reservation_time}
                  </td>
                  <td className="py-3 px-4 font-mono-num">{r.guests} guests</td>
                  <td className="py-3 px-4">
                    <StatusBadge value={r.reservation_status} />
                  </td>
                  <td className="py-3 px-4 text-[12px] text-[#695F53] max-w-xs truncate">
                    {r.notes || '—'}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      {r.reservation_status === 'Confirmed' && (
                        <button
                          onClick={() => updateResStatus(r, 'Seated')}
                          className="p-1.5 rounded text-[#275E3F] hover:bg-[#E8F1EB] cursor-pointer"
                          title="Mark Seated"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        onClick={() => openEditRes(r)}
                        className="p-1.5 rounded text-[#695F53] hover:bg-[#EEE6D7] cursor-pointer"
                        title="Edit reservation"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => deleteRes(r)}
                        className="p-1.5 rounded text-[#982F28] hover:bg-[#FAE9E7] cursor-pointer"
                        title="Delete reservation"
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

      {/* Table Modal */}
      <Modal
        open={tableModalOpen}
        onClose={() => setTableModalOpen(false)}
        title={editingTable ? `Edit Table #${editingTable.table_number}` : 'Add Dining Table'}
        subtitle="Persists to SQL table dining_tables"
      >
        <form onSubmit={saveTable} className="space-y-4 text-[13px]">
          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold mb-1">Table Number *</label>
              <input
                required
                type="number"
                min="1"
                value={tableForm.table_number}
                onChange={(e) => setTableForm((f) => ({ ...f, table_number: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Capacity (Seats) *</label>
              <input
                required
                type="number"
                min="1"
                value={tableForm.capacity}
                onChange={(e) => setTableForm((f) => ({ ...f, capacity: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Status</label>
            <select
              value={tableForm.table_status}
              onChange={(e) => setTableForm((f) => ({ ...f, table_status: e.target.value as TableStatus }))}
              className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
            >
              {TABLE_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E7DFCF]">
            <button type="button" onClick={() => setTableModalOpen(false)} className="px-4 py-2 rounded-lg border border-[#D4C9B5] cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-[#A63F20] text-white font-semibold cursor-pointer">
              {busy ? 'Saving...' : 'Save Table'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Reservation Modal */}
      <Modal
        open={resModalOpen}
        onClose={() => setResModalOpen(false)}
        title={editingRes ? 'Edit Reservation' : 'New Table Reservation'}
        subtitle="Creates or updates a booking in SQL table reservations"
      >
        <form onSubmit={saveRes} className="space-y-4 text-[13px]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold mb-1">Guest *</label>
              <select
                required
                value={resForm.customer_id}
                onChange={(e) => setResForm((f) => ({ ...f, customer_id: e.target.value }))}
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
              <label className="block font-semibold mb-1">Dining Table *</label>
              <select
                required
                value={resForm.table_id}
                onChange={(e) => setResForm((f) => ({ ...f, table_id: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
              >
                {tables.map((t) => (
                  <option key={t.table_id} value={t.table_id}>
                    Table #{t.table_number} ({t.capacity} seats · {t.table_status})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold mb-1">Date *</label>
              <input
                required
                type="date"
                value={resForm.reservation_date}
                onChange={(e) => setResForm((f) => ({ ...f, reservation_date: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Time *</label>
              <input
                required
                type="time"
                value={resForm.reservation_time}
                onChange={(e) => setResForm((f) => ({ ...f, reservation_time: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Guests *</label>
              <input
                required
                type="number"
                min="1"
                value={resForm.guests}
                onChange={(e) => setResForm((f) => ({ ...f, guests: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold mb-1">Status</label>
              <select
                value={resForm.reservation_status}
                onChange={(e) => setResForm((f) => ({ ...f, reservation_status: e.target.value as ReservationStatus }))}
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
              >
                {RES_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Special Requests</label>
              <input
                value={resForm.notes}
                onChange={(e) => setResForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="Corner booth, Jain prep..."
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E7DFCF]">
            <button type="button" onClick={() => setResModalOpen(false)} className="px-4 py-2 rounded-lg border border-[#D4C9B5] cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-[#A63F20] text-white font-semibold cursor-pointer">
              {busy ? 'Saving...' : editingRes ? 'Update Booking' : 'Confirm Reservation'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
