# Software Design & Architecture — Final Project Report

**Project:** PolaroidSnapzz — Campus Polaroid Print E-Commerce Platform
**Course:** Software Design and Architecture
**Date:** October 2026

---

## 1. System Overview

PolaroidSnapzz is a production-deployed e-commerce platform that enables college students to order custom polaroid photo prints online. Students select a package, upload photos with captions, pay via UPI, and receive doorstep delivery the next day based on a 5:00 PM daily batch cutoff system.

The platform serves two user roles:
- **Customer** — browses packages, uploads photos, completes payment, tracks orders
- **Admin** — manages orders, verifies payments, updates fulfillment status, exports data

### Technology Stack

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| Frontend | React 19, Vite, Lucide Icons | Component-driven SPA with fast HMR and tree-shaking |
| Backend | Node.js, Express 4 | Lightweight, non-blocking I/O suited for file-heavy upload workflows |
| Database | Turso (LibSQL / Cloud SQLite) | Edge-replicated relational DB with zero-config ACID transactions |
| Photo Storage | Google Drive API (Service Account) | Free 15 GB, automatic folder hierarchy, shareable print-ready links |
| Payment Screenshots | Cloudinary CDN | Fast edge delivery for admin verification, auto-optimization |
| PDF Generation | PDFKit (server), Canvas (client) | Dual-mode: server generates print-ready A4 sheets; client generates instant previews |
| Deployment | Vercel (Serverless) | Zero-downtime deploys, automatic HTTPS, global CDN |

---

## 2. Architectural Style

### Adopted: Layered Architecture with Split-Persistence Orchestration

The system follows a **three-tier layered architecture** with a clear separation between Presentation, Business Logic, and Data Access layers. A distinguishing characteristic is the **split-persistence orchestrator** — a coordination layer that routes different asset types to purpose-optimized cloud storage backends.

```
┌─────────────────────────────────────────────────┐
│          PRESENTATION LAYER                     │
│  React SPA (Stage1 → Stage2 → Stage3 → Admin)  │
└──────────────────────┬──────────────────────────┘
                       │ REST API (JSON)
┌──────────────────────▼──────────────────────────┐
│          BUSINESS LOGIC LAYER                   │
│  Express Routes, Security Middleware,           │
│  Cutoff Calculator, PDF Generator               │
└──────┬───────────┬──────────────┬───────────────┘
       │           │              │
┌──────▼───┐ ┌─────▼─────┐ ┌─────▼──────┐
│  Turso   │ │  Google   │ │ Cloudinary │
│  (SQL)   │ │  Drive    │ │   (CDN)    │
│ Metadata │ │  Photos   │ │ Payments   │
└──────────┘ └───────────┘ └────────────┘
       DATA / PERSISTENCE LAYER
```

### Why This Architecture

| Decision | Rationale |
|----------|-----------|
| Layered over Microservices | Single-team project; microservices would add network complexity and deployment overhead without proportional benefit at this scale |
| Split-Persistence over Single DB | Photos (5–20 MB each) would bloat a relational DB; Google Drive provides free, indexed, folder-organized storage. Payment screenshots need fast CDN delivery for admin verification — Cloudinary auto-optimizes and serves from edge nodes |
| Serverless over VM | Vercel provides zero-config TLS, automatic scaling, and global CDN. A dedicated VM would require manual certificate management, OS patching, and fixed-cost billing |

---

## 3. Component Decomposition

### 3.1 Frontend Components

```
App.jsx (Root)
├── Stage1Catalog.jsx        — Package & frame selection (product catalog)
├── Stage2DetailsUpload.jsx  — Student details form + drag-drop photo upload
├── Stage3PaymentCutoff.jsx  — Delivery countdown timer + UPI QR + UTR entry
├── OrderConfirmationModal   — Success confirmation with confetti animation
├── TrackOrderModal          — Public order status lookup by ID or phone
├── OfflinePdfGenerator      — Client-side instant PDF preview (no server round-trip)
├── AdminLoginModal          — Password-gated admin entry with brute-force lockout
└── AdminDashboard (lazy)    — Full order management, search, filter, export, status workflow
```

**Design decision:** `AdminDashboard` uses React `lazy()` + `Suspense` for code-splitting. This component is ~59 KB and is only needed by the store owner. Lazy loading keeps the customer-facing bundle lean.

### 3.2 Backend Modules

