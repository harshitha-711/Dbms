import React, { useMemo, useState } from 'react';
import { FolderKanban, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Category, FoodItem } from '../types';
import { api, fmtCurrency } from '../api';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';

interface MenuPageProps {
  categories: Category[];
  items: FoodItem[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
}

export const MenuPage: React.FC<MenuPageProps> = ({
  categories,
  items,
  onRefresh,
  onToast,
}) => {
  const [selectedCat, setSelectedCat] = useState<number | 'all'>('all');
  const [search, setSearch] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  const [dishModalOpen, setDishModalOpen] = useState(false);
  const [editingDish, setEditingDish] = useState<FoodItem | null>(null);
  const [dishForm, setDishForm] = useState({
    category_id: '',
    food_name: '',
    description: '',
    price: '',
    prep_time_mins: '15',
    is_veg: true,
    availability: true,
  });

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCat !== 'all' && item.category_id !== selectedCat) return false;
      if (onlyAvailable && !item.availability) return false;
      if (q) {
        return (
          item.food_name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.category_name.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, selectedCat, onlyAvailable, search]);

  const openNewDish = () => {
    setEditingDish(null);
    setDishForm({
      category_id: categories[0] ? String(categories[0].category_id) : '',
      food_name: '',
      description: '',
      price: '',
      prep_time_mins: '15',
      is_veg: true,
      availability: true,
    });
    setDishModalOpen(true);
  };

  const openEditDish = (item: FoodItem) => {
    setEditingDish(item);
    setDishForm({
      category_id: String(item.category_id),
      food_name: item.food_name,
      description: item.description,
      price: String(item.price),
      prep_time_mins: String(item.prep_time_mins),
      is_veg: Boolean(item.is_veg),
      availability: Boolean(item.availability),
    });
    setDishModalOpen(true);
  };

