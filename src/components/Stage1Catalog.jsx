import React, { useState } from 'react';
import { ArrowRight, ShieldAlert, Minus, Plus, CheckCircle2, X, Sparkles } from 'lucide-react';

/* ---- Tiered Price Calculator Helper ---- */
export function calculatePolaroidPrice(typeId, qty) {
  if (typeId === 'nano') {
    // Nano Phone Case Pricing (25 × 32 mm):
    // - Base 14 prints: ₹98 (₹7/each)
    // - Next 14 prints (15-28): ₹6/each
    // - Beyond 28 (29-56): ₹5/each (₹280 for full 56 pack!)
    const tier1 = Math.min(qty, 14) * 7;
    const tier2 = qty > 14 ? Math.min(qty - 14, 14) * 6 : 0;
    const tier3 = qty > 28 ? (qty - 28) * 5 : 0;
    return tier1 + tier2 + tier3;
  }
  if (typeId === 'medium' || typeId === 'large') {
    // Medium Polaroids Tiered Pricing (Classic 2.5" × 3.5" · 63 × 88 mm):
    // - First 4 polaroids (1-4): ₹29 per unit (Base 4 = ₹116)
    // - 5th to 9th: ₹24 per unit
    const tier1 = Math.min(qty, 4) * 29;
    const tier2 = qty > 4 ? (qty - 4) * 24 : 0;
    return tier1 + tier2;
  }
  // Small / Mini Polaroids Tiered Pricing (Wallet 2.1" × 2.5" · 62 × 68 mm):
  // - First 6 polaroids: ₹19 per unit
  // - 7th to 9th: ₹17 per unit
  // - 10th to 12th: ₹13 per unit
  const tier1 = Math.min(qty, 6) * 19;
  const tier2 = qty > 6 ? Math.min(qty - 6, 3) * 17 : 0;
  const tier3 = qty > 9 ? (qty - 9) * 13 : 0;
  return tier1 + tier2 + tier3;
}

/* ---- Polaroid type definitions ---- */
const POLAROID_TYPES = [
  {
    id: 'nano',
    name: 'Nano Phone Case',
    emoji: '📱',
    pricePerUnit: 7,
    minQty: 14,
    maxQty: 56,
    dimensions: '1.0" × 1.25" · 25 × 32 mm',
    shortDim: 'DIY Phone Case Size',
    description: 'Cute miniature prints made specifically to fit 4 to 6 photos inside your transparent phone back cover.',
    bestFor: ['Phone case collage', 'Keychain inserts', 'Mini journal', 'Wallet corners'],
    accentColor: '#f43f5e',
    gradFrom: 'rgba(244,63,94,0.18)',
    gradTo: 'rgba(236,72,153,0.06)',
    previewScale: 0.45,
    sampleSrc: 'https://images.unsplash.com/photo-1516912481808-3406841bd33c?w=400&q=80',
  },
  {
    id: 'mini',
    name: 'Mini Polaroid',
    emoji: '🤏',
    pricePerUnit: 19,
    minQty: 6,
    maxQty: 12,
    dimensions: '2.1" × 2.5" · 62 × 68 mm',
    shortDim: 'Wallet / Pocket size',
    description: 'Compact wallet-size prints — ideal for scrapbooks, study desks, and pocket gifting.',
    bestFor: ['Scrapbooks', 'Wallet photo', 'Fridge magnets', 'Pocket gifting'],
    accentColor: '#8b5cf6',
    gradFrom: 'rgba(139,92,246,0.18)',
    gradTo: 'rgba(6,182,212,0.06)',
    previewScale: 0.58,
    sampleSrc: 'https://images.unsplash.com/photo-1516912481808-3406841bd33c?w=400&q=80',
  },
  {
    id: 'medium',
    name: 'Medium Polaroid',
    emoji: '📐',
    pricePerUnit: 29,
    minQty: 4,
    maxQty: 9,
    dimensions: '2.5" × 3.5" · 63 × 88 mm',
    shortDim: 'Classic Display size',
    description: 'Classic display Polaroid with +31% larger photo area. Bold, wall-worthy prints perfect for room decor.',
    bestFor: ['Wall displays', 'Gift framing', 'Graduation memories', 'Room decor'],
    accentColor: '#06b6d4',
    gradFrom: 'rgba(6,182,212,0.18)',
    gradTo: 'rgba(59,130,246,0.06)',
    previewScale: 0.85,
    sampleSrc: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=400&q=80',
  }
];