| Module | File | Responsibility |
|--------|------|---------------|
| API Server | `server/index.js` | Express app, route definitions, middleware chain, error handling |
| Database | `server/database.js` | Schema init, CRUD operations, cutoff calculator, payment config, cleanup jobs |
| Security | `server/middleware/security.js` | Rate limiters, JWT auth, input sanitization |
| Upload Orchestrator | `server/uploadOrchestrator.js` | Coordinates parallel uploads to Google Drive (photos + PDF) |
| Google Drive Client | `server/googleDrive.js` | Drive API wrapper: folder creation, file upload, permission management |
| Cloudinary Config | `server/cloudinaryConfig.js` | Cloudinary SDK initialization |
| PDF Generator | `server/pdfGenerator.js` | 300 DPI A4 print-ready PDF layout with crop marks and polaroid frames |

---

## 4. Design Patterns Applied

### 4.1 Adapter Pattern (Structural)

**Where:** `googleDrive.js` and `cloudinaryConfig.js`

**Problem:** The application needs to interact with two external cloud APIs (Google Drive v3 and Cloudinary) that have incompatible interfaces.

**Solution:** Each module wraps the vendor SDK behind a simplified, application-specific interface:

```
Google Drive API (googleapis)           Application Interface
─────────────────────────────           ─────────────────────
driveClient.files.create({              uploadPhotoToDrive(buffer, name, folderId)
  uploadType, requestBody,              → { id, webViewLink }
  media, fields
})
```

`googleDrive.js` exposes five clean functions (`initDrive`, `createOrderFolder`, `uploadPhotoToDrive`, `uploadScreenshotToDrive`, `uploadPDFToDrive`) that hide the Drive API's multipart upload complexity, auth scoping, and permission management.

### 4.2 Orchestrator / Facade Pattern (Structural)

**Where:** `uploadOrchestrator.js`

**Problem:** A single order submission triggers 3–22 cloud upload operations (photos + screenshot + PDF) across two providers. The main route handler should not manage this complexity.

**Solution:** `orchestrateOrderUploads()` acts as a Facade that:
1. Initializes the Drive client (idempotent singleton)
2. Creates the date-based folder hierarchy
3. Uploads all photos in parallel using `Promise.allSettled`
4. Uploads the payment screenshot
5. Uploads the generated PDF
6. Returns a consolidated result object

```javascript
// Caller (index.js) — clean single call
const driveResult = await orchestrateOrderUploads(
  orderId, customerName, photos, screenshotBuffer, screenshotName, pdfBuffer
);
```

### 4.3 Singleton Pattern (Creational)

**Where:** `googleDrive.js` — Drive client; `database.js` — Turso client

**Problem:** Creating multiple authenticated API clients wastes memory and risks token refresh conflicts.

**Solution:** The Drive client is initialized once and cached in module-level state:

```javascript
let driveClient = null;  // Module-level singleton

async function initDrive() {
  if (driveClient) return true;  // Already initialized — no-op
  // ... authenticate and assign driveClient
}
```

Similarly, the Turso database client (`tursoClient`) is instantiated once at module load and shared across all request handlers.

### 4.4 Strategy Pattern (Behavioral)

**Where:** PDF generation — dual rendering strategies; Storage routing

**Problem:** PDFs need to be generated both on the server (for Drive archival) and on the client (for instant preview without network latency). Each environment has different rendering capabilities.

**Solution:** Two interchangeable PDF generation strategies share the same input contract:
- **Server strategy** (`pdfGenerator.js`): Uses PDFKit for 300 DPI print-quality A4 sheets with crop marks
- **Client strategy** (`OfflinePdfGenerator.jsx`): Uses browser Canvas API for instant preview

Both accept the same data shape (order metadata + photo array) but produce output suited to their runtime.

### 4.5 Middleware Chain / Decorator Pattern (Structural)

**Where:** `server/index.js` — Express middleware pipeline

**Problem:** Cross-cutting concerns (compression, security headers, CORS, rate limiting, auth) must be applied consistently without polluting business logic.

**Solution:** Express middleware composes as a decorator chain where each layer wraps the next:

```
Request → compression() → helmet() → cors() → globalLimiter → [route handler] → Response
                                                                      ↓
                                          orderSubmissionLimiter → memUpload → business logic
```

Each middleware has a single responsibility and can be added, removed, or reordered independently.

### 4.6 State Pattern (Behavioral)

**Where:** Order lifecycle management

**Problem:** Orders transition through a defined sequence of states, and available actions depend on current state.

