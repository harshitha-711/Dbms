import React, { useCallback, useEffect, useState } from 'react';
import {
  Category,
  Customer,
  DashboardPayload,
  DiningTable,
  Employee,
  FoodItem,
  OrderDetail,
  OrderItemLine,
  OrderStatus,
  OrderSummary,
  PaymentRecord,
  Reservation,
} from './types';
import { api, fmtCurrency, fmtDate, setApiRole } from './api';
import { NavTab, Sidebar } from './components/Sidebar';
import { Modal } from './components/Modal';
import { StatusBadge } from './components/StatusBadge';
import { LandingPage } from './pages/LandingPage';
import { Dashboard } from './pages/Dashboard';
import { SimpleCrudPage } from './pages/SimpleCrudPage';
import { MenuPage } from './pages/MenuPage';
import { OrdersPage } from './pages/OrdersPage';
import { TablesPage } from './pages/TablesPage';
import { CustomersPage } from './pages/CustomersPage';
import { StaffPage } from './pages/StaffPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { ReportsPage } from './pages/ReportsPage';
import { DbmsStudioPage } from './pages/DbmsStudioPage';

export const App: React.FC = () => {
  const [view, setView] = useState<'customer' | 'admin'>('customer');
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [dbEngine, setDbEngine] = useState('SQLite 3.51 · 9 Entities');
  const [loading, setLoading] = useState(true);

  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [menu, setMenu] = useState<FoodItem[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [orderItems, setOrderItems] = useState<OrderItemLine[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [unpaidOrders, setUnpaidOrders] = useState<
    Array<{
      order_id: number;
      order_number: string;
      total_amount: number;
      balance_due: number;
      order_type: string;
      order_status: string;
      customer_name: string;
    }>
  >([]);

  const [selectedOrder, setSelectedOrder] = useState<OrderDetail | null>(null);
  const [toast, setToast] = useState<{ msg: string; isError?: boolean } | null>(null);

  const showToast = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError });
    window.setTimeout(() => {
      setToast((curr) => (curr?.msg === msg ? null : curr));
    }, 3600);
  }, []);

  const refreshPublic = useCallback(async () => {
    setApiRole('customer');
    try {
      const [h, cat, m, tbl] = await Promise.all([
        api.health(),
        api.getCategories(),
        api.getMenu(),
        api.getTables(),
      ]);
      setDbEngine(`${h.engine} · 9 Entities`);
      setCategories(cat);
      setMenu(m);
      setTables(tbl);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load restaurant menu', true);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const refreshAdmin = useCallback(async () => {
    setApiRole('admin');
    try {
      const [h, d, cat, m, c, emp, tbl, resv, o, oi, p] = await Promise.all([
        api.health(),
        api.dashboard(),
        api.getCategories(),
        api.getMenu(),
        api.getCustomers(),
        api.getEmployees(),
        api.getTables(),
        api.getReservations(),
        api.getOrders(),
        api.getOrderItems(),
        api.getPayments(),
      ]);
      setDbEngine(`${h.engine} · 9 Entities`);
      setDashboard(d);
      setCategories(cat);
      setMenu(m);
      setCustomers(c);
      setEmployees(emp);
      setTables(tbl);
      setReservations(resv);
      setOrders(o);
      setOrderItems(oi);
      setPayments(p.payments);
      setUnpaidOrders(p.unpaidOrders);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load admin portal', true);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    refreshPublic();
  }, [refreshPublic]);

  const enterAdmin = async (initialTab: 'dashboard' | 'crud' = 'dashboard') => {
    setView('admin');
    setActiveTab(initialTab);
    await refreshAdmin();
    showToast('Switched to Admin Portal');
  };

  const goCustomerView = async () => {
    setView('customer');
    await refreshPublic();
    showToast('Switched to Customer View');
  };

  const handleOpenOrder = async (orderId: number) => {
    try {
      const detail = await api.getOrderDetail(orderId);
      setSelectedOrder(detail);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load order invoice', true);
    }
  };

  const handleAdvanceOrder = async (orderId: number, nextStatus: OrderStatus) => {
    try {
      await api.updateOrderStatus(orderId, nextStatus);
      showToast(`Ticket updated to ${nextStatus}`);
      await refreshAdmin();
      if (selectedOrder && selectedOrder.order_id === orderId) {
        const refreshed = await api.getOrderDetail(orderId);
        setSelectedOrder(refreshed);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Status update failed', true);
    }
  };

  const availableTablesCount = tables.filter((t) => t.table_status === 'Available').length;

  return (
    <>
      {view === 'customer' ? (
        <LandingPage
          categories={categories}
          menu={menu}
          availableTablesCount={availableTablesCount}
          onEnterAdmin={enterAdmin}
          onBookingCreated={refreshPublic}
          onToast={showToast}
        />
      ) : (
        <div className="min-h-screen flex bg-[#F4EFE6] text-[#1C1814]">
          <Sidebar
            activeTab={activeTab}
            onSelect={setActiveTab}
            onGoCustomerView={goCustomerView}
            activeOrdersCount={dashboard?.kpis.active_orders ?? 0}
            unpaidCount={dashboard?.kpis.unpaid_orders ?? 0}
            activeReservationsCount={dashboard?.kpis.active_reservations ?? 0}
            dbEngine={dbEngine}
          />

          <main className="flex-1 min-w-0 px-6 py-7 lg:px-10 lg:py-8 max-w-[1440px]">
            {activeTab === 'dashboard' && (
              <Dashboard
                data={dashboard}
                loading={loading}
                onNavigate={setActiveTab}
                onAdvanceOrder={handleAdvanceOrder}
                onOpenOrder={handleOpenOrder}
              />
            )}
            {activeTab === 'crud' && (
              <SimpleCrudPage
                categories={categories}
                menu={menu}
                customers={customers}
                employees={employees}
                tables={tables}
                reservations={reservations}
                orders={orders}
                orderItems={orderItems}
                payments={payments}
                onRefresh={refreshAdmin}
                onToast={showToast}
              />
            )}
            {activeTab === 'orders' && (
              <OrdersPage
                categories={categories}
                menu={menu}
                customers={customers}
                employees={employees}
                tables={tables}
                orders={orders}
                onRefresh={refreshAdmin}
                onOpenOrder={handleOpenOrder}
                onToast={showToast}
              />
            )}
            {activeTab === 'tables' && (
              <TablesPage
                tables={tables}
                reservations={reservations}
                customers={customers}
                onRefresh={refreshAdmin}
                onToast={showToast}
              />
            )}
            {activeTab === 'menu' && (
              <MenuPage
                categories={categories}
                items={menu}
                onRefresh={refreshAdmin}
                onToast={showToast}
              />
            )}
            {activeTab === 'customers' && (
              <CustomersPage
                customers={customers}
                onRefresh={refreshAdmin}
                onOpenOrder={handleOpenOrder}
                onToast={showToast}
              />
            )}
            {activeTab === 'staff' && (
              <StaffPage
                employees={employees}
                onRefresh={refreshAdmin}
                onToast={showToast}
              />
            )}
            {activeTab === 'payments' && (
              <PaymentsPage
                payments={payments}
                unpaidOrders={unpaidOrders}
                onRefresh={refreshAdmin}
                onOpenOrder={handleOpenOrder}
                onToast={showToast}
              />
            )}
            {activeTab === 'reports' && <ReportsPage onOpenOrder={handleOpenOrder} />}
            {activeTab === 'dbms' && <DbmsStudioPage />}
          </main>
        </div>
      )}

      {/* Order Invoice Detail Modal */}
      <Modal
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder ? `Invoice ${selectedOrder.order_number}` : ''}
        subtitle={
          selectedOrder
            ? `${selectedOrder.customer_name} · ${selectedOrder.order_type}${
                selectedOrder.table_number ? ` (Table #${String(selectedOrder.table_number).padStart(2, '0')})` : ''
              }${selectedOrder.steward_name ? ` · Steward: ${selectedOrder.steward_name}` : ''} · ${fmtDate(selectedOrder.order_date)}`
            : undefined
        }
        widthClass="max-w-xl"
      >
        {selectedOrder && (
          <div className="space-y-4 text-[13px]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E7DFCF]">
              <div className="flex items-center gap-2">
                <span className="text-[#695F53]">Order Status:</span>
                <StatusBadge value={selectedOrder.order_status} />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[#695F53]">Payments:</span>
                <span className="font-mono-num text-[12px] font-semibold">
                  {selectedOrder.payments.length > 0
                    ? `${selectedOrder.payments.length} transaction(s)`
                    : 'Unpaid'}
                </span>
              </div>
            </div>

            <div className="border border-[#DFD5C2] rounded-lg overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8F4EC] border-b border-[#E7DFCF] text-[11px] uppercase tracking-wider text-[#695F53]">
                    <th className="py-2 px-3">Dish</th>
                    <th className="py-2 px-3 text-right">Qty</th>
                    <th className="py-2 px-3 text-right">Unit</th>
                    <th className="py-2 px-3 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE6D8]">
                  {selectedOrder.items.map((line) => (
                    <tr key={line.order_item_id}>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-[#1C1814]">{line.food_name}</div>
                        <div className="text-[11px] text-[#695F53]">{line.category_name}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num">{line.quantity}</td>
                      <td className="py-2.5 px-3 text-right font-mono-num text-[#695F53]">
                        {fmtCurrency(line.unit_price)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num font-semibold">
                        {fmtCurrency(line.line_total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selectedOrder.notes && (
              <div className="p-3 rounded-lg bg-[#F8F4EC] border border-[#E7DFCF] text-[12.5px] text-[#5C5349]">
                <strong>Kitchen Note:</strong> {selectedOrder.notes}
              </div>
            )}

            <div className="space-y-1.5 pt-2 border-t border-[#E7DFCF]">
              <div className="flex justify-between text-[#695F53]">
                <span>Subtotal</span>
                <span className="font-mono-num">{fmtCurrency(selectedOrder.subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#695F53]">
                <span>Restaurant GST (5%)</span>
                <span className="font-mono-num">{fmtCurrency(selectedOrder.tax_amount)}</span>
              </div>
              <div className="flex justify-between text-[16px] font-bold text-[#1C1814] pt-1.5 border-t border-[#E1D8C6]">
                <span>Total Amount</span>
                <span className="font-mono-num">{fmtCurrency(selectedOrder.total_amount)}</span>
              </div>
            </div>

            {selectedOrder.payments.length > 0 && (
              <div className="space-y-1.5">
                {selectedOrder.payments.map((p) => (
                  <div
                    key={p.payment_id}
                    className="p-2.5 rounded-lg bg-[#E8F1EB] border border-[#C4DEC9] text-[12px] text-[#275E3F] flex justify-between"
                  >
                    <span>
                      <strong>{p.payment_method}</strong> · <code className="font-mono-num">{p.transaction_ref}</code>
                    </span>
                    <span className="font-mono-num font-semibold">
                      {fmtCurrency(p.amount)} ({p.payment_status})
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap justify-between gap-2 pt-2">
              <div className="flex flex-wrap gap-1.5">
                {(['Pending', 'Preparing', 'Served', 'Completed'] as OrderStatus[]).map((s) => (
                  <button
                    key={s}
                    disabled={selectedOrder.order_status === s}
                    onClick={() => handleAdvanceOrder(selectedOrder.order_id, s)}
                    className={`px-2.5 py-1 rounded-md text-[12px] font-medium border cursor-pointer ${
                      selectedOrder.order_status === s
                        ? 'bg-[#1C1814] text-white border-[#1C1814]'
                        : 'bg-[#FCFAF5] text-[#5C5349] border-[#D4C9B5] hover:bg-[#EEE6D7]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="px-4 py-1.5 rounded-lg bg-[#1C1814] text-white text-[12.5px] font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg shadow-lg border text-[13px] font-medium ${
            toast.isError
              ? 'bg-[#982F28] text-white border-[#7E251F]'
              : 'bg-[#1C1814] text-[#FCFAF5] border-[#332B24]'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </>
  );
};
