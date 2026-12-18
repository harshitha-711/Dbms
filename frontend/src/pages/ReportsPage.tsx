import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { api, fmtCurrency, fmtDate } from '../api';
import { StatusBadge } from '../components/StatusBadge';

type ReportsData = Awaited<ReturnType<typeof api.getReports>>;

export const ReportsPage: React.FC<{ onOpenOrder: (orderId: number) => void }> = ({
  onOpenOrder,
}) => {
  const [data, setData] = useState<ReportsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getReports()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  const exportCsv = () => {
    if (!data) return;
    const headers = ['Order Number', 'Customer', 'Steward', 'Type', 'Status', 'Payment', 'Method', 'Total INR', 'Date'];
    const lines = [
      headers.join(','),
      ...data.orderHistory.map((o) =>
        [
          o.order_number,
          `"${o.customer_name}"`,
          `"${o.steward_name}"`,
          o.order_type,
          o.order_status,
          o.payment_status,
          o.payment_method,
          o.total_amount,
          `"${o.order_date}"`,
        ].join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'aurelia-order-history-inr.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading || !data) {
    return <div className="p-8 text-sm text-[#695F53]">Computing SQL analytics reports...</div>;
  }

  const { salesSummary, dailySales, popularDishes, categoryBreakdown, paymentMethods, orderTypes, orderHistory } = data;
  const maxCatRev = Math.max(...categoryBreakdown.map((c) => c.gross_revenue), 1);
  const maxDailyRev = Math.max(...dailySales.map((d) => d.revenue), 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DFD5C2] pb-5">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A63F20]">
            Data Analysis &amp; Aggregates
          </div>
          <h1 className="font-display text-[36px] leading-tight text-[#1C1814] mt-0.5">
            Sales, Popular Dishes &amp; History
          </h1>
          <p className="text-[13.5px] text-[#695F53] mt-1">
            Generated from live SQL aggregate queries (COUNT, SUM, AVG, MIN, MAX) and views in INR.
          </p>
        </div>

        <button
          onClick={exportCsv}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] text-[13px] font-medium text-[#1C1814] hover:bg-[#EEE6D7] cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Export Order History CSV
        </button>
      </div>

      {/* Aggregate KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="ledger-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#695F53]">Gross Revenue</div>
          <div className="font-mono-num text-[24px] font-semibold text-[#1C1814] mt-1">
            {fmtCurrency(salesSummary.gross_revenue)}
          </div>
          <div className="text-[11.5px] text-[#695F53]">
            Net {fmtCurrency(salesSummary.net_sales)} + GST {fmtCurrency(salesSummary.total_tax)}
          </div>
        </div>
        <div className="ledger-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#695F53]">Avg Ticket (AVG)</div>
          <div className="font-mono-num text-[24px] font-semibold text-[#1C1814] mt-1">
            {fmtCurrency(salesSummary.avg_ticket)}
          </div>
          <div className="text-[11.5px] text-[#695F53]">
            Across {salesSummary.valid_orders} valid orders
          </div>
        </div>
        <div className="ledger-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#695F53]">Min / Max Ticket</div>
          <div className="font-mono-num text-[18px] font-semibold text-[#1C1814] mt-1.5">
            {fmtCurrency(salesSummary.min_ticket)} / {fmtCurrency(salesSummary.max_ticket)}
          </div>
          <div className="text-[11.5px] text-[#695F53]">
            SQL MIN() &amp; MAX() range
          </div>
        </div>
        <div className="ledger-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#695F53]">Cancelled Orders</div>
          <div className="font-mono-num text-[24px] font-semibold text-[#982F28] mt-1">
            {salesSummary.cancelled_orders}
          </div>
          <div className="text-[11.5px] text-[#695F53]">Excluded from revenue totals</div>
        </div>
      </div>

      {/* Category & Daily Sales */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="ledger-card p-5 space-y-4">
          <div>
            <h2 className="font-display text-[23px] text-[#1C1814]">Category Revenue Breakdown</h2>
            <p className="text-[12px] text-[#695F53]">From SQL View `v_category_sales`</p>
          </div>
          <div className="space-y-3.5">
            {categoryBreakdown.map((c) => {
              const width = Math.round((c.gross_revenue / maxCatRev) * 100);
              return (
                <div key={c.category_id}>
                  <div className="flex items-center justify-between text-[13px] mb-1">
                    <span className="font-semibold text-[#1C1814]">
                      {c.category_name}{' '}
                      <span className="font-normal text-[#695F53]">({c.units_sold} sold)</span>
                    </span>
                    <span className="font-mono-num font-semibold text-[#1C1814]">
                      {fmtCurrency(c.gross_revenue)}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#EFE9DC] overflow-hidden">
                    <div className="h-full bg-[#A63F20] rounded-full" style={{ width: `${Math.max(width, 3)}%` }} />
                  </div>
                  <div className="text-[11px] text-[#8B8073] mt-0.5 font-mono-num">
                    Avg dish price {fmtCurrency(c.avg_menu_price)} · Range {fmtCurrency(c.min_menu_price)}–{fmtCurrency(c.max_menu_price)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="ledger-card p-5 space-y-4">
          <div>
            <h2 className="font-display text-[23px] text-[#1C1814]">Daily Revenue &amp; Channels</h2>
            <p className="text-[12px] text-[#695F53]">GROUP BY sale_date and order_type</p>
          </div>

          <div className="space-y-2.5">
            {dailySales.map((d) => {
              const pct = Math.round((d.revenue / maxDailyRev) * 100);
              return (
                <div key={d.sale_date} className="flex items-center gap-3 text-[12.5px]">
                  <span className="font-mono-num w-24 text-[#5C5349] shrink-0">{d.sale_date}</span>
                  <div className="flex-1 h-2.5 rounded-full bg-[#EFE9DC] overflow-hidden">
                    <div className="h-full bg-[#275E3F] rounded-full" style={{ width: `${Math.max(pct, 5)}%` }} />
                  </div>
                  <span className="font-mono-num w-14 text-right text-[#695F53]">{d.order_count} ord</span>
                  <span className="font-mono-num w-24 text-right font-semibold text-[#1C1814]">
                    {fmtCurrency(d.revenue)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-[#E7DFCF] grid grid-cols-2 gap-4 text-[12.5px]">
            <div>
              <div className="font-semibold text-[#1C1814] mb-1.5">By Order Channel</div>
              {orderTypes.map((ot) => (
                <div key={ot.order_type} className="flex justify-between py-1 text-[#5C5349]">
                  <span>{ot.order_type} ({ot.order_count})</span>
                  <span className="font-mono-num font-semibold text-[#1C1814]">{fmtCurrency(ot.revenue)}</span>
                </div>
              ))}
            </div>
            <div>
              <div className="font-semibold text-[#1C1814] mb-1.5">By Payment Method</div>
              {paymentMethods.map((pm) => (
                <div key={pm.payment_method} className="flex justify-between py-1 text-[#5C5349]">
                  <span>{pm.payment_method} ({pm.txn_count})</span>
                  <span className="font-mono-num font-semibold text-[#1C1814]">{fmtCurrency(pm.paid_amount)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Popular Dishes */}
      <div className="ledger-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E7DFCF] flex items-center justify-between">
          <h2 className="font-display text-[23px] text-[#1C1814]">Popular Dishes Ranking</h2>
          <span className="text-[12px] text-[#695F53]">All dishes ranked via LEFT JOIN (`v_menu_performance`)</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#E7DFCF] bg-[#F8F4EC] text-[11px] uppercase tracking-wider text-[#695F53]">
                <th className="py-2.5 px-4 font-semibold">#</th>
                <th className="py-2.5 px-4 font-semibold">Dish Name</th>
                <th className="py-2.5 px-4 font-semibold">Category</th>
                <th className="py-2.5 px-4 font-semibold text-right">Menu Price</th>
                <th className="py-2.5 px-4 font-semibold text-right">Times Ordered</th>
                <th className="py-2.5 px-4 font-semibold text-right">Units Sold</th>
                <th className="py-2.5 px-4 font-semibold text-right">Total Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE6D8]">
              {popularDishes.map((d, i) => (
                <tr key={d.food_id} className="hover:bg-[#F9F6EE]">
                  <td className="py-2.5 px-4 font-mono-num text-[#8B8073]">{i + 1}</td>
                  <td className="py-2.5 px-4 font-semibold text-[#1C1814]">{d.food_name}</td>
                  <td className="py-2.5 px-4 text-[#5C5349]">{d.category_name}</td>
                  <td className="py-2.5 px-4 text-right font-mono-num">{fmtCurrency(d.current_price)}</td>
                  <td className="py-2.5 px-4 text-right font-mono-num">{d.times_ordered}</td>
                  <td className="py-2.5 px-4 text-right font-mono-num font-semibold">{d.total_qty_sold}</td>
                  <td className="py-2.5 px-4 text-right font-mono-num font-semibold text-[#1C1814]">
                    {fmtCurrency(d.total_revenue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order History */}
      <div className="ledger-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E7DFCF]">
          <h2 className="font-display text-[23px] text-[#1C1814]">Complete Order History</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#E7DFCF] bg-[#F8F4EC] text-[11px] uppercase tracking-wider text-[#695F53]">
                <th className="py-2.5 px-4 font-semibold">Order #</th>
                <th className="py-2.5 px-4 font-semibold">Date</th>
                <th className="py-2.5 px-4 font-semibold">Guest</th>
                <th className="py-2.5 px-4 font-semibold">Steward</th>
                <th className="py-2.5 px-4 font-semibold">Order Status</th>
                <th className="py-2.5 px-4 font-semibold">Payment</th>
                <th className="py-2.5 px-4 font-semibold text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE6D8]">
              {orderHistory.map((o) => (
                <tr
                  key={o.order_id}
                  onClick={() => onOpenOrder(o.order_id)}
                  className="hover:bg-[#F9F6EE] cursor-pointer"
                >
                  <td className="py-2.5 px-4 font-mono-num font-semibold text-[#A63F20]">{o.order_number}</td>
                  <td className="py-2.5 px-4 text-[12px] text-[#695F53]">{fmtDate(o.order_date)}</td>
                  <td className="py-2.5 px-4 font-medium text-[#1C1814]">{o.customer_name}</td>
                  <td className="py-2.5 px-4 text-[#5C5349]">{o.steward_name}</td>
                  <td className="py-2.5 px-4"><StatusBadge value={o.order_status} /></td>
                  <td className="py-2.5 px-4"><StatusBadge value={o.payment_status} /></td>
                  <td className="py-2.5 px-4 text-right font-mono-num font-semibold">{fmtCurrency(o.total_amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
