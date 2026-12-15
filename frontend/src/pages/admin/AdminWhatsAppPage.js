import React, { useState, useEffect, useCallback } from 'react';
import {
  MessageCircle,
  QrCode,
  CheckCircle2,
  Power,
  Send,
  RefreshCw,
  AlertCircle,
  Smartphone,
} from 'lucide-react';
import api from '../../services/api';
import { getSocket } from '../../services/socket';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import { formatDateTime } from '../../utils/format';

function AdminWhatsAppPage() {
  const [waState, setWaState] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [testPhone, setTestPhone] = useState('');
  const [testResult, setTestResult] = useState('');
  const [pairPhone, setPairPhone] = useState('');
  const [pairingCode, setPairingCode] = useState('');
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [statusRes, logsRes] = await Promise.all([
        api.get('/whatsapp/status'),
        api.get('/whatsapp/logs'),
      ]);
      setWaState(statusRes.data);
      setLogs(logsRes.data.logs || []);
    } catch (_err) {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const socket = getSocket();
    socket.emit('join:admin');

    const onStatus = (next) => setWaState(next);
    const onLog = () => {
      api.get('/whatsapp/logs').then(({ data }) => setLogs(data.logs || [])).catch(() => {});
    };

    socket.on('whatsapp:status', onStatus);
    socket.on('whatsapp:log-updated', onLog);
    return () => {
      socket.off('whatsapp:status', onStatus);
      socket.off('whatsapp:log-updated', onLog);
    };
  }, [loadData]);

  // Fallback polling while connecting or waiting for QR scan
  useEffect(() => {
    if (!waState || (waState.status !== 'CONNECTING' && waState.status !== 'QR_READY')) {
      return undefined;
    }
    const timer = setInterval(() => {
      api
        .get('/whatsapp/status')
        .then(({ data }) => setWaState(data))
        .catch(() => {});
    }, 3000);
    return () => clearInterval(timer);
  }, [waState]);

  async function handleConnect(forceReset = false) {
    setBusy(true);
    setPairingCode('');
    try {
      const { data } = await api.post('/whatsapp/connect', { forceReset });
      setWaState(data);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to start WhatsApp connection');
    } finally {
      setBusy(false);
    }
  }

  async function handleRequestPairingCode(e) {
    e.preventDefault();
    setBusy(true);
    setPairingCode('');
    try {
      const { data } = await api.post('/whatsapp/pairing-code', { phone: pairPhone });
      setPairingCode(data.code || '');
      if (data.status) setWaState(data.status);
    } catch (err) {
      alert(err.response?.data?.message || 'Could not generate pairing code');
    } finally {
      setBusy(false);
    }
  }

  async function handleDisconnect() {
    if (!window.confirm('Disconnect & unlink this WhatsApp account?')) return;
    setBusy(true);
    setPairingCode('');
    try {
      const { data } = await api.post('/whatsapp/disconnect');
      setWaState(data);
    } catch (_err) {
      alert('Could not disconnect');
    } finally {
      setBusy(false);
    }
  }

  async function handleSendTest(e) {
    e.preventDefault();
    setTestResult('');
    try {
      const { data } = await api.post('/whatsapp/test', { phone: testPhone });
      if (data.result?.sent) {
        setTestResult('Test message delivered via free WhatsApp automation!');
      } else {
        setTestResult(`Not sent: ${data.result?.reason || 'Connect WhatsApp QR first'}`);
      }
      loadData();
    } catch (err) {
      setTestResult(err.response?.data?.message || 'Test failed');
    }
  }

  if (loading || !waState) {
    return <LuxuryLoader label="Loading WhatsApp automation status..." />;
  }

  const isConnected = waState.status === 'CONNECTED';
  const isQrReady = waState.status === 'QR_READY' && Boolean(waState.qrDataUrl);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl text-wine font-bold">
            Free WhatsApp Automation
          </h1>
          <p className="text-sm text-charcoal/70 mt-1">
            Zero-cost automatic WhatsApp messages for Order ID confirmation and Final Bill receipts
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          className="px-4 py-2 rounded-full border border-gold/50 text-wine hover:bg-cream text-xs font-bold inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Connection Card */}
        <div className="bg-white rounded-3xl border border-gold/35 p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-cream pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center">
                <MessageCircle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-serif text-xl text-wine font-bold">Restaurant WhatsApp Link</h2>
                <p className="text-xs text-charcoal/65">Free self-hosted WhatsApp Web bridge</p>
              </div>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                isConnected
                  ? 'bg-emerald-100 text-emerald-900'
                  : isQrReady
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-cream text-charcoal/70'
              }`}
            >
              {waState.status}
            </span>
          </div>

          {waState.lastError && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 text-xs text-amber-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{waState.lastError}</span>
            </div>
          )}

          {!waState.persistentStorageConfigured && (
            <div className="bg-cream/70 border border-gold/35 rounded-2xl p-3 text-xs text-charcoal/80">
              <strong className="text-wine">Session Tip:</strong> If the cloud server restarts after inactivity, tap <strong>Connect WhatsApp</strong> once to re-link. Mounting a persistent disk with <code className="font-mono text-[11px]">PERSISTENT_DATA_DIR</code> keeps the session linked permanently.
            </div>
          )}

          {isConnected ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-emerald-900 font-extrabold">
                <CheckCircle2 className="w-5 h-5" />
                <span>Connected &amp; Automating Free!</span>
              </div>
              <p className="text-sm text-emerald-900">
                Linked Account: <strong>{waState.connectedName}</strong> (+{waState.connectedPhone})
              </p>
              <p className="text-xs text-emerald-800">
                Customers automatically receive their Order ID on placement and itemized bill after billing.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={handleDisconnect}
                className="px-5 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <Power className="w-3.5 h-3.5" /> Unlink WhatsApp
              </button>
            </div>
          ) : isQrReady ? (
            <div className="text-center space-y-4 py-2">
              <p className="text-sm font-bold text-wine">
                Open WhatsApp on Restaurant Phone → Linked Devices → Scan QR
              </p>
              <div className="inline-block p-3 bg-white rounded-3xl border-2 border-gold shadow-sm">
                <img src={waState.qrDataUrl} alt="WhatsApp Link QR" className="w-56 h-56 mx-auto" />
              </div>
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleConnect(true)}
                  className="px-4 py-2 rounded-full border border-burgundy text-burgundy text-xs font-bold hover:bg-burgundy/5"
                >
                  Reset &amp; Refresh QR
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-ivory rounded-2xl border border-gold/25 p-5 space-y-4">
              <p className="text-sm text-charcoal/80 leading-relaxed">
                Link your restaurant&apos;s WhatsApp number once (100% free) to automatically send Order IDs and final bills to customers.
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleConnect(false)}
                  className="px-6 py-3 rounded-full bg-burgundy text-ivory hover:bg-wine text-xs font-extrabold inline-flex items-center gap-2"
                >
                  <QrCode className="w-4 h-4 text-gold" />
                  <span>{busy ? 'Generating QR...' : 'Generate WhatsApp Link QR'}</span>
                </button>
                {waState.status === 'CONNECTING' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleConnect(true)}
                    className="px-4 py-3 rounded-full border border-burgundy text-burgundy text-xs font-bold"
                  >
                    Reset Stuck Session
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Alternative Phone Pairing Code */}
          {!isConnected && (
            <form onSubmit={handleRequestPairingCode} className="pt-3 border-t border-cream space-y-2.5">
              <label className="text-xs font-bold text-wine flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-burgundy" />
                Or link via 8-digit Pairing Code (No camera needed):
              </label>
              <div className="flex gap-2">
                <input
                  type="tel"
                  required
                  value={pairPhone}
                  onChange={(e) => setPairPhone(e.target.value)}
                  placeholder="Restaurant WhatsApp 10-digit number"
                  className="flex-1 px-3.5 py-2 rounded-xl bg-ivory/70 border border-gold/40 text-sm"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-full bg-wine text-gold text-xs font-extrabold whitespace-nowrap"
                >
                  Get Code
                </button>
              </div>
              {pairingCode && (
                <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 text-center">
                  <p className="text-xs text-emerald-900">Enter this code in WhatsApp → Link with phone number:</p>
                  <p className="text-2xl font-extrabold tracking-widest text-wine mt-1">{pairingCode}</p>
                </div>
              )}
            </form>
          )}
        </div>

        {/* Test Message Card */}
        <div className="bg-white rounded-3xl border border-gold/35 p-6 shadow-sm space-y-4">
          <h2 className="font-serif text-xl text-wine font-bold border-b border-cream pb-3">
            Send Test WhatsApp Message
          </h2>
          <p className="text-xs text-charcoal/70 leading-relaxed">
            Once linked, verify your automation by sending a test WhatsApp message to any 10-digit Indian number.
          </p>
          <form onSubmit={handleSendTest} className="space-y-3">
            <input
              type="tel"
              required
              value={testPhone}
              onChange={(e) => setTestPhone(e.target.value)}
              placeholder="Enter 10-digit WhatsApp number (e.g., 9876543210)"
              className="w-full px-4 py-2.5 rounded-xl bg-ivory/70 border border-gold/40 text-sm"
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" /> Send Test Message
            </button>
          </form>
          {testResult && (
            <p className="text-xs font-bold text-wine bg-cream rounded-xl p-3">{testResult}</p>
          )}
        </div>
      </div>

      {/* Automation Dispatch Log */}
      <div className="bg-white rounded-3xl border border-gold/35 p-6 shadow-sm space-y-4">
        <h2 className="font-serif text-2xl text-wine font-bold border-b border-cream pb-3">
          Recent Automated WhatsApp Messages
        </h2>
        {logs.length === 0 ? (
          <p className="text-sm text-charcoal/60 py-8 text-center">
            No WhatsApp automation logs yet. Logs appear automatically when orders or bills are triggered.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-cream text-wine text-xs font-extrabold">
                <tr>
                  <th className="p-3 rounded-tl-xl">Time</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Event</th>
                  <th className="p-3">Ref</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 rounded-tr-xl">Preview</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream">
                {logs.map((log) => (
                  <tr key={log._id} className="hover:bg-ivory/50">
                    <td className="p-3 text-xs text-charcoal/70 whitespace-nowrap">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="p-3 font-bold text-charcoal">+{log.phone}</td>
                    <td className="p-3 text-xs font-semibold text-burgundy">{log.eventType}</td>
                    <td className="p-3 text-xs font-bold">{log.orderNumber || log.sessionCode || '-'}</td>
                    <td className="p-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                          log.status === 'SENT'
                            ? 'bg-emerald-100 text-emerald-900'
                            : log.status === 'SKIPPED_NOT_CONNECTED'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-red-100 text-red-900'
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td className="p-3 text-xs text-charcoal/70 max-w-xs truncate">
                      {log.errorReason || log.messagePreview}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default AdminWhatsAppPage;
