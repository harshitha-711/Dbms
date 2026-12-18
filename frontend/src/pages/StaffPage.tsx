import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Employee } from '../types';
import { api, fmtCurrency } from '../api';
import { Modal } from '../components/Modal';

interface StaffPageProps {
  employees: Employee[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
}

const ROLES = ['Executive Chef', 'Sous Chef', 'Floor Captain', 'Senior Steward', 'Steward', 'Beverage Sommelier', 'Maitre d\' / Host'];

export const StaffPage: React.FC<StaffPageProps> = ({ employees, onRefresh, onToast }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [form, setForm] = useState({
    employee_name: '',
    role: 'Steward',
    phone: '',
    salary: '',
  });
  const [busy, setBusy] = useState(false);

  const totalPayroll = useMemo(
    () => employees.reduce((sum, e) => sum + e.salary, 0),
    [employees]
  );

  const openNew = () => {
    setEditing(null);
    setForm({ employee_name: '', role: 'Steward', phone: '', salary: '' });
    setModalOpen(true);
  };

  const openEdit = (e: Employee) => {
    setEditing(e);
    setForm({
      employee_name: e.employee_name,
      role: e.role,
      phone: e.phone,
      salary: String(e.salary),
    });
    setModalOpen(true);
  };

  const saveEmployee = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setBusy(true);
    try {
      const payload = {
        employee_name: form.employee_name.trim(),
        role: form.role.trim(),
        phone: form.phone.trim(),
        salary: Number(form.salary),
      };
      if (editing) {
        await api.updateEmployee(editing.employee_id, payload);
        onToast(`Updated "${payload.employee_name}"`);
      } else {
        await api.createEmployee(payload);
        onToast(`Added "${payload.employee_name}" to staff`);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Save failed', true);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (emp: Employee) => {
    if (!window.confirm(`Remove "${emp.employee_name}"? Past orders will retain NULL employee_id.`)) return;
    try {
      await api.deleteEmployee(emp.employee_id);
      onToast(`Removed "${emp.employee_name}"`);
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
            Hospitality Team &amp; Payroll
          </div>
          <h1 className="font-display text-[36px] leading-tight text-[#1C1814] mt-0.5">
            Employees &amp; Stewards
          </h1>
          <p className="text-[13.5px] text-[#695F53] mt-1">
            Manage brigade &amp; floor staff (`employees`), monthly INR compensation, and orders served via{' '}
            <code className="font-mono-num text-[12px]">v_staff_service</code>.
          </p>
        </div>

        <button
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#A63F20] text-[#FCFAF5] text-[13px] font-semibold hover:bg-[#893218] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Staff Member
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="ledger-card p-4">
          <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[#695F53]">Active Staff</div>
          <div className="font-mono-num text-[26px] font-semibold text-[#1C1814] mt-1">{employees.length}</div>
        </div>
        <div className="ledger-card p-4">
          <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[#695F53]">Monthly Payroll (INR)</div>
          <div className="font-mono-num text-[26px] font-semibold text-[#1C1814] mt-1">{fmtCurrency(totalPayroll)}</div>
        </div>
        <div className="ledger-card p-4">
          <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[#695F53]">Orders Handled</div>
          <div className="font-mono-num text-[26px] font-semibold text-[#275E3F] mt-1">
            {employees.reduce((s, e) => s + e.orders_handled, 0)}
          </div>
        </div>
      </div>

      <div className="ledger-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#E7DFCF] bg-[#F8F4EC] text-[11px] uppercase tracking-wider text-[#695F53]">
                <th className="py-3 px-4 font-semibold">Staff Name</th>
                <th className="py-3 px-4 font-semibold">Role</th>
                <th className="py-3 px-4 font-semibold">Phone</th>
                <th className="py-3 px-4 font-semibold text-right">Monthly Salary</th>
                <th className="py-3 px-4 font-semibold text-right">Orders Handled</th>
                <th className="py-3 px-4 font-semibold text-right">Revenue Served</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE6D8]">
              {employees.map((emp) => (
                <tr key={emp.employee_id} className="hover:bg-[#F9F6EE]">
                  <td className="py-3.5 px-4 font-semibold text-[#1C1814]">{emp.employee_name}</td>
                  <td className="py-3.5 px-4 text-[#5C5349]">{emp.role}</td>
                  <td className="py-3.5 px-4 font-mono-num text-[12px] text-[#695F53]">{emp.phone}</td>
                  <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-[#1C1814]">
                    {fmtCurrency(emp.salary)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono-num">{emp.orders_handled}</td>
                  <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-[#275E3F]">
                    {fmtCurrency(emp.revenue_served)}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        onClick={() => openEdit(emp)}
                        className="p-1.5 rounded-md text-[#695F53] hover:bg-[#EEE6D7] cursor-pointer"
                        title="Edit employee"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(emp)}
                        className="p-1.5 rounded-md text-[#982F28] hover:bg-[#FAE9E7] cursor-pointer"
                        title="Delete employee"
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
        title={editing ? `Edit ${editing.employee_name}` : 'Add Staff Member'}
        subtitle="Persists to SQL table employees"
      >
        <form onSubmit={saveEmployee} className="space-y-4 text-[13px]">
          <div>
            <label className="block font-semibold mb-1">Full Name *</label>
            <input
              required
              value={form.employee_name}
              onChange={(e) => setForm((f) => ({ ...f, employee_name: e.target.value }))}
              placeholder="e.g., Kabir Deshpande"
              className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold mb-1">Role *</label>
              <select
                value={form.role}
                onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Monthly Salary (₹) *</label>
              <input
                required
                type="number"
                min="0"
                step="100"
                value={form.salary}
                onChange={(e) => setForm((f) => ({ ...f, salary: e.target.value }))}
                placeholder="48000"
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Phone *</label>
            <input
              required
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              placeholder="+91-98200-10099"
              className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E7DFCF]">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border border-[#D4C9B5] cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-[#A63F20] text-white font-semibold cursor-pointer">
              {busy ? 'Saving...' : editing ? 'Save Changes' : 'Add Employee'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
