# 📸 PolaroidSnap — Campus Polaroid Print Store

A secure, modern, fully-interactive 3-stage Polaroid e-commerce website for campus students with a local Admin Dashboard.

---

## 🚀 Quick Start (Every Time)

Just **double-click** `START_SERVERS.bat` — it opens both servers and the browser automatically.

Or manually run in two separate terminals:
```bash
# Terminal 1 — Backend API (port 5000)
node server/index.js

# Terminal 2 — Frontend Website (port 3000)
npm run dev
```

Then open: **http://localhost:3000**

---

## 🌐 Customer Website (3 Stages)

| Stage | Description |
|-------|-------------|
| **Stage 1** | Choose Polaroid package (5/10/20 prints) and frame style (White, Black, Vintage, Pastel) |
| **Stage 2** | Enter name, college ID, reg no, contact, hostel address + drag-drop photo upload with captions |
| **Stage 3** | View 5 PM cutoff delivery countdown → scan UPI QR → enter UTR → upload payment screenshot |

### 📦 Delivery Logic
- Orders placed **before 5:00 PM** → Delivered **TOMORROW**
- Orders placed **after 5:00 PM** → Delivered **DAY AFTER TOMORROW**
- A live countdown timer shows exactly how much time remains in today's batch

---

## 🔐 Admin Dashboard (Your Laptop Only)

Visit: **http://localhost:3000** → Click **"Admin"** button (top right)

**Admin Password:** Configured via `ADMIN_PASSWORD` or `ADMIN_HASH` in `.env` (or auto-generated on first local start)

### Features:
- 📋 View all orders with filter by today's cutoff batch / next-day batch
- 🔍 Search by student name, Reg No, Order ID, or UTR
- 📸 Click to view uploaded payment screenshots
- 📦 Change order status (Pending → Confirmed → Printing → Out for Delivery → Delivered)
- 💾 **1-Click ZIP Download** of all customer photos for print processing
- 💬 Direct WhatsApp link to message each customer

### Change Admin Password
Set environment variable before starting:
```bash
set ADMIN_PASSWORD=your_new_password
node server/index.js
```

---

## 🛡️ Security Features

| Feature | Implementation |
|---------|---------------|
| File upload safety | MIME type check + binary magic number (FF D8 FF, 89 50 4E 47) validation |
| Anti-spam / DDoS | Rate limiter: 300 req/15min global, 10 orders/15min per IP |
| Admin brute-force | Max 5 login attempts per 15 minutes per IP |
| Input sanitization | All fields stripped of HTML injection characters |
| Secure filenames | UUID-randomized filenames prevent path traversal |
| JWT Sessions | Admin tokens expire after 24 hours |
| Database | SQLite WAL mode — handles 500+ concurrent users without locking |
| Image compression | Client-side compression to ~500KB before upload |

---

## 📁 Project Structure

```
polaroid-shop/
├── server/
│   ├── index.js            ← Express REST API
│   ├── database.js         ← SQLite database with 5PM cutoff logic
│   └── middleware/
│       └── security.js     ← Rate limits, file validation, JWT auth
├── src/
│   ├── App.jsx             ← Main app with landing page + checkout
│   ├── index.css           ← Ultra-modern design system
│   └── components/
│       ├── Stage1Catalog.jsx         ← Package & frame selection
│       ├── Stage2DetailsUpload.jsx   ← Student details + photo upload
│       ├── Stage3PaymentCutoff.jsx   ← Delivery timer + UPI payment
│       ├── OrderConfirmationModal.jsx← Order confirmation with confetti
│       ├── AdminLoginModal.jsx       ← Admin password gate
│       └── AdminDashboard.jsx        ← Full order management dashboard
├── uploads/                ← Customer photo uploads (auto-created)
├── polaroid_store.db       ← SQLite database (auto-created)
├── START_SERVERS.bat       ← One-click startup script
└── dist/                   ← Production build output
```

---

## 🌍 Hosting for 500+ Students

To host publicly (e.g. on a VPS or Render.com):

1. Run `npm run build` to create the production bundle
2. Set `ADMIN_PASSWORD=yourpassword` environment variable
3. Start only `node server/index.js` — it serves both API + static frontend
4. Use a reverse proxy (nginx/Caddy) with HTTPS for production

### Recommended Free Hosting: Render.com
- Set `NODE_ENV=production`
- Build command: `npm run build`
- Start command: `node server/index.js`