**Solution:** Orders follow a state machine:

```
Pending Verification → Confirmed → Printing → Out for Delivery → Delivered
```

The `status` field in the database drives UI rendering (color-coded badges, available actions) and admin workflow controls.

---

## 5. Quality Attributes

### 5.1 Security

| Measure | Implementation |
|---------|---------------|
| Authentication | SHA-256 hashed admin password with `crypto.timingSafeEqual` (constant-time comparison prevents timing attacks) |
| Session Management | JWT tokens with 24-hour expiry; Bearer token scheme |
| Brute-Force Protection | `express-rate-limit`: 5 admin login attempts per 15 minutes per IP |
| DDoS Mitigation | Global rate limiter: 500 requests per 15 minutes per IP |
| Order Spam Prevention | 10 order submissions per 15 minutes per IP |
| Input Sanitization | All user inputs stripped of `<>` characters before storage |
| File Upload Security | MIME type whitelist (JPEG, PNG, WebP only); UUID-randomized filenames prevent path traversal |
| HTTP Security Headers | Helmet.js sets X-Content-Type-Options, X-Frame-Options, HSTS, CSP, etc. |
| Duplicate Payment Guard | UTR number uniqueness check prevents double-submission of the same transaction |

### 5.2 Performance

| Technique | Impact |
|-----------|--------|
| Client-side image compression | `browser-image-compression` reduces photos to ~500 KB before upload, cutting upload time by 80–95% |
| Parallel cloud uploads | `Promise.allSettled` uploads all photos concurrently rather than sequentially |
| Response compression | `compression` middleware gzip-compresses all API responses |
| Lazy loading | Admin dashboard loaded only when accessed, reducing initial bundle by ~59 KB |
| Static asset caching | Production builds served with `max-age=1y, immutable` headers for hashed assets |
| Drive folder caching | `folderCache` Map prevents redundant Google Drive API calls for date folders within the same server process |

### 5.3 Reliability

| Mechanism | Description |
|-----------|-------------|
| Graceful degradation | If Google Drive upload fails, the order is still saved to the database. Admin can manually retrieve photos via Cloudinary fallback |
| Mock mode | When `GOOGLE_SERVICE_ACCOUNT_JSON` is not set, the Drive module operates in mock mode with generated placeholder IDs — the app remains fully functional for development and testing |
| Automated cleanup | A daily scheduled job (`setInterval`, 24h) deletes Cloudinary assets older than 7 days to prevent storage bloat |
| Multer error handling | Custom error middleware catches `LIMIT_FILE_SIZE` and upload errors, returning user-friendly JSON responses instead of stack traces |

### 5.4 Maintainability

| Practice | Example |
|----------|---------|
| Single-file module boundaries | Each backend module (`database.js`, `googleDrive.js`, `pdfGenerator.js`, `security.js`, `uploadOrchestrator.js`) has a single, clear responsibility |
| Explicit exports | Every module uses named `module.exports` — no default exports that obscure available functionality |
| Environment-driven configuration | All credentials and settings loaded from environment variables with sensible local defaults |
| Dual-mode operation | The same codebase runs locally (`file:local.db`) and in production (`libsql://...turso.io`) without code changes |

### 5.5 Scalability

| Aspect | Current Design | Growth Path |
|--------|---------------|-------------|
| Database | Turso Cloud SQLite with edge replicas | Horizontally replicated at edge PoPs; read latency < 10ms globally |
| Compute | Vercel serverless functions | Auto-scales to zero, scales up per-request; no fixed server provisioning |
| Storage | Google Drive (15 GB free) + Cloudinary (25 GB free) | Upgrade to Google Workspace (2 TB) or switch photos to S3/R2 when volume exceeds free tier |
| Frontend | Static SPA on Vercel CDN | Already globally distributed; no scaling action needed |

---

## 6. Database Design

### Entity-Relationship Diagram

```mermaid
erDiagram
    orders ||--o{ order_photos : contains
    orders {
        TEXT id PK "POL-XXXXXX"
        TEXT customer_name
        TEXT college_id
        TEXT reg_no
        TEXT contact_no
        TEXT delivery_location
        TEXT package_type
        INTEGER package_quantity
        TEXT frame_style
        REAL total_amount
        TEXT utr_number "Unique 12-digit UTR"
        TEXT payment_screenshot "Cloudinary URL"
        TEXT status "State machine field"
        TEXT cutoff_batch "YYYY-MM-DD batch date"
        TEXT expected_delivery_date
        TEXT drive_folder_link "Google Drive URL"
        TEXT pdf_drive_link
        DATETIME created_at
    }
    order_photos {
        INTEGER id PK
        TEXT order_id FK
        TEXT filename "Drive link or original name"
        TEXT original_name
        TEXT caption
        INTEGER size_bytes
    }
    admin_settings {
        TEXT key PK "Config key-value store"
        TEXT value
    }
```