/* ---- Size Comparison Graphic Image ---- */
function SizeComparisonGraphic() {
  return (
    <div style={{
      background: 'rgba(255,255,255,0.02)',
      border: '1px solid rgba(255,255,255,0.06)',
      borderRadius: 20,
      padding: '24px 20px',
      marginBottom: 28,
      overflow: 'hidden',
      position: 'relative',
      textAlign: 'center'
    }}>
      {/* Section Label */}
      <div style={{
        fontSize: '0.65rem', fontWeight: 900, textTransform: 'uppercase',
        letterSpacing: '0.12em', color: 'rgba(148,163,184,0.5)',
        marginBottom: 18
      }}>
        📏 Actual Size Comparison Guide
      </div>

      <div style={{
        borderRadius: 14, overflow: 'hidden',
        border: '1px solid rgba(255,255,255,0.1)',
        display: 'inline-block', width: '100%', maxWidth: 840,
        boxShadow: '0 12px 35px rgba(0,0,0,0.5)'
      }}>
        <img
          src="/size_comparison.png"
          alt="Polaroid Size Comparison with Phone"
          style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 14 }}
        />
      </div>
    </div>
  );
}

/* ---- Translucent Centered Aesthetic Modal (Compact Landscape Layout) ---- */
function QuantityModal({ type, onConfirm, onClose }) {
  const [qty, setQty] = useState(type.minQty);

  const totalPrice = calculatePolaroidPrice(type.id, qty);

  const increment = () => setQty(q => type.maxQty ? Math.min(type.maxQty, q + 1) : q + 1);
  const decrement = () => setQty(q => Math.max(type.minQty, q - 1));

  const handleManual = (e) => {
    const val = parseInt(e.target.value);
    if (!isNaN(val) && val >= type.minQty) {
      setQty(type.maxQty ? Math.min(type.maxQty, val) : val);
    }
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 100,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 16,
      background: 'rgba(6, 9, 19, 0.82)',
      backdropFilter: 'blur(16px)',
      animation: 'fadeIn 0.25s ease'
    }}>
      <div style={{
        width: '100%', maxWidth: 740,
        boxSizing: 'border-box',
        maxHeight: '90vh',
        overflowY: 'auto',
        background: 'rgba(13, 18, 36, 0.95)',
        backdropFilter: 'blur(24px)',
        borderRadius: 24,
        border: `1px solid ${type.accentColor}44`,
        boxShadow: `0 30px 80px rgba(0,0,0,0.85), 0 0 40px ${type.accentColor}25`,
        animation: 'scaleIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)',
        padding: '24px 28px'
      }}>

        {/* Modal Header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          marginBottom: 20, paddingBottom: 14,
          borderBottom: '1px solid rgba(255,255,255,0.08)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 40, height: 40, borderRadius: 12, fontSize: '1.4rem',
              background: `${type.accentColor}18`, border: `1px solid ${type.accentColor}33`,
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>{type.emoji}</div>
            <div>
              <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, color: '#fff', fontSize: '1.15rem' }}>
                Configure {type.name}
              </div>
              <div style={{ fontSize: '0.72rem', color: type.accentColor, fontWeight: 700 }}>
                Size: {type.dimensions} · Min order: {type.minQty} units
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              width: 32, height: 32, borderRadius: 10,
              background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)',
              cursor: 'pointer', color: 'rgba(148,163,184,0.7)',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}
          >
            <X size={15} />
          </button>
        </div>

        {/* 2-Column Landscape Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 20, alignItems: 'center' }}>

          {/* LEFT COLUMN: Visual Preview & Details */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* Sample Polaroid Preview */}
            <div style={{
              borderRadius: 16,
              padding: '16px',
              background: `linear-gradient(135deg, ${type.gradFrom}, ${type.gradTo})`,
              border: `1px solid ${type.accentColor}22`,
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <div style={{
                background: '#fff',
                padding: (type.id === 'medium' || type.id === 'large') ? '8px 8px 26px 8px' : type.id === 'nano' ? '5px 5px 14px 5px' : '6px 6px 18px 6px',
                borderRadius: 4,
                boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
                width: (type.id === 'medium' || type.id === 'large') ? 100 : type.id === 'nano' ? 56 : 72,
                animation: 'float 4s ease-in-out infinite',
                position: 'relative'
              }}>
                <img
                  src="/logo.jpg"
                  alt={type.name}
                  onError={e => { e.target.style.display = 'none'; }}
                  style={{ width: '100%', aspectRatio: '1/1', objectFit: 'cover', borderRadius: 2, display: 'block' }}
                />
                <div style={{
                  position: 'absolute',
                  bottom: (type.id === 'medium' || type.id === 'large') ? 6 : 4,
                  left: 0, right: 0,
                  textAlign: 'center',
                  fontSize: (type.id === 'medium' || type.id === 'large') ? '0.48rem' : '0.38rem',
                  fontFamily: 'Outfit, sans-serif',
                  fontWeight: 700, color: '#475569'
                }}>✨ Your Memory</div>
              </div>
            </div>

            {/* Description */}
            <p style={{ fontSize: '0.78rem', color: 'rgba(148,163,184,0.75)', lineHeight: 1.5, margin: 0 }}>
              {type.description}
            </p>

            {/* Best For Tags */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {type.bestFor.map(tag => (
                <span key={tag} style={{
                  padding: '3px 9px', borderRadius: 100,
                  background: `${type.accentColor}15`, border: `1px solid ${type.accentColor}30`,
                  fontSize: '0.65rem', fontWeight: 700, color: type.accentColor
                }}>{tag}</span>
              ))}
            </div>
          </div>

          {/* RIGHT COLUMN: Stepper + Pricing + Action */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

            {/* Quantity Stepper */}
            <div style={{
              padding: '14px 16px',
              borderRadius: 16,
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid rgba(255,255,255,0.07)',
              boxSizing: 'border-box'
            }}>
              <div style={{ fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'rgba(148,163,184,0.5)', marginBottom: 10 }}>
                Select Quantity (Min {type.minQty} · Max {type.maxQty})
              </div>

              {/* Stepper control - compact */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14 }}>
                <button
                  onClick={decrement}
                  disabled={qty <= type.minQty}
                  style={{
                    width: 40, height: 40, borderRadius: 10, border: 'none',
                    background: qty <= type.minQty ? 'rgba(255,255,255,0.03)' : `${type.accentColor}20`,
                    color: qty <= type.minQty ? '#475569' : type.accentColor,
                    fontSize: '1.2rem', cursor: qty <= type.minQty ? 'not-allowed' : 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    transition: 'all 0.2s ease', fontWeight: 700, flexShrink: 0
                  }}
                >
                  <Minus size={16} />
                </button>

                <input
                  type="number"
                  value={qty}
                  min={type.minQty}
                  max={type.maxQty}
                  onChange={handleManual}
                  style={{
                    width: 90, textAlign: 'center', fontSize: '1.6rem', fontWeight: 900,
                    fontFamily: 'Outfit, sans-serif',
                    background: 'rgba(6,9,19,0.7)', border: `2px solid ${type.accentColor}44`,
                    borderRadius: 10, padding: '6px', color: '#fff', outline: 'none'
                  }}
                  onFocus={e => e.target.style.borderColor = type.accentColor}
                  onBlur={e => e.target.style.borderColor = `${type.accentColor}44`}
                />

                <button
                  onClick={increment}
                  disabled={Boolean(type.maxQty && qty >= type.maxQty)}
                  style={{
                    width: 40, height: 40, borderRadius: 10, border: 'none',
                    background: Boolean(type.maxQty && qty >= type.maxQty) ? 'rgba(255,255,255,0.03)' : `${type.accentColor}20`,
                    color: Boolean(type.maxQty && qty >= type.maxQty) ? '#475569' : type.accentColor,
                    fontSize: '1.2rem', cursor: Boolean(type.maxQty && qty >= type.maxQty) ? 'not-allowed' : 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    transition: 'all 0.2s ease', fontWeight: 700, flexShrink: 0
                  }}
                  onMouseEnter={e => { if (!(type.maxQty && qty >= type.maxQty)) e.currentTarget.style.background = `${type.accentColor}35`; }}
                  onMouseLeave={e => { if (!(type.maxQty && qty >= type.maxQty)) e.currentTarget.style.background = `${type.accentColor}20`; }}
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>

            {/* Live Cost Calculation */}
            <div style={{
              padding: '14px 16px',
              borderRadius: 16,
              background: `linear-gradient(135deg, ${type.accentColor}10, rgba(6,9,19,0.8))`,
              border: `1px solid ${type.accentColor}25`,
              boxSizing: 'border-box'
            }}>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'rgba(148,163,184,0.5)' }}>
                <span>College campus delivery</span>
                <span style={{ color: '#34d399', fontWeight: 700 }}>FREE</span>
              </div>
              <div style={{
                marginTop: 8, paddingTop: 8,
                borderTop: '1px solid rgba(255,255,255,0.06)',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center'
              }}>
                <span style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 700, color: '#fff', fontSize: '0.85rem' }}>
                  Total Payable ({qty} prints)
                </span>
                <span style={{
                  fontFamily: 'Outfit, sans-serif', fontWeight: 900,
                  fontSize: '1.5rem', color: type.accentColor
                }}>
                  ₹{totalPrice}
                </span>
              </div>
            </div>

            {/* Confirm Button */}
            <button
              onClick={() => onConfirm({ qty, totalPrice })}
              style={{
                width: '100%', padding: '14px',
                borderRadius: 12, border: 'none',
                background: `linear-gradient(135deg, ${type.accentColor}, ${type.id === 'medium' || type.id === 'large' ? '#8b5cf6' : type.id === 'nano' ? '#f43f5e' : '#06b6d4'})`,
                color: '#fff', fontFamily: 'Outfit, sans-serif',
                fontWeight: 900, fontSize: '0.95rem',
                cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                boxShadow: `0 6px 20px ${type.accentColor}44`,
                transition: 'all 0.25s ease'
              }}
              onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
            >
              <CheckCircle2 size={16} />
              Confirm Order — ₹{totalPrice}
            </button>

          </div>

        </div>

      </div>
    </div>
  );
}

