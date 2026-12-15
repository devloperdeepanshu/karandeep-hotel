const dotenv = require('dotenv');
dotenv.config();

const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
let compression = null;
try {
  compression = require('compression');
} catch (_e) {
  compression = null;
}
const path = require('path');
const { Server } = require('socket.io');

const { connectDB } = require('./config/db');
const { seedDatabase } = require('./utils/seed');
const { sanitizeInput } = require('./middleware/validate');
const { apiLimiter } = require('./middleware/rateLimit');
const { uploadDir } = require('./middleware/upload');
const whatsappService = require('./services/whatsappService');

const authRoutes = require('./routes/authRoutes');
const menuRoutes = require('./routes/menuRoutes');
const tableRoutes = require('./routes/tableRoutes');
const orderRoutes = require('./routes/orderRoutes');
const sessionRoutes = require('./routes/sessionRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const settingsRoutes = require('./routes/settingsRoutes');
const whatsappRoutes = require('./routes/whatsappRoutes');
const reviewRoutes = require('./routes/reviewRoutes');

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);

const allowedOrigins = [
  process.env.FRONTEND_URL || 'https://karandeep-hotel.onrender.com',
  'https://karandeep-hotel.onrender.com',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'capacitor://localhost',
  'http://localhost',
];

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
    credentials: true,
  },
  pingTimeout: 20000,
  pingInterval: 10000,
});

app.set('io', io);
whatsappService.setIo(io);

io.on('connection', (socket) => {
  socket.on('join:admin', () => {
    socket.join('admin');
  });

  socket.on('join:order', (orderNumber) => {
    if (orderNumber) {
      socket.join(`order:${String(orderNumber).trim().toUpperCase()}`);
    }
  });

  socket.on('join:table', (tableId) => {
    if (tableId) {
      socket.join(`table:${String(tableId).trim()}`);
    }
  });
});

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
if (compression) app.use(compression());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'tiny' : 'dev', {
  skip: (req) => req.path === '/api/health',
}));
app.use(sanitizeInput);
app.use('/api', apiLimiter);

// Serve frontend static uploaded dish photos
app.use('/images/uploads', express.static(uploadDir, { maxAge: '7d', immutable: true }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'karandeep-restaurant-api', timestamp: new Date().toISOString() });
});

// Mount REST routes
app.use('/api/auth', authRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/tables', tableRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/whatsapp', whatsappRoutes);
app.use('/api/reviews', reviewRoutes);

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('[API Error]', err);
  res.status(err.status || 500).json({
    message: err.message || 'Internal server error',
  });
});

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  // Bind the port FIRST so Render's health check passes immediately; DB work continues in the background.
  await new Promise((resolve) => {
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`[Server] KaranDeep Restaurant API listening on port ${PORT}`);
      resolve();
    });
  });

  await connectDB();
  seedDatabase()
    .then(() => console.log('[Server] Seed check complete'))
    .catch((err) => console.error('[Server] Seed failed:', err.message));
  whatsappService.autoRestoreIfLinked().catch(() => {});
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('[Server] Startup failed:', err);
    process.exit(1);
  });
}

module.exports = { app, server, io, startServer };
