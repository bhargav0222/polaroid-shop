import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import Stage1Catalog from './components/Stage1Catalog';
import Stage2DetailsUpload from './components/Stage2DetailsUpload';
import Stage3PaymentCutoff from './components/Stage3PaymentCutoff';
import OrderConfirmationModal from './components/OrderConfirmationModal';
import AdminLoginModal from './components/AdminLoginModal';
import OfflinePdfGenerator from './components/OfflinePdfGenerator';

const AdminDashboard = lazy(() => import('./components/AdminDashboard'));
import {
  Camera, Clock, ShieldCheck, Sparkles, Star, Zap, ArrowRight,
  Lock, CheckCircle2, Image, Users, Package, Trophy, Heart,
  ChevronDown, Menu, X
} from 'lucide-react';

/* ===================== TRACK ORDER MODAL ===================== */
function TrackOrderModal({ onClose }) {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleTrack = async () => {
    const q = query.trim();
    if (!q) return setError('Please enter your Order ID or phone number.');
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await fetch(`/api/orders/track?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (!res.ok || !data.order) throw new Error(data.error || 'Order not found.');
      setResult(data.order);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const STATUS_COLORS = {
    'Pending Verification': '#f472b6',
    'Confirmed': '#34d399',
    'Printing': '#a78bfa',
    'Out for Delivery': '#fbbf24',
    'Delivered': '#94a3b8',
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 100,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 16,
      background: 'rgba(6,9,19,0.9)',
      backdropFilter: 'blur(20px)',
      animation: 'fadeIn 0.25s ease'
    }}>
      <div className="glass-card" style={{
        maxWidth: 460, width: '100%', padding: '32px 28px',
        border: '1px solid rgba(236,72,153,0.25)',
        boxShadow: '0 40px 80px rgba(0,0,0,0.5)',
        animation: 'scaleIn 0.35s cubic-bezier(0.34,1.56,0.64,1)'
      }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 38, height: 38, borderRadius: 12,
              background: 'rgba(236,72,153,0.1)', border: '1px solid rgba(236,72,153,0.2)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem'
            }}>📦</div>
            <div>
              <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, color: '#fff', fontSize: '1.1rem' }}>Track Your Order</div>
              <div style={{ fontSize: '0.68rem', color: 'rgba(148,163,184,0.5)' }}>Enter Order ID or WhatsApp number</div>
            </div>
          </div>
          <button onClick={onClose} style={{
            width: 32, height: 32, borderRadius: 10,
            background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
            cursor: 'pointer', color: 'rgba(148,163,184,0.6)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1rem'
          }}>✕</button>
        </div>

        {/* Input */}
        <div style={{ marginBottom: 14 }}>
          <input
            type="text"
            placeholder="e.g. POL-123456 or 9876543210"
            value={query}
            onChange={e => { setQuery(e.target.value); setError(''); setResult(null); }}
            onKeyDown={e => e.key === 'Enter' && handleTrack()}
            className="input-field"
            style={{ fontFamily: 'monospace', letterSpacing: '0.05em' }}
          />
        </div>

        {error && (
          <div style={{ padding: '10px 14px', borderRadius: 10, marginBottom: 14,
            background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)',
            color: '#f87171', fontSize: '0.8rem' }}>
            ⚠️ {error}
          </div>
        )}

        <button
          className="btn-primary"
          onClick={handleTrack}
          disabled={loading}
          style={{ width: '100%', padding: '13px', fontSize: '0.9rem', marginBottom: 16 }}
        >
          {loading ? (
            <><div style={{ width: 16, height: 16, border: '2px solid rgba(255,255,255,0.3)', borderTop: '2px solid #fff', borderRadius: '50%', animation: 'spin-slow 0.8s linear infinite' }} /> Searching...</>
          ) : '🔍 Track Order'}
        </button>

        {/* Result */}
        {result && (
          <div style={{
            padding: '16px', borderRadius: 14,
            background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)',
            animation: 'fadeInUp 0.3s ease'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, color: '#fff', fontSize: '1rem' }}>
                Order #{result.id}
              </div>
              <span style={{
                padding: '4px 12px', borderRadius: 100, fontSize: '0.68rem', fontWeight: 800,
                background: `${STATUS_COLORS[result.status] || '#94a3b8'}22`,
                color: STATUS_COLORS[result.status] || '#94a3b8',
                border: `1px solid ${STATUS_COLORS[result.status] || '#94a3b8'}44`
              }}>{result.status}</span>
            </div>
            {[
              { label: 'Name', value: result.customer_name },
              { label: 'Package', value: `${result.package_type} (${result.package_quantity} photos)` },
              { label: 'Expected Delivery', value: result.expected_delivery_date, highlight: true },
            ].map(row => (
              <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: 6 }}>
                <span style={{ color: 'rgba(148,163,184,0.45)', fontWeight: 600 }}>{row.label}:</span>
                <span style={{ color: row.highlight ? '#fbbf24' : '#fff', fontWeight: 700 }}>{row.value}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ===================== HERO / LANDING PAGE ===================== */
function LandingHero({ cutoffInfo, onStartOrder, onAdminClick, onGoHome, onOpenOffline }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showTrackModal, setShowTrackModal] = useState(false);

  const scrollToOrder = () => {
    onStartOrder();
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--bg-primary)' }}>

      {/* ---- NAVBAR ---- */}
      <nav style={{
        position: 'sticky', top: 0, zIndex: 50,
        background: 'rgba(6, 9, 19, 0.85)',
        backdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(255,255,255,0.06)'
      }}>
        <div className="section-container" style={{ padding: '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          {/* Logo */}
          <div onClick={onGoHome} title="Go to Start Page" style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
            <div style={{
              width: 38, height: 38, borderRadius: 12,
              background: 'linear-gradient(135deg, rgba(236,72,153,0.2), rgba(236,72,153,0.08))',
              border: '2px solid #ec4899',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 4px 16px rgba(236,72,153,0.35)', flexShrink: 0
            }}>
              <Camera size={20} color="#ec4899" />
            </div>
            <div>
              <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: '1.35rem', color: '#fff', lineHeight: 1, letterSpacing: '-0.02em' }}>
                Polaroid<span style={{ color: '#ec4899' }}>Snapzz</span>
              </div>
              <div style={{ fontSize: 10, color: 'rgba(148,163,184,0.8)', fontWeight: 600 }}>Campus Print Studio</div>
            </div>
          </div>

          {/* Right Actions — Instant PDF + Instagram + Track Order + Admin */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>

            {/* Instant Offline PDF Generator Button */}
            <button
              onClick={onOpenOffline}
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '9px 16px', borderRadius: 12,
                background: 'linear-gradient(135deg, rgba(236,72,153,0.2), rgba(245,158,11,0.2))',
                border: '1px solid rgba(245,158,11,0.4)',
                color: '#fbbf24', fontSize: '0.82rem', fontWeight: 800,
                cursor: 'pointer', transition: 'all 0.25s ease'
              }}
            >
              <Zap size={14} color="#fbbf24" />
              ⚡ Instant PDF Generator
            </button>

            {/* Instagram Profile Redirect Button */}
            <a
              href="https://instagram.com/polaroidsnapzz"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '9px 16px', borderRadius: 12,
                background: 'linear-gradient(135deg, rgba(236,72,153,0.15), rgba(168,85,247,0.15))',
                border: '1px solid rgba(236,72,153,0.3)',
                color: '#f472b6', fontSize: '0.82rem', fontWeight: 800,
                textDecoration: 'none', cursor: 'pointer', transition: 'all 0.25s ease'
              }}
              onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-1px)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ec4899" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>
                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
                <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>
              </svg>
              @polaroidsnapzz
            </a>

            {/* Track Order Button */}
            <button
              onClick={() => setShowTrackModal(true)}
              style={{
                display: 'flex', alignItems: 'center', gap: 7,
                padding: '9px 18px', borderRadius: 12,
                background: 'rgba(236,72,153,0.1)',
                border: '1px solid rgba(236,72,153,0.25)',
                color: '#f472b6', fontSize: '0.82rem', fontWeight: 700,
                cursor: 'pointer', transition: 'all 0.25s ease'
              }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(236,72,153,0.18)'; e.currentTarget.style.borderColor = 'rgba(236,72,153,0.45)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'rgba(236,72,153,0.1)'; e.currentTarget.style.borderColor = 'rgba(236,72,153,0.25)'; }}
            >
              📦 Track Order
            </button>

            {/* Contact Me Button */}
            <button
              onClick={onAdminClick}
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '9px 16px', borderRadius: 12,
                background: 'rgba(139,92,246,0.1)',
                border: '1px solid rgba(139,92,246,0.2)',
                color: '#a78bfa', fontSize: '0.82rem', fontWeight: 700,
                cursor: 'pointer', transition: 'all 0.2s ease'
              }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(139,92,246,0.2)'; e.currentTarget.style.borderColor = 'rgba(139,92,246,0.4)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'rgba(139,92,246,0.1)'; e.currentTarget.style.borderColor = 'rgba(139,92,246,0.2)'; }}
            >
              <Lock size={13} />
              Contact Me
            </button>
          </div>
        </div>
      </nav>

      {/* Track Order Modal */}
      {showTrackModal && <TrackOrderModal onClose={() => setShowTrackModal(false)} />}

      {/* ---- HERO SECTION ---- */}
      <section className="hero-section" style={{ position: 'relative', flex: 1 }}>
        {/* Ambient Orbs */}
        <div className="hero-orb hero-orb-1" />
        <div className="hero-orb hero-orb-2" />
        <div className="hero-orb hero-orb-3" />

        {/* Grid pattern overlay */}
        <div style={{
          position: 'absolute', inset: 0, zIndex: 0,
          backgroundImage: 'linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)',
          backgroundSize: '60px 60px',
          maskImage: 'radial-gradient(ellipse 80% 80% at 50% 50%, black 30%, transparent 100%)'
        }} />

        <div className="section-container" style={{ position: 'relative', zIndex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 60, alignItems: 'center' }}>

          {/* ---- LEFT: Copy ---- */}
          <div style={{ animation: 'fadeInUp 0.8s ease forwards' }}>

            <div className="shimmer-badge" style={{ marginBottom: 20 }}>
              <Sparkles size={11} />
              New Campus Print Service · VIT 2026
            </div>

            <h1 style={{
              fontFamily: 'Outfit, sans-serif',
              fontSize: 'clamp(2.5rem, 5vw, 4rem)',
              fontWeight: 900,
              color: '#fff',
              lineHeight: 1.1,
              marginBottom: 20,
              letterSpacing: '-0.02em'
            }}>
              Turn Your Best{' '}
              <span className="gradient-text" style={{ display: 'block' }}>
                Digital Memories
              </span>
              Into Physical{' '}
              <span style={{ color: '#ec4899', position: 'relative' }}>
                Polaroids
                <svg style={{ position: 'absolute', bottom: -6, left: 0, width: '100%', height: 6 }} viewBox="0 0 200 6">
                  <path d="M0,5 Q100,-2 200,5" stroke="#ec4899" strokeWidth="2" fill="none" opacity="0.5" />
                </svg>
              </span>
            </h1>

            <p style={{
              color: 'rgba(148,163,184,0.85)',
              fontSize: '1.05rem',
              lineHeight: 1.75,
              marginBottom: 32,
              maxWidth: 460
            }}>
              Custom Polaroid prints with your captions & frame styles.
              Free college campus delivery within 1–2 days!
            </p>

            {/* CTA Buttons */}
            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 20 }}>
              <button
                className="btn-primary animate-glow-pulse"
                onClick={cutoffInfo?.ordersPaused ? () => alert('Online orders are temporarily paused by the studio. They will resume shortly! You can still generate prints directly using the Instant A4 PDF Generator.') : onStartOrder}
                style={{
                  fontSize: '1.02rem', padding: '16px 32px',
                  background: cutoffInfo?.ordersPaused
                    ? 'rgba(239,68,68,0.2)'
                    : 'linear-gradient(135deg, #ec4899, #8b5cf6)',
                  border: cutoffInfo?.ordersPaused ? '1px solid rgba(239,68,68,0.4)' : 'none',
                  color: cutoffInfo?.ordersPaused ? '#fca5a5' : '#fff',
                  cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 8
                }}
              >
                {cutoffInfo?.ordersPaused ? (
                  <>
                    <Clock size={18} color="#fca5a5" />
                    Orders Paused (Resuming Soon) ⏸️
                  </>
                ) : (
                  <>
                    <Camera size={18} />
                    Order Polaroids Online →
                  </>
                )}
              </button>

              <button
                className="btn-secondary"
                onClick={onOpenOffline}
                style={{ fontSize: '0.9rem', padding: '14px 22px', display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
              >
                <Zap size={16} color="#fbbf24" />
                ⚡ Instant A4 PDF Generator
              </button>
            </div>

            {/* Orders Paused Notice (if paused) */}
            {cutoffInfo?.ordersPaused && (
              <div style={{
                padding: '12px 18px', borderRadius: 14, marginBottom: 24, maxWidth: 520,
                background: 'linear-gradient(135deg, rgba(239,68,68,0.15), rgba(245,158,11,0.08))',
                border: '1.5px solid rgba(239,68,68,0.35)',
                display: 'flex', alignItems: 'center', gap: 12, color: '#fca5a5', fontSize: '0.82rem'
              }}>
                <span style={{ fontSize: '1.2rem' }}>⏸️</span>
                <div>
                  <strong style={{ color: '#fff' }}>Online Orders Temporarily Paused:</strong> High order volume processing. Offline PDF generator remains active!
                </div>
              </div>
            )}

            {/* Delivery Banner */}
            {cutoffInfo && (
              <div style={{
                padding: '16px 20px',
                borderRadius: 16,
                background: 'linear-gradient(135deg, rgba(16,185,129,0.12), rgba(6,182,212,0.06))',
                border: '1px solid rgba(16,185,129,0.25)',
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                animation: 'fadeInUp 0.8s ease 0.4s both'
              }}>
                <div style={{ fontSize: 24 }}>🚀</div>
                <div>
                  <div style={{
                    fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '0.9rem',
                    color: '#34d399'
                  }}>
                    Fast Delivery within 1–2 Days ⚡
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'rgba(148,163,184,0.7)' }}>
                    Estimated Delivery: <strong style={{ color: '#fff' }}>{cutoffInfo.formattedDeliveryDate}</strong>
                  </div>
                </div>
              </div>
            )}

            {/* Feature pills */}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 24 }}>
              {[
                { icon: '🛡️', label: 'Secure Uploads' },
                { icon: '🏫', label: 'College Delivery' },
                { icon: '💳', label: 'UPI Payment' },
              ].map(f => (
                <div key={f.label} style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  padding: '6px 14px', borderRadius: 100,
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  fontSize: '0.72rem', fontWeight: 700, color: 'rgba(148,163,184,0.8)'
                }}>
                  <span>{f.icon}</span> {f.label}
                </div>
              ))}
            </div>
          </div>

          {/* ---- RIGHT: Floating Polaroid Wall ---- */}
          <div style={{ position: 'relative', height: 480, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
               className="hidden-mobile-grid">

            {/* Floating Polaroids */}
            {[
              { src: '/samples/squad.jpg', caption: 'Best Squad 🔥', rotate: '-8deg', top: '0%', left: '5%', delay: '0s', cls: 'animate-float', size: 170 },
              { src: '/samples/grad.jpg', caption: 'Graduation ✨', rotate: '5deg', top: '15%', right: '0%', delay: '0.5s', cls: 'animate-float2', size: 190 },
              { src: '/samples/campus.jpg', caption: 'Campus Vibes 💙', rotate: '-3deg', bottom: '10%', left: '15%', delay: '1s', cls: 'animate-float3', size: 175 },
              { src: '/samples/bff.jpg', caption: 'Miss You BFF 🌸', rotate: '7deg', bottom: '0%', right: '5%', delay: '0.3s', cls: 'animate-float', size: 160 },
              { src: '/samples/hackathon.jpg', caption: 'Hackathon Win 🏆', rotate: '-5deg', top: '40%', left: '35%', delay: '0.7s', cls: 'animate-float2', size: 155 },
            ].map((p, i) => (
              <div key={i} style={{
                position: 'absolute',
                top: p.top, bottom: p.bottom,
                left: p.left, right: p.right,
                width: p.size,
                transform: `rotate(${p.rotate})`,
                animationDelay: p.delay,
                cursor: 'pointer',
                zIndex: i === 4 ? 5 : i,
              }} className={`polaroid-frame ${i === 1 ? 'style-vintage' : i === 3 ? 'style-pastel' : ''} ${p.cls}`}>
                <img
                  src={p.src}
                  alt={p.caption}
                  className="polaroid-img-box"
                  style={{ width: '100%', aspectRatio: '1/1', objectFit: 'cover', display: 'block' }}
                />
                <div className="polaroid-caption">{p.caption}</div>
              </div>
            ))}

            {/* "Order yours!" floating badge */}
            <div style={{
              position: 'absolute', top: '45%', left: '30%',
              zIndex: 10,
              padding: '10px 18px',
              borderRadius: 100,
              background: 'linear-gradient(135deg, #ec4899, #8b5cf6)',
              color: '#fff',
              fontFamily: 'Outfit, sans-serif',
              fontWeight: 900,
              fontSize: '0.78rem',
              boxShadow: '0 12px 30px rgba(236,72,153,0.5)',
              animation: 'bounce-soft 2s ease-in-out infinite',
              whiteSpace: 'nowrap',
              cursor: 'pointer',
            }} onClick={scrollToOrder}>
              📸 Order Yours →
            </div>

          </div>
        </div>

        {/* Scroll cue */}
        <div style={{
          position: 'absolute', bottom: 30, left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
          animation: 'bounce-soft 2s ease-in-out infinite',
          opacity: 0.5, cursor: 'pointer'
        }} onClick={scrollToOrder}>
          <span style={{ fontSize: '0.65rem', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(148,163,184,0.7)' }}>Start Ordering</span>
          <ChevronDown size={20} color="rgba(148,163,184,0.6)" />
        </div>
      </section>
    </div>
  );
}

/* ===================== CHECKOUT WRAPPER ===================== */
function CheckoutFlow({ cutoffInfo, onGoHome }) {
  const [stage, setStage] = useState(1);
  const [orderConfig, setOrderConfig] = useState(null); // { type, name, qty, pricePerUnit, totalPrice, accentColor }
  const [customerData, setCustomerData] = useState({ name: '', collegeId: '', regNo: '', contactNo: '', deliveryLocation: '' });
  const [photos, setPhotos] = useState([]);
  const [completedOrder, setCompletedOrder] = useState(null);

  const progressPct = stage === 1 ? 0 : stage === 2 ? 50 : 100;

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-primary)' }}>
      {/* Checkout Header */}
      <div style={{
        position: 'sticky', top: 0, zIndex: 40,
        background: 'rgba(6,9,19,0.9)',
        backdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
        padding: '14px 24px'
      }}>
        <div className="section-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20 }}>
          <div
            onClick={onGoHome}
            title="Go to Start Page"
            style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
          >
            <Camera size={20} color="#ec4899" />
            <span style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1.1rem', color: '#fff' }}>
              Polaroid<span style={{ color: '#ec4899' }}>Snapzz</span>
            </span>
          </div>

          {/* Mini Stepper */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, maxWidth: 560, margin: '0 auto' }}>
            {[
              { num: 1, label: 'Package' },
              { num: 2, label: 'Details & Photos' },
              { num: 3, label: 'Payment' },
            ].map((s, i) => (
              <React.Fragment key={s.num}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                  <div style={{
                    width: 32, height: 32, borderRadius: '50%',
                    background: stage >= s.num
                      ? stage > s.num ? 'linear-gradient(135deg, #10b981, #059669)' : 'linear-gradient(135deg, #ec4899, #8b5cf6)'
                      : 'rgba(255,255,255,0.05)',
                    border: `2px solid ${stage >= s.num ? 'transparent' : 'rgba(255,255,255,0.1)'}`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '0.8rem',
                    color: stage >= s.num ? '#fff' : '#475569',
                    boxShadow: stage === s.num ? '0 0 0 4px rgba(236,72,153,0.2)' : 'none',
                    transition: 'all 0.4s ease'
                  }}>
                    {stage > s.num ? '✓' : s.num}
                  </div>
                  <span style={{
                    fontSize: '0.72rem', fontWeight: 700,
                    color: stage === s.num ? '#ec4899' : stage > s.num ? '#10b981' : '#475569'
                  }}>{s.label}</span>
                </div>
                {i < 2 && (
                  <div style={{
                    flex: 1, height: 2,
                    background: stage > s.num
                      ? 'linear-gradient(90deg, #10b981, #8b5cf6)'
                      : 'rgba(255,255,255,0.06)',
                    borderRadius: 2, transition: 'all 0.5s ease'
                  }} />
                )}
              </React.Fragment>
            ))}
          </div>

          <div style={{ fontSize: '0.78rem', color: '#475569', fontWeight: 700, flexShrink: 0 }}>
            Stage {stage} of 3
          </div>
        </div>
      </div>

      {/* Checkout Content */}
      <div style={{ padding: '40px 24px 60px', maxWidth: 1200, margin: '0 auto' }}>
        {stage === 1 && (
          <Stage1Catalog
            orderConfig={orderConfig}
            setOrderConfig={setOrderConfig}
            onNext={() => setStage(2)}
            cutoffInfo={cutoffInfo}
          />
        )}
        {stage === 2 && (
          <Stage2DetailsUpload
            orderConfig={orderConfig}
            customerData={customerData} setCustomerData={setCustomerData}
            photos={photos} setPhotos={setPhotos}
            onBack={() => setStage(1)}
            onNext={() => setStage(3)}
            cutoffInfo={cutoffInfo}
          />
        )}
        {stage === 3 && (
          <Stage3PaymentCutoff
            orderConfig={orderConfig}
            customerData={customerData} setCustomerData={setCustomerData} photos={photos}
            cutoffInfo={cutoffInfo}
            onBack={() => setStage(2)}
            onOrderComplete={(order) => setCompletedOrder(order)}
          />
        )}
      </div>

      {completedOrder && (
        <OrderConfirmationModal
          order={completedOrder}
          onClose={() => { setCompletedOrder(null); window.location.reload(); }}
        />
      )}
    </div>
  );
}

/* ===================== MAIN APP ===================== */
export default function App() {
  const [view, setView] = useState('landing'); // 'landing' | 'checkout' | 'admin'
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [adminToken, setAdminToken] = useState(localStorage.getItem('polaroid_admin_token') || '');
  const [cutoffInfo, setCutoffInfo] = useState(null);

  const fetchCutoff = async () => {
    try {
      const res = await fetch('/api/cutoff-info');
      if (res.ok) setCutoffInfo(await res.json());
    } catch (e) {
      // Fallback: compute client-side
      const now = new Date();
      const isBeforeCutoff = now.getHours() < 17;
      const delivery = new Date(now);
      delivery.setDate(delivery.getDate() + (isBeforeCutoff ? 2 : 3));
      const cutoff = new Date(now);
      cutoff.setHours(17, 0, 0, 0);
      setCutoffInfo({
        isBeforeCutoff,
        formattedDeliveryDate: delivery.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }),
        nextCutoffTimestamp: (isBeforeCutoff ? cutoff : new Date(cutoff.getTime() + 86400000)).getTime(),
        ordersPaused: false
      });
    }
  };

  useEffect(() => {
    fetchCutoff();
    const iv = setInterval(fetchCutoff, 60000);
    return () => clearInterval(iv);
  }, []);

  const handleAdminClick = () => {
    if (adminToken) {
      setView('admin');
    } else {
      setShowAdminLogin(true);
    }
  };

  const handleAdminLogin = (token) => {
    localStorage.setItem('polaroid_admin_token', token);
    setAdminToken(token);
    setShowAdminLogin(false);
    setView('admin');
  };

  const handleAdminLogout = () => {
    localStorage.removeItem('polaroid_admin_token');
    setAdminToken('');
    setView('landing');
  };

  if (view === 'admin') {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', padding: '0 0 60px' }}>
        {/* Admin header */}
        <div style={{
          position: 'sticky', top: 0, zIndex: 40,
          background: 'rgba(6,9,19,0.9)',
          backdropFilter: 'blur(20px)',
          borderBottom: '1px solid rgba(139,92,246,0.2)',
          padding: '14px 24px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 38, height: 38, borderRadius: 12,
              background: 'linear-gradient(135deg, rgba(139,92,246,0.3), rgba(139,92,246,0.1))',
              border: '1px solid rgba(139,92,246,0.3)',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <Lock size={16} color="#a78bfa" />
            </div>
            <div>
              <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, color: '#fff', fontSize: '1rem' }}>
                Admin Dashboard
              </div>
              <div style={{ fontSize: '0.7rem', color: '#a78bfa' }}>Localhost Access Only</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={() => setView('landing')} className="btn-secondary" style={{ fontSize: '0.78rem', padding: '8px 16px' }}>
              <Camera size={13} />
              Customer View
            </button>
            <button onClick={handleAdminLogout} style={{
              padding: '8px 16px', borderRadius: 12, fontSize: '0.78rem', fontWeight: 700,
              background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
              color: '#f87171', cursor: 'pointer'
            }}>
              Logout
            </button>
          </div>
        </div>
        <div style={{ padding: '32px 24px', maxWidth: 1400, margin: '0 auto' }}>
          <Suspense fallback={
            <div style={{ padding: '60px 0', textAlign: 'center', color: '#fff', fontFamily: 'Outfit, sans-serif' }}>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, marginBottom: 8 }}>⚡ Loading Admin Studio...</div>
              <div style={{ fontSize: '0.85rem', color: 'rgba(148,163,184,0.7)' }}>Retrieving live store metrics and encrypted order database</div>
            </div>
          }>
            <AdminDashboard adminToken={adminToken} onLogout={handleAdminLogout} />
          </Suspense>
        </div>
      </div>
    );
  }

  if (view === 'offline') {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg-primary)' }}>
        <OfflinePdfGenerator onBack={() => setView('landing')} />
      </div>
    );
  }

  if (view === 'checkout') {
    return <CheckoutFlow cutoffInfo={cutoffInfo} onGoHome={() => setView('landing')} />;
  }

  return (
    <>
      <LandingHero
        cutoffInfo={cutoffInfo}
        onStartOrder={() => setView('checkout')}
        onOpenOffline={() => setView('offline')}
        onAdminClick={handleAdminClick}
        onGoHome={() => setView('landing')}
      />
      {showAdminLogin && (
        <AdminLoginModal
          onLoginSuccess={handleAdminLogin}
          onClose={() => setShowAdminLogin(false)}
        />
      )}
    </>
  );
}
