import React, { useState, useEffect, useCallback } from 'react';
import {
  QrCode,
  Plus,
  Download,
  RefreshCw,
  Power,
  Eye,
  Trash2,
  Edit3,
  History,
  CheckCircle2,
  X,
  FileDown,
  ExternalLink,
  Users,
} from 'lucide-react';
import api from '../../services/api';
import { getSocket } from '../../services/socket';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import { formatINR, formatDateTime, padTableNumber } from '../../utils/format';
import { useSettings } from '../../context/SettingsContext';
import { preparePrinter, printPaymentBill } from '../../utils/bluetoothPrinter';

const TABLE_STATUS_STYLES = {
  Available: 'bg-emerald-50 text-emerald-900 border-emerald-300',
  Occupied: 'bg-blue-50 text-blue-900 border-blue-300',
  'Order Pending': 'bg-amber-50 text-amber-950 border-amber-300',
  'Order Preparing': 'bg-orange-50 text-orange-950 border-orange-300',
  'Bill Requested': 'bg-burgundy text-ivory border-burgundy',
};

const TABLE_STATUS_DOT = {
  Available: 'bg-emerald-600',
  Occupied: 'bg-blue-600',
  'Order Pending': 'bg-amber-600',
  'Order Preparing': 'bg-orange-600',
  'Bill Requested': 'bg-gold',
};

