import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  AlertTriangle,
  Search,
  Upload,
  Check,
  X,
} from 'lucide-react';
import api from '../../services/api';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import { formatINR } from '../../utils/format';
import { STATIC_DISH_GALLERY, getStaticDishImage } from '../../utils/menuImages';

function AdminMenuPage() {
  const [tab, setTab] = useState('items');
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('ALL');
  const [onlyFlagged, setOnlyFlagged] = useState(false);

  const [itemModal, setItemModal] = useState(null); // null or item object / {}
  const [catModal, setCatModal] = useState(null);
  const [offerModal, setOfferModal] = useState(null);
  const [uploadingImg, setUploadingImg] = useState(false);

  const fetchAll = useCallback(async () => {
    try {
      const { data } = await api.get('/menu/admin');
      setCategories(data.categories || []);
      setItems(data.items || []);
      setOffers(data.offers || []);
    } catch (_err) {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const flaggedCount = useMemo(
    () => items.filter((i) => i.needsVerification).length,
    [items]
  );

  const filteredItems = useMemo(() => {
    return items.filter((i) => {
      if (catFilter !== 'ALL' && i.category !== catFilter) return false;
      if (onlyFlagged && !i.needsVerification) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (
          !i.name.toLowerCase().includes(q) &&
          !(i.categoryName || '').toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [items, catFilter, onlyFlagged, search]);

  async function handleQuickToggle(item, field) {
    try {
      const { data } = await api.patch(`/menu/items/${item._id}`, {
        [field]: !item[field],
      });
      setItems((prev) => prev.map((x) => (x._id === item._id ? data.item : x)));
    } catch (err) {
      alert('Failed to update item');
    }
  }

  async function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file || !itemModal) return;
    setUploadingImg(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      const { data } = await api.post('/menu/upload-image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setItemModal((prev) => ({ ...prev, imageUrl: data.imageUrl }));
    } catch (err) {
      alert(err.response?.data?.message || 'Image upload failed');
    } finally {
      setUploadingImg(false);
    }
  }

  async function handleSaveItem(e) {
    e.preventDefault();
    try {
      if (itemModal._id) {
        await api.patch(`/menu/items/${itemModal._id}`, itemModal);
      } else {
        await api.post('/menu/items', itemModal);
      }
      setItemModal(null);
      fetchAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save menu item');
    }
  }

  async function handleDeleteItem(id) {
    if (!window.confirm('Delete this dish permanently?')) return;
    try {
      await api.delete(`/menu/items/${id}`);
      fetchAll();
    } catch (err) {
      alert('Could not delete item');
    }
  }

  async function handleSaveCategory(e) {
    e.preventDefault();
    try {
      if (catModal._id) {
        await api.patch(`/menu/categories/${catModal._id}`, catModal);
      } else {
        await api.post('/menu/categories', catModal);
      }
      setCatModal(null);
      fetchAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save category');
    }
  }

  async function handleDeleteCategory(id) {
    if (!window.confirm('Delete this category?')) return;
    try {
      await api.delete(`/menu/categories/${id}`);
      fetchAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Cannot delete category');
    }
  }

  async function handleSaveOffer(e) {
    e.preventDefault();
    try {
      const payload = {
        ...offerModal,
        price: offerModal.price === '' || offerModal.price === null ? null : Number(offerModal.price),
      };
      if (offerModal._id) {
        await api.patch(`/menu/offers/${offerModal._id}`, payload);
      } else {
        await api.post('/menu/offers', payload);
      }
      setOfferModal(null);
      fetchAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save offer');
    }
  }

  if (loading) {
    return <LuxuryLoader label="Loading digital menu catalog..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl text-wine">Menu &amp; Offers Manager</h1>
          <p className="text-xs text-charcoal/70 mt-1">
            Price or availability edits reflect immediately on customer ordering without altering historical bills
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() =>
              setItemModal({
                name: '',
                category: categories[0]?._id || '',
                description: '',
                price: '',
                imageUrl: '',
                isVeg: true,
                isAvailable: true,
                isPopular: false,
                isRecommended: false,
                isSpecial: false,
                needsVerification: false,
                verificationNote: '',
              })
            }
            className="px-4 py-2.5 bg-burgundy text-ivory hover:bg-wine text-xs uppercase tracking-widest font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add Dish
          </button>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex gap-2 border-b border-gold/30 pb-3">
        {[
          { key: 'items', label: `Dishes (${items.length})` },
          { key: 'categories', label: `Categories (${categories.length})` },
          { key: 'offers', label: `Special Offers & Thalis (${offers.length})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-xs uppercase tracking-wider font-semibold border ${
              tab === t.key
                ? 'bg-wine text-gold border-wine'
                : 'bg-white text-charcoal border-gold/35 hover:border-burgundy'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* DISHES TAB */}
      {tab === 'items' && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-charcoal/45 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search dishes..."
                className="w-full pl-9 pr-3 py-2 bg-white border border-gold/40 text-sm"
              />
            </div>

            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-gold/40 text-sm"
            >
              <option value="ALL">All Categories</option>
              {categories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setOnlyFlagged((v) => !v)}
              className={`px-3.5 py-2 text-xs font-semibold border inline-flex items-center gap-1.5 ${
                onlyFlagged
                  ? 'bg-amber-600 text-white border-amber-700'
                  : 'bg-amber-50 text-amber-900 border-amber-300'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Needs Verification ({flaggedCount})</span>
            </button>
          </div>

          <div className="bg-white border border-gold/35 overflow-x-auto shadow-sm">
            <table className="w-full text-sm text-left">
              <thead className="bg-cream text-wine text-xs uppercase tracking-wider">
                <tr>
                  <th className="p-3.5">Dish</th>
                  <th className="p-3.5">Category</th>
                  <th className="p-3.5">Price</th>
                  <th className="p-3.5">Status / Flags</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream">
                {filteredItems.map((item) => (
                  <tr key={item._id} className="hover:bg-ivory/50">
                    <td className="p-3.5">
                      <div className="flex items-center gap-3">
                        <img
                          src={getStaticDishImage(item)}
                          alt={item.name}
                          className="w-11 h-11 rounded-xl object-cover border border-gold/30 shrink-0"
                        />
                        <div>
                          <p className="font-semibold text-charcoal">{item.name}</p>
                          {item.needsVerification && (
                            <p className="text-[11px] text-amber-800 flex items-center gap-1 mt-0.5">
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              {item.verificationNote || 'Verify against physical menu'}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="p-3.5 text-xs text-charcoal/75">{item.categoryName}</td>
                    <td className="p-3.5 font-bold text-wine">
                      {formatINR(item.price)}
                      {item.variants?.length > 0 && (
                        <span className="block text-[10px] font-normal text-charcoal/60">
                          {item.variants.map((v) => `${v.label}: ₹${v.price}`).join(' / ')}
                        </span>
                      )}
                    </td>
                    <td className="p-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleQuickToggle(item, 'isAvailable')}
                          className={`px-2 py-0.5 text-[10px] font-bold uppercase border ${
                            item.isAvailable
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-400'
                              : 'bg-red-100 text-red-800 border-red-300'
                          }`}
                        >
                          {item.isAvailable ? 'Available' : 'Unavailable'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickToggle(item, 'isPopular')}
                          className={`px-2 py-0.5 text-[10px] font-bold uppercase border ${
                            item.isPopular
                              ? 'bg-burgundy text-ivory border-burgundy'
                              : 'bg-white text-charcoal/60 border-gold/40'
                          }`}
                        >
                          Popular
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickToggle(item, 'isRecommended')}
                          className={`px-2 py-0.5 text-[10px] font-bold uppercase border ${
                            item.isRecommended
                              ? 'bg-gold text-wine border-gold'
                              : 'bg-white text-charcoal/60 border-gold/40'
                          }`}
                        >
                          Recommended
                        </button>
                      </div>
                    </td>
                    <td className="p-3.5 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => setItemModal({ ...item })}
                        className="p-1.5 border border-gold/50 text-wine hover:bg-cream"
                        title="Edit Dish"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item._id)}
                        className="p-1.5 border border-red-200 text-red-700 hover:bg-red-50"
                        title="Delete Dish"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CATEGORIES TAB */}
      {tab === 'categories' && (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() =>
              setCatModal({
                name: '',
                description: '',
                displayOrder: categories.length + 1,
                isActive: true,
              })
            }
            className="px-4 py-2 bg-wine text-gold text-xs uppercase tracking-widest font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add Category
          </button>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {categories.map((cat) => (
              <div key={cat._id} className="bg-white border border-gold/35 p-4 flex justify-between items-start">
                <div>
                  <h3 className="font-serif text-xl text-wine font-semibold">{cat.name}</h3>
                  <p className="text-xs text-charcoal/65 mt-0.5">{cat.description}</p>
                  <p className="text-[11px] text-burgundy mt-2 font-semibold">
                    Order: {cat.displayOrder} • {cat.isActive ? 'Active' : 'Hidden'}
                  </p>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setCatModal({ ...cat })}
                    className="p-1.5 border border-gold/40 text-wine"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(cat._id)}
                    className="p-1.5 border border-red-200 text-red-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* OFFERS & THALIS TAB */}
      {tab === 'offers' && (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() =>
              setOfferModal({
                title: '',
                subtitle: '',
                badgeText: 'Special Offer',
                price: '',
                description: '',
                offerType: 'THALI',
                isOrderableItem: true,
                isActive: true,
                displayOrder: offers.length + 1,
              })
            }
            className="px-4 py-2 bg-wine text-gold text-xs uppercase tracking-widest font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add Special Offer / Thali
          </button>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {offers.map((offer) => (
              <div key={offer._id} className="bg-white border border-gold/40 p-5 flex justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] uppercase px-2 py-0.5 bg-burgundy text-ivory font-semibold">
                      {offer.badgeText}
                    </span>
                    <span className="text-xs text-charcoal/60">
                      {offer.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <h3 className="font-serif text-2xl text-wine font-semibold">{offer.title}</h3>
                  {offer.price != null && (
                    <p className="font-bold text-burgundy text-lg mt-0.5">{formatINR(offer.price)}</p>
                  )}
                  <p className="text-xs text-charcoal/70 mt-1">{offer.description}</p>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => setOfferModal({ ...offer, price: offer.price ?? '' })}
                    className="p-2 border border-gold/50 text-wine hover:bg-cream"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Edit/Add Item Modal */}
      {itemModal && (
        <div className="fixed inset-0 z-50 bg-charcoal/60 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveItem}
            className="bg-white border-2 border-gold max-w-lg w-full p-6 space-y-4 shadow-2xl my-8"
          >
            <div className="flex justify-between items-center border-b border-gold/25 pb-2">
              <h3 className="font-serif text-2xl text-wine">
                {itemModal._id ? 'Edit Dish' : 'Add New Dish'}
              </h3>
              <button type="button" onClick={() => setItemModal(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs uppercase font-semibold text-charcoal/70 mb-1">
                  Dish Name *
                </label>
                <input
                  type="text"
                  required
                  value={itemModal.name}
                  onChange={(e) => setItemModal({ ...itemModal, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gold/50 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs uppercase font-semibold text-charcoal/70 mb-1">
                  Category *
                </label>
                <select
                  required
                  value={itemModal.category}
                  onChange={(e) => setItemModal({ ...itemModal, category: e.target.value })}
                  className="w-full px-3 py-2 border border-gold/50 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs uppercase font-semibold text-charcoal/70 mb-1">
                  Base Price (₹) *
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={itemModal.price}
                  onChange={(e) => setItemModal({ ...itemModal, price: e.target.value })}
                  className="w-full px-3 py-2 border border-gold/50 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs uppercase font-semibold text-charcoal/70 mb-1">
                Description
              </label>
              <textarea
                rows={2}
                value={itemModal.description || ''}
                onChange={(e) => setItemModal({ ...itemModal, description: e.target.value })}
                className="w-full px-3 py-2 border border-gold/50 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs uppercase font-semibold text-charcoal/70 mb-1.5">
                Dish Photo (Upload to static folder, pick built-in, or paste URL)
              </label>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 mb-2.5">
                {STATIC_DISH_GALLERY.map((pic) => {
                  const selected = itemModal.imageUrl === pic.path;
                  return (
                    <button
                      key={pic.path}
                      type="button"
                      onClick={() => setItemModal({ ...itemModal, imageUrl: pic.path })}
                      className={`rounded-xl overflow-hidden border-2 transition-all text-left ${
                        selected ? 'border-burgundy ring-2 ring-gold' : 'border-cream hover:border-gold'
                      }`}
                      title={pic.label}
                    >
                      <img src={pic.path} alt={pic.label} className="w-full h-11 object-cover" />
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2 items-center">
                <input
                  type="text"
                  value={itemModal.imageUrl || ''}
                  onChange={(e) => setItemModal({ ...itemModal, imageUrl: e.target.value })}
                  placeholder="Auto by category or upload / paste URL"
                  className="flex-1 px-3 py-2 rounded-xl border border-gold/50 text-xs"
                />
                <label className="px-4 py-2 rounded-full bg-wine text-gold hover:bg-burgundy text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5 shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingImg ? 'Uploading...' : 'Upload Photo'}</span>
                  <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                </label>
              </div>
              {itemModal.imageUrl && (
                <div className="mt-2 flex items-center gap-2.5">
                  <img
                    src={getStaticDishImage(itemModal)}
                    alt="Preview"
                    className="w-12 h-12 rounded-xl object-cover border border-gold/40"
                  />
                  <span className="text-[11px] text-charcoal/70 truncate flex-1">{itemModal.imageUrl}</span>
                  <button
                    type="button"
                    onClick={() => setItemModal({ ...itemModal, imageUrl: '' })}
                    className="text-[11px] text-red-700 font-bold hover:underline"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-4 text-xs">
              {[
                ['isAvailable', 'Available'],
                ['isPopular', 'Popular'],
                ['isRecommended', 'Recommended'],
                ['isSpecial', 'KaranDeep Special'],
                ['needsVerification', 'Needs Verification'],
              ].map(([key, label]) => (
                <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(itemModal[key])}
                    onChange={(e) => setItemModal({ ...itemModal, [key]: e.target.checked })}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            {itemModal.needsVerification && (
              <div className="bg-amber-50 border border-amber-300 p-3 text-xs space-y-1.5">
                <p className="font-semibold text-amber-900">
                  Verification Note: {itemModal.verificationNote || 'Flagged for verification'}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setItemModal({
                      ...itemModal,
                      needsVerification: false,
                      verificationNote: '',
                    })
                  }
                  className="inline-flex items-center gap-1 text-emerald-800 font-bold underline"
                >
                  <Check className="w-3.5 h-3.5" /> Mark Verified
                </button>
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setItemModal(null)}
                className="flex-1 py-2.5 border border-charcoal/30 text-xs uppercase font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 bg-burgundy text-ivory text-xs uppercase font-semibold"
              >
                Save Dish
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Category Modal */}
      {catModal && (
        <div className="fixed inset-0 z-50 bg-charcoal/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveCategory}
            className="bg-white border-2 border-gold max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-serif text-2xl text-wine">
              {catModal._id ? 'Edit Category' : 'Add Category'}
            </h3>
            <input
              type="text"
              required
              placeholder="Category Name"
              value={catModal.name}
              onChange={(e) => setCatModal({ ...catModal, name: e.target.value })}
              className="w-full px-3 py-2 border border-gold/50 text-sm"
            />
            <input
              type="text"
              placeholder="Description"
              value={catModal.description || ''}
              onChange={(e) => setCatModal({ ...catModal, description: e.target.value })}
              className="w-full px-3 py-2 border border-gold/50 text-sm"
            />
            <input
              type="number"
              placeholder="Display Order"
              value={catModal.displayOrder}
              onChange={(e) => setCatModal({ ...catModal, displayOrder: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-gold/50 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCatModal(null)}
                className="flex-1 py-2 border border-charcoal/30 text-xs uppercase font-semibold"
              >
                Cancel
              </button>
              <button type="submit" className="flex-1 py-2 bg-burgundy text-ivory text-xs uppercase font-semibold">
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Offer Modal */}
      {offerModal && (
        <div className="fixed inset-0 z-50 bg-charcoal/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveOffer}
            className="bg-white border-2 border-gold max-w-md w-full p-6 space-y-3 shadow-2xl"
          >
            <h3 className="font-serif text-2xl text-wine">
              {offerModal._id ? 'Edit Offer / Thali' : 'Add Offer / Thali'}
            </h3>
            <input
              type="text"
              required
              placeholder="Title (e.g., Special Thali)"
              value={offerModal.title}
              onChange={(e) => setOfferModal({ ...offerModal, title: e.target.value })}
              className="w-full px-3 py-2 border border-gold/50 text-sm"
            />
            <input
              type="text"
              placeholder="Badge Text (e.g., Thali Offer)"
              value={offerModal.badgeText || ''}
              onChange={(e) => setOfferModal({ ...offerModal, badgeText: e.target.value })}
              className="w-full px-3 py-2 border border-gold/50 text-sm"
            />
            <input
              type="number"
              placeholder="Price in ₹ (leave blank for non-item offer)"
              value={offerModal.price}
              onChange={(e) => setOfferModal({ ...offerModal, price: e.target.value })}
              className="w-full px-3 py-2 border border-gold/50 text-sm"
            />
            <textarea
              rows={3}
              placeholder="Description"
              value={offerModal.description || ''}
              onChange={(e) => setOfferModal({ ...offerModal, description: e.target.value })}
              className="w-full px-3 py-2 border border-gold/50 text-sm"
            />
            <label className="inline-flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={Boolean(offerModal.isActive)}
                onChange={(e) => setOfferModal({ ...offerModal, isActive: e.target.checked })}
              />
              <span>Active on Website</span>
            </label>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setOfferModal(null)}
                className="flex-1 py-2 border border-charcoal/30 text-xs uppercase font-semibold"
              >
                Cancel
              </button>
              <button type="submit" className="flex-1 py-2 bg-burgundy text-ivory text-xs uppercase font-semibold">
                Save Offer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default AdminMenuPage;
