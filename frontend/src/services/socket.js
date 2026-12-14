import { io } from 'socket.io-client';

const DEFAULT_SOCKET_URL =
  typeof window !== 'undefined' && window.location.hostname.endsWith('onrender.com')
    ? 'https://karandeep-hotel-server.onrender.com'
    : 'http://localhost:5000';

const SOCKET_URL = process.env.REACT_APP_SOCKET_URL || DEFAULT_SOCKET_URL;

let socketInstance = null;

export function getSocket() {
  if (!socketInstance) {
    socketInstance = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
  }
  return socketInstance;
}
