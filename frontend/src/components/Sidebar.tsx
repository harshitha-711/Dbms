import React from 'react';
import {
  LayoutGrid,
  UtensilsCrossed,
  ReceiptText,
  Users,
  CreditCard,
  BarChart3,
  Database,
  Flame,
  CalendarClock,
  UserCheck,
  Globe,
  TableProperties,
  ShieldCheck,
} from 'lucide-react';

export type NavTab =
  | 'dashboard'
  | 'crud'
  | 'orders'
  | 'tables'
  | 'menu'
  | 'customers'
  | 'staff'
  | 'payments'
  | 'reports'
  | 'dbms';

interface SidebarProps {
  activeTab: NavTab;
  onSelect: (tab: NavTab) => void;
  onGoCustomerView: () => void;
  activeOrdersCount: number;
  unpaidCount: number;
  activeReservationsCount: number;
  dbEngine: string;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  section: 'Floor & Dining' | 'Back Office & SQL';
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Service Overview', section: 'Floor & Dining', icon: LayoutGrid },
  { id: 'crud', label: 'Simple CRUD', section: 'Floor & Dining', icon: TableProperties },
  { id: 'orders', label: 'Orders & POS', section: 'Floor & Dining', icon: ReceiptText },
  { id: 'tables', label: 'Tables & Bookings', section: 'Floor & Dining', icon: CalendarClock },
  { id: 'menu', label: 'Food Menu', section: 'Floor & Dining', icon: UtensilsCrossed },
  { id: 'customers', label: 'Guests & Loyalty', section: 'Floor & Dining', icon: Users },
  { id: 'staff', label: 'Staff & Payroll', section: 'Back Office & SQL', icon: UserCheck },
  { id: 'payments', label: 'Payments Ledger', section: 'Back Office & SQL', icon: CreditCard },
  { id: 'reports', label: 'Sales & Reports', section: 'Back Office & SQL', icon: BarChart3 },
  { id: 'dbms', label: 'DBMS & SQL Lab', section: 'Back Office & SQL', icon: Database },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelect,
  onGoCustomerView,
  activeOrdersCount,
  unpaidCount,
  activeReservationsCount,
  dbEngine,
}) => {
  const floorItems = NAV_ITEMS.filter((i) => i.section === 'Floor & Dining');
  const officeItems = NAV_ITEMS.filter((i) => i.section === 'Back Office & SQL');

  const renderBtn = (item: (typeof NAV_ITEMS)[number]) => {
    const Icon = item.icon;
    const active = activeTab === item.id;
    return (
      <button
        key={item.id}
        onClick={() => onSelect(item.id)}
        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-[13.5px] font-medium transition-colors cursor-pointer ${
          active
            ? 'bg-[#A63F20] text-[#FCFBF7]'
            : 'text-[#C8BEB0] hover:bg-[#26201B] hover:text-[#FCFBF7]'
        }`}
      >
        <span className="flex items-center gap-2.5">
          <Icon className={`w-4 h-4 ${active ? 'text-[#FCFBF7]' : 'text-[#9A8F80]'}`} />
          <span>{item.label}</span>
        </span>
        {item.id === 'orders' && activeOrdersCount > 0 && (
          <span
            className={`font-mono-num text-[11px] px-1.5 py-0.5 rounded ${
              active ? 'bg-[#843017] text-[#FCFBF7]' : 'bg-[#2E2721] text-[#E6B87D]'
            }`}
          >
            {activeOrdersCount}
          </span>
        )}
        {item.id === 'tables' && activeReservationsCount > 0 && (
          <span
            className={`font-mono-num text-[11px] px-1.5 py-0.5 rounded ${
              active ? 'bg-[#843017] text-[#FCFBF7]' : 'bg-[#2E2721] text-[#D7C38A]'
            }`}
          >
            {activeReservationsCount}
          </span>
        )}
        {item.id === 'payments' && unpaidCount > 0 && (
          <span
            className={`font-mono-num text-[11px] px-1.5 py-0.5 rounded ${
              active ? 'bg-[#843017] text-[#FCFBF7]' : 'bg-[#2E2721] text-[#E28A7D]'
            }`}
          >
            {unpaidCount}
          </span>
        )}
      </button>
    );
  };

  return (
    <aside className="w-[252px] shrink-0 bg-[#171310] text-[#F4EFE6] flex flex-col justify-between min-h-screen border-r border-[#2D251F]">
      <div>
        <div className="px-5 pt-6 pb-5 border-b border-[#2D251F]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#A63F20] border border-[#C6934B]/40 flex items-center justify-center text-[#FCFBF7]">
              <Flame className="w-4 h-4" />
            </div>
            <div>
              <div className="font-display text-[25px] leading-none text-[#FCFBF7]">
                Aurelia
              </div>
              <div className="text-[10.5px] uppercase tracking-[0.16em] text-[#C6934B] mt-1">
                Admin Portal
              </div>
            </div>
          </div>
        </div>

        <nav className="px-3 py-5 space-y-6">
          <div>
            <div className="px-3 mb-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#7D7265]">
              Floor &amp; Dining
            </div>
            <div className="space-y-1">{floorItems.map(renderBtn)}</div>
          </div>

          <div>
            <div className="px-3 mb-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#7D7265]">
              Back Office &amp; SQL
            </div>
            <div className="space-y-1">{officeItems.map(renderBtn)}</div>
          </div>
        </nav>
      </div>

      <div className="p-3.5 border-t border-[#2D251F] space-y-3">
        <div className="p-3 rounded-lg bg-[#221C18] border border-[#322923]">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#C6934B]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Admin Mode</span>
          </div>
          <div className="text-[12px] text-[#B7AA9A] mt-0.5">
            Full control over all 9 tables
          </div>
          <button
            onClick={onGoCustomerView}
            className="w-full mt-2.5 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded bg-[#2F2721] text-[12px] font-medium text-[#FCFAF5] hover:bg-[#A63F20] transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" />
            Switch to Customer View
          </button>
        </div>

        <div className="px-1 text-[11px] text-[#9A8F80]">
          <div className="flex items-center justify-between">
            <span>9-Entity SQL Engine</span>
            <span className="inline-flex items-center gap-1.5 text-[#7DC396]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#7DC396]" />
              Live
            </span>
          </div>
          <div className="font-mono-num text-[10.5px] text-[#D8CFC2] mt-0.5 truncate" title={dbEngine}>
            {dbEngine || 'SQLite 3.51 · 9 Entities'}
          </div>
        </div>
      </div>
    </aside>
  );
};