### Indexing Strategy

```sql
CREATE INDEX idx_orders_status     ON orders(status);
CREATE INDEX idx_orders_created_at ON orders(created_at);
CREATE INDEX idx_orders_cutoff     ON orders(cutoff_batch);
```

These indexes support the three most frequent admin queries: filtering by status, date range exports, and batch-based order grouping.

---

## 7. Sequence Diagrams

### 7.1 Order Placement Flow

```mermaid
sequenceDiagram
    participant C as Customer Browser
    participant S as Express Server
    participant CL as Cloudinary
    participant GD as Google Drive
    participant DB as Turso DB

    C->>C: Compress photos client-side (~500 KB each)
    C->>S: POST /api/orders (multipart: photos + screenshot + form data)
    S->>S: Validate inputs, sanitize, check UTR uniqueness
    S->>CL: Upload payment screenshot
    CL-->>S: Cloudinary secure_url
    S->>S: Generate order ID (POL-XXXXXX)
    S->>S: Generate A4 PDF (PDFKit)
    S->>GD: Create date folder (cached) + order folder
    GD-->>S: Folder ID + public link
    par Parallel Uploads
        S->>GD: Upload photo 1
        S->>GD: Upload photo 2
        S->>GD: Upload photo N
        S->>GD: Upload PDF
    end
    GD-->>S: Photo links + PDF link
    S->>DB: INSERT order + INSERT order_photos
    DB-->>S: Order record
    S-->>C: 201 { success, order }
    C->>C: Show confirmation modal with confetti
```

### 7.2 Admin Authentication Flow

```mermaid
sequenceDiagram
    participant A as Admin Browser
    participant S as Express Server
    participant DB as Turso DB

    A->>S: POST /api/admin/login { password }
    S->>S: Check rate limit (5 attempts / 15 min)
    S->>S: SHA-256 hash submitted password
    S->>DB: SELECT admin_pass_hash
    DB-->>S: Stored hash
    S->>S: crypto.timingSafeEqual(submitted, stored)
    alt Match
        S->>S: Sign JWT (24h expiry)
        S-->>A: { token }
    else No Match
        S-->>A: 401 Unauthorized
    end
    Note over A,S: All subsequent admin API calls include Authorization: Bearer {token}
```

---

## 8. Activity Diagram — 5 PM Cutoff Batch Logic

```mermaid
flowchart TD
    A[Order Submitted] --> B{Current IST Time}
    B -->|Before 5:00 PM| C[Assign to TODAY's batch]
    B -->|After 5:00 PM| D[Assign to TOMORROW's batch]
    C --> E[Delivery Date = Tomorrow]
    D --> F[Delivery Date = Day After Tomorrow]
    E --> G[Save cutoff_batch + expected_delivery_date to DB]
    F --> G
    G --> H[Show live countdown timer to customer]
    H --> I{Admin reviews batch}
    I --> J[Confirmed]
    J --> K[Printing]
    K --> L[Out for Delivery]
    L --> M[Delivered]
```

---

## 9. Component Diagram

```mermaid
flowchart TB
    subgraph Frontend ["Frontend (React SPA)"]
        S1[Stage1Catalog]
        S2[Stage2DetailsUpload]
        S3[Stage3PaymentCutoff]
        AD[AdminDashboard]
        TM[TrackOrderModal]
        OPG[OfflinePdfGenerator]
    end

    subgraph Backend ["Backend (Express Server)"]
        API[REST API Routes]
        SEC[Security Middleware]
        CUT[Cutoff Calculator]
        PDF[PDF Generator]
        UO[Upload Orchestrator]
    end

    subgraph External ["External Services"]
        TURSO[(Turso Cloud DB)]
        GDRIVE[(Google Drive)]
        CLOUD[(Cloudinary CDN)]
    end

    S1 & S2 & S3 -->|HTTP| API
    AD & TM -->|HTTP| API
    API --> SEC
    API --> CUT
    API --> PDF
    API --> UO
    UO --> GDRIVE
    API --> CLOUD
    API --> TURSO
```

