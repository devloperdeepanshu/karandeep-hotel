import React, { useState, useEffect, useCallback } from 'react';
import { Save, CheckCircle2, AlertCircle, UserPlus, Trash2, Power } from 'lucide-react';
import api from '../../services/api';
import { useSettings } from '../../context/SettingsContext';
import { useAdminAuth } from '../../context/AdminAuthContext';
import LuxuryLoader from '../../components/common/LuxuryLoader';

function AdminSettingsPage() {
  const { refreshSettings } = useSettings();
  const { admin } = useAdminAuth();
  const [form, setForm] = useState(null);
  const [integrations, setIntegrations] = useState({ razorpayConfigured: false, smsConfigured: false });
  const [staffList, setStaffList] = useState([]);
  const [newStaff, setNewStaff] = useState({ name: '', email: '', password: '', role: 'STAFF' });
  const [staffMsg, setStaffMsg] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  const loadStaff = useCallback(async () => {
    try {
      const { data } = await api.get('/auth/staff');
      setStaffList(data.accounts || []);
    } catch (_e) {}
  }, []);

  useEffect(() => {
    Promise.all([
      api.get('/settings').then(({ data }) => {
        setForm({
          ...data.settings,
          phonesText: (data.settings.phones || []).join(', '),
        });
        setIntegrations(data.integrations || {});
      }),
      loadStaff(),
    ]).finally(() => setLoading(false));
  }, [loadStaff]);

  async function handleAddStaff(e) {
    e.preventDefault();
    setStaffMsg('');
    try {
      await api.post('/auth/staff', newStaff);
      setNewStaff({ name: '', email: '', password: '', role: 'STAFF' });
      setStaffMsg('Staff account created successfully.');
      loadStaff();
    } catch (err) {
      setStaffMsg(err.response?.data?.message || 'Failed to add staff');
    }
  }

  async function handleToggleStaff(acc) {
    try {
      await api.patch(`/auth/staff/${acc._id}`, { isActive: !acc.isActive });
      loadStaff();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update staff');
    }
  }

  async function handleDeleteStaff(acc) {
    if (!window.confirm(`Delete ${acc.email}?`)) return;
    try {
      await api.delete(`/auth/staff/${acc._id}`);
      loadStaff();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete staff');
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      const payload = {
        ...form,
        phones: form.phonesText
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean),
        minDeliveryOrder: Number(form.minDeliveryOrder || 0),
        freeDeliveryThreshold: Number(form.freeDeliveryThreshold || 0),
        deliveryCharge: Number(form.deliveryCharge || 0),
        gstPercentage: Number(form.gstPercentage || 0),
      };
      delete payload.phonesText;
      await api.put('/settings', payload);
      await refreshSettings();
      setSavedMsg('Restaurant settings updated and synced across all devices.');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  }

  if (loading || !form) {
    return <LuxuryLoader label="Loading KaranDeep settings..." />;
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl text-wine">Restaurant Settings</h1>
          <p className="text-xs text-charcoal/70 mt-1">
            Configure GST, home delivery threshold, branding, invoice details, and payment channels
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 bg-burgundy text-ivory hover:bg-wine text-xs uppercase tracking-widest font-semibold inline-flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Settings'}</span>
        </button>
      </div>

      {savedMsg && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 px-4 py-3 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      {/* Brand & Contact */}
      <div className="bg-white border border-gold/35 p-6 space-y-4">
        <h2 className="font-serif text-2xl text-wine border-b border-gold/25 pb-2">
          Brand Identity &amp; Contact
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs uppercase font-semibold text-charcoal/70 mb-1">
              Restaurant Name
            </label>
            <input
              type="text"
              value={form.restaurantName || ''}
              onChange={(e) => setForm({ ...form, restaurantName: e.target.value })}
              className="w-full px-3 py-2 border border-gold/45 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs uppercase font-semibold text-charcoal/70 mb-1">
              Tagline
            </label>
            <input
              type="text"
              value={form.tagline || ''}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full px-3 py-2 border border-gold/45 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs uppercase font-semibold text-charcoal/70 mb-1">
              Address
            </label>
            <input
              type="text"
              value={form.address || ''}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 border border-gold/45 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs uppercase font-semibold text-charcoal/70 mb-1">
              Phone Numbers (comma-separated)
            </label>
            <input
              type="text"
              value={form.phonesText || ''}
              onChange={(e) => setForm({ ...form, phonesText: e.target.value })}
              className="w-full px-3 py-2 border border-gold/45 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs uppercase font-semibold text-charcoal/70 mb-1">
              Opening Hours
            </label>
            <input
              type="text"
              value={form.openingHours || ''}
              onChange={(e) => setForm({ ...form, openingHours: e.target.value })}
              className="w-full px-3 py-2 border border-gold/45 text-sm"
            />
          </div>
        </div>
      </div>

      {/* Delivery & GST Billing */}
      <div className="bg-white border border-gold/35 p-6 space-y-4">
        <h2 className="font-serif text-2xl text-wine border-b border-gold/25 pb-2">
          Delivery &amp; GST Configuration
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs uppercase font-semibold text-charcoal/70 mb-1">
              Free Delivery Threshold (₹)
            </label>
            <input
              type="number"
              min="0"
              value={form.freeDeliveryThreshold}
              onChange={(e) => setForm({ ...form, freeDeliveryThreshold: e.target.value })}
              className="w-full px-3 py-2 border border-gold/45 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs uppercase font-semibold text-charcoal/70 mb-1">
              Delivery Charge (₹)
            </label>
            <input
              type="number"
              min="0"
              value={form.deliveryCharge}
              onChange={(e) => setForm({ ...form, deliveryCharge: e.target.value })}
              className="w-full px-3 py-2 border border-gold/45 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs uppercase font-semibold text-charcoal/70 mb-1">
              Min Delivery Order (₹)
            </label>
            <input
              type="number"
              min="0"
              value={form.minDeliveryOrder}
              onChange={(e) => setForm({ ...form, minDeliveryOrder: e.target.value })}
              className="w-full px-3 py-2 border border-gold/45 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 items-end">
          <label className="inline-flex items-center gap-2 text-sm font-medium pb-2">
            <input
              type="checkbox"
              checked={Boolean(form.gstEnabled)}
              onChange={(e) => setForm({ ...form, gstEnabled: e.target.checked })}
            />
            <span>Enable GST on Bills</span>
          </label>
          <div>
            <label className="block text-xs uppercase font-semibold text-charcoal/70 mb-1">
              GST Percentage (%)
            </label>
            <input
              type="number"
              min="0"
              max="28"
              step="0.5"
              value={form.gstPercentage}
              onChange={(e) => setForm({ ...form, gstPercentage: e.target.value })}
              className="w-full px-3 py-2 border border-gold/45 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs uppercase font-semibold text-charcoal/70 mb-1">
              GSTIN Number (Optional)
            </label>
            <input
              type="text"
              value={form.gstNumber || ''}
              onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
              className="w-full px-3 py-2 border border-gold/45 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs uppercase font-semibold text-charcoal/70 mb-1">
            Invoice Footer Note
          </label>
          <input
            type="text"
            value={form.invoiceFooterNote || ''}
            onChange={(e) => setForm({ ...form, invoiceFooterNote: e.target.value })}
            className="w-full px-3 py-2 border border-gold/45 text-sm"
          />
        </div>
      </div>

      {/* Payment & Integrations */}
      <div className="bg-white border border-gold/35 p-6 space-y-4">
        <h2 className="font-serif text-2xl text-wine border-b border-gold/25 pb-2">
          Payment &amp; External Integrations
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs uppercase font-semibold text-charcoal/70 mb-1">
              Restaurant UPI ID (for display/counter QR)
            </label>
            <input
              type="text"
              value={form.upiId || ''}
              onChange={(e) => setForm({ ...form, upiId: e.target.value })}
              placeholder="karandeep@upi"
              className="w-full px-3 py-2 border border-gold/45 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs uppercase font-semibold text-charcoal/70 mb-1">
              WhatsApp Link
            </label>
            <input
              type="text"
              value={form.socialLinks?.whatsapp || ''}
              onChange={(e) =>
                setForm({
                  ...form,
                  socialLinks: { ...(form.socialLinks || {}), whatsapp: e.target.value },
                })
              }
              className="w-full px-3 py-2 border border-gold/45 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-5 pt-2">
          <label className="inline-flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={form.whatsappAutoOrderEnabled !== false}
              onChange={(e) => setForm({ ...form, whatsappAutoOrderEnabled: e.target.checked })}
            />
            <span>Auto-send WhatsApp Order ID confirmation when customer places order</span>
          </label>
          <label className="inline-flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={form.whatsappAutoBillEnabled !== false}
              onChange={(e) => setForm({ ...form, whatsappAutoBillEnabled: e.target.checked })}
            />
            <span>Auto-send WhatsApp Final Bill after payment / table billing</span>
          </label>
        </div>

        <div className="bg-cream p-4 border border-gold/30 text-xs space-y-1.5">
          <p className="font-semibold text-wine flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-burgundy" /> External Credential Status
          </p>
          <p>
            Razorpay Online Payment Gateway:{' '}
            <strong>
              {integrations.razorpayConfigured
                ? 'Configured'
                : 'Not configured (set RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET in backend .env)'}
            </strong>
          </p>
          <p>
            SMS Provider:{' '}
            <strong>
              {integrations.smsConfigured
                ? 'Configured'
                : 'Not configured (set SMS_PROVIDER_API_KEY in backend .env)'}
            </strong>
          </p>
        </div>
      </div>

      {/* Staff Accounts (Owner Only) */}
      <div className="bg-white rounded-3xl border border-gold/35 p-6 space-y-4">
        <h2 className="font-serif text-2xl text-wine font-bold border-b border-cream pb-2">
          Staff &amp; Team Accounts (Orders-Only Access for Staff)
        </h2>
        <p className="text-xs text-charcoal/70">
          Users with the <strong>STAFF</strong> role can ONLY see and manage the <strong>New &amp; Live Orders</strong> queue — analytics, pricing, QR setup, and settings stay hidden.
        </p>

        {admin?.role === 'OWNER' && (
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end bg-ivory p-4 rounded-2xl border border-gold/25">
            <input
              type="text"
              placeholder="Staff Name"
              value={newStaff.name}
              onChange={(e) => setNewStaff({ ...newStaff, name: e.target.value })}
              className="px-3 py-2 rounded-xl border border-gold/45 text-sm bg-white"
            />
            <input
              type="email"
              placeholder="Email"
              value={newStaff.email}
              onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })}
              className="px-3 py-2 rounded-xl border border-gold/45 text-sm bg-white"
            />
            <input
              type="password"
              placeholder="Password (min 6)"
              value={newStaff.password}
              onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })}
              className="px-3 py-2 rounded-xl border border-gold/45 text-sm bg-white"
            />
            <select
              value={newStaff.role}
              onChange={(e) => setNewStaff({ ...newStaff, role: e.target.value })}
              className="px-3 py-2 rounded-xl border border-gold/45 text-sm bg-white"
            >
              <option value="STAFF">STAFF (Orders Only)</option>
              <option value="MANAGER">MANAGER (Full Access)</option>
            </select>
            <button
              type="button"
              onClick={handleAddStaff}
              className="px-4 py-2 rounded-full bg-burgundy text-ivory hover:bg-wine text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5" /> Add Staff
            </button>
          </div>
        )}

        {staffMsg && <p className="text-xs font-bold text-burgundy">{staffMsg}</p>}

        <div className="divide-y divide-cream">
          {staffList.map((acc) => (
            <div key={acc._id} className="py-3 flex items-center justify-between gap-3 text-sm">
              <div>
                <p className="font-bold text-charcoal">
                  {acc.name}{' '}
                  <span className="ml-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-cream text-wine">
                    {acc.role}
                  </span>
                  {!acc.isActive && (
                    <span className="ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800">
                      Inactive
                    </span>
                  )}
                </p>
                <p className="text-xs text-charcoal/65">{acc.email}</p>
              </div>

              {admin?.role === 'OWNER' && acc.role !== 'OWNER' && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleStaff(acc)}
                    className="p-1.5 rounded-full border border-gold/50 text-wine hover:bg-cream"
                    title={acc.isActive ? 'Deactivate' : 'Activate'}
                  >
                    <Power className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteStaff(acc)}
                    className="p-1.5 rounded-full border border-red-200 text-red-700 hover:bg-red-50"
                    title="Delete Staff"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </form>
  );
}

export default AdminSettingsPage;
