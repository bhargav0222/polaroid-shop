import React, { useState, useEffect } from 'react';
import { Clock, QrCode, Copy, Check, UploadCloud, AlertCircle, ArrowLeft, ShieldCheck, Sparkles, CheckCircle2, Zap, Calendar, Edit3, X, User, FileText, Phone } from 'lucide-react';

function compressImage(file, maxDim = 1000, quality = 0.82) {
  return new Promise((resolve) => {
    if (!file || !file.type || !file.type.startsWith('image/')) return resolve(file);
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob((blob) => {
        if (!blob || blob.size >= file.size) return resolve(file);
        const compressed = new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' });
        resolve(compressed);
      }, 'image/jpeg', quality);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

export default function Stage3PaymentCutoff({
  orderConfig, customerData, setCustomerData, photos, cutoffInfo, onBack, onOrderComplete
}) {
  const [utrNumber, setUtrNumber] = useState('');
  const [screenshotFile, setScreenshotFile] = useState(null);
  const [screenshotPreview, setScreenshotPreview] = useState(null);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [timeLeft, setTimeLeft] = useState({ h: 0, m: 0, s: 0 });

  // Edit details modal state
  const [showEditModal, setShowEditModal] = useState(false);
  const [editFormData, setEditFormData] = useState({ ...customerData });

  // Dynamic payment config from Admin
  const [paymentConfig, setPaymentConfig] = useState({
    upiId: 'your-upi@upi',
    payeeName: 'PolaroidSnapzz',
    qrCodeUrl: ''
  });

  useEffect(() => {
    fetch('/api/payment-config')
      .then(res => res.json())
      .then(data => {
        if (data.success && data.paymentConfig) {
          setPaymentConfig(data.paymentConfig);
        }
      })
      .catch(err => console.error('Error fetching payment config:', err));
  }, []);

  const upiId = paymentConfig.upiId || 'your-upi@upi';

  // Real-time countdown to next 5 PM cutoff
  useEffect(() => {
    if (!cutoffInfo?.nextCutoffTimestamp) return;
    const tick = () => {
      const diff = Math.max(0, cutoffInfo.nextCutoffTimestamp - Date.now());
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setTimeLeft({ h, m, s });
    };
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [cutoffInfo]);

  const handleCopyUpi = () => {
    navigator.clipboard.writeText(upiId);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2500);
  };

  const handleScreenshot = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type.toLowerCase())) {
      setErrorMsg('Screenshot must be a JPG or PNG image.');
      return;
    }
    const optimized = await compressImage(file, 1000, 0.82);
    setScreenshotFile(optimized);
    setScreenshotPreview(URL.createObjectURL(optimized));
    setErrorMsg('');
  };

  const handleSaveEditedDetails = () => {
    if (!editFormData.name?.trim()) return alert('Please enter Full Name.');
    if (!editFormData.collegeName?.trim()) return alert('Please enter College Name.');
    if (!editFormData.regNo?.trim()) return alert('Please enter Registration Number.');
    if (!editFormData.contactNo?.trim()) return alert('Please enter Contact Number.');

    if (setCustomerData) {
      setCustomerData({ ...editFormData });
    }
    setShowEditModal(false);
  };

  const handleSubmit = async () => {
    const cleanUtr = utrNumber.replace(/\D/g, '');
    if (!cleanUtr || cleanUtr.length !== 12)
      return setErrorMsg('Please enter a valid, 12-digit UTR / Transaction Reference Number (digits 0-9 only).');
    if (!screenshotFile)
      return setErrorMsg('Please upload a payment screenshot to confirm your order.');

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const fd = new FormData();
      fd.append('customerName', customerData.name || 'Student');
      fd.append('collegeId', customerData.collegeName || 'College');
      fd.append('regNo', customerData.regNo);
      fd.append('contactNo', customerData.contactNo);
      fd.append('deliveryLocation', customerData.deliveryLocation || 'College Campus');
      fd.append('packageType', orderConfig?.name || 'Custom Polaroid');
      fd.append('packageQuantity', orderConfig?.qty || photos.length);
      fd.append('frameStyle', 'Standard Border');
      fd.append('totalAmount', orderConfig?.totalPrice || 0);
      fd.append('utrNumber', cleanUtr);
      fd.append('captions', JSON.stringify(photos.map(p => p.caption || '')));
      photos.forEach(p => fd.append('photos', p.file, p.originalName));
      fd.append('paymentScreenshot', screenshotFile, screenshotFile.name);

      const res = await fetch('/api/orders', { method: 'POST', body: fd });
      let data = null;
      try {
        data = await res.json();
      } catch (parseErr) {
        throw new Error(`Server returned status ${res.status}. Please check your connection or file size.`);
      }

      if (!res.ok || !data.success) throw new Error(data.error || 'Submission failed.');

      onOrderComplete(data.order);
    } catch (err) {
      setErrorMsg(err.message || 'Network error. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const pad = (n) => String(n).padStart(2, '0');

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>

      {/* Edit Details Modal */}
      {showEditModal && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 100,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: 20, background: 'rgba(6,9,19,0.88)', backdropFilter: 'blur(16px)'
        }}>
          <div className="glass-card" style={{ maxWidth: 480, width: '100%', padding: 28, position: 'relative' }}>
            <button
              onClick={() => setShowEditModal(false)}
              style={{ position: 'absolute', top: 16, right: 16, width: 32, height: 32, borderRadius: 10, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <X size={16} />
            </button>

            <h3 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, color: '#fff', fontSize: '1.25rem', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Edit3 size={18} color="#ec4899" /> Edit Student Details
            </h3>
            <div style={{ fontSize: '0.75rem', color: 'rgba(148,163,184,0.6)', marginBottom: 20 }}>
              Correct any mistakes in your contact number or campus ID before final payment submission.
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 24 }}>
              <div>
                <label className="input-label">Full Name *</label>
                <div style={{ position: 'relative' }}>
                  <User size={16} color="rgba(148,163,184,0.5)" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type="text"
                    value={editFormData.name || ''}
                    onChange={e => setEditFormData({ ...editFormData, name: e.target.value })}
                    className="input-field"
                    style={{ paddingLeft: 40, fontSize: '0.85rem' }}
                  />
                </div>
              </div>

              <div>
                <label className="input-label">College Name *</label>
                <div style={{ position: 'relative' }}>
                  <MapPin size={16} color="rgba(148,163,184,0.5)" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type="text"
                    value={editFormData.collegeName || ''}
                    onChange={e => setEditFormData({ ...editFormData, collegeName: e.target.value })}
                    className="input-field"
                    style={{ paddingLeft: 40, fontSize: '0.85rem' }}
                  />
                </div>
              </div>

              <div>
                <label className="input-label">Registration Number *</label>
                <input
                  type="text"
                  value={editFormData.regNo || ''}
                  onChange={e => setEditFormData({ ...editFormData, regNo: e.target.value })}
                  className="input-field"
                  style={{ fontSize: '0.85rem' }}
                />
              </div>

              <div>
                <label className="input-label">WhatsApp / Contact Phone No *</label>
                <div style={{ position: 'relative' }}>
                  <Phone size={16} color="#34d399" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type="tel"
                    value={editFormData.contactNo || ''}
                    onChange={e => setEditFormData({ ...editFormData, contactNo: e.target.value })}
                    className="input-field"
                    style={{ paddingLeft: 40, fontSize: '0.85rem', fontWeight: 700, color: '#34d399' }}
                  />
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 12 }}>
              <button
                onClick={() => setShowEditModal(false)}
                className="btn-secondary"
                style={{ flex: 1, padding: '12px', fontSize: '0.85rem' }}
              >
                Cancel
              </button>
              <button
                onClick={handleSaveEditedDetails}
                className="btn-primary"
                style={{ flex: 1.5, padding: '12px', fontSize: '0.85rem' }}
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Title */}
      <div style={{ textAlign: 'center', marginBottom: 36 }}>
        <div className="shimmer-badge" style={{ display: 'inline-flex', marginBottom: 14 }}>
          <Sparkles size={11} />
          Stage 3 of 3 — Delivery Timer & Payment
        </div>
        <h2 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: 'clamp(1.6rem, 4vw, 2.4rem)', color: '#fff', lineHeight: 1.15 }}>
          Scan, Pay &{' '}
          <span className="gradient-text">Confirm Order</span>
        </h2>
      </div>

      {/* Error */}
      {errorMsg && (
        <div style={{
          padding: '14px 18px', marginBottom: 24, borderRadius: 14,
          background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)',
          display: 'flex', alignItems: 'center', gap: 12,
          color: '#f87171', fontSize: '0.85rem'
        }}>
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          {errorMsg}
        </div>
      )}

      {/* 5 PM Cutoff Timer Card */}
      {cutoffInfo && (
        <div style={{
          padding: '20px 24px', borderRadius: 20, marginBottom: 28,
          background: 'linear-gradient(135deg, rgba(236,72,153,0.12), rgba(139,92,246,0.12))',
          border: '1px solid rgba(236,72,153,0.25)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          flexWrap: 'wrap', gap: 20
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{
              width: 48, height: 48, borderRadius: 14,
              background: 'linear-gradient(135deg, #ec4899, #8b5cf6)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 8px 24px rgba(236,72,153,0.35)', flexShrink: 0
            }}>
              <Clock size={22} color="#fff" />
            </div>
            <div>
              <div style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#f472b6', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Clock size={12} /> Campus Delivery Timeline
              </div>
              <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: '1.2rem', color: '#fff', margin: '2px 0 4px' }}>
                🚀 Estimated Delivery within 1–2 Days
              </div>
              <div style={{ fontSize: '0.75rem', color: 'rgba(148,163,184,0.7)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Calendar size={13} color="#a78bfa" /> Estimated Delivery Date: <strong style={{ color: '#fff' }}>{cutoffInfo.formattedDeliveryDate}</strong>
              </div>
            </div>
          </div>

          {/* Countdown Clock */}
          <div style={{
            padding: '12px 18px', borderRadius: 14,
            background: 'rgba(6,9,19,0.6)', border: '1px solid rgba(255,255,255,0.08)',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '0.62rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.12em', color: 'rgba(148,163,184,0.5)', marginBottom: 4 }}>
              Time Left for Today's Cutoff
            </div>
            <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: '1.4rem', color: '#ec4899', letterSpacing: '0.05em' }}>
              {pad(timeLeft.h)} : {pad(timeLeft.m)} : {pad(timeLeft.s)}
            </div>
          </div>
        </div>
      )}

      {/* Main Grid: Left QR & UPI, Right Form & Summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 24, alignItems: 'start' }}>

        {/* Left: QR Code & Payment Info */}
        <div className="glass-card" style={{ padding: 28, textAlign: 'center' }}>
          <div style={{ fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.12em', color: 'rgba(148,163,184,0.5)', marginBottom: 6 }}>
            Total Payable
          </div>
          <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: '2.8rem', color: '#fff', lineHeight: 1 }}>
            ₹{orderConfig?.totalPrice}
          </div>
          <div style={{ fontSize: '0.72rem', color: '#10b981', fontWeight: 700, margin: '6px 0 20px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            <CheckCircle2 size={13} /> Includes Free College Delivery
          </div>

          {/* Dynamic / Custom Admin UPI QR Code */}
          <div style={{
            background: '#fff', padding: 16, borderRadius: 20,
            display: 'inline-block', boxShadow: '0 16px 40px rgba(0,0,0,0.5)',
            marginBottom: 20
          }}>
            <img
              src={paymentConfig.qrCodeUrl || `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(`upi://pay?pa=${upiId}&pn=${paymentConfig.payeeName || 'PolaroidSnapzz'}&am=${orderConfig?.totalPrice}&cu=INR`)}`}
              alt="UPI Payment QR Code"
              style={{ width: 220, height: 220, display: 'block', borderRadius: 10, objectFit: 'contain' }}
            />
            <div style={{ fontSize: '0.65rem', color: '#64748b', fontWeight: 800, marginTop: 8 }}>
              GPay · PhonePe · Paytm · BHIM
            </div>
          </div>

          {/* Copy UPI ID */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '10px 14px', borderRadius: 12,
            background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)'
          }}>
            <span style={{ fontFamily: 'monospace', fontSize: '0.85rem', color: 'rgba(148,163,184,0.9)', fontWeight: 600 }}>{upiId}</span>
            <button
              onClick={handleCopyUpi}
              style={{
                padding: '6px 12px', borderRadius: 8,
                background: copiedUpi ? 'rgba(16,185,129,0.2)' : 'rgba(236,72,153,0.15)',
                border: `1px solid ${copiedUpi ? 'rgba(16,185,129,0.3)' : 'rgba(236,72,153,0.3)'}`,
                color: copiedUpi ? '#34d399' : '#f472b6',
                fontSize: '0.72rem', fontWeight: 800, cursor: 'pointer',
                transition: 'all 0.25s ease'
              }}
            >
              {copiedUpi ? <Check size={12} /> : <Copy size={12} />}
              {copiedUpi ? 'Copied!' : 'Copy UPI'}
            </button>
          </div>

        </div>

        {/* Right: Verification Form & Summary */}
        <div className="glass-card" style={{ padding: 28 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
            <div style={{ width: 38, height: 38, borderRadius: 12, background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ShieldCheck size={17} color="#34d399" />
            </div>
            <div>
              <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, color: '#fff', fontSize: '1rem' }}>Payment Verification</div>
              <div style={{ fontSize: '0.7rem', color: 'rgba(148,163,184,0.5)' }}>Both UTR + screenshot required</div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

            {/* UTR Input */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <label className="input-label" style={{ margin: 0 }}>UTR / Transaction Reference Number *</label>
                <span style={{ fontSize: '0.7rem', fontWeight: 800, color: utrNumber.length === 12 ? '#34d399' : '#a78bfa' }}>
                  {utrNumber.length}/12 Digits
                </span>
              </div>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="e.g. 423188902145 (Exactly 12 digits)"
                value={utrNumber}
                onChange={e => setUtrNumber(e.target.value.replace(/\D/g, '').slice(0, 12))}
                maxLength={12}
                className="input-field"
                style={{ fontFamily: 'monospace', letterSpacing: '0.12em', fontWeight: 700 }}
              />
              <div style={{ fontSize: '0.68rem', color: 'rgba(148,163,184,0.5)', marginTop: 6 }}>
                Enter the 12-digit UPI UTR reference number from Google Pay, PhonePe, or Paytm receipt.
              </div>
            </div>

            {/* Screenshot Upload */}
            <div>
              <label className="input-label">Payment Screenshot *</label>
              <label style={{
                display: 'block',
                border: `2px dashed ${screenshotFile ? 'rgba(16,185,129,0.4)' : 'rgba(255,255,255,0.1)'}`,
                borderRadius: 14, padding: '14px 16px', cursor: 'pointer',
                background: screenshotFile ? 'rgba(16,185,129,0.06)' : 'rgba(6,9,19,0.4)',
                transition: 'all 0.25s ease'
              }}>
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleScreenshot} style={{ display: 'none' }} />
                {screenshotPreview ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <img src={screenshotPreview} alt="Screenshot" style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 10, border: '2px solid rgba(16,185,129,0.3)' }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#34d399', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <CheckCircle2 size={14} /> Screenshot Uploaded
                      </div>
                      <div style={{ fontSize: '0.65rem', color: 'rgba(148,163,184,0.5)', marginTop: 2 }}>{screenshotFile?.name}</div>
                    </div>
                    <span style={{ fontSize: '0.68rem', color: '#f472b6', fontWeight: 700 }}>Change</span>
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'rgba(148,163,184,0.6)' }}>
                    <UploadCloud size={18} color="#a78bfa" />
                    <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#fff' }}>Click to upload payment screenshot</span>
                  </div>
                )}
              </label>
            </div>

            {/* Order Summary Recap with Edit Option */}
            <div style={{
              padding: '16px 18px', borderRadius: 14,
              background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.08)',
              display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.78rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 8, borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                <span style={{ fontWeight: 800, color: '#fff', fontSize: '0.82rem' }}>Order & Student Summary</span>
                <button
                  onClick={() => { setEditFormData({ ...customerData }); setShowEditModal(true); }}
                  style={{
                    padding: '4px 10px', borderRadius: 8,
                    background: 'rgba(236,72,153,0.15)', border: '1px solid rgba(236,72,153,0.3)',
                    color: '#f472b6', fontSize: '0.7rem', fontWeight: 800,
                    cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4
                  }}
                >
                  <Edit3 size={12} /> Edit Details
                </button>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <span style={{ color: 'rgba(148,163,184,0.6)', fontWeight: 600 }}>Customer Name:</span>
                <span style={{ color: '#fff', fontWeight: 800 }}>{customerData.name}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <span style={{ color: 'rgba(148,163,184,0.6)', fontWeight: 600 }}>College:</span>
                <span style={{ color: '#a78bfa', fontWeight: 700 }}>{customerData.collegeName || 'Campus'}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <span style={{ color: 'rgba(148,163,184,0.6)', fontWeight: 600 }}>Reg No:</span>
                <span style={{ color: 'rgba(148,163,184,0.9)', fontWeight: 700 }}>{customerData.regNo}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <span style={{ color: 'rgba(148,163,184,0.6)', fontWeight: 600 }}>WhatsApp / Contact:</span>
                <span style={{ color: '#34d399', fontWeight: 800 }}>📞 {customerData.contactNo}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <span style={{ color: 'rgba(148,163,184,0.6)', fontWeight: 600 }}>Package:</span>
                <span style={{ color: '#ec4899', fontWeight: 800 }}>{orderConfig?.name} · {orderConfig?.qty} Prints</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <span style={{ color: 'rgba(148,163,184,0.6)', fontWeight: 600 }}>Total Amount:</span>
                <span style={{ color: '#a78bfa', fontWeight: 900, fontSize: '0.9rem' }}>₹{orderConfig?.totalPrice}</span>
              </div>
            </div>

          </div>

          {/* Submit Button */}
          <button
            className="btn-primary"
            onClick={handleSubmit}
            disabled={isSubmitting}
            style={{ width: '100%', marginTop: 20, padding: '16px', fontSize: '1rem' }}
          >
            {isSubmitting ? (
              <>
                <div style={{ width: 18, height: 18, border: '2px solid rgba(255,255,255,0.3)', borderTop: '2px solid #fff', borderRadius: '50%', animation: 'spin-slow 0.8s linear infinite' }} />
                Verifying & Submitting...
              </>
            ) : (
              <>
                <Zap size={18} />
                Confirm Order & Submit!
              </>
            )}
          </button>
        </div>

      </div>

    </div>
  );
}