---

## 10. Trade-off Analysis

### 10.1 SQLite (Turso) vs. PostgreSQL / MongoDB

| Factor | Turso (SQLite) | PostgreSQL | MongoDB |
|--------|---------------|------------|---------|
| Setup complexity | Zero — file-based locally, managed cloud | Requires provisioned server or managed service | Requires cluster or Atlas setup |
| Cost | Free tier (500 DBs, 9 GB) | Free tiers limited; production costs ~$15/mo | Atlas free tier: 512 MB |
| Schema enforcement | Strong — relational with foreign keys | Strong | Weak — schema-less |
| Edge replication | Built-in (Turso edge replicas) | Requires read replicas setup | Requires sharding config |
| Fit for this use case | Excellent — structured order data, low write volume, ACID needed | Over-engineered for scale | Schema flexibility unnecessary |

**Decision:** Turso was chosen because it provides relational integrity for transactional order data, requires zero infrastructure management, and its edge replication model aligns with Vercel's serverless architecture.

### 10.2 Google Drive vs. AWS S3 vs. Local Disk

| Factor | Google Drive | AWS S3 | Local Disk |
|--------|-------------|--------|------------|
| Cost | Free 15 GB | Pay-per-GB (~$0.023/GB) | Free but limited by server disk |
| Folder organization | Native folder hierarchy | Flat key-value (prefix-simulated folders) | Native filesystem |
| Sharing | Direct shareable links | Requires pre-signed URLs | Not accessible remotely |
| Admin usability | Admin can browse photos in Google Drive UI directly | Requires AWS Console or CLI | Only accessible via SSH |

**Decision:** Google Drive was chosen because the admin needs to visually browse and download customer photos for printing. Drive's folder UI provides this natively without building a custom file browser. The automatic date/order folder hierarchy makes batch processing intuitive.

### 10.3 Vercel Serverless vs. Dedicated VPS

