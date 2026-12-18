import React from 'react';
import { ArrowRight, ChefHat, Clock, Plus, ReceiptText, Users, UtensilsCrossed, Wallet } from 'lucide-react';
import { DashboardPayload, OrderStatus } from '../types';
import { fmtCurrency, fmtDate } from '../api';
import { StatusBadge } from '../components/StatusBadge';
import type { NavTab } from '../components/Sidebar';

interface DashboardProps {
  data: DashboardPayload | null;
  loading: boolean;
  onNavigate: (tab: NavTab) => void;
  onAdvanceOrder: (orderId: number, nextStatus: OrderStatus) => Promise<void>;
  onOpenOrder: (orderId: number) => void;
}

const NEXT_STATUS: Partial<Record<OrderStatus, { next: OrderStatus; label: string }>> = {
  Pending: { next: 'Preparing', label: 'Start Prep' },
  Preparing: { next: 'Served', label: 'Mark Served' },
  Served: { next: 'Completed', label: 'Complete' },
};

export const Dashboard: React.FC<DashboardProps> = ({
  data,
  loading,
  onNavigate,
  onAdvanceOrder,
  onOpenOrder,
}) => {
  if (loading && !data) {
    return <div className="p-8 text-sm text-[#695F53]">Loading Aurelia service overview...</div>;
  }
  if (!data) return null;

  const { kpis, activeQueue, recentOrders, topDishes, categorySales, recentPayments } = data;
  const maxCatRevenue = Math.max(...categorySales.map((c) => c.gross_revenue), 1);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DFD5C2] pb-5">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A63F20]">
            Aurelia · Kitchen &amp; Dining Overview
          </div>
          <h1 className="font-display text-[38px] leading-tight text-[#1C1814] mt-0.5">
            Service Overview
          </h1>
          <p className="text-[13.5px] text-[#695F53] mt-1">
            Live snapshot of dining tables, reservations, kitchen tickets, and INR settlements.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => onNavigate('tables')}
            className="px-3.5 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] text-[13px] font-medium text-[#1C1814] hover:bg-[#EEE6D7] transition-colors cursor-pointer"
          >
            Floor ({kpis.available_tables}/{kpis.total_tables} Free)
          </button>
          <button
            onClick={() => onNavigate('orders')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#A63F20] text-[#FCFAF5] text-[13px] font-semibold hover:bg-[#893218] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Order Ticket
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="ledger-card p-5">
          <div className="flex items-center justify-between text-[#695F53]">
            <span className="text-[12px] font-semibold uppercase tracking-wider">Total Orders</span>
            <ReceiptText className="w-4 h-4 text-[#A63F20]" />
          </div>
          <div className="font-mono-num text-[28px] font-semibold text-[#1C1814] mt-2">
            {kpis.total_orders}
          </div>
          <div className="text-[12px] text-[#695F53] mt-1">
            <span className="font-semibold text-[#A63F20]">{kpis.active_orders}</span> active in kitchen ·{' '}
            <span>{kpis.active_reservations} bookings</span>
          </div>
        </div>

        <div className="ledger-card p-5">
          <div className="flex items-center justify-between text-[#695F53]">
            <span className="text-[12px] font-semibold uppercase tracking-wider">Guests</span>
            <Users className="w-4 h-4 text-[#275E3F]" />
          </div>
          <div className="font-mono-num text-[28px] font-semibold text-[#1C1814] mt-2">
            {kpis.total_customers}
          </div>
          <div className="text-[12px] text-[#695F53] mt-1">
            Avg ticket <span className="font-mono-num font-semibold text-[#1C1814]">{fmtCurrency(kpis.avg_order_value)}</span>
          </div>
        </div>

        <div className="ledger-card p-5">
          <div className="flex items-center justify-between text-[#695F53]">
            <span className="text-[12px] font-semibold uppercase tracking-wider">Menu Dishes</span>
            <UtensilsCrossed className="w-4 h-4 text-[#9C6214]" />
          </div>
          <div className="font-mono-num text-[28px] font-semibold text-[#1C1814] mt-2">
            {kpis.total_food_items}
          </div>
          <div className="text-[12px] text-[#695F53] mt-1">
            <span className="font-semibold text-[#275E3F]">{kpis.available_food_items}</span> available ·{' '}
            <span>{kpis.total_employees} staff</span>
          </div>
        </div>

        <div className="ledger-card p-5">
          <div className="flex items-center justify-between text-[#695F53]">
            <span className="text-[12px] font-semibold uppercase tracking-wider">Gross Revenue</span>
            <Wallet className="w-4 h-4 text-[#275E3F]" />
          </div>
          <div className="font-mono-num text-[28px] font-semibold text-[#1C1814] mt-2">
            {fmtCurrency(kpis.total_revenue)}
          </div>
          <div className="text-[12px] text-[#695F53] mt-1">
            <span className="font-mono-num font-semibold text-[#275E3F]">{fmtCurrency(kpis.collected_payments)}</span> settled ·{' '}
            <span className="text-[#9C6214] font-medium">{kpis.unpaid_orders} unpaid</span>
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-5">
          {/* Active Kitchen Queue */}
          <div className="ledger-card overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E7DFCF] flex items-center justify-between bg-[#F9F5EC]">
              <div className="flex items-center gap-2">
                <ChefHat className="w-4 h-4 text-[#A63F20]" />
                <h2 className="font-display text-[22px] text-[#1C1814]">Active Kitchen Queue</h2>
              </div>
              <button
                onClick={() => onNavigate('orders')}
                className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#A63F20] hover:underline cursor-pointer"
              >
                Open POS &amp; Orders <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {activeQueue.length === 0 ? (
              <div className="p-6 text-[13px] text-[#695F53]">
                No open tickets right now. Create a new order from Orders &amp; POS.
              </div>
            ) : (
              <div className="divide-y divide-[#EDE6D8]">
                {activeQueue.map((ord) => {
                  const action = NEXT_STATUS[ord.order_status];
                  return (
                    <div
                      key={ord.order_id}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[#F9F6EE] transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <button
                          onClick={() => onOpenOrder(ord.order_id)}
                          className="font-mono-num text-[13px] font-semibold text-[#A63F20] hover:underline cursor-pointer"
                        >
                          {ord.order_number}
                        </button>
                        <div>
                          <div className="text-[13.5px] font-semibold text-[#1C1814]">
                            {ord.customer_name}
                            <span className="font-normal text-[#695F53]">
                              {' '}· {ord.order_type}
                              {ord.table_number ? ` (T-${String(ord.table_number).padStart(2, '0')})` : ''}
                              {ord.steward_name !== 'Unassigned' ? ` · ${ord.steward_name}` : ''}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[12px] text-[#695F53]">
                            <Clock className="w-3 h-3" />
                            <span>{fmtDate(ord.order_date)}</span>
                            <span>·</span>
                            <span>{ord.total_items} items</span>
                            <span>·</span>
                            <span className="font-mono-num font-medium text-[#1C1814]">
                              {fmtCurrency(ord.total_amount)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <StatusBadge value={ord.order_status} />
                        {action && (
                          <button
                            onClick={() => onAdvanceOrder(ord.order_id, action.next)}
                            className="px-2.5 py-1 rounded-md border border-[#D4C9B5] bg-[#FCFAF5] text-[12px] font-semibold text-[#1C1814] hover:bg-[#1C1814] hover:text-[#FCFAF5] transition-colors cursor-pointer"
                          >
                            {action.label}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recent Orders Ledger */}
          <div className="ledger-card overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E7DFCF] flex items-center justify-between">
              <h2 className="font-display text-[22px] text-[#1C1814]">Recent Order Ledger</h2>
              <span className="text-[12px] text-[#695F53]">SQL View `v_order_summary`</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[#E7DFCF] bg-[#F8F4EC] text-[11px] uppercase tracking-wider text-[#695F53]">
                    <th className="py-2.5 px-4 font-semibold">Order</th>
                    <th className="py-2.5 px-4 font-semibold">Guest</th>
                    <th className="py-2.5 px-4 font-semibold">Table / Steward</th>
                    <th className="py-2.5 px-4 font-semibold">Status</th>
                    <th className="py-2.5 px-4 font-semibold">Payment</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE6D8]">
                  {recentOrders.map((row) => (
                    <tr
                      key={row.order_id}
                      onClick={() => onOpenOrder(row.order_id)}
                      className="hover:bg-[#F9F6EE] cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 font-mono-num font-semibold text-[#A63F20]">
                        {row.order_number}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#1C1814]">{row.customer_name}</td>
                      <td className="py-3 px-4 text-[#695F53]">
                        {row.table_number ? `T-${String(row.table_number).padStart(2, '0')}` : row.order_type}
                        {row.steward_name !== 'Unassigned' ? ` · ${row.steward_name}` : ''}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge value={row.order_status} />
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge value={row.payment_status} />
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#1C1814]">
                        {fmtCurrency(row.total_amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right 4 cols */}
        <div className="lg:col-span-4 space-y-5">
          <div className="ledger-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-[22px] text-[#1C1814]">Signature Bestsellers</h2>
              <button
                onClick={() => onNavigate('menu')}
                className="text-[12px] font-semibold text-[#A63F20] hover:underline cursor-pointer"
              >
                Menu
              </button>
            </div>
            <div className="space-y-3">
              {topDishes.map((dish, idx) => (
                <div
                  key={dish.food_id}
                  className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#EFE9DC] last:border-b-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-semibold text-[#1C1814] truncate">
                      <span className="font-mono-num text-[#94897B] mr-1.5">0{idx + 1}</span>
                      {dish.food_name}
                    </div>
                    <div className="text-[11.5px] text-[#695F53]">
                      {dish.category_name} · {dish.total_qty_sold} sold
                    </div>
                  </div>
                  <div className="font-mono-num text-[13px] font-semibold text-[#1C1814] shrink-0">
                    {fmtCurrency(dish.total_revenue)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="ledger-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-[22px] text-[#1C1814]">Category Revenue</h2>
              <button
                onClick={() => onNavigate('reports')}
                className="text-[12px] font-semibold text-[#A63F20] hover:underline cursor-pointer"
              >
                Reports
              </button>
            </div>
            <div className="space-y-3">
              {categorySales.map((cat) => {
                const pct = Math.round((cat.gross_revenue / maxCatRevenue) * 100);
                return (
                  <div key={cat.category_id}>
                    <div className="flex items-center justify-between text-[12.5px] mb-1">
                      <span className="font-medium text-[#1C1814]">{cat.category_name}</span>
                      <span className="font-mono-num font-semibold text-[#1C1814]">
                        {fmtCurrency(cat.gross_revenue)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#EFE9DC] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#A63F20]"
                        style={{ width: `${Math.max(pct, 4)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="ledger-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-[22px] text-[#1C1814]">Recent Settlements</h2>
              <button
                onClick={() => onNavigate('payments')}
                className="text-[12px] font-semibold text-[#A63F20] hover:underline cursor-pointer"
              >
                Ledger
              </button>
            </div>
            <div className="space-y-2.5">
              {recentPayments.map((p) => (
                <div
                  key={p.payment_id}
                  className="flex items-center justify-between text-[12.5px] pb-2 border-b border-[#EFE9DC] last:border-b-0 last:pb-0"
                >
                  <div>
                    <div className="font-medium text-[#1C1814]">
                      <span className="font-mono-num text-[#695F53] mr-1">{p.order_number}</span>
                      {p.customer_name}
                    </div>
                    <div className="text-[11px] text-[#695F53]">
                      {p.payment_method} · {p.transaction_ref}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono-num font-semibold text-[#1C1814]">
                      {fmtCurrency(p.amount)}
                    </div>
                    <StatusBadge value={p.payment_status} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
