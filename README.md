# KARANDEEP — Premium Restaurant Digital Ordering & Management System

**Tagline:** *An Experience Beyond Dining.*  
**Location:** SCF 38-39, Sector 15 Main Road, Defence Colony, Hisar, Haryana  
**Phones:** 01662-270222, 89293-21444

---

## Architecture

- **Frontend (`/frontend`)**: Create React App (`react-scripts` 5, JavaScript), Tailwind CSS v3, React Router DOM, Framer Motion, Lucide React, Axios, Socket.IO Client, PWA manifest, Capacitor-ready.
- **Backend (`/backend`)**: Node.js, Express.js, MongoDB + Mongoose, JWT Auth, Socket.IO real-time order & table sync, HMAC-SHA256 signed Table QR validation, PDFKit (printable Table QRs, Tax Invoices, Analytics Reports), ExcelJS (`.xlsx` & `.csv` exports).

---

## Quick Start

### 1. Backend
```bash
cd backend
npm install
# Configure backend/.env (MONGO_URI, JWT_SECRET, QR_HMAC_SECRET, etc.)
npm start
```
> If a local `mongod` service is not running on `MONGO_URI` and `ALLOW_EMBEDDED_MONGO=true`, the backend automatically starts a persistent embedded MongoDB instance stored in `backend/.local-mongo-data` and seeds all 17 categories, full menu items from the physical menu, special offers, 10 QR-enabled tables, and the default admin user.

### 2. Frontend
```bash
cd frontend
npm install --legacy-peer-deps
npm start
```

### Default Admin Credentials (seeded on first run)
- **URL:** `http://localhost:3000/admin/login`
- **Email:** `admin@karandeep.in` (from `ADMIN_DEFAULT_EMAIL`)
- **Password:** `KaranDeep@2026` (from `ADMIN_DEFAULT_PASSWORD`)

---

## External Service Environment Variables (Optional)

If enabling live online payment gateway or SMS alerts, configure these in `backend/.env`:
- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `SMS_PROVIDER_API_KEY`
- `SMS_SENDER_ID`

Online payments are never marked as `PAID` without verified gateway signature confirmation.
