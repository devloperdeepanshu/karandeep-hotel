import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { getSocket } from '../services/socket';

const OrderingModeContext = createContext(null);

const STORAGE_KEY = 'karandeep_ordering_mode_v1';

export function OrderingModeProvider({ children }) {
  const [mode, setModeState] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
      return saved?.mode || 'HOME_DELIVERY';
    } catch (_e) {
      return 'HOME_DELIVERY';
    }
  });

  const [tableToken, setTableToken] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
      return saved?.tableToken || '';
    } catch (_e) {
      return '';
    }
  });

  const [tableInfo, setTableInfo] = useState(null);
  const [activeSession, setActiveSession] = useState(null);
  const [sessionOrders, setSessionOrders] = useState([]);
  const [resolvingTable, setResolvingTable] = useState(false);
  const [tableError, setTableError] = useState('');

  const persist = useCallback((nextMode, nextToken) => {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ mode: nextMode, tableToken: nextToken || '' })
    );
  }, []);

  const resolveTableToken = useCallback(
    async (incomingToken) => {
      if (!incomingToken) {
        setTableError('Missing table QR token.');
        return null;
      }
      setResolvingTable(true);
      setTableError('');
      try {
        const { data } = await api.get('/tables/resolve', {
          params: { tableToken: incomingToken },
        });
        setModeState('DINE_IN');
        setTableToken(incomingToken);
        setTableInfo(data.table);
        setActiveSession(data.activeSession || null);
        setSessionOrders(data.sessionOrders || []);
        persist('DINE_IN', incomingToken);
        return data;
      } catch (err) {
        const msg = err.response?.data?.message || 'Unable to verify table QR code.';
        setTableError(msg);
        setTableInfo(null);
        setActiveSession(null);
        setSessionOrders([]);
        return null;
      } finally {
        setResolvingTable(false);
      }
    },
    [persist]
  );

  const switchToHomeDelivery = useCallback(() => {
    setModeState('HOME_DELIVERY');
    setTableToken('');
    setTableInfo(null);
    setActiveSession(null);
    setSessionOrders([]);
    setTableError('');
    persist('HOME_DELIVERY', '');
  }, [persist]);

  // Re-resolve stored tableToken on page refresh + listen to real-time table updates
  useEffect(() => {
    if (mode === 'DINE_IN' && tableToken && !tableInfo) {
      resolveTableToken(tableToken);
    }
  }, [mode, tableToken, tableInfo, resolveTableToken]);

  useEffect(() => {
    if (!tableInfo?.id || !tableToken) return undefined;
    const socket = getSocket();
    socket.emit('join:table', tableInfo.id);

    const refresh = () => {
      resolveTableToken(tableToken);
    };
    const onClosed = () => {
      resolveTableToken(tableToken);
    };

    socket.on('session:updated', refresh);
    socket.on('order:updated', refresh);
    socket.on('session:closed', onClosed);
    return () => {
      socket.off('session:updated', refresh);
      socket.off('order:updated', refresh);
      socket.off('session:closed', onClosed);
    };
  }, [tableInfo?.id, tableToken, resolveTableToken]);

  const refreshTableSession = useCallback(
    () => (tableToken ? resolveTableToken(tableToken) : Promise.resolve(null)),
    [tableToken, resolveTableToken]
  );

  return (
    <OrderingModeContext.Provider
      value={{
        mode,
        tableToken,
        tableInfo,
        activeSession,
        sessionOrders,
        resolvingTable,
        tableError,
        resolveTableToken,
        switchToHomeDelivery,
        refreshTableSession,
      }}
    >
      {children}
    </OrderingModeContext.Provider>
  );
}

export function useOrderingMode() {
  return useContext(OrderingModeContext);
}

export default OrderingModeContext;
