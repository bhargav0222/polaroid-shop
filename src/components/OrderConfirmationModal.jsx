import React, { useState, useEffect } from 'react';
import { CheckCircle2, Clock, Camera, X, Calendar, Package } from 'lucide-react';
import confetti from 'canvas-confetti';

export default function OrderConfirmationModal({ order, onClose }) {
  const [showTracker, setShowTracker] = useState(false);
  const [trackQuery, setTrackQuery] = useState(order?.id || '');
  const [trackResult, setTrackResult] = useState(null);
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState('');

  const handleTrackLookup = async (initialQ) => {
    const q = (initialQ || trackQuery).trim();
    if (!q) return setTrackError('Please enter an Order ID or Phone number.');
    setTrackLoading(true);
    setTrackError('');
    setTrackResult(null);
    try {
      const res = await fetch(`/api/orders/track?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (!res.ok || !data.order) throw new Error(data.error || 'Order not found.');
      setTrackResult(data.order);
    } catch (err) {
      setTrackError(err.message);
    } finally {
      setTrackLoading(false);
    }
  };

  useEffect(() => {
    // Launch confetti burst
    const end = Date.now() + 2500;
    const colors = ['#ec4899', '#8b5cf6', '#06b6d4', '#f59e0b', '#10b981'];

    const frame = () => {
      confetti({
        particleCount: 6,
        angle: 60,
        spread: 55,
        origin: { x: 0 },
        colors
      });
      confetti({
        particleCount: 6,
        angle: 120,
        spread: 55,
        origin: { x: 1 },
        colors
      });
      if (Date.now() < end) requestAnimationFrame(frame);
    };
    frame();
  }, []);

  if (!order) return null;

  const customerName = order.customerName || order.customer_name || 'Valued Customer';
  const collegeId = order.collegeId || order.college_id || 'N/A';
  const regNo = order.regNo || order.reg_no || 'N/A';
  const deliveryLocation = order.deliveryLocation || order.delivery_location || 'College Campus';
  const utrNumber = order.utrNumber || order.utr_number || 'N/A';
  const deliveryDate = order.formattedDeliveryDate || order.expectedDeliveryDate || order.expected_delivery_date || 'Next Working Day';
  const packageType = order.packageType || order.package_type || 'Custom Polaroid';
  const packageQuantity = order.packageQuantity || order.package_quantity || '';
  const totalAmount = order.totalAmount || order.total_amount || '';

  const whatsappMsg = encodeURIComponent(
    `Hi PolaroidSnapzz! I placed order ${order.id} for ${packageType} (${packageQuantity} photos). Total: ₹${totalAmount}. Expected delivery: ${deliveryDate}. UTR: ${utrNumber}`
  );
  const supportWhatsapp = import.meta.env.VITE_SUPPORT_WHATSAPP || '';
  const whatsappUrl = `https://wa.me/${supportWhatsapp}?text=${whatsappMsg}`;

  const isToday = order.cutoff_batch === new Date().toISOString().split('T')[0] || order.isBeforeCutoff;

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 100,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 16,
      background: 'rgba(6,9,19,0.92)',
      backdropFilter: 'blur(20px)',
      animation: 'fadeIn 0.3s ease'
    }}>
      <div className="glass-card" style={{
        maxWidth: 500, width: '100%', padding: '36px 32px',
        border: '1px solid rgba(236,72,153,0.3)',
        boxShadow: '0 40px 80px rgba(0,0,0,0.6), 0 0 40px rgba(236,72,153,0.15)',
        animation: 'scaleIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)',
        position: 'relative'
      }}>
        {/* Close */}
        <button
          onClick={onClose}
          style={{
            position: 'absolute', top: 16, right: 16,
            width: 32, height: 32, borderRadius: 10,
            background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', color: 'rgba(148,163,184,0.6)'
          }}
        >
          <X size={15} />
        </button>

        {/* Icon */}
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div style={{
            width: 72, height: 72, borderRadius: '50%',
            background: 'linear-gradient(135deg, rgba(16,185,129,0.2), rgba(6,182,212,0.1))',
            border: '2px solid rgba(16,185,129,0.4)',
            boxShadow: '0 0 0 8px rgba(16,185,129,0.08)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 16px',
            animation: 'bounce-soft 2s ease-in-out infinite'
          }}>
            <CheckCircle2 size={36} color="#34d399" />
          </div>
          <div style={{ fontSize: '0.65rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.12em', color: '#34d399', marginBottom: 6 }}>
            ✅ Order Confirmed!
          </div>
          <h2 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: '1.7rem', color: '#fff', lineHeight: 1.1 }}>
            Order <span style={{ color: '#ec4899' }}>#{order.id}</span>
          </h2>
          <p style={{ color: 'rgba(148,163,184,0.6)', fontSize: '0.82rem', marginTop: 6 }}>
            Thank you, <strong style={{ color: '#fff' }}>{customerName}</strong>! Your Polaroids are now queued for printing. 🎉
          </p>
        </div>

        {/* Delivery Highlight */}
        <div style={{
          padding: '16px 18px',
          borderRadius: 14, marginBottom: 20,
          background: isToday
            ? 'linear-gradient(135deg, rgba(16,185,129,0.12), rgba(6,182,212,0.06))'
            : 'linear-gradient(135deg, rgba(245,158,11,0.12), rgba(236,72,153,0.06))',
          border: `1px solid ${isToday ? 'rgba(16,185,129,0.25)' : 'rgba(245,158,11,0.25)'}`,
          display: 'flex', alignItems: 'center', gap: 14
        }}>
          <div style={{ fontSize: '2rem' }}>{isToday ? '🚀' : '📅'}</div>
          <div>
            <div style={{ fontSize: '0.65rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.1em', color: isToday ? '#34d399' : '#fbbf24', marginBottom: 3 }}>
              Estimated Delivery Timeline
            </div>
            <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, color: '#fff', fontSize: '1.1rem' }}>
              {deliveryDate}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'rgba(148,163,184,0.6)', marginTop: 2 }}>
              🚀 Fast Campus Delivery within 1–2 Days
            </div>
          </div>
        </div>

        {/* Order Details */}
        <div style={{
          padding: '14px 16px', borderRadius: 14, marginBottom: 20,
          background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)',
          display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.78rem'
        }}>
          {[
            { label: 'Order ID', value: order.id, color: '#f472b6', mono: true },
            { label: 'College ID', value: collegeId, color: '#fff' },
            { label: 'Reg No.', value: regNo, color: '#fff' },
            { label: 'Delivery To', value: deliveryLocation, color: 'rgba(148,163,184,0.8)' },
            { label: 'UTR Reference', value: utrNumber, color: '#a78bfa', mono: true },
          ].map(row => (
            <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'rgba(148,163,184,0.45)', fontWeight: 600 }}>{row.label}:</span>
              <span style={{ color: row.color, fontWeight: 700, fontFamily: row.mono ? 'monospace' : 'inherit', letterSpacing: row.mono ? '0.05em' : 'inherit' }}>
                {row.value}
              </span>
            </div>
          ))}
        </div>

        {/* Track Modal Popup State */}
        {showTracker && (
          <div style={{
            position: 'fixed', inset: 0, zIndex: 120,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: 16,
            background: 'rgba(6,9,19,0.92)',
            backdropFilter: 'blur(20px)',
            animation: 'fadeIn 0.25s ease'
          }}>
            <div className="glass-card" style={{
              maxWidth: 460, width: '100%', padding: '32px 28px',
              border: '1px solid rgba(236,72,153,0.3)',
              boxShadow: '0 40px 80px rgba(0,0,0,0.6)',
              animation: 'scaleIn 0.35s cubic-bezier(0.34,1.56,0.64,1)',
              position: 'relative'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: 38, height: 38, borderRadius: 12, background: 'rgba(236,72,153,0.1)', border: '1px solid rgba(236,72,153,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem' }}>📦</div>
                  <div>
                    <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, color: '#fff', fontSize: '1.1rem' }}>Track Order Status</div>
                    <div style={{ fontSize: '0.68rem', color: 'rgba(148,163,184,0.5)' }}>Live status lookup</div>
                  </div>
                </div>
                <button onClick={() => setShowTracker(false)} style={{ width: 32, height: 32, borderRadius: 10, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', cursor: 'pointer', color: 'rgba(148,163,184,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
              </div>

              <div style={{ marginBottom: 16 }}>
                <input
                  type="text"
                  placeholder="Order ID or Phone number..."
                  value={trackQuery}
                  onChange={e => { setTrackQuery(e.target.value); setTrackError(''); setTrackResult(null); }}
                  onKeyDown={e => e.key === 'Enter' && handleTrackLookup()}
                  className="input-field"
                  style={{ fontFamily: 'monospace', letterSpacing: '0.05em' }}
                />
              </div>

              {trackError && (
                <div style={{ padding: '10px 14px', borderRadius: 10, marginBottom: 14, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', color: '#f87171', fontSize: '0.8rem' }}>
                  ⚠️ {trackError}
                </div>
              )}

              <button
                className="btn-primary"
                onClick={handleTrackLookup}
                disabled={trackLoading}
                style={{ width: '100%', padding: '13px', fontSize: '0.9rem', marginBottom: 16 }}
              >
                {trackLoading ? 'Searching...' : '🔍 Search Order Status'}
              </button>

              {trackResult && (
                <div style={{ padding: '16px', borderRadius: 14, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                    <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, color: '#fff', fontSize: '1rem' }}>Order #{trackResult.id}</div>
                    <span style={{ padding: '4px 12px', borderRadius: 100, fontSize: '0.68rem', fontWeight: 800, background: 'rgba(52,211,153,0.15)', color: '#34d399', border: '1px solid rgba(52,211,153,0.3)' }}>{trackResult.status}</span>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'rgba(148,163,184,0.7)', marginBottom: 4 }}>Customer: <strong>{trackResult.customer_name}</strong></div>
                  <div style={{ fontSize: '0.78rem', color: 'rgba(148,163,184,0.7)', marginBottom: 4 }}>Package: <strong>{trackResult.package_type} ({trackResult.package_quantity} photos)</strong></div>
                  <div style={{ fontSize: '0.78rem', color: '#fbbf24', fontWeight: 700 }}>Expected Delivery: {trackResult.expected_delivery_date}</div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              padding: '14px 20px', borderRadius: 12, border: 'none',
              background: 'linear-gradient(135deg, #25D366, #128C7E)',
              color: '#fff', fontSize: '0.9rem', fontWeight: 800,
              textDecoration: 'none',
              boxShadow: '0 6px 20px rgba(37,211,102,0.35)',
              cursor: 'pointer'
            }}
          >
            💬 Contact Support on WhatsApp
          </a>

          <button
            onClick={() => {
              setTrackQuery(order.id);
              setShowTracker(true);
              handleTrackLookup(order.id);
            }}
            className="btn-primary"
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              padding: '12px 20px', fontSize: '0.85rem'
            }}
          >
            📦 Track Order Status
          </button>

          <button onClick={onClose} className="btn-secondary" style={{ fontSize: '0.8rem', padding: '10px 20px' }}>
            <Camera size={14} />
            Back to PolaroidSnapzz
          </button>
        </div>

      </div>
    </div>
  );
}