| Factor | Vercel Serverless | VPS (EC2/DigitalOcean) |
|--------|------------------|----------------------|
| Cost | Free tier covers expected traffic | ~$5–12/month minimum |
| Scaling | Automatic, per-request | Manual — must provision capacity |
| TLS/HTTPS | Automatic | Manual (Let's Encrypt + cron renewal) |
| Cold starts | ~200ms on first request | None — always running |
| Persistent processes | Not supported (stateless) | Full control |

**Decision:** Vercel was chosen for zero-ops deployment. The trade-off is stateless execution — scheduled cleanup jobs run via `setInterval` only during active server processes (local mode) and would need a separate cron trigger in pure serverless mode.

### 10.4 Client-Side vs. Server-Side Image Processing

| Factor | Client-Side (Chosen) | Server-Side |
|--------|---------------------|-------------|
| Server load | Zero — browser does the work | High CPU per request for image resize |
| Upload speed | Fast — compressed images are 80-95% smaller | Slow — full-resolution images uploaded |
| User experience | Instant preview before upload | Delayed — must wait for server round-trip |
| Browser compatibility | Modern browsers only | Universal |

**Decision:** Client-side compression using `browser-image-compression` was chosen to minimize server resource usage and upload latency. The target audience (college students) uses modern browsers, making compatibility a non-issue.

---

## 11. Deployment Architecture

```mermaid
flowchart LR
    subgraph Vercel ["Vercel Platform"]
        CDN[Global CDN]
        SF[Serverless Function]
        CDN -->|/api/*| SF
        CDN -->|static| DIST["dist/ build assets"]
    end

    USER[Customer Browser] -->|HTTPS| CDN
    SF -->|LibSQL Protocol| TURSO[(Turso Edge DB)]
    SF -->|REST API| GDRIVE[(Google Drive)]
    SF -->|REST API| CLOUD[(Cloudinary)]
```

### Local Development Setup

```bash
# Terminal 1 — Backend (port 5000)
node server/index.js

# Terminal 2 — Frontend (port 3000, HMR)
npm run dev
```

Or simply double-click `START_SERVERS.bat`.

### Production Deployment

```bash
npm run build          # Vite builds to dist/
vercel --prod          # Deploys frontend + serverless API
```

Environment variables (`TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `GOOGLE_SERVICE_ACCOUNT_JSON`, `GOOGLE_DRIVE_FOLDER_ID`, `CLOUDINARY_*`, `JWT_SECRET`) are configured in the Vercel dashboard.

---

## 12. API Reference

| Method | Endpoint | Auth | Purpose |
|--------|----------|------|---------|
| GET | `/api/health` | — | Server health check with memory and uptime stats |
| GET | `/api/cutoff-info` | — | Current batch cutoff time, delivery date, countdown |
| GET | `/api/payment-config` | — | UPI ID, payee name, QR code URL |
| GET | `/api/orders/track?q=` | — | Public order tracking by ID or phone |
| POST | `/api/orders` | — | Submit new order (multipart upload) |
| POST | `/api/generate-pdf` | — | Instant A4 PDF generation (no order created) |
| POST | `/api/admin/login` | — | Admin authentication → JWT |
| GET | `/api/admin/orders` | JWT | List orders with filters |
| PATCH | `/api/admin/orders/:id/status` | JWT | Update order fulfillment status |
| DELETE | `/api/admin/orders/:id` | JWT | Delete order and cloud assets |
| GET | `/api/admin/orders/export-csv` | JWT | Export filtered orders as CSV |
| GET | `/api/admin/orders/:id/download-a4-pdf` | JWT | Regenerate and download print PDF |
| GET | `/api/admin/orders/:id/download-zip` | JWT | Redirect to Google Drive folder |
| POST | `/api/admin/payment-config` | JWT | Update UPI/QR payment settings |
| POST | `/api/admin/toggle-orders-paused` | JWT | Pause/resume order intake |

---

## 13. SOLID Principles Audit

| Principle | Application |
|-----------|-------------|
| **Single Responsibility** | Each module handles one concern: `database.js` manages data access, `security.js` handles auth and rate limiting, `googleDrive.js` wraps Drive API, `pdfGenerator.js` handles PDF layout. No module mixes responsibilities. |
| **Open-Closed** | New storage backends can be added (e.g., AWS S3) by creating a new adapter module without modifying the orchestrator's interface. New order statuses can be added to the database without changing the API layer. |
| **Liskov Substitution** | The Google Drive module supports a mock mode — when credentials are absent, all functions return valid mock responses. Callers cannot distinguish mock from real mode, maintaining behavioral substitutability. |
| **Interface Segregation** | The Drive module exports only the five functions the application needs (`initDrive`, `createOrderFolder`, `uploadPhotoToDrive`, `uploadScreenshotToDrive`, `uploadPDFToDrive`), not the full googleapis surface. |
| **Dependency Inversion** | High-level order processing logic (`index.js`) depends on abstractions (the orchestrator's function signature), not on concrete Drive/Cloudinary SDK details. Storage backends can be swapped without modifying business logic. |

---

## 14. Project Structure

```
polaroid-shop/
├── server/
│   ├── index.js                 ← Express API server & route definitions
│   ├── database.js              ← Turso client, schema, CRUD, cutoff logic
│   ├── googleDrive.js           ← Google Drive API adapter (Singleton + Adapter)
│   ├── uploadOrchestrator.js    ← Facade coordinating multi-cloud uploads
│   ├── pdfGenerator.js          ← 300 DPI A4 print-ready PDF engine
│   ├── cloudinaryConfig.js      ← Cloudinary SDK initialization
│   └── middleware/
│       └── security.js          ← Rate limiters, JWT auth, sanitization
├── src/
│   ├── App.jsx                  ← Root component, routing, landing page
│   ├── index.css                ← Design system (glassmorphism theme)
│   ├── main.jsx                 ← React DOM entry point
│   └── components/
│       ├── Stage1Catalog.jsx         ← Product catalog & frame selection
│       ├── Stage2DetailsUpload.jsx   ← Student form + drag-drop photo upload
│       ├── Stage3PaymentCutoff.jsx   ← Countdown timer + UPI payment flow
│       ├── OrderConfirmationModal.jsx← Success modal with confetti
│       ├── AdminLoginModal.jsx       ← Secure admin login gate
│       ├── AdminDashboard.jsx        ← Order management dashboard (lazy-loaded)
│       ├── ImageCropModal.jsx        ← Client-side image cropping
│       └── OfflinePdfGenerator.jsx   ← Client-side instant PDF preview
├── .env.example                 ← Environment variable template
├── vercel.json                  ← Vercel deployment configuration
├── package.json                 ← Dependencies and scripts
├── vite.config.js               ← Vite build configuration
├── START_SERVERS.bat            ← One-click local startup
└── docs/
    └── SDA_FINAL_REPORT.md      ← This document
```

---

*End of Report*