/* ===================== STAGE 1 CATALOG ===================== */
export default function Stage1Catalog({ orderConfig, setOrderConfig, onNext, cutoffInfo }) {
  const [activeModal, setActiveModal] = useState(null); // null | 'large' | 'mini'

  const handleTypeClick = (typeId) => {
    if (cutoffInfo?.ordersPaused) return;
    setActiveModal(typeId);
  };

  const handleConfirm = (typeId, { qty, totalPrice }) => {
    const type = POLAROID_TYPES.find(t => t.id === typeId);
    setOrderConfig({
      type: type.id,
      name: type.name,
      qty,
      pricePerUnit: type.pricePerUnit,
      totalPrice,
      accentColor: type.accentColor
    });
    setActiveModal(null);
  };

  const activeType = POLAROID_TYPES.find(t => t.id === activeModal);

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', position: 'relative' }}>

      {/* Orders Paused Banner */}
      {cutoffInfo?.ordersPaused && (
        <div style={{
          padding: '18px 24px', borderRadius: 20, marginBottom: 32,
          background: 'linear-gradient(135deg, rgba(239,68,68,0.18), rgba(245,158,11,0.12))',
          border: '1.5px solid rgba(239,68,68,0.4)',
          display: 'flex', alignItems: 'center', gap: 16,
          boxShadow: '0 12px 35px rgba(239,68,68,0.15)',
          animation: 'pulse 2s infinite'
        }}>
          <div style={{
            width: 46, height: 46, borderRadius: 14, background: 'rgba(239,68,68,0.2)',
            border: '1px solid #f87171', display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '1.5rem', flexShrink: 0
          }}>
            ⏸️
          </div>
          <div>
            <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: '1.1rem', color: '#fff' }}>
              Orders Taken Will Be Resumed Soon!
            </div>
            <div style={{ fontSize: '0.8rem', color: 'rgba(254,202,202,0.9)', marginTop: 2, lineHeight: 1.5 }}>
              Our campus print studio is currently processing high volume orders. Polaroid size selection is temporarily paused and will resume shortly!
            </div>
          </div>
        </div>
      )}

      {/* Title */}
      <div style={{ textAlign: 'center', marginBottom: 44 }}>
        <div className="shimmer-badge" style={{ display: 'inline-flex', marginBottom: 14 }}>
          <Sparkles size={11} />
          Stage 1 of 3 — Choose Polaroid Type
        </div>
        <h2 style={{
          fontFamily: 'Outfit, sans-serif', fontSize: 'clamp(1.8rem, 4vw, 2.6rem)',
          fontWeight: 900, color: '#fff', lineHeight: 1.15, marginBottom: 12
        }}>
          Which <span className="gradient-text">Polaroid Size</span> do you want?
        </h2>
        <p style={{ color: 'rgba(148,163,184,0.6)', fontSize: '0.9rem', maxWidth: 400, margin: '0 auto' }}>
          Choose a size below to configure quantity and see exact total price.
        </p>
      </div>

      {/* 3 Type Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 20, marginBottom: 36 }}>
        {POLAROID_TYPES.map((type, i) => {
          const isSelected = orderConfig?.type === type.id;
          return (
            <div
              key={type.id}
              style={{
                position: 'relative',
                borderRadius: 24,
                border: `2px solid ${isSelected ? type.accentColor : 'rgba(255,255,255,0.08)'}`,
                background: isSelected
                  ? `linear-gradient(135deg, ${type.gradFrom}, ${type.gradTo})`
                  : 'rgba(13,18,36,0.85)',
                padding: '30px 28px 26px',
                display: 'flex', flexDirection: 'column',
                justify: 'space-between',
                transition: 'all 0.35s cubic-bezier(0.4, 0, 0.2, 1)',
                boxShadow: isSelected ? `0 0 0 3px ${type.accentColor}22, 0 24px 60px ${type.accentColor}18` : '0 10px 35px rgba(0,0,0,0.3)',
                animation: `fadeInUp 0.5s ease ${i * 0.12}s both`,
              }}
            >
              {/* Selected badge */}
              {isSelected && (
                <div style={{
                  position: 'absolute', top: 16, right: 16,
                  padding: '4px 12px', borderRadius: 100,
                  background: type.accentColor, color: '#fff',
                  fontSize: '0.68rem', fontWeight: 900,
                  display: 'flex', alignItems: 'center', gap: 4,
                  boxShadow: `0 4px 12px ${type.accentColor}55`,
                  animation: 'scaleIn 0.3s cubic-bezier(0.34,1.56,0.64,1)'
                }}>
                  <CheckCircle2 size={12} /> Selected
                </div>
              )}

              {/* Type Header */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                  <div style={{
                    width: 52, height: 52, borderRadius: 16, fontSize: '1.8rem',
                    background: `${type.accentColor}18`, border: `1px solid ${type.accentColor}33`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                  }}>{type.emoji}</div>
                  <div>
                    <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: '1.35rem', color: '#fff' }}>
                      {type.name}
                    </div>
                    <div style={{ fontSize: '0.72rem', fontWeight: 800, color: type.accentColor, marginTop: 2 }}>
                      Size: {type.dimensions}
                    </div>
                  </div>
                </div>

                {/* Minimum Order Info Tag */}
                <div style={{
                  padding: '8px 14px', borderRadius: 12, marginBottom: 16,
                  background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)',
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  fontSize: '0.78rem'
                }}>
                  <span style={{ color: 'rgba(148,163,184,0.6)', fontWeight: 600 }}>Order Range</span>
                  <span style={{ fontWeight: 800, color: '#fff' }}>{type.minQty}–{type.maxQty} polaroids</span>
                </div>

                {/* Short description */}
                <p style={{ fontSize: '0.82rem', color: 'rgba(148,163,184,0.65)', lineHeight: 1.6, marginBottom: 20 }}>
                  {type.description}
                </p>

                {/* Sample polaroid thumbnail */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 24 }}>
                  <div style={{
                    background: '#fff',
                    padding: (type.id === 'medium' || type.id === 'large') ? '8px 8px 28px 8px' : type.id === 'nano' ? '5px 5px 16px 5px' : '6px 6px 20px 6px',
                    borderRadius: 4,
                    boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
                    width: (type.id === 'medium' || type.id === 'large') ? 95 : type.id === 'nano' ? 54 : 70,
                    transform: isSelected ? 'scale(1.06) rotate(-1deg)' : 'rotate(-2deg)'
                  }}>
                    <img
                      src="/logo.jpg"
                      alt={type.name}
                      onError={e => { e.target.style.display = 'none'; }}
                      style={{ width: '100%', aspectRatio: '1/1', objectFit: 'cover', borderRadius: 2, display: 'block' }}
                    />
                  </div>
                </div>
              </div>

              {/* Select Button */}
              <button
                onClick={() => handleTypeClick(type.id)}
                disabled={Boolean(cutoffInfo?.ordersPaused)}
                style={{
                  width: '100%', padding: '14px',
                  borderRadius: 14,
                  background: cutoffInfo?.ordersPaused
                    ? 'rgba(239,68,68,0.12)'
                    : isSelected
                      ? `linear-gradient(135deg, ${type.accentColor}, ${type.id === 'medium' || type.id === 'large' ? '#8b5cf6' : type.id === 'nano' ? '#f43f5e' : '#06b6d4'})`
                      : 'rgba(255,255,255,0.06)',
                  color: cutoffInfo?.ordersPaused ? '#f87171' : isSelected ? '#fff' : 'rgba(255,255,255,0.9)',
                  fontFamily: 'Outfit, sans-serif',
                  fontWeight: 800, fontSize: '0.88rem',
                  cursor: cutoffInfo?.ordersPaused ? 'not-allowed' : 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  border: cutoffInfo?.ordersPaused ? '1px solid rgba(239,68,68,0.3)' : isSelected ? 'none' : '1px solid rgba(255,255,255,0.1)',
                  opacity: cutoffInfo?.ordersPaused ? 0.7 : 1,
                  transition: 'all 0.25s ease'
                }}
                onMouseEnter={e => {
                  if (!isSelected && !cutoffInfo?.ordersPaused) {
                    e.currentTarget.style.background = `${type.accentColor}25`;
                    e.currentTarget.style.borderColor = type.accentColor;
                    e.currentTarget.style.color = '#fff';
                  }
                }}
                onMouseLeave={e => {
                  if (!isSelected && !cutoffInfo?.ordersPaused) {
                    e.currentTarget.style.background = 'rgba(255,255,255,0.06)';
                    e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)';
                    e.currentTarget.style.color = 'rgba(255,255,255,0.9)';
                  }
                }}
              >
                {cutoffInfo?.ordersPaused
                  ? '⏸️ Orders Paused (Resuming Soon)'
                  : isSelected
                    ? `Change Quantity (${orderConfig.qty})`
                    : `Select ${type.name}`}
                {!cutoffInfo?.ordersPaused && <ArrowRight size={15} />}
              </button>

            </div>
          );
        })}
      </div>

      {/* Content Policy Banner */}
      <div style={{
        padding: '14px 20px', borderRadius: 14, marginBottom: 24,
        background: 'rgba(245,158,11,0.07)', border: '1px solid rgba(245,158,11,0.18)',
        display: 'flex', alignItems: 'flex-start', gap: 12
      }}>
        <ShieldAlert size={17} color="#f59e0b" style={{ flexShrink: 0, marginTop: 1 }} />
        <p style={{ fontSize: '0.78rem', color: 'rgba(251,191,36,0.8)', lineHeight: 1.6 }}>
          <strong style={{ color: '#fbbf24' }}>Content Policy:</strong>{' '}
          We print only personal memories — celebrations, friendships, campus moments. All uploads go through file verification. No prohibited or harmful content accepted.
        </p>
      </div>

      {/* Bottom Action Bar — shown directly below cards when selected */}
      {orderConfig && (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '20px 28px', borderRadius: 18, flexWrap: 'wrap', gap: 16, marginBottom: 28,
          background: `linear-gradient(135deg, ${orderConfig.accentColor}12, rgba(6,9,19,0.95))`,
          border: `1px solid ${orderConfig.accentColor}30`,
          boxShadow: `0 0 0 1px ${orderConfig.accentColor}15, 0 20px 50px rgba(0,0,0,0.4)`,
          animation: 'fadeInUp 0.4s ease'
        }}>
          <div>
            <div style={{ fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'rgba(148,163,184,0.4)', marginBottom: 5 }}>
              YOUR SELECTION
            </div>
            <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: '1.1rem', color: '#fff', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              {orderConfig.qty}× {orderConfig.name}
              <span style={{ color: orderConfig.accentColor, fontSize: '1.3rem' }}>₹{orderConfig.totalPrice}</span>
            </div>
            <div style={{ fontSize: '0.7rem', color: 'rgba(148,163,184,0.45)', marginTop: 2 }}>
              Free college delivery included
            </div>
          </div>

          <button
            className="btn-primary"
            onClick={onNext}
            style={{ fontSize: '0.95rem', flexShrink: 0, padding: '14px 28px' }}
          >
            Continue to Upload Photos
            <ArrowRight size={16} />
          </button>
        </div>
      )}

      {/* Size Comparison Graphic */}
      <SizeComparisonGraphic />

      {/* Translucent Centered Modal */}
      {activeType && (
        <QuantityModal
          type={activeType}
          onConfirm={(data) => handleConfirm(activeType.id, data)}
          onClose={() => setActiveModal(null)}
        />
      )}
    </div>
  );
}