  const saveDish = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        category_id: Number(dishForm.category_id),
        food_name: dishForm.food_name.trim(),
        description: dishForm.description.trim(),
        price: Number(dishForm.price),
        prep_time_mins: Number(dishForm.prep_time_mins),
        is_veg: dishForm.is_veg,
        availability: dishForm.availability,
      };
      if (editingDish) {
        await api.updateFoodItem(editingDish.food_id, payload);
        onToast(`Updated "${payload.food_name}"`);
      } else {
        await api.createFoodItem(payload);
        onToast(`Added "${payload.food_name}" to menu`);
      }
      setDishModalOpen(false);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save dish', true);
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (item: FoodItem) => {
    try {
      await api.toggleAvailability(item.food_id, !item.availability);
      onToast(`${item.food_name} marked ${item.availability ? 'Unavailable' : 'Available'}`);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update availability', true);
    }
  };

  const handleDeleteDish = async (item: FoodItem) => {
    if (!window.confirm(`Delete "${item.food_name}" from food_items?`)) return;
    try {
      await api.deleteFoodItem(item.food_id);
      onToast(`Removed "${item.food_name}"`);
      await onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Delete failed';
      if (msg.includes('Force Delete') && window.confirm(`${msg}\n\nProceed with Cascade Delete?`)) {
        await api.deleteFoodItem(item.food_id, true);
        onToast(`Removed "${item.food_name}" and linked order lines`);
        await onRefresh();
        return;
      }
      onToast(msg, true);
    }
  };

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (editingCat) {
        await api.updateCategory(editingCat.category_id, { category_name: catName, description: catDesc });
        onToast(`Updated category "${catName}"`);
      } else {
        await api.createCategory({
          category_name: catName,
          description: catDesc,
          display_order: categories.length + 1,
        });
        onToast(`Created category "${catName}"`);
      }
      setCatName('');
      setCatDesc('');
      setEditingCat(null);
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Category save failed', true);
    } finally {
      setBusy(false);
    }
  };

  const deleteCategory = async (cat: Category) => {
    if (!window.confirm(`Delete category "${cat.category_name}"?`)) return;
    try {
      await api.deleteCategory(cat.category_id);
      onToast(`Deleted category "${cat.category_name}"`);
      if (selectedCat === cat.category_id) setSelectedCat('all');
      await onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Cannot delete category';
      if (msg.includes('Force Delete') && window.confirm(`${msg}\n\nProceed with Cascade Delete?`)) {
        await api.deleteCategory(cat.category_id, true);
        onToast(`Deleted category "${cat.category_name}" and its dishes`);
        if (selectedCat === cat.category_id) setSelectedCat('all');
        await onRefresh();
        return;
      }
      onToast(msg, true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DFD5C2] pb-5">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A63F20]">
            Curated Culinary Catalog
          </div>
          <h1 className="font-display text-[36px] leading-tight text-[#1C1814] mt-0.5">
            Food Menu Management
          </h1>
          <p className="text-[13.5px] text-[#695F53] mt-1">
            Manage Aurelia dishes across Soups, Starters, Snacks, Chinese, Italian, and Indian Mains.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              setEditingCat(null);
              setCatName('');
              setCatDesc('');
              setCatModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] text-[13px] font-medium text-[#1C1814] hover:bg-[#EEE6D7] cursor-pointer"
          >
            <FolderKanban className="w-4 h-4 text-[#695F53]" />
            Categories ({categories.length})
          </button>
          <button
            onClick={openNewDish}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#A63F20] text-[#FCFAF5] text-[13px] font-semibold hover:bg-[#893218] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Dish
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setSelectedCat('all')}
            className={`px-3 py-1.5 rounded-full text-[12.5px] font-medium border transition-colors cursor-pointer ${
              selectedCat === 'all'
                ? 'bg-[#1C1814] text-[#FCFAF5] border-[#1C1814]'
                : 'bg-[#FCFAF5] text-[#5C5349] border-[#DFD6C5] hover:bg-[#EEE6D7]'
            }`}
          >
            All ({items.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.category_id}
              onClick={() => setSelectedCat(cat.category_id)}
              className={`px-3 py-1.5 rounded-full text-[12.5px] font-medium border transition-colors cursor-pointer ${
                selectedCat === cat.category_id
                  ? 'bg-[#1C1814] text-[#FCFAF5] border-[#1C1814]'
                  : 'bg-[#FCFAF5] text-[#5C5349] border-[#DFD6C5] hover:bg-[#EEE6D7]'
              }`}
            >
              {cat.category_name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-2 text-[12.5px] text-[#5C5349] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(e) => setOnlyAvailable(e.target.checked)}
              className="accent-[#A63F20] w-4 h-4"
            />
            Available only
          </label>

          <div className="relative">
            <Search className="w-4 h-4 text-[#8B8073] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dishes..."
              className="pl-9 pr-3 py-1.5 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] text-[13px] w-56 focus:outline-none focus:border-[#A63F20]"
            />
          </div>
        </div>
      </div>

      {/* Menu Table */}
      <div className="ledger-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#E7DFCF] bg-[#F8F4EC] text-[11px] uppercase tracking-wider text-[#695F53]">
                <th className="py-3 px-4 font-semibold">Dish</th>
                <th className="py-3 px-4 font-semibold">Category</th>
                <th className="py-3 px-4 font-semibold">Prep</th>
                <th className="py-3 px-4 font-semibold text-right">Price (₹)</th>
                <th className="py-3 px-4 font-semibold text-right">Sold</th>
                <th className="py-3 px-4 font-semibold">Availability</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE6D8]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#695F53]">
                    No dishes match your current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.food_id} className="hover:bg-[#F9F6EE] transition-colors">
                    <td className="py-3.5 px-4 max-w-md">
                      <div className="flex items-center gap-2">
                        <span
                          title={item.is_veg ? 'Vegetarian' : 'Non-Vegetarian'}
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                            item.is_veg ? 'bg-[#275E3F]' : 'bg-[#A63F20]'
                          }`}
                        />
                        <span className="font-semibold text-[#1C1814]">{item.food_name}</span>
                      </div>
                      {item.description && (
                        <div className="text-[12px] text-[#695F53] mt-0.5 pl-4.5">
                          {item.description}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-[#5C5349]">{item.category_name}</td>
                    <td className="py-3.5 px-4 font-mono-num text-[#695F53]">
                      {item.prep_time_mins}m
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-[#1C1814]">
                      {fmtCurrency(item.price)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num text-[#695F53]">
                      {item.total_qty_sold ?? 0}
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        onClick={() => handleToggle(item)}
                        className="cursor-pointer"
                        title="Click to toggle availability"
                      >
                        <StatusBadge value={item.availability ? 'Available' : 'Unavailable'} />
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEditDish(item)}
                          className="p-1.5 rounded-md text-[#695F53] hover:bg-[#EEE6D7] hover:text-[#1C1814] cursor-pointer"
                          title="Edit dish"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteDish(item)}
                          className="p-1.5 rounded-md text-[#982F28] hover:bg-[#FAE9E7] cursor-pointer"
                          title="Delete dish"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Dish Modal */}
      <Modal
        open={dishModalOpen}
        onClose={() => setDishModalOpen(false)}
        title={editingDish ? `Edit "${editingDish.food_name}"` : 'Add Menu Dish'}
        subtitle="Creates or updates a record in SQL table food_items"
      >
        <form onSubmit={saveDish} className="space-y-4 text-[13px]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold mb-1">Dish Name *</label>
              <input
                required
                value={dishForm.food_name}
                onChange={(e) => setDishForm((f) => ({ ...f, food_name: e.target.value }))}
                placeholder="e.g., Kashmiri Gushtaba"
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Category *</label>
              <select
                required
                value={dishForm.category_id}
                onChange={(e) => setDishForm((f) => ({ ...f, category_id: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
              >
                {categories.map((c) => (
                  <option key={c.category_id} value={c.category_id}>
                    {c.category_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1">Description</label>
            <textarea
              rows={2}
              value={dishForm.description}
              onChange={(e) => setDishForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Ingredients, spice profile, pairing..."
              className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold mb-1">Price (₹) *</label>
              <input
                required
                type="number"
                step="1"
                min="0"
                value={dishForm.price}
                onChange={(e) => setDishForm((f) => ({ ...f, price: e.target.value }))}
                placeholder="890"
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Prep Time (mins) *</label>
              <input
                required
                type="number"
                min="1"
                value={dishForm.prep_time_mins}
                onChange={(e) => setDishForm((f) => ({ ...f, prep_time_mins: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5] font-mono-num"
              />
            </div>
          </div>

          <div className="flex items-center gap-6 pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={dishForm.is_veg}
                onChange={(e) => setDishForm((f) => ({ ...f, is_veg: e.target.checked }))}
                className="accent-[#275E3F] w-4 h-4"
              />
              <span>Vegetarian dish</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={dishForm.availability}
                onChange={(e) => setDishForm((f) => ({ ...f, availability: e.target.checked }))}
                className="accent-[#A63F20] w-4 h-4"
              />
              <span>Available to order</span>
            </label>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#E7DFCF]">
            <button
              type="button"
              onClick={() => setDishModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-[#D4C9B5] text-[#5C5349] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-[#A63F20] text-[#FCFAF5] font-semibold hover:bg-[#893218] cursor-pointer"
            >
              {busy ? 'Saving...' : editingDish ? 'Save Changes' : 'Create Dish'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Categories CRUD Modal */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title="Menu Categories"
        subtitle="Normalized parent table (categories 1 : M food_items)"
        widthClass="max-w-xl"
      >
        <div className="space-y-5 text-[13px]">
          <form onSubmit={saveCategory} className="p-4 rounded-lg bg-[#F4EFE6] border border-[#DFD5C2] space-y-3">
            <div className="font-semibold text-[#1C1814]">
              {editingCat ? `Editing "${editingCat.category_name}"` : 'Add New Category'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Category name"
                className="px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
              />
              <input
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Short description"
                className="px-3 py-2 rounded-lg border border-[#D4C9B5] bg-[#FCFAF5]"
              />
            </div>
            <div className="flex justify-end gap-2">
              {editingCat && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCat(null);
                    setCatName('');
                    setCatDesc('');
                  }}
                  className="px-3 py-1.5 rounded-md border border-[#D4C9B5] text-[#5C5349] cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
              <button
                type="submit"
                disabled={busy}
                className="px-3.5 py-1.5 rounded-md bg-[#A63F20] text-white font-semibold hover:bg-[#893218] cursor-pointer"
              >
                {editingCat ? 'Update Category' : 'Add Category'}
              </button>
            </div>
          </form>

          <div className="divide-y divide-[#EDE6D8] border border-[#DFD5C2] rounded-lg overflow-hidden">
            {categories.map((cat) => (
              <div key={cat.category_id} className="px-4 py-3 flex items-center justify-between bg-[#FCFAF5]">
                <div>
                  <div className="font-semibold text-[#1C1814]">
                    {cat.category_name}{' '}
                    <span className="font-mono-num text-[11px] font-normal text-[#695F53]">
                      ({cat.item_count ?? 0} dishes)
                    </span>
                  </div>
                  {cat.description && <div className="text-[12px] text-[#695F53]">{cat.description}</div>}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      setEditingCat(cat);
                      setCatName(cat.category_name);
                      setCatDesc(cat.description);
                    }}
                    className="p-1.5 rounded-md text-[#695F53] hover:bg-[#EEE6D7] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => deleteCategory(cat)}
                    className="p-1.5 rounded-md text-[#982F28] hover:bg-[#FAE9E7] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
};
