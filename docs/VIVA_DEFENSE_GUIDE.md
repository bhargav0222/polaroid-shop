# Viva Voce — Defense Guide

Quick-reference answers for faculty questions during the final SDA project review.

---

### Q: Why did you choose SQLite for a production e-commerce application?

We use **Turso**, a cloud-hosted, edge-replicated SQLite service. Unlike traditional SQLite which is a single local file, Turso provides:
- Managed cloud hosting with automatic backups
- Edge replicas for low-latency reads globally
- LibSQL wire protocol compatible with serverless environments (Vercel)

Our order volume (tens of orders per day, not thousands per second) fits perfectly within SQLite's write concurrency model. PostgreSQL or MySQL would require provisioning and managing a separate database server — unnecessary operational overhead for this scale.

---

### Q: How does your system handle 50 students uploading 20 photos simultaneously?

Three mechanisms work together:

1. **Client-side compression** — `browser-image-compression` reduces each photo from 5–15 MB to ~500 KB *before* upload. This cuts total upload payload by 90%.

2. **Memory-based upload** — Multer uses `memoryStorage()`, streaming file buffers directly to cloud APIs without writing to disk. This avoids disk I/O bottlenecks.

3. **Parallel cloud uploads** — `Promise.allSettled` uploads all photos to Google Drive concurrently. A 20-photo order completes in the time of one upload, not twenty sequential ones.

4. **Rate limiting** — 10 order submissions per 15 minutes per IP prevents any single user from monopolizing server resources.

---

### Q: Why split storage across Google Drive and Cloudinary instead of using one service?

Different asset types have different access patterns:

- **Customer photos** (5–20 per order, large files) → **Google Drive**: The admin needs to browse, preview, and download photos for physical printing. Drive's native folder UI provides this without building a custom file manager. Free 15 GB storage.

- **Payment screenshots** (1 per order, needs fast load) → **Cloudinary**: Admin needs to quickly verify payments while reviewing orders. Cloudinary auto-optimizes images and serves them from edge CDN nodes with ~50ms latency. Embedding a Cloudinary URL in an `<img>` tag loads instantly.

Using Drive for screenshots would be slow (Drive viewer is heavy). Using Cloudinary for all photos would exhaust the free tier quickly.

---

### Q: What happens if Google Drive is down or credentials are missing?

The system **degrades gracefully**. The `googleDrive.js` module has a built-in mock mode:

```javascript
if (!credentialsJson) {
  console.warn('[GoogleDrive] Running in mock mode – uploads will be skipped.');
  return false;
}
```

When Drive is unavailable:
- Order is still saved to the database
- Payment screenshot is still uploaded to Cloudinary
- Mock folder/file IDs are generated so the data model remains consistent
- Admin can manually request photos from the customer if needed

The order flow never breaks — Drive uploads are a best-effort enhancement.

---

### Q: Explain your security implementation.

**Defense in depth** — multiple independent security layers:

| Layer | Mechanism |
|-------|-----------|
| Network | Helmet.js sets 11 security headers (HSTS, CSP, X-Frame-Options, etc.) |
| Rate limiting | Three independent limiters — global (500/15min), orders (10/15min), admin login (5/15min) |
| Authentication | SHA-256 password hashing with `crypto.timingSafeEqual` to prevent timing attacks |
| Sessions | JWT with 24-hour expiry; Bearer token in Authorization header |
| Input | All user strings sanitized — `<>` stripped to prevent XSS injection |
| Files | MIME type whitelist (JPEG/PNG/WebP only); UUID filenames prevent path traversal |
| Data | UTR uniqueness check prevents duplicate payment submissions |

---

### Q: Why Vercel instead of a traditional VPS?

| Concern | Vercel | VPS |
|---------|--------|-----|
| Deployment | `git push` → auto-deploy | SSH → pull → build → restart |
| HTTPS | Automatic | Manual cert management |
| Scaling | Auto per-request | Manual capacity planning |
| Cost | Free for this traffic | ~$5–12/month |
| Downtime risk | Zero-downtime deploys | Rolling restart needed |

The trade-off: Vercel functions are stateless, so `setInterval`-based cleanup jobs only run when the server process is active. For pure serverless, we'd need an external cron (Vercel Cron or GitHub Actions).

---

### Q: What design patterns did you implement? Can you name them in the code?

| Pattern | Location | Purpose |
|---------|----------|---------|
| **Adapter** | `googleDrive.js`, `cloudinaryConfig.js` | Wrap vendor APIs behind clean application interfaces |
| **Facade / Orchestrator** | `uploadOrchestrator.js` | Single entry point for complex multi-cloud upload workflow |
| **Singleton** | `driveClient` variable, `tursoClient` | One authenticated client instance shared across all requests |
| **Strategy** | Server PDF (`pdfGenerator.js`) vs Client PDF (`OfflinePdfGenerator.jsx`) | Interchangeable rendering strategies for different environments |
| **Decorator / Chain** | Express middleware pipeline | Composable cross-cutting concerns (compression → security → rate limit → auth → handler) |
| **State** | Order `status` field lifecycle | Defines valid state transitions and drives UI behavior |

---

### Q: How would you scale this if you had 10,000 orders per day?

1. **Database** → Turso already supports edge replicas; for write scaling, migrate to PlanetScale (MySQL) or Supabase (PostgreSQL) with connection pooling
2. **Storage** → Switch photos from Google Drive to Cloudflare R2 or AWS S3 (cheaper at scale, API-first)
3. **Compute** → Vercel handles auto-scaling natively; alternatively, deploy to a container platform (Railway, Fly.io) for persistent processes
4. **Queue** → Add a message queue (BullMQ/Redis) to decouple order submission from cloud uploads — return 201 immediately and process uploads asynchronously
5. **CDN** → Already in place (Vercel CDN + Cloudinary edge)

---

### Q: What is the 5 PM cutoff logic and why is it important?

It's a **batch processing optimization** for physical print operations:

- Orders before 5:00 PM IST → grouped into today's batch → delivered tomorrow
- Orders after 5:00 PM IST → grouped into tomorrow's batch → delivered day after tomorrow

The `calculateDeliveryInfo()` function in `database.js` uses `Intl.DateTimeFormat` with `Asia/Kolkata` timezone to determine the current IST time reliably, regardless of the server's physical timezone (important for Vercel's global infrastructure).

This creates predictable daily print runs for the store operator and clear delivery expectations for students.

---

*Keep answers concise during viva. Point to specific files and line numbers when asked to show code.*