function AdminTablesPage() {
  const { settings } = useSettings();
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editTable, setEditTable] = useState(null);
  const [formState, setFormState] = useState({ tableNumber: '', displayName: '', seatingCapacity: 4 });
  const [qrPreviewTable, setQrPreviewTable] = useState(null);
  const [qrPreviewBlobUrl, setQrPreviewBlobUrl] = useState('');
  const [historyData, setHistoryData] = useState(null);
  const [closeSessionModal, setCloseSessionModal] = useState(null);
  const [closePayMethod, setClosePayMethod] = useState('CASH');
  const [closePayRef, setClosePayRef] = useState('');
  const [downloadingAllPdf, setDownloadingAllPdf] = useState(false);

  const fetchTables = useCallback(async () => {
    try {
      const { data } = await api.get('/tables');
      setTables(data.tables || []);
    } catch (_err) {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTables();
    const socket = getSocket();
    socket.emit('join:admin');
    socket.on('table:updated', fetchTables);
    socket.on('order:new', fetchTables);
    socket.on('order:updated', fetchTables);
    return () => {
      socket.off('table:updated', fetchTables);
      socket.off('order:new', fetchTables);
      socket.off('order:updated', fetchTables);
    };
  }, [fetchTables]);

  async function openQrPreview(table) {
    if (qrPreviewBlobUrl) {
      window.URL.revokeObjectURL(qrPreviewBlobUrl);
      setQrPreviewBlobUrl('');
    }
    setQrPreviewTable(table);
    try {
      const response = await api.get(`/tables/${table._id}/qr-image`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'image/png' }));
      setQrPreviewBlobUrl(url);
    } catch (_e) {}
  }

  async function downloadBlob(url, filename) {
    const response = await api.get(url, { responseType: 'blob' });
    const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = blobUrl;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(blobUrl);
  }

  async function handleDownloadAllQrPdf() {
    setDownloadingAllPdf(true);
    try {
      await downloadBlob('/tables/qr-pdf/all', 'KaranDeep-Table-QR-Codes.pdf');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to download QR PDF');
    } finally {
      setDownloadingAllPdf(false);
    }
  }

  async function handleSaveTable(e) {
    e.preventDefault();
    try {
      if (editTable) {
        await api.patch(`/tables/${editTable._id}`, {
          tableNumber: Number(formState.tableNumber),
          displayName: formState.displayName,
          seatingCapacity: Number(formState.seatingCapacity),
        });
      } else {
        await api.post('/tables', {
          tableNumber: Number(formState.tableNumber),
          displayName: formState.displayName,
          seatingCapacity: Number(formState.seatingCapacity),
        });
      }
      setShowAddModal(false);
      setEditTable(null);
      setFormState({ tableNumber: '', displayName: '', seatingCapacity: 4 });
      fetchTables();
    } catch (err) {
      alert(err.response?.data?.message || 'Could not save table');
    }
  }

  async function handleToggleActive(table) {
    try {
      await api.patch(`/tables/${table._id}`, { isActive: !table.isActive });
      fetchTables();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update status');
    }
  }

  async function handleRegenerateQr(table) {
    if (!window.confirm(`Regenerate QR for Table ${padTableNumber(table.tableNumber)}? Old printed QR stickers for this table will stop working.`)) {
      return;
    }
    try {
      const { data } = await api.post(`/tables/${table._id}/regenerate-qr`);
      setTables((prev) => prev.map((t) => (t._id === table._id ? data.table : t)));
      if (qrPreviewTable?._id === table._id) {
        await openQrPreview(data.table);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Could not regenerate QR');
    }
  }

  async function handleDeleteTable(table) {
    if (!window.confirm(`Delete Table ${padTableNumber(table.tableNumber)}?`)) return;
    try {
      await api.delete(`/tables/${table._id}`);
      fetchTables();
    } catch (err) {
      alert(err.response?.data?.message || 'Could not delete table');
    }
  }

  async function handleViewHistory(table) {
    try {
      const { data } = await api.get(`/tables/${table._id}/history`);
      setHistoryData(data);
    } catch (err) {
      alert('Failed to load table history');
    }
  }

  async function handleCloseSession(e) {
    e.preventDefault();
    if (!closeSessionModal?.currentSession) return;
    // Bluetooth device picker needs a user gesture, so connect the printer first.
    const printer = await preparePrinter();
    try {
      const { data } = await api.post(`/sessions/${closeSessionModal.currentSession._id}/close`, {
        paymentMethod: closePayMethod,
        transactionRef: closePayRef,
        markPaid: true,
      });
      setCloseSessionModal(null);
      setClosePayRef('');
      fetchTables();
      if (printer.ready) {
        const result = await printPaymentBill(data.orders, settings, {
          sessionCode: data.session?.sessionCode,
          paymentMethod: closePayMethod,
          paymentRef: closePayRef,
        });
        if (!result.printed) {
          alert(`Payment saved, but the bill could not be printed: ${result.error}`);
        }
      } else if (printer.reason && !['cancelled', 'unsupported'].includes(printer.reason)) {
        alert(`Payment saved. Bluetooth printer unavailable: ${printer.reason}`);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Could not close dining session');
    }
  }

  if (loading) {
    return <LuxuryLoader label="Loading tables and QR tokens..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl text-wine">Table &amp; QR Management</h1>
          <p className="text-xs text-charcoal/70 mt-1">
            Each table holds a permanent HMAC-signed QR code &amp; isolated dining session
          </p>
        </div>

          <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={downloadingAllPdf}
            onClick={handleDownloadAllQrPdf}
            className="px-4 py-2.5 rounded-full border border-burgundy text-burgundy hover:bg-burgundy/5 text-xs font-extrabold inline-flex items-center gap-2"
          >
            <FileDown className="w-4 h-4" />
            <span>{downloadingAllPdf ? 'Generating PDF...' : 'Download All Table QRs (PDF)'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditTable(null);
              const nextNum = tables.length > 0 ? Math.max(...tables.map((t) => t.tableNumber)) + 1 : 1;
              setFormState({
                tableNumber: String(nextNum),
                displayName: `Table ${padTableNumber(nextNum)}`,
                seatingCapacity: 4,
              });
              setShowAddModal(true);
            }}
            className="px-5 py-2.5 rounded-full bg-burgundy text-ivory hover:bg-wine text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add Table
          </button>
        </div>
      </div>

      {/* Tables Visual Grid — Luxury Architectural Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {tables.map((table) => {
          const sess = table.currentSession;
          const activeOrders = sess?.orders || [];
          const paddedNum = padTableNumber(table.tableNumber);
          return (
            <div
              key={table._id}
              className={`bg-white rounded-3xl border-2 overflow-hidden shadow-sm flex flex-col justify-between transition-colors ${
                !table.isActive
                  ? 'border-charcoal/20 opacity-65'
                  : sess
                  ? 'border-burgundy shadow-card'
                  : 'border-gold/45 hover:border-gold'
              }`}
            >
              <div>
                {/* Top Wine + Gold Crest Strip */}
                <div className="bg-wine text-ivory px-5 py-4 flex items-center justify-between gap-3 border-b-2 border-gold/50">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="w-12 h-14 shrink-0 flex items-end justify-center pb-2 border border-gold/80 bg-burgundy/75 shadow-sm"
                      style={{ borderRadius: '9999px 9999px 8px 8px' }}
                    >
                      <span className="font-serif text-xl font-bold text-gold leading-none">
                        {paddedNum}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="font-serif text-xl font-bold text-ivory truncate">
                          {table.displayName || `Table ${paddedNum}`}
                        </h2>
                        {!table.isActive && (
                          <span className="text-[10px] rounded-full bg-white/15 text-ivory/80 px-2 py-0.5 font-bold">
                            Paused
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gold/90 flex items-center gap-2 mt-0.5 font-semibold">
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3 h-3" /> {table.seatingCapacity} Seats
                        </span>
                        <span>•</span>
                        <span>QR v{table.qrVersion || 1}</span>
                      </p>
                    </div>
                  </div>

                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-extrabold border inline-flex items-center gap-1.5 shrink-0 ${
                      TABLE_STATUS_STYLES[table.status] || 'bg-cream text-charcoal border-gold/40'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        TABLE_STATUS_DOT[table.status] || 'bg-charcoal'
                      }`}
                    />
                    {table.status}
                  </span>
                </div>

                {/* Current Session Overview */}
                <div className="p-5">
                  {sess ? (
                    <div className="rounded-2xl bg-ivory border border-gold/40 p-4 space-y-2.5">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-extrabold text-burgundy">
                          {sess.sessionCode}
                        </span>
                        <span className="font-extrabold text-wine text-base">
                          {formatINR(sess.totalAmount)}
                        </span>
                      </div>
                      <p className="text-xs text-charcoal/75 font-semibold">
                        {activeOrders.length} active {activeOrders.length === 1 ? 'order' : 'orders'} •{' '}
                        Payment: <strong className="text-wine">{sess.paymentStatus}</strong>
                      </p>
                      <div className="space-y-1.5 max-h-24 overflow-y-auto pt-0.5">
                        {activeOrders.map((ord) => (
                          <div
                            key={ord._id}
                            className="flex justify-between items-center text-[11px] bg-white rounded-xl px-3 py-1.5 border border-cream"
                          >
                            <span className="font-bold text-charcoal">{ord.orderNumber}</span>
                            <span className="text-burgundy font-extrabold">
                              {ord.status} • {formatINR(ord.grandTotal)}
                            </span>
                          </div>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setCloseSessionModal(table);
                          setClosePayMethod('CASH');
                        }}
                        className="mt-1 w-full py-2.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Settle &amp; Clear Table
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-ivory/75 border border-gold/25 p-5 text-center space-y-1.5">
                      <QrCode className="w-7 h-7 text-gold mx-auto" />
                      <p className="text-xs font-bold text-wine">Ready for Next Guests</p>
                      <p className="text-[11px] text-charcoal/65 leading-relaxed">
                        Permanent Table {paddedNum} QR active. Scanning starts a clean session automatically.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Action Controls */}
              <div className="px-5 pb-4 pt-3 border-t border-cream flex flex-wrap items-center justify-between gap-2 bg-ivory/35">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => openQrPreview(table)}
                    className="px-3.5 py-1.5 rounded-full bg-wine text-gold text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-burgundy transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" /> Preview QR
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadBlob(
                        `/tables/${table._id}/qr-image`,
                        `KaranDeep-Table-${paddedNum}-QR.png`
                      )
                    }
                    className="px-3 py-1.5 rounded-full border border-gold/60 bg-white text-wine text-xs font-bold inline-flex items-center gap-1 hover:bg-cream"
                  >
                    <Download className="w-3.5 h-3.5" /> PNG
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRegenerateQr(table)}
                    className="p-2 rounded-full border border-gold/45 bg-white text-charcoal/75 hover:text-burgundy hover:bg-cream"
                    title="Regenerate QR Token"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleViewHistory(table)}
                    className="p-2 rounded-full border border-gold/40 bg-white text-wine hover:bg-cream"
                    title="Table Order History"
                  >
                    <History className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditTable(table);
                      setFormState({
                        tableNumber: String(table.tableNumber),
                        displayName: table.displayName,
                        seatingCapacity: table.seatingCapacity,
                      });
                      setShowAddModal(true);
                    }}
                    className="p-2 rounded-full border border-gold/40 bg-white text-wine hover:bg-cream"
                    title="Edit Table"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(table)}
                    className={`p-2 rounded-full border bg-white ${
                      table.isActive
                        ? 'border-emerald-400 text-emerald-700 hover:bg-emerald-50'
                        : 'border-charcoal/30 text-charcoal/50 hover:bg-cream'
                    }`}
                    title={table.isActive ? 'Deactivate Table' : 'Activate Table'}
                  >
                    <Power className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteTable(table)}
                    className="p-2 rounded-full border border-red-200 bg-white text-red-700 hover:bg-red-50"
                    title="Delete Table"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Table Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-charcoal/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveTable}
            className="bg-white rounded-3xl border-2 border-gold max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-serif text-2xl font-bold text-wine">
              {editTable ? `Edit Table ${padTableNumber(editTable.tableNumber)}` : 'Add Dining Table'}
            </h3>
            <div>
              <label className="block text-xs font-bold text-charcoal/70 mb-1">
                Table Number *
              </label>
              <input
                type="number"
                min="1"
                required
                value={formState.tableNumber}
                onChange={(e) => setFormState({ ...formState, tableNumber: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gold/50 text-sm focus:outline-none focus:border-burgundy"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-charcoal/70 mb-1">
                Display Name
              </label>
              <input
                type="text"
                required
                value={formState.displayName}
                onChange={(e) => setFormState({ ...formState, displayName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gold/50 text-sm focus:outline-none focus:border-burgundy"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-charcoal/70 mb-1">
                Seating Capacity
              </label>
              <input
                type="number"
                min="1"
                required
                value={formState.seatingCapacity}
                onChange={(e) => setFormState({ ...formState, seatingCapacity: e.target.value })}
                className="w-full px-3 py-2 border border-gold/50 text-sm"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="flex-1 py-2 border border-charcoal/30 text-xs uppercase font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2 bg-burgundy text-ivory text-xs uppercase font-semibold"
              >
                Save Table
              </button>
            </div>
          </form>
        </div>
      )}

      {/* QR Preview Modal — Luxury Tent Card Preview */}
      {qrPreviewTable && (
        <div className="fixed inset-0 z-50 bg-charcoal/70 flex items-center justify-center p-4">
          <div className="bg-ivory rounded-3xl border-2 border-gold max-w-sm w-full overflow-hidden text-center shadow-2xl">
            <div className="bg-wine text-ivory px-6 py-4 flex justify-between items-center border-b-2 border-gold/60">
              <div className="flex items-center gap-2 font-serif text-xl font-bold text-gold">
                <QrCode className="w-5 h-5" />
                <span>{qrPreviewTable.displayName}</span>
              </div>
              <button
                type="button"
                onClick={() => setQrPreviewTable(null)}
                className="text-ivory/75 hover:text-gold"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="bg-white p-4 rounded-2xl border-2 border-gold/60 inline-block shadow-sm">
                {qrPreviewBlobUrl ? (
                  <img
                    src={qrPreviewBlobUrl}
                    alt={`QR for ${qrPreviewTable.displayName}`}
                    className="w-56 h-56 mx-auto"
                  />
                ) : (
                  <div className="w-56 h-56 flex items-center justify-center text-xs text-charcoal/60">
                    Generating QR...
                  </div>
                )}
              </div>

              <p className="text-[11px] text-charcoal/70 break-all bg-cream rounded-xl p-2.5 border border-gold/25">
                {qrPreviewTable.dineInUrl}
              </p>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadBlob(
                      `/tables/${qrPreviewTable._id}/qr-image`,
                      `KaranDeep-Table-${padTableNumber(qrPreviewTable.tableNumber)}-QR.png`
                    )
                  }
                  className="flex-1 py-2.5 rounded-full bg-burgundy text-ivory hover:bg-wine text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Download PNG
                </button>
                <a
                  href={`/dine-in?tableToken=${encodeURIComponent(qrPreviewTable.qrToken)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2.5 rounded-full border border-burgundy text-burgundy text-xs font-bold inline-flex items-center gap-1 hover:bg-burgundy/5"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open Link
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Close Dining Session Modal */}
      {closeSessionModal && (
        <div className="fixed inset-0 z-50 bg-charcoal/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleCloseSession}
            className="bg-white rounded-3xl border-2 border-gold max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-serif text-2xl text-wine">
              Close {closeSessionModal.displayName} Session
            </h3>
            <p className="text-sm text-charcoal/80">
              Total Session Bill:{' '}
              <strong className="text-wine">
                {formatINR(closeSessionModal.currentSession?.totalAmount)}
              </strong>
            </p>
            <div>
              <label className="block text-xs uppercase font-semibold text-charcoal/70 mb-1">
                Settlement Payment Method
              </label>
              <select
                value={closePayMethod}
                onChange={(e) => setClosePayMethod(e.target.value)}
                className="w-full px-3 py-2 border border-gold/50 text-sm"
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="ONLINE">Verified Online</option>
              </select>
            </div>
            <div>
              <label className="block text-xs uppercase font-semibold text-charcoal/70 mb-1">
                Payment Ref (Optional)
              </label>
              <input
                type="text"
                value={closePayRef}
                onChange={(e) => setClosePayRef(e.target.value)}
                placeholder="UPI ID / Reference"
                className="w-full px-3 py-2 border border-gold/50 text-sm"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCloseSessionModal(null)}
                className="flex-1 py-2 border border-charcoal/30 text-xs uppercase font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2 bg-emerald-700 text-white text-xs uppercase font-semibold"
              >
                Confirm &amp; Free Table
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Table History Modal */}
      {historyData && (
        <div className="fixed inset-0 z-50 bg-charcoal/65 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-gold max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl">
            <div className="p-5 bg-wine text-ivory flex items-center justify-between">
              <h3 className="font-serif text-2xl text-gold">
                {historyData.table.displayName} — Session History
              </h3>
              <button type="button" onClick={() => setHistoryData(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              {historyData.sessions.length === 0 ? (
                <p className="text-sm text-charcoal/65 text-center py-8">
                  No past dining sessions recorded for this table yet.
                </p>
              ) : (
                historyData.sessions.map((s) => (
                  <div key={s._id} className="border border-gold/35 p-4 bg-ivory/40 space-y-2">
                    <div className="flex justify-between text-xs font-bold text-wine">
                      <span>
                        {s.sessionCode} ({s.status})
                      </span>
                      <span>{formatINR(s.totalAmount)}</span>
                    </div>
                    <p className="text-[11px] text-charcoal/65">
                      Opened: {formatDateTime(s.openedAt)}
                      {s.closedAt ? ` • Closed: ${formatDateTime(s.closedAt)}` : ''}
                    </p>
                    <div className="space-y-1 pt-1">
                      {(s.orders || []).map((o) => (
                        <div key={o._id} className="text-xs flex justify-between bg-white px-2.5 py-1.5 border border-cream">
                          <span>
                            {o.orderNumber} ({o.items.length} items)
                          </span>
                          <span className="font-semibold">
                            {o.status} • {formatINR(o.grandTotal)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminTablesPage;
