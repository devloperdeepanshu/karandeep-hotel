import React, { useState, useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardList,
  QrCode,
  UtensilsCrossed,
  BarChart3,
  Settings,
  LogOut,
  Volume2,
  VolumeX,
  Menu,
  X,
  ExternalLink,
  MessageCircle,
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { getSocket } from '../../services/socket';

export function playOrderChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [587.33, 880, 1174.66];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + idx * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.12 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.12);
      osc.stop(ctx.currentTime + idx * 0.12 + 0.38);
    });
  } catch (_e) {
    // audio blocked before user gesture
  }
}

function AdminLayout() {
  const { admin, logout } = useAdminAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => {
    return localStorage.getItem('karandeep_admin_sound') !== 'false';
  });
  const [newOrderToast, setNewOrderToast] = useState(null);
  const soundRef = useRef(soundEnabled);

  useEffect(() => {
    soundRef.current = soundEnabled;
    localStorage.setItem('karandeep_admin_sound', String(soundEnabled));
  }, [soundEnabled]);

  useEffect(() => {
    const socket = getSocket();
    socket.emit('join:admin');

    const handleNewOrder = (order) => {
      if (soundRef.current) {
        playOrderChime();
      }
      setNewOrderToast(order);
      setTimeout(() => {
        setNewOrderToast((cur) => (cur?._id === order?._id ? null : cur));
      }, 6500);
    };

    const handleReconnect = () => {
      socket.emit('join:admin');
    };

    socket.on('order:new', handleNewOrder);
    socket.on('connect', handleReconnect);
    return () => {
      socket.off('order:new', handleNewOrder);
      socket.off('connect', handleReconnect);
    };
  }, []);

  function handleLogout() {
    logout();
    navigate('/admin/login');
  }

  const isStaff = admin?.role === 'STAFF';

  const navItems = isStaff
    ? [{ to: '/admin/orders', label: 'New & Live Orders', icon: ClipboardList }]
    : [
        { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
        { to: '/admin/orders', label: 'Live Orders', icon: ClipboardList },
        { to: '/admin/tables', label: 'Tables & QR', icon: QrCode },
        { to: '/admin/menu', label: 'Menu & Offers', icon: UtensilsCrossed },
        { to: '/admin/whatsapp', label: 'WhatsApp Auto', icon: MessageCircle },
        { to: '/admin/analytics', label: 'Analytics & Reports', icon: BarChart3 },
        { to: '/admin/settings', label: 'Settings', icon: Settings },
      ];

  return (
    <div className="min-h-screen bg-ivory flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside
        className={`no-print fixed lg:static inset-y-0 left-0 z-50 w-64 bg-wine text-ivory border-r border-gold/30 flex flex-col justify-between transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div>
          <div className="px-5 py-5 border-b border-gold/25 flex items-center justify-between">
            <div>
              <span className="font-serif text-2xl tracking-[0.16em] text-gold font-bold block">
                KARANDEEP
              </span>
              <span className="text-[10px] uppercase tracking-[0.22em] text-ivory/70">
                {isStaff ? 'Kitchen & Order Staff' : 'Management Console'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-ivory/80 hover:text-gold"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-4 py-3 text-sm transition-colors border-l-2 ${
                      isActive
                        ? 'bg-burgundy text-gold border-gold font-semibold'
                        : 'text-ivory/80 border-transparent hover:bg-burgundy/40 hover:text-ivory'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-gold/25 space-y-3">
          <Link
            to="/"
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between px-3 py-2 text-xs text-gold border border-gold/40 hover:bg-gold/10"
          >
            <span>Customer Website</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>

          <div className="text-xs text-ivory/75 px-1">
            <p className="font-semibold text-ivory truncate">{admin?.name}</p>
            <p className="truncate opacity-75">{admin?.email}</p>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-2.5 bg-burgundy hover:bg-red-900 text-ivory text-xs uppercase tracking-widest font-semibold border border-gold/30 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print h-16 bg-white border-b border-gold/30 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 border border-gold/40 text-wine"
              aria-label="Open Sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-800">
              <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
              <span>Live Real-Time Sync Active</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs border transition-colors ${
                soundEnabled
                  ? 'bg-burgundy/10 border-burgundy text-burgundy font-semibold'
                  : 'bg-cream border-gold/40 text-charcoal/70'
              }`}
              title="Toggle Incoming Order Alert Chime"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span className="hidden sm:inline">
                {soundEnabled ? 'Order Sound On' : 'Sound Muted'}
              </span>
            </button>
          </div>
        </header>

        {/* Floating Real-time New Order Notification */}
        {newOrderToast && (
          <div className="no-print fixed bottom-5 right-5 z-50 max-w-sm bg-wine text-ivory border-2 border-gold p-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-widest text-gold font-bold">
                  New Incoming Order!
                </p>
                <p className="font-serif text-2xl mt-0.5 font-bold">
                  {newOrderToast.orderType === 'DINE_IN'
                    ? `Table ${String(newOrderToast.tableNumber).padStart(2, '0')}`
                    : 'Home Delivery'}
                </p>
                <p className="text-xs text-ivory/85 mt-1">
                  {newOrderToast.orderNumber} •{' '}
                  {newOrderToast.customerInfo?.name || 'Guest'} • ₹{newOrderToast.grandTotal}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNewOrderToast(null)}
                className="text-ivory/70 hover:text-gold"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <Link
              to="/admin/orders"
              onClick={() => setNewOrderToast(null)}
              className="mt-3 block text-center py-1.5 bg-gold text-wine text-xs uppercase tracking-widest font-bold"
            >
              Open Live Orders
            </Link>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
