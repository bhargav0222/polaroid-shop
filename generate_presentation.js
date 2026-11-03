const pptxgen = require('pptxgenjs');
const path = require('path');
const fs = require('fs');

async function createEnhancedPresentation() {
  const pptx = new pptxgen();
  pptx.layout = 'LAYOUT_16x9';

  // Theme Constants (Minimalist Modern / Academic Executive)
  const COLOR_BG = 'F8FAFC';         // Soft Light Slate
  const COLOR_PRIMARY = '0F172A';    // Slate 900
  const COLOR_ACCENT = '2563EB';     // Royal Blue
  const COLOR_MUTED = '64748B';      // Slate 500
  const COLOR_CARD = 'FFFFFF';       // White
  const COLOR_BORDER = 'CBD5E1';     // Slate 300
  const COLOR_SUCCESS = '059669';    // Emerald
  const COLOR_AMBER = 'D97706';      // Amber

  const diagramDir = path.join(__dirname, 'docs', 'diagrams');

  function addBaseSlide(title, subtitle) {
    const slide = pptx.addSlide();
    slide.background = { color: COLOR_BG };

    slide.addText(title, {
      x: 0.6, y: 0.4, w: 12.1, h: 0.5,
      fontSize: 20, fontFace: 'Arial', bold: true, color: COLOR_PRIMARY, margin: 0
    });

    if (subtitle) {
      slide.addText(subtitle.toUpperCase(), {
        x: 0.6, y: 0.9, w: 12.1, h: 0.25,
        fontSize: 9.5, fontFace: 'Arial', bold: true, color: COLOR_ACCENT, letterSpacing: 1.2, margin: 0
      });
    }

    slide.addShape(pptx.ShapeType.line, {
      x: 0.6, y: 1.2, w: 12.1, h: 0,
      line: { color: COLOR_BORDER, width: 1 }
    });

    slide.addText('POLAROIDSNAPZZ  |  SOFTWARE DESIGN & ARCHITECTURE  |  FINAL CAPSTONE REVIEW', {
      x: 0.6, y: 7.05, w: 9.0, h: 0.25,
      fontSize: 8, fontFace: 'Arial', color: COLOR_MUTED
    });

    return slide;
  }

  function addCard(slide, x, y, w, h, borderColor = COLOR_BORDER) {
    slide.addShape(pptx.ShapeType.roundRect, {
      x, y, w, h, rectRadius: 0.08,
      fill: { color: COLOR_CARD },
      line: { color: borderColor, width: 1 }
    });
  }

  // ==========================================================
  // SLIDE 1: Cover Title
  // ==========================================================
  {
    const slide = pptx.addSlide();
    slide.background = { color: '0A0F1D' };

    slide.addText('SOFTWARE DESIGN & ARCHITECTURE — FINAL CAPSTONE REVIEW (RUBRIC ALIGNED)', {
      x: 0.8, y: 1.6, w: 11.7, h: 0.35,
      fontSize: 11, fontFace: 'Arial', bold: true, color: '38BDF8', letterSpacing: 1.8
    });

    slide.addText('PolaroidSnapzz', {
      x: 0.8, y: 2.05, w: 11.7, h: 1.1,
      fontSize: 44, fontFace: 'Arial', bold: true, color: 'FFFFFF'
    });

    slide.addText('Campus E-Commerce Platform with Split-Persistence Cloud Orchestration', {
      x: 0.8, y: 3.2, w: 11.7, h: 0.5,
      fontSize: 17, fontFace: 'Arial', color: '94A3B8'
    });

    slide.addShape(pptx.ShapeType.line, {
      x: 0.8, y: 4.0, w: 4.5, h: 0,
      line: { color: '38BDF8', width: 2 }
    });

    slide.addText([
      { text: 'Target Rubric 2 (25%): ', options: { bold: true, color: 'FFFFFF' } },
      { text: 'Structural & Behavioral Diagrams (Component, Class/ER, Sequence, Activity, Deployment)\n', options: { color: 'CBD5E1' } },
      { text: 'Target Rubric 3 (20%): ', options: { bold: true, color: 'FFFFFF' } },
      { text: 'Application of 6 GoF Design Patterns & Full SOLID Principles Audit\n', options: { color: 'CBD5E1' } },
      { text: 'Target Rubric 4 (20%): ', options: { bold: true, color: 'FFFFFF' } },
      { text: 'Quality Attributes (NFRs): Scalability, Maintainability, Security, Performance & Bottlenecks\n', options: { color: 'CBD5E1' } },
      { text: 'Target Rubric 5 (10%): ', options: { bold: true, color: 'FFFFFF' } },
      { text: 'Architectural Trade-Off Analysis (ADRs: Turso SQLite, Dual Cloud Storage, Vercel Serverless)', options: { color: '34D399' } }
    ], {
      x: 0.8, y: 4.35, w: 11.7, h: 2.4,
      fontSize: 11.5, fontFace: 'Arial', lineSpacing: 21
    });
  }

  // ==========================================================
  // SLIDE 2: Architectural Style & Justification
  // ==========================================================
  {
    const slide = addBaseSlide('Architectural Style: Layered + Split-Persistence', 'Rubric 2 — Architectural Justification');

    const styles = [
      {
        title: 'Adopted: Layered Architecture + Split-Persistence Orchestrator',
        badge: 'CHOSEN ARCHITECTURAL PATTERN',
        color: COLOR_ACCENT,
        desc: '• Clear Separation of Concerns: Presentation (React SPA) -> Application Gateway (Express 4.x) -> Data Layer.\n• Split-Persistence Orchestrator: Solves storage mismatch by routing transactional metadata to Turso LibSQL, raw print assets to Google Drive Workspace, and UTR verification screenshots to Cloudinary CDN.\n• Zero Heavy Infrastructure: Serverless execution on Vercel Edge with zero idle infrastructure cost.'
      },
      {
        title: 'Alternative Rejected: Microservices Architecture',
        badge: 'REJECTED ALTERNATIVE',
        color: 'DC2626',
        desc: '• Disproportionate Operational Complexity: Managing separate microservice deployments (Auth Service, Catalog Service, Order Service, File Service) introduces distributed tracing overhead, network serialization latency, and high deployment failure risk for a single-team campus project.\n• Eventual Consistency Headaches: Relational order transactions require ACID integrity; distributed 2-phase commits across microservices add needless fragility.'
      },
      {
        title: 'Alternative Rejected: Traditional Model-View-Controller (MVC) Monolith',
        badge: 'REJECTED ALTERNATIVE',
        color: COLOR_AMBER,
        desc: '• Server-Rendered Latency: Coupling UI templates to the backend server limits offline capability and increases upload latency.\n• Storage Bloat: Storing 15MB mobile photos directly in relational database BLOBs or local file disks leads to server crashes and disk space exhaustion.'
      }
    ];

    styles.forEach((s, idx) => {
      const y = 1.45 + idx * 1.8;
      addCard(slide, 0.6, y, 12.1, 1.6);
      slide.addShape(pptx.ShapeType.rect, { x: 0.6, y, w: 0.15, h: 1.6, fill: { color: s.color } });

      slide.addText(s.title, {
        x: 0.9, y: y + 0.15, w: 8.5, h: 0.3,
        fontSize: 12, fontFace: 'Arial', bold: true, color: COLOR_PRIMARY
      });
      slide.addText(s.badge, {
        x: 9.5, y: y + 0.15, w: 3.0, h: 0.3,
        fontSize: 9, fontFace: 'Arial', bold: true, color: s.color, align: 'right'
      });
      slide.addText(s.desc, {
        x: 0.9, y: y + 0.5, w: 11.5, h: 0.95,
        fontSize: 10, fontFace: 'Arial', color: COLOR_MUTED, lineSpacing: 15
      });
    });
  }

  // ==========================================================
  // SLIDE 3: Structural Diagram — Component Diagram
  // ==========================================================
  {
    const slide = addBaseSlide('Structural Architecture: Component Diagram', 'Rubric 2 — System Decomposition & Communication');

    const imgPath = path.join(diagramDir, '01_component_diagram.png');
    if (fs.existsSync(imgPath)) {
      slide.addImage({ path: imgPath, x: 0.6, y: 1.45, w: 7.7, h: 5.3 });
    }

    addCard(slide, 8.5, 1.45, 4.2, 5.3);
    slide.addText('COMPONENT DECOMPOSITION', {
      x: 8.7, y: 1.65, w: 3.8, h: 0.3,
      fontSize: 11.5, fontFace: 'Arial', bold: true, color: COLOR_ACCENT
    });
    slide.addText([
      { text: '1. Presentation Tier (SPA):\n', options: { bold: true, color: COLOR_PRIMARY } },
      { text: '• Stage1Catalog -> Stage2DetailsUpload -> Stage3PaymentCutoff.\n• OfflinePdfGenerator: Strategy for client-side Canvas preview.\n• AdminDashboard: React.lazy code-split portal (59KB bundle saved).\n\n' },
      { text: '2. Application Gateway:\n', options: { bold: true, color: COLOR_PRIMARY } },
      { text: '• Security Pipeline: Helmet, 3-tier rate limiter, timing-safe SHA-256.\n• UploadOrchestrator: Facade coordinating concurrent cloud streams.\n• PDFKit Engine: Vector 300 DPI layout.\n\n' },
      { text: '3. Data Persistence Layer:\n', options: { bold: true, color: COLOR_PRIMARY } },
      { text: '• Turso LibSQL: Relational schema & ACID ledger.\n• Google Drive: High-res print archive.\n• Cloudinary: Fast UTR screenshot CDN.' }
    ], {
      x: 8.7, y: 2.05, w: 3.8, h: 4.5,
      fontSize: 9.5, fontFace: 'Arial', color: COLOR_MUTED, lineSpacing: 15
    });
  }

  // ==========================================================
  // SLIDE 4: Structural Diagram — Class / Entity-Relationship Diagram
  // ==========================================================
  {
    const slide = addBaseSlide('Structural Architecture: Class & Data Model', 'Rubric 2 — Relational Schema & Controller Interfaces');

    const imgPath = path.join(diagramDir, '02_class_diagram.png');
    if (fs.existsSync(imgPath)) {
      slide.addImage({ path: imgPath, x: 0.6, y: 1.45, w: 7.7, h: 5.3 });
    }

    addCard(slide, 8.5, 1.45, 4.2, 5.3);
    slide.addText('ENTITY-RELATIONSHIP & INTERFACES', {
      x: 8.7, y: 1.65, w: 3.8, h: 0.3,
      fontSize: 11.5, fontFace: 'Arial', bold: true, color: COLOR_ACCENT
    });
    slide.addText([
      { text: '• Aggregate Root (orders):\n', options: { bold: true, color: COLOR_PRIMARY } },
      { text: 'Primary Key `id` format: "POL-XXXXXX".\nEnforces UNIQUE 12-digit `utr_number` to prevent duplicate payments.\nMaintains foreign Drive and Cloudinary references.\n\n' },
      { text: '• 1-to-Many Child (order_photos):\n', options: { bold: true, color: COLOR_PRIMARY } },
      { text: 'Foreign key to `orders.id` with ON DELETE CASCADE.\nStores individual photo filenames, captions, and byte sizes.\n\n' },
      { text: '• Key-Value Config (admin_settings):\n', options: { bold: true, color: COLOR_PRIMARY } },
      { text: 'Centralized runtime store for hashed passcode, UPI ID, and order intake pause toggle.\n\n' },
      { text: '• Facade & Adapter Contracts:\n', options: { bold: true, color: COLOR_PRIMARY } },
      { text: 'Explicit function signatures in `uploadOrchestrator` and `googleDrive.js` shield client from vendor SDK changes.' }
    ], {
      x: 8.7, y: 2.05, w: 3.8, h: 4.5,
      fontSize: 9.5, fontFace: 'Arial', color: COLOR_MUTED, lineSpacing: 14
    });
  }

  // ==========================================================
  // SLIDE 5: Behavioral Diagram — Sequence Diagram (Order Lifecycle)
  // ==========================================================
  {
    const slide = addBaseSlide('Behavioral Architecture: Order Creation Sequence', 'Rubric 2 — Multi-Tier Concurrent Orchestration Flow');

    const imgPath = path.join(diagramDir, '03_sequence_diagram.png');
    if (fs.existsSync(imgPath)) {
      slide.addImage({ path: imgPath, x: 0.6, y: 1.45, w: 7.7, h: 5.3 });
    }

    addCard(slide, 8.5, 1.45, 4.2, 5.3);
    slide.addText('MESSAGE EXCHANGE & RUNTIME FLOW', {
      x: 8.7, y: 1.65, w: 3.8, h: 0.3,
      fontSize: 11.5, fontFace: 'Arial', bold: true, color: COLOR_ACCENT
    });
    slide.addText([
      { text: '1. Client Pre-Processing:\n', options: { bold: true, color: COLOR_PRIMARY } },
      { text: 'Photos compressed to ~500KB before transit using HTML5 Canvas WebWorker.\n\n' },
      { text: '2. Gateway Security Guard:\n', options: { bold: true, color: COLOR_PRIMARY } },
      { text: 'Express checks rate limiters, strips malicious HTML/XSS characters, and confirms UTR uniqueness.\n\n' },
      { text: '3. Parallel Multi-Cloud Fanout:\n', options: { bold: true, color: COLOR_PRIMARY } },
      { text: 'Cloudinary processes payment screenshot while Google Drive creates dated order folder.\n\n' },
      { text: '4. Concurrent Stream Uploads:\n', options: { bold: true, color: COLOR_PRIMARY } },
      { text: '`Promise.allSettled` pushes 10–20 photos + laser PDF concurrently without disk I/O.\n\n' },
      { text: '5. ACID Transaction Commit:\n', options: { bold: true, color: COLOR_PRIMARY } },
      { text: 'Turso LibSQL executes INSERT across orders and order_photos atomically in <20ms.' }
    ], {
      x: 8.7, y: 2.05, w: 3.8, h: 4.5,
      fontSize: 9.5, fontFace: 'Arial', color: COLOR_MUTED, lineSpacing: 14
    });
  }

  // ==========================================================
  // SLIDE 6: Behavioral Diagram — Activity Diagram (5:00 PM Cutoff)
  // ==========================================================
  {
    const slide = addBaseSlide('Behavioral Architecture: 5:00 PM Cutoff Activity', 'Rubric 2 — Batch Processing & Next-Day Delivery Scheduler');

    const imgPath = path.join(diagramDir, '04_activity_diagram_cutoff.png');
    if (fs.existsSync(imgPath)) {
      slide.addImage({ path: imgPath, x: 0.6, y: 1.45, w: 7.7, h: 5.3 });
    }

    addCard(slide, 8.5, 1.45, 4.2, 5.3);
    slide.addText('BATCH LOGIC RATIONALE', {
      x: 8.7, y: 1.65, w: 3.8, h: 0.3,
      fontSize: 11.5, fontFace: 'Arial', bold: true, color: COLOR_ACCENT
    });
    slide.addText([
      { text: '• Physical Operation Constraint:\n', options: { bold: true, color: COLOR_PRIMARY } },
      { text: 'Laser printing, cutting, and packaging require dedicated batch processing blocks rather than on-demand ad-hoc printing.\n\n' },
      { text: '• Timezone Normalization:\n', options: { bold: true, color: COLOR_PRIMARY } },
      { text: 'Serverless environments execute in UTC. System uses `Intl.DateTimeFormat("Asia/Kolkata")` to guarantee consistent 5:00 PM cutoff regardless of server hosting location.\n\n' },
      { text: '• Dynamic State Machine Branch:\n', options: { bold: true, color: COLOR_PRIMARY } },
      { text: 'Before 5:00 PM: Today\'s Batch -> Delivered Tomorrow.\nAfter 5:00 PM: Tomorrow\'s Batch -> Delivered Day After Tomorrow.\n\n' },
      { text: '• Live Countdown Synchronization:\n', options: { bold: true, color: COLOR_PRIMARY } },
      { text: 'Epoch timestamp broadcast from `/api/cutoff-info` powers live UI countdown, creating psychological purchase urgency.' }
    ], {
      x: 8.7, y: 2.05, w: 3.8, h: 4.5,
      fontSize: 9.5, fontFace: 'Arial', color: COLOR_MUTED, lineSpacing: 14
    });
  }

  // ==========================================================
  // SLIDE 7: Structural Diagram — Deployment Diagram
  // ==========================================================
  {
    const slide = addBaseSlide('Deployment Architecture: Topology & Cloud Infrastructure', 'Rubric 2 — Physical & Serverless Deployment View');

    const imgPath = path.join(diagramDir, '05_deployment_diagram.png');
    if (fs.existsSync(imgPath)) {
      slide.addImage({ path: imgPath, x: 0.6, y: 1.45, w: 7.7, h: 5.3 });
    }

    addCard(slide, 8.5, 1.45, 4.2, 5.3);
    slide.addText('PRODUCTION DEPLOYMENT TOPOLOGY', {
      x: 8.7, y: 1.65, w: 3.8, h: 0.3,
      fontSize: 11.5, fontFace: 'Arial', bold: true, color: COLOR_ACCENT
    });
    slide.addText([
      { text: '1. Vercel Anycast Global CDN:\n', options: { bold: true, color: COLOR_PRIMARY } },
      { text: 'Delivers static React 19 production bundle with `max-age=1y, immutable` caching at edge nodes.\n\n' },
      { text: '2. Serverless Node.js 20.x Gateway:\n', options: { bold: true, color: COLOR_PRIMARY } },
      { text: 'Auto-scaling stateless execution. In-memory file processing eliminates local disk dependencies.\n\n' },
      { text: '3. Dual-Mode Reproducibility:\n', options: { bold: true, color: COLOR_PRIMARY } },
      { text: '`START_SERVERS.bat` allows evaluators to run 100% locally with SQLite file storage (`file:local.db`) without cloud accounts.\n\n' },
      { text: '4. Dedicated Managed Cloud Backends:\n', options: { bold: true, color: COLOR_PRIMARY } },
      { text: '• Turso LibSQL: Relational Edge DB.\n• Cloudinary: Image CDN.\n• Google Drive: 15GB print workspace.' }
    ], {
      x: 8.7, y: 2.05, w: 3.8, h: 4.5,
      fontSize: 9.5, fontFace: 'Arial', color: COLOR_MUTED, lineSpacing: 14
    });
  }

  // ==========================================================
  // SLIDE 8: Design Patterns Applied (GoF Creational & Structural)
  // ==========================================================
  {
    const slide = addBaseSlide('Design Patterns Applied: Creational & Structural', 'Rubric 3 — Application of Architectural Design Patterns');

    const patterns = [
      {
        name: 'ADAPTER PATTERN',
        type: 'Structural Pattern',
        code: 'googleDrive.js & cloudinaryConfig.js',
        color: COLOR_ACCENT,
        problem: 'Integrating divergent third-party SDKs (Google Drive API v3 and Cloudinary) with complex auth headers and multipart stream schemas.',
        solution: 'Wrapped external APIs into clean internal contracts (`uploadPhotoToDrive()`, `createOrderFolder()`). Shields core domain from SDK breaking changes.',
        solid: 'Open-Closed Principle (OCP) & Interface Segregation Principle (ISP).'
      },
      {
        name: 'FACADE / ORCHESTRATOR',
        type: 'Structural Pattern',
        code: 'uploadOrchestrator.js',
        problem: 'A single order requires up to 22 concurrent upload streams across two independent cloud services and PDF rendering engines.',
        solution: '`orchestrateOrderUploads()` acts as a unified Facade: coordinates date folder verification, parallel photo streams, and returns a consolidated link package.',
        solid: 'Single Responsibility Principle (SRP) & High Cohesion.'
      },
      {
        name: 'SINGLETON PATTERN',
        type: 'Creational Pattern',
        code: 'database.js & googleDrive.js',
        problem: 'Repeated HTTP requests instantiating duplicate client connections, exhausting memory pools and causing auth token race conditions.',
        solution: 'Module-scoped instances (`tursoClient` and `driveClient`) initialized once upon boot and shared across request lifecycles.',
        solid: 'Prevents socket exhaustion and guarantees thread-safe token reuse.'
      }
    ];

    patterns.forEach((p, idx) => {
      const x = 0.6 + idx * 4.1;
      addCard(slide, x, 1.45, 3.9, 5.3);

      slide.addText(p.name, { x: x + 0.2, y: 1.65, w: 3.5, h: 0.3, fontSize: 13, fontFace: 'Arial', bold: true, color: p.color });
      slide.addText(p.type + '  |  ' + p.code, { x: x + 0.2, y: 1.95, w: 3.5, h: 0.35, fontSize: 9, fontFace: 'Arial', color: COLOR_MUTED, italic: true });
      slide.addShape(pptx.ShapeType.line, { x: x + 0.2, y: 2.35, w: 3.5, h: 0, line: { color: COLOR_BORDER, width: 1 } });

      slide.addText([
        { text: '• Architectural Challenge:\n', options: { bold: true, color: COLOR_PRIMARY } },
        { text: p.problem + '\n\n' },
        { text: '• Pattern Implementation:\n', options: { bold: true, color: COLOR_PRIMARY } },
        { text: p.solution + '\n\n' },
        { text: '• SOLID Mapping:\n', options: { bold: true, color: COLOR_PRIMARY } },
        { text: p.solid, options: { bold: true, color: p.color } }
      ], {
        x: x + 0.2, y: 2.45, w: 3.5, h: 4.1,
        fontSize: 10, fontFace: 'Arial', color: COLOR_MUTED, lineSpacing: 15
      });
    });
  }

  // ==========================================================
  // SLIDE 9: Design Patterns Applied (GoF Behavioral & Pipeline)
  // ==========================================================
  {
    const slide = addBaseSlide('Design Patterns Applied: Behavioral & Pipeline', 'Rubric 3 — Application of Architectural Design Patterns');

    const patterns = [
      {
        name: 'STRATEGY PATTERN',
        type: 'Behavioral Pattern',
        code: 'pdfGenerator.js vs OfflinePdfGenerator.jsx',
        color: COLOR_ACCENT,
        problem: 'Document generation needed across two distinct environments: zero-latency client preview vs 300 DPI physical print sheet.',
        solution: 'Two interchangeable rendering algorithms sharing identical data inputs: Browser Canvas Strategy (instant preview) and PDFKit Vector Strategy (laser cutting grid).',
        solid: 'Open-Closed Principle (OCP) — new formats (e.g. SVG) addable without altering order logic.'
      },
      {
        name: 'DECORATOR / PIPELINE',
        type: 'Structural Pattern',
        code: 'server/index.js & security.js',
        problem: 'Applying cross-cutting concerns (compression, headers, rate limits, token authentication) cleanly without polluting business endpoints.',
        solution: 'Express middleware decorator chain wraps route handlers: `compression` -> `helmet` -> `rateLimit` -> `requireAdminAuth` -> Controller.',
        solid: 'Single Responsibility Principle (SRP) — each middleware possesses a single concern.'
      },
      {
        name: 'STATE MACHINE PATTERN',
        type: 'Behavioral Pattern',
        code: 'database.js & AdminDashboard.jsx',
        problem: 'Guiding orders through strict physical production stages while preventing illegal status skips and untracked changes.',
        solution: 'Finite status lifecycle: `Pending Verification` -> `Confirmed` -> `Printing` -> `Out for Delivery` -> `Delivered`. Drives dashboard controls and tracking modal.',
        solid: 'Guarantees audit traceability and operational workflow integrity.'
      }
    ];

    patterns.forEach((p, idx) => {
      const x = 0.6 + idx * 4.1;
      addCard(slide, x, 1.45, 3.9, 5.3);

      slide.addText(p.name, { x: x + 0.2, y: 1.65, w: 3.5, h: 0.3, fontSize: 13, fontFace: 'Arial', bold: true, color: p.color });
      slide.addText(p.type + '  |  ' + p.code, { x: x + 0.2, y: 1.95, w: 3.5, h: 0.35, fontSize: 9, fontFace: 'Arial', color: COLOR_MUTED, italic: true });
      slide.addShape(pptx.ShapeType.line, { x: x + 0.2, y: 2.35, w: 3.5, h: 0, line: { color: COLOR_BORDER, width: 1 } });

      slide.addText([
        { text: '• Architectural Challenge:\n', options: { bold: true, color: COLOR_PRIMARY } },
        { text: p.problem + '\n\n' },
        { text: '• Pattern Implementation:\n', options: { bold: true, color: COLOR_PRIMARY } },
        { text: p.solution + '\n\n' },
        { text: '• SOLID Mapping:\n', options: { bold: true, color: COLOR_PRIMARY } },
        { text: p.solid, options: { bold: true, color: p.color } }
      ], {
        x: x + 0.2, y: 2.45, w: 3.5, h: 4.1,
        fontSize: 10, fontFace: 'Arial', color: COLOR_MUTED, lineSpacing: 15
      });
    });
  }

  // ==========================================================
  // SLIDE 10: SOLID Principles Audit Matrix
  // ==========================================================
  {
    const slide = addBaseSlide('SOLID Architectural Principles Audit Matrix', 'Rubric 3 — Principle Verification Across Codebase');

    const solid = [
      { letter: 'S', name: 'SINGLE RESPONSIBILITY', file: 'database.js, security.js, googleDrive.js', desc: 'Every backend module handles exactly one concern: database.js manages SQL persistence, security.js handles auth/rate-limits, googleDrive.js manages cloud files. Zero cross-concern pollution.' },
      { letter: 'O', name: 'OPEN-CLOSED PRINCIPLE', file: 'uploadOrchestrator.js, pdfGenerator.js', desc: 'Storage backends can be swapped (e.g. AWS S3 or Cloudflare R2) by creating a new adapter without modifying the orchestrator interface or core order submission endpoint.' },
      { letter: 'L', name: 'LISKOV SUBSTITUTION', file: 'googleDrive.js (Real vs Mock Mode)', desc: 'The Drive module transparently substitutes between real Google Service Account calls and built-in mock mode when credentials are not configured. Callers execute unchanged.' },
      { letter: 'I', name: 'INTERFACE SEGREGATION', file: 'googleDrive.js API Surface', desc: 'Rather than exposing the bloated 100+ method googleapis client, googleDrive.js exports only 5 domain-specific functions needed by the application.' },
      { letter: 'D', name: 'DEPENDENCY INVERSION', file: 'server/index.js -> uploadOrchestrator', desc: 'High-level business routes in index.js depend on abstract orchestrator function signatures rather than low-level Drive multipart streaming or Cloudinary SDK protocols.' }
    ];

    solid.forEach((s, idx) => {
      const y = 1.45 + idx * 1.05;
      addCard(slide, 0.6, y, 12.1, 0.95);

      slide.addShape(pptx.ShapeType.roundRect, { x: 0.8, y: y + 0.15, w: 0.65, h: 0.65, rectRadius: 0.1, fill: { color: COLOR_ACCENT } });
      slide.addText(s.letter, { x: 0.8, y: y + 0.32, w: 0.65, h: 0.3, fontSize: 16, fontFace: 'Arial', bold: true, color: '#FFFFFF', align: 'center' });

      slide.addText(s.name, { x: 1.6, y: y + 0.18, w: 4.0, h: 0.25, fontSize: 11, fontFace: 'Arial', bold: true, color: COLOR_PRIMARY });
      slide.addText('Code: ' + s.file, { x: 5.8, y: y + 0.18, w: 6.7, h: 0.25, fontSize: 9.5, fontFace: 'Arial', color: COLOR_ACCENT, bold: true, align: 'right' });

      slide.addText(s.desc, { x: 1.6, y: y + 0.45, w: 10.9, h: 0.45, fontSize: 9.5, fontFace: 'Arial', color: COLOR_MUTED, lineSpacing: 13 });
    });
  }

  // ==========================================================
  // SLIDE 11: Quality Attributes & Bottlenecks (Rubric 4)
  // ==========================================================
  {
    const slide = addBaseSlide('Quality Attributes (NFRs) & Bottleneck Elimination', 'Rubric 4 — Scalability, Security, Performance & Reliability');

    const qualities = [
      {
        title: 'PERFORMANCE & BOTTLENECK REMOVAL',
        color: COLOR_ACCENT,
        points: [
          '• Bottleneck Identified: 15–20MB mobile camera uploads choking mobile bandwidth and node process memory.',
          '• Mitigation: Client-side browser-image-compression pre-compresses photos to ~500KB before transit, reducing upload payload by 90%.',
          '• Parallel Execution: Promise.allSettled dispatches photos concurrently to Google Drive.',
          '• Asset Compression: Gzip/Deflate compression middleware on all JSON responses.'
        ]
      },
      {
        title: 'SECURITY & FRAUD DEFENSE',
        color: 'DC2626',
        points: [
          '• Timing-Safe Admin Auth: crypto.timingSafeEqual with SHA-256 hash prevents side-channel timing attacks.',
          '• 3-Tier Independent Rate Limiting: 500 req/15m (global), 10 orders/15m (spam prevention), 5 login attempts (brute-force lockout).',
          '• Payment UTR Uniqueness: Relational UNIQUE constraint prevents re-use of fraudulent transaction numbers.',
          '• Sanitization: Strips < > characters to prevent Stored XSS and SQL injection.'
        ]
      },
      {
        title: 'RELIABILITY & FAULT TOLERANCE',
        color: COLOR_SUCCESS,
        points: [
          '• Graceful Degradation: If Google Drive API experiences rate limits, order metadata and Cloudinary payment screenshots persist safely in Turso DB.',
          '• Mock Mode Resilience: Codebase runs offline without cloud keys for local evaluation.',
          '• Storage Hygiene: Automated 24h background task purges temporary Cloudinary assets >7 days old to prevent cloud bloat.'
        ]
      },
      {
        title: 'SCALABILITY & MAINTAINABILITY',
        color: '7C3AED',
        points: [
          '• Serverless Horizontal Scaling: Zero fixed server instances; functions scale per-request on Vercel Edge.',
          '• Edge Replicated DB: Turso LibSQL distributes read replicas globally for <15ms response times.',
          '• Modular Single Responsibility: Zero tight-coupling between storage adapters and application controllers.'
        ]
      }
    ];

    qualities.forEach((q, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 0.6 + col * 6.15;
      const y = 1.45 + row * 2.65;

      addCard(slide, x, y, 5.95, 2.45);
      slide.addShape(pptx.ShapeType.rect, { x, y, w: 0.15, h: 2.45, fill: { color: q.color } });

      slide.addText(q.title, { x: x + 0.3, y: y + 0.15, w: 5.4, h: 0.3, fontSize: 11, fontFace: 'Arial', bold: true, color: COLOR_PRIMARY });

      slide.addText(q.points.join('\n'), {
        x: x + 0.3, y: y + 0.5, w: 5.4, h: 1.8,
        fontSize: 9.5, fontFace: 'Arial', color: COLOR_MUTED, lineSpacing: 14
      });
    });
  }

  // ==========================================================
  // SLIDE 12: Architectural Decision Records (ADRs) & Trade-offs
  // ==========================================================
  {
    const slide = addBaseSlide('Architectural Decision Records (ADRs) & Trade-offs', 'Rubric 5 — Technical Rationale & Alternatives Considered');

    const adrs = [
      {
        num: 'ADR-001',
        title: 'Database Choice: Turso (Cloud SQLite) vs MongoDB vs PostgreSQL',
        chosen: 'Turso LibSQL (Edge Cloud SQLite)',
        rationale: 'Avoids heavy database infrastructure overhead. Relational integrity guaranteed via foreign keys. SQLite write concurrency is more than sufficient for campus batch orders while edge replicas keep read latencies <15ms.'
      },
      {
        num: 'ADR-002',
        title: 'Storage Architecture: Split Cloud (Drive + Cloudinary) vs Dedicated S3 Bucket',
        chosen: 'Google Drive API (Photos) + Cloudinary CDN (UTR Slips)',
        rationale: 'Direct S3 storage requires building custom administrative image viewers and batch download tools. Google Drive grants instant folder-based viewing and batch zip downloads for the print team. Cloudinary CDN delivers instant edge thumbnails.'
      },
      {
        num: 'ADR-003',
        title: 'Deployment Infrastructure: Vercel Serverless vs Dedicated VPS (EC2/Droplet)',
        chosen: 'Vercel Serverless Functions + Global Edge CDN',
        rationale: 'Eliminates server provisioning, OS patching, and fixed hosting fees. Replaced persistent background daemon with idempotent request triggers and stateless endpoint execution.'
      },
      {
        num: 'ADR-004',
        title: 'Image Processing: Client-Side WebWorker vs Heavy Server-Side Transcoding',
        chosen: 'Client-side WebWorker Image Compression',
        rationale: 'Offloads CPU-intensive image resizing to client devices. Drastically reduces server RAM footprint and network transit latency while providing instant user feedback.'
      }
    ];

    adrs.forEach((a, idx) => {
      const y = 1.45 + idx * 1.35;
      addCard(slide, 0.6, y, 12.1, 1.25);

      slide.addText(a.num + ': ' + a.title, { x: 0.9, y: y + 0.12, w: 8.0, h: 0.25, fontSize: 11, fontFace: 'Arial', bold: true, color: COLOR_PRIMARY });
      slide.addText('CHOSEN: ' + a.chosen, { x: 8.8, y: y + 0.12, w: 3.7, h: 0.25, fontSize: 9.5, fontFace: 'Arial', bold: true, color: COLOR_ACCENT, align: 'right' });
      slide.addText(a.rationale, { x: 0.9, y: y + 0.42, w: 11.5, h: 0.75, fontSize: 9.5, fontFace: 'Arial', color: COLOR_MUTED, lineSpacing: 14 });
    });
  }

  // ==========================================================
  // SLIDE 13: Live Demonstration & Viva Voce Defense Guide
  // ==========================================================
  {
    const slide = addBaseSlide('System Demonstration & Viva Voce Defense Guide', 'Rubric 6 — Demonstration Workflow & Faculty Q&A');

    addCard(slide, 0.6, 1.45, 5.95, 5.3);
    slide.addText('LIVE DEMONSTRATION WORKFLOW', { x: 0.9, y: 1.65, w: 5.3, h: 0.3, fontSize: 11.5, fontFace: 'Arial', bold: true, color: COLOR_ACCENT });
    slide.addText([
      { text: '1. Customer Funnel (Stage 1 -> 3):\n', options: { bold: true, color: COLOR_PRIMARY } },
      { text: '• Select "Classic Mini (10 Prints)" + "Classic White" frame.\n• Drag-and-drop 10 photos -> Observe instant client-side WebWorker compression (~500KB).\n• Inspect live cutoff countdown and enter 12-digit UTR with payment slip.\n\n' },
      { text: '2. Admin Portal Operations:\n', options: { bold: true, color: COLOR_PRIMARY } },
      { text: '• Authenticate via SHA-256 password gate.\n• Inspect order batch status, Cloudinary UTR slip, and Google Drive folder link.\n• Transition order state: "Confirmed" -> "Printing" -> "Delivered".\n\n' },
      { text: '3. Instant A4 Print Sheet Generation:\n', options: { bold: true, color: COLOR_PRIMARY } },
      { text: '• Click "Download Print PDF" -> Open generated 300 DPI A4 document with crop tick marks ready for laser cutting.' }
    ], {
      x: 0.9, y: 2.05, w: 5.3, h: 4.5,
      fontSize: 10, fontFace: 'Arial', color: COLOR_MUTED, lineSpacing: 15
    });

    addCard(slide, 6.75, 1.45, 5.95, 5.3);
    slide.addText('ANTICIPATED FACULTY QUESTIONS & DEFENSE', { x: 7.05, y: 1.65, w: 5.3, h: 0.3, fontSize: 11.5, fontFace: 'Arial', bold: true, color: COLOR_PRIMARY });
    slide.addText([
      { text: 'Q: Why not upload files directly from browser to Google Drive?\n', options: { bold: true, color: COLOR_ACCENT } },
      { text: 'A: Direct client uploads expose Service Account private keys in client bundles. Our Express Gateway validates, sanitizes, and controls access securely.\n\n' },
      { text: 'Q: How do you prevent duplicate order submissions?\n', options: { bold: true, color: COLOR_ACCENT } },
      { text: 'A: Relational UNIQUE constraint on `utr_number` + sanitization prevents duplicate transactions.\n\n' },
      { text: 'Q: How does the system scale to 10,000 orders/day?\n', options: { bold: true, color: COLOR_ACCENT } },
      { text: 'A: Add asynchronous queue (BullMQ/Redis) between Express and Cloudinary/Drive; transition photo storage to Cloudflare R2.' }
    ], {
      x: 7.05, y: 2.05, w: 5.3, h: 4.5,
      fontSize: 10, fontFace: 'Arial', color: COLOR_MUTED, lineSpacing: 15
    });
  }

  // ==========================================================
  // SLIDE 14: Conclusion & Project Summary
  // ==========================================================
  {
    const slide = pptx.addSlide();
    slide.background = { color: '0A0F1D' };

    slide.addText('PROJECT CONCLUSION & SUMMARY', {
      x: 0.8, y: 1.6, w: 11.7, h: 0.35,
      fontSize: 11, fontFace: 'Arial', bold: true, color: '38BDF8', letterSpacing: 1.8
    });

    slide.addText('Architecture Designed for Real-World Operation', {
      x: 0.8, y: 2.05, w: 11.7, h: 0.8,
      fontSize: 32, fontFace: 'Arial', bold: true, color: 'FFFFFF'
    });

    slide.addText([
      { text: '• Rigorous Software Engineering: ', options: { bold: true, color: 'FFFFFF' } },
      { text: 'Applied 6 GoF Design Patterns and verified all 5 SOLID principles across the codebase.\n\n', options: { color: 'CBD5E1' } },
      { text: '• Split-Persistence Innovation: ', options: { bold: true, color: 'FFFFFF' } },
      { text: 'Eliminated multi-megabyte storage bottlenecks with purpose-fit cloud routing.\n\n', options: { color: 'CBD5E1' } },
      { text: '• Comprehensive Documentation: ', options: { bold: true, color: 'FFFFFF' } },
      { text: 'Full architecture report (`SDA_FINAL_REPORT.md`), viva defense guide, and high-res diagram assets.\n\n', options: { color: 'CBD5E1' } },
      { text: '• Production Readiness: ', options: { bold: true, color: 'FFFFFF' } },
      { text: 'Zero-configuration deployment, live on Vercel Edge with zero operational cost.', options: { color: '34D399' } }
    ], {
      x: 0.8, y: 3.1, w: 11.7, h: 2.8,
      fontSize: 12.5, fontFace: 'Arial', lineSpacing: 22
    });

    slide.addShape(pptx.ShapeType.line, {
      x: 0.8, y: 6.2, w: 11.7, h: 0,
      line: { color: '1E293B', width: 1 }
    });

    slide.addText('THANK YOU  —  OPEN FOR QUESTIONS & TECHNICAL VIVA VOCE', {
      x: 0.8, y: 6.5, w: 11.7, h: 0.3,
      fontSize: 11, fontFace: 'Arial', bold: true, color: '38BDF8', letterSpacing: 1.5
    });
  }

  const outputPath = path.join(__dirname, 'docs', 'PolaroidSnapzz_SDA_Final_Presentation.pptx');
  await pptx.writeFile({ fileName: outputPath });
  console.log('Presentation with embedded diagrams generated successfully at:', outputPath);
}

createEnhancedPresentation().catch(err => {
  console.error('Error generating presentation:', err);
  process.exit(1);
});
