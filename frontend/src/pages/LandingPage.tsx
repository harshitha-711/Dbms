import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Flame,
  ShieldCheck,
  Sparkles,
  TableProperties,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { Category, FoodItem } from '../types';
import { api, fmtCurrency } from '../api';
import { Modal } from '../components/Modal';

interface LandingPageProps {
  categories: Category[];
  menu: FoodItem[];
  availableTablesCount: number;
  onEnterAdmin: (initialTab?: 'dashboard' | 'crud') => void;
  onBookingCreated: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  categories,
  menu,
  availableTablesCount,
  onEnterAdmin,
  onBookingCreated,
  onToast,
}) => {
  const [selectedCat, setSelectedCat] = useState<number | 'all'>('all');
  const [bookOpen, setBookOpen] = useState(false);
  const [bookingResult, setBookingResult] = useState<{
    customer_name: string;
    table_number: number;
  } | null>(null);
  const [bookBusy, setBookBusy] = useState(false);
  const [bookForm, setBookForm] = useState({
    customer_name: '',
    phone: '',
    email: '',
    reservation_date: new Date().toISOString().slice(0, 10),
    reservation_time: '20:00',
    guests: '2',
    notes: '',
  });

  const visibleMenu = useMemo(() => {
    return menu.filter((item) => {
      if (selectedCat !== 'all' && item.category_id !== selectedCat) return false;
      return true;
    });
  }, [menu, selectedCat]);

  const signatureHighlights = useMemo(() => {
    const names = [
      'Tapri Paneer Chilli',
      'Crispy Lotus Stem',
      'Spaghetti Pesto',
      'Dal Makhani',
      'Mysore Pak Cheesecake',
    ];
    return names
      .map((n) => menu.find((m) => m.food_name === n))
      .filter(Boolean) as FoodItem[];
  }, [menu]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookBusy(true);
    try {
      const res = await api.publicBook({
        customer_name: bookForm.customer_name,
        phone: bookForm.phone,
        email: bookForm.email,
        reservation_date: bookForm.reservation_date,
        reservation_time: bookForm.reservation_time,
        guests: Number(bookForm.guests),
        notes: bookForm.notes,
      });
      setBookingResult({ customer_name: res.customer_name, table_number: res.table_number });
      onToast(`Reserved Table #${String(res.table_number).padStart(2, '0')} for ${res.customer_name}`);
      await onBookingCreated();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Reservation failed', true);
    } finally {
      setBookBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4EFE6] text-[#1C1814]">
      {/* Clean Top Bar */}
      <header className="sticky top-0 z-30 bg-[#F4EFE6]/95 backdrop-blur-xs border-b border-[#DFD5C2]">
        <div className="max-w-[1200px] mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#A63F20] flex items-center justify-center text-[#FCFBF7]">
              <Flame className="w-4 h-4" />
            </div>
            <div>
              <div className="font-display text-[28px] leading-none text-[#1C1814]">Aurelia</div>
              <div className="text-[11px] uppercase tracking-[0.14em] text-[#7B591D] font-semibold mt-0.5">
                Pure Veg Multi-Cuisine Restaurant
              </div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-[14px] font-medium text-[#4A4239]">
            <a href="#menu" className="hover:text-[#A63F20] transition-colors">
              Menu
            </a>
            <a href="#access" className="hover:text-[#A63F20] transition-colors">
              Views &amp; Access
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => {
                setBookingResult(null);
                setBookOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#C8BAA0] bg-[#FCFAF5] text-[13.5px] font-semibold text-[#1C1814] hover:bg-[#EEE6D7] cursor-pointer"
            >
              <CalendarClock className="w-4 h-4 text-[#A63F20]" />
              Book a Table
            </button>
            <button
              onClick={() => onEnterAdmin('dashboard')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#171310] text-[#FCFBF7] text-[13.5px] font-semibold hover:bg-[#A63F20] transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              Admin Portal
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-[1200px] mx-auto px-6 py-12 border-b border-[#DFD5C2]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E8F1EB] border border-[#C4DEC9] text-[12px] font-semibold text-[#275E3F]">
              Customer View · Open Daily 12:00 PM – 11:00 PM
            </span>

            <h1 className="font-display text-[46px] sm:text-[56px] leading-[1.06] text-[#1C1814]">
              Fresh pure-vegetarian dining across Indian, Chinese &amp; Italian kitchens.
            </h1>

            <p className="text-[16px] leading-relaxed text-[#4E463D] max-w-xl">
              Explore our menu of comforting soups, charcoal starters, snacks, wok noodles, handmade pasta,
              North Indian curries, and signature fusion desserts at everyday prices.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={() => {
                  setBookingResult(null);
                  setBookOpen(true);
                }}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#A63F20] text-[#FCFAF5] text-[14.5px] font-semibold hover:bg-[#893218] transition-colors cursor-pointer"
              >
                <CalendarClock className="w-4 h-4" />
                Reserve a Table ({availableTablesCount} Free)
              </button>
              <a
                href="#menu"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-[#C8BAA0] bg-[#FCFAF5] text-[14.5px] font-semibold text-[#1C1814] hover:bg-[#EEE6D7]"
              >
                Browse Menu
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>

            <div className="grid grid-cols-3 gap-6 pt-5 border-t border-[#DFD5C2] max-w-lg">
              <div>
                <div className="font-mono-num text-[20px] font-semibold text-[#1C1814]">₹65 – ₹455</div>
                <div className="text-[13px] text-[#5C5349]">Menu price range</div>
              </div>
              <div>
                <div className="font-mono-num text-[20px] font-semibold text-[#1C1814]">100% Veg</div>
                <div className="text-[13px] text-[#5C5349]">Jain options available</div>
              </div>
              <div>
                <div className="font-mono-num text-[20px] font-semibold text-[#1C1814]">{menu.length} Dishes</div>
                <div className="text-[13px] text-[#5C5349]">{categories.length} categories</div>
              </div>
            </div>
          </div>

          {/* Right Signature Card */}
          <div className="lg:col-span-5">
            <div className="bg-[#171310] text-[#F4EFE6] rounded-xl border border-[#2D251F] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#2D251F] flex items-center justify-between">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.14em] text-[#C6934B] font-semibold">
                    Chef&apos;s Recommendations
                  </div>
                  <div className="font-display text-[26px] text-[#FCFAF5] mt-0.5">
                    Popular Dishes
                  </div>
                </div>
                <Sparkles className="w-4 h-4 text-[#C6934B]" />
              </div>

              <div className="divide-y divide-[#2A231E] px-6">
                {signatureHighlights.map((dish) => (
                  <div key={dish.food_id} className="py-3.5 flex items-start justify-between gap-4">
                    <div>
                      <div className="font-semibold text-[14.5px] text-[#FCFAF5]">{dish.food_name}</div>
                      <div className="text-[12.5px] text-[#B7AA9A] mt-0.5 leading-snug">{dish.description}</div>
                    </div>
                    <div className="font-mono-num text-[14.5px] font-semibold text-[#E6B87D] shrink-0">
                      {fmtCurrency(dish.price)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Menu Section (Customer View) */}
      <section id="menu" className="max-w-[1200px] mx-auto px-6 py-12 border-b border-[#DFD5C2]">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
          <div>
            <div className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#A63F20]">
              Aurelia Menu
            </div>
            <h2 className="font-display text-[36px] leading-tight text-[#1C1814] mt-0.5">
              Food &amp; Drinks
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedCat('all')}
              className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium border cursor-pointer ${
                selectedCat === 'all'
                  ? 'bg-[#1C1814] text-white border-[#1C1814]'
                  : 'bg-[#FCFAF5] text-[#4A4239] border-[#D4C9B5] hover:bg-[#EEE6D7]'
              }`}
            >
              All ({menu.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.category_id}
                onClick={() => setSelectedCat(cat.category_id)}
                className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium border cursor-pointer ${
                  selectedCat === cat.category_id
                    ? 'bg-[#1C1814] text-white border-[#1C1814]'
                    : 'bg-[#FCFAF5] text-[#4A4239] border-[#D4C9B5] hover:bg-[#EEE6D7]'
                }`}
              >
                {cat.category_name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleMenu.map((item) => (
            <div
              key={item.food_id}
              className="ledger-card px-5 py-4 flex items-start justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#275E3F] shrink-0" />
                  <h3 className="font-semibold text-[15.5px] text-[#1C1814]">{item.food_name}</h3>
                  {!item.availability && (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#EEE6D7] text-[#5C5349]">
                      Unavailable
                    </span>
                  )}
                </div>
                <p className="text-[13.5px] text-[#5C5349] mt-1 pl-4.5 leading-relaxed">
                  {item.description}
                </p>
                <div className="text-[12px] text-[#7D7265] mt-1.5 pl-4.5">
                  {item.category_name} · ~{item.prep_time_mins} mins
                </div>
              </div>
              <div className="font-mono-num text-[15.5px] font-semibold text-[#1C1814] shrink-0">
                {fmtCurrency(item.price)}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Two Clear Views: Customer View & Admin */}
      <section id="access" className="max-w-[1200px] mx-auto px-6 py-12">
        <div className="mb-7">
          <div className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#A63F20]">
            Choose Your View
          </div>
          <h2 className="font-display text-[36px] leading-tight text-[#1C1814] mt-0.5">
            Customer View &amp; Admin Portal
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Customer View Card */}
          <div className="ledger-card p-6 flex flex-col justify-between gap-5">
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-[#275E3F]">
                <Users className="w-4 h-4" />
                Customer View (Currently Viewing)
              </div>
              <h3 className="font-display text-[28px] text-[#1C1814]">Browse Menu &amp; Book Tables</h3>
              <p className="text-[14px] text-[#5C5349] leading-relaxed">
                Designed for guests—browse dishes by category, check practical INR prices, and reserve an
                available dining table directly.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                onClick={() => {
                  setBookingResult(null);
                  setBookOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#275E3F] text-white text-[13.5px] font-semibold hover:bg-[#1F4C33] cursor-pointer"
              >
                <CalendarClock className="w-4 h-4" />
                Reserve a Table
              </button>
              <a
                href="#menu"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#C8BAA0] bg-[#FCFAF5] text-[13.5px] font-semibold text-[#1C1814] hover:bg-[#EEE6D7]"
              >
                View Menu
              </a>
            </div>
          </div>

          {/* Admin Card */}
          <div className="ledger-card p-6 border-[#C8BAA0] bg-[#FAF6EE] flex flex-col justify-between gap-5">
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-[#A63F20]">
                <ShieldCheck className="w-4 h-4" />
                Admin Access
              </div>
              <h3 className="font-display text-[28px] text-[#1C1814]">Full Restaurant &amp; SQL Control</h3>
              <p className="text-[14px] text-[#5C5349] leading-relaxed">
                Admin can do everything: Simple CRUD on all 9 tables, place and update orders, manage menu,
                tables, guests, staff, payments, sales reports, and run live SQL queries.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                onClick={() => onEnterAdmin('dashboard')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#171310] text-white text-[13.5px] font-semibold hover:bg-[#A63F20] transition-colors cursor-pointer"
              >
                Open Admin Dashboard
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onEnterAdmin('crud')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#A63F20] bg-[#FCFAF5] text-[#A63F20] text-[13.5px] font-semibold hover:bg-[#FAECE6] cursor-pointer"
              >
                <TableProperties className="w-4 h-4" />
                Simple CRUD
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Footer */}
      <footer className="border-t border-[#DFD5C2] bg-[#EEE6D7]/60">
        <div className="max-w-[1200px] mx-auto px-6 py-6 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#5C5349]">
          <div className="flex items-center gap-2">
            <UtensilsCrossed className="w-4 h-4 text-[#A63F20]" />
            <span>
              <strong className="text-[#1C1814]">Aurelia</strong> · Pure Veg Multi-Cuisine
            </span>
          </div>
          <span>9-Entity SQL Restaurant Management System</span>
        </div>
      </footer>

      {/* Public Table Reservation Modal */}
      <Modal
        open={bookOpen}
        onClose={() => setBookOpen(false)}
        title="Reserve a Table at Aurelia"
        subtitle="Automatically saves your booking and assigns an available table"
      >
        {bookingResult ? (
          <div className="space-y-4 text-[14px]">
            <div className="p-4 rounded-xl bg-[#E8F1EB] border border-[#C4DEC9] text-[#275E3F] flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Reservation Confirmed!</div>
                <div className="mt-1">
                  Table <strong>#{String(bookingResult.table_number).padStart(2, '0')}</strong> is reserved for{' '}
                  <strong>{bookingResult.customer_name}</strong>.
                </div>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setBookOpen(false)}
                className="px-4 py-2 rounded-lg bg-[#171310] text-white font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleBook} className="space-y-4 text-[13.5px]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block font-semibold mb-1">Your Name *</label>
                <input
                  required
                  value={bookForm.customer_name}
                  onChange={(e) => setBookForm((f) => ({ ...f, customer_name: e.target.value }))}
                  placeholder="e.g., Kavitha Rao"
                  className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Phone *</label>
                <input
                  required
                  value={bookForm.phone}
                  onChange={(e) => setBookForm((f) => ({ ...f, phone: e.target.value }))}
                  placeholder="+91-98450-12345"
                  className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1">Email *</label>
              <input
                required
                type="email"
                value={bookForm.email}
                onChange={(e) => setBookForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="kavitha@example.in"
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold mb-1">Date *</label>
                <input
                  required
                  type="date"
                  value={bookForm.reservation_date}
                  onChange={(e) => setBookForm((f) => ({ ...f, reservation_date: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Time *</label>
                <input
                  required
                  type="time"
                  value={bookForm.reservation_time}
                  onChange={(e) => setBookForm((f) => ({ ...f, reservation_time: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Guests *</label>
                <input
                  required
                  type="number"
                  min="1"
                  max="12"
                  value={bookForm.guests}
                  onChange={(e) => setBookForm((f) => ({ ...f, guests: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1">Special Requests</label>
              <input
                value={bookForm.notes}
                onChange={(e) => setBookForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="Jain options, window table..."
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E7DFCF]">
              <button
                type="button"
                onClick={() => setBookOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#D4C9B5] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={bookBusy}
                className="px-4 py-2 rounded-lg bg-[#A63F20] text-white font-semibold cursor-pointer"
              >
                {bookBusy ? 'Booking...' : 'Confirm Table'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
