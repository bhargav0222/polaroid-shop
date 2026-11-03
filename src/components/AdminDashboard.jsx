import React, { useState, useEffect } from 'react';
import {
  Download, RefreshCw, Search, Filter, Eye, MessageCircle, CheckCircle2,
  Clock, Calendar, AlertTriangle, FileArchive, ChevronRight, Printer, FileSpreadsheet,
  Package, DollarSign, UserCheck, Shield, ExternalLink, X, Trash2
} from 'lucide-react';

export default function AdminDashboard({ adminToken, onLogout }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  
  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFilterMode, setDateFilterMode] = useState('WEEK'); // 'ALL', 'TODAY', 'WEEK', 'CUSTOM'
  const [customDate, setCustomDate] = useState('');
  
  // Modal viewer states
  const [selectedScreenshot, setSelectedScreenshot] = useState(null);
  const [selectedOrderPhotos, setSelectedOrderPhotos] = useState(null);
  const [showPrintManifest, setShowPrintManifest] = useState(false);
  const [ordersPaused, setOrdersPausedState] = useState(false);
  const [orderToDelete, setOrderToDelete] = useState(null);

  // Payment Scanner & UPI Config State
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentConfig, setPaymentConfig] = useState({
    upiId: 'your-upi@upi',
    payeeName: 'PolaroidSnapzz',
    qrCodeUrl: ''
  });
  const [newQrFile, setNewQrFile] = useState(null);
  const [newQrPreview, setNewQrPreview] = useState(null);
  const [savingPayment, setSavingPayment] = useState(false);

  const fetchPaymentConfig = async () => {
    try {
      const res = await fetch('/api/payment-config');
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.paymentConfig) {
          setPaymentConfig(data.paymentConfig);
        }
      }
    } catch (e) {}
  };

  const handleSavePaymentConfig = async (e) => {
    e.preventDefault();
    setSavingPayment(true);
    try {
      const fd = new FormData();
      fd.append('upiId', paymentConfig.upiId);
      fd.append('payeeName', paymentConfig.payeeName);
      if (newQrFile) {
        fd.append('qrCode', newQrFile);
      }

      const res = await fetch('/api/admin/payment-config', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${adminToken}` },
        body: fd
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setPaymentConfig(data.paymentConfig);
        setNewQrFile(null);
        setNewQrPreview(null);
        setShowPaymentModal(false);
        alert('✅ Payment Scanner & UPI ID settings updated successfully!');
      } else {
        alert(data.error || 'Failed to save payment settings.');
      }
    } catch (err) {
      alert('Network error while saving payment settings.');
    } finally {
      setSavingPayment(false);
    }
  };

  const handleConfirmDeleteOrder = async () => {
    if (!orderToDelete) return;
    try {
      const res = await fetch(`/api/admin/orders/${orderToDelete.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setOrders(prev => prev.filter(o => o.id !== orderToDelete.id));
        setOrderToDelete(null);
      } else {
        alert(data.error || 'Failed to delete order.');
      }
    } catch (e) {
      alert('Error deleting order.');
    }
  };

  const fetchStoreStatus = async () => {
    try {
      const res = await fetch('/api/cutoff-info');
      if (res.ok) {
        const data = await res.json();
        setOrdersPausedState(Boolean(data.ordersPaused));
      }
    } catch (e) {}
  };

  const handleToggleOrdersPaused = async () => {
    const nextState = !ordersPaused;
    const confirmMsg = nextState
      ? 'Are you sure you want to PAUSE taking new orders? Customers will see a banner and polaroid selection will be blocked.'
      : 'Resume taking new orders? Customers will be able to select polaroids and checkout normally.';
    
    if (!window.confirm(confirmMsg)) return;

    try {
      const res = await fetch('/api/admin/toggle-orders-paused', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminToken}`
        },
        body: JSON.stringify({ paused: nextState })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setOrdersPausedState(data.ordersPaused);
      } else {
        alert(data.error || 'Failed to update store status.');
      }
    } catch (e) {
      alert('Error updating store pause status.');
    }
  };

  const fetchOrders = async () => {
    setLoading(true);
    setErrorMsg('');
    fetchStoreStatus();
    fetchPaymentConfig();

    try {
      const response = await fetch('/api/admin/orders', {
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });

      if (response.status === 401 || response.status === 403) {
        onLogout();
        throw new Error('Admin session expired. Please log in again.');
      }

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to fetch orders.');

      setOrders(data.orders || []);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [adminToken]);

  const handleUpdateStatus = async (orderId, newStatus) => {
    try {
      const response = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminToken}`
        },
        body: JSON.stringify({ status: newStatus })
      });

      if (response.ok) {
        setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: newStatus } : o));
      }
    } catch (err) {
      console.error('Failed to update status:', err);
    }
  };

  const handleDownloadZip = (orderId, customerName) => {
    const url = `/api/admin/orders/${orderId}/download-zip`;
    fetch(url, { headers: { 'Authorization': `Bearer ${adminToken}` } })
      .then(res => res.blob())
      .then(blob => {
        const downloadUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = `Polaroids_${orderId}_${customerName.replace(/\s+/g, '_')}.zip`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      })
      .catch(() => alert('Failed to download ZIP file.'));
  };

  const handleDownloadA4Pdf = (orderId, customerName) => {
    const url = `/api/admin/orders/${orderId}/download-a4-pdf`;
    fetch(url, { headers: { 'Authorization': `Bearer ${adminToken}` } })
      .then(res => res.blob())
      .then(blob => {
        const downloadUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = `Polaroid_Print_Sheet_${orderId}_${customerName.replace(/\s+/g, '_')}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      })
      .catch(() => alert('Failed to download A4 PDF print sheet.'));
  };

  // Date Filtering Logic
  const todayStr = new Date().toISOString().split('T')[0];
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const sevenDaysAgoStr = sevenDaysAgo.toISOString().split('T')[0];

  // Calculate current week days (Monday to Sunday)
  const getWeekDays = () => {
    const today = new Date();
    const day = today.getDay();
    const diff = today.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(today.setDate(diff));

    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const iso = d.toISOString().split('T')[0];
      const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
      const dayNum = d.getDate();
      const monthName = d.toLocaleDateString('en-US', { month: 'short' });
      const isToday = iso === todayStr;
      days.push({ iso, dayName, dayNum, monthName, isToday });
    }
    return days;
  };

  const weekDays = getWeekDays();

  const handleExportCsv = () => {
    let url = `/api/admin/orders/export-csv?`;
    if (dateFilterMode === 'TODAY') url += `specificDate=${todayStr}`;
    else if (dateFilterMode === 'CUSTOM' && customDate) url += `specificDate=${customDate}`;
    else if (dateFilterMode === 'WEEK') url += `fromDate=${sevenDaysAgoStr}&toDate=${todayStr}`;

    fetch(url, { headers: { 'Authorization': `Bearer ${adminToken}` } })
      .then(res => res.blob())
      .then(blob => {
        const downloadUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = `Polaroid_Manifest_${dateFilterMode === 'CUSTOM' ? customDate : dateFilterMode}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      })
      .catch(() => alert('Failed to export CSV manifest.'));
  };

  const handleExportAllZips = () => {
    let url = `/api/admin/orders/export-all-zips?`;
    if (dateFilterMode === 'TODAY') url += `specificDate=${todayStr}`;
    else if (dateFilterMode === 'CUSTOM' && customDate) url += `specificDate=${customDate}`;
    else if (dateFilterMode === 'WEEK') url += `fromDate=${sevenDaysAgoStr}&toDate=${todayStr}`;

    fetch(url, { headers: { 'Authorization': `Bearer ${adminToken}` } })
      .then(res => res.blob())
      .then(blob => {
        const downloadUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = `Polaroid_Photos_${dateFilterMode === 'CUSTOM' ? customDate : dateFilterMode}.zip`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      })
      .catch(() => alert('Failed to export master ZIP file.'));
  };

  const filteredOrders = orders.filter(order => {
    // Search query matching
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch = !q ||
      order.id.toLowerCase().includes(q) ||
      order.customer_name.toLowerCase().includes(q) ||
      order.reg_no.toLowerCase().includes(q) ||
      order.college_id.toLowerCase().includes(q) ||
      order.utr_number.toLowerCase().includes(q);

    // Status matching
    const matchesStatus = statusFilter === 'ALL' || order.status === statusFilter;

    // Date Mode matching
    let matchesDate = true;
    const orderDateStr = order.created_at ? order.created_at.split('T')[0] : '';

    if (dateFilterMode === 'TODAY') {
      matchesDate = orderDateStr === todayStr;
    } else if (dateFilterMode === 'WEEK') {
      matchesDate = orderDateStr >= sevenDaysAgoStr;
    } else if (dateFilterMode === 'CUSTOM' && customDate) {
      matchesDate = orderDateStr === customDate;
    }

    return matchesSearch && matchesStatus && matchesDate;
  });

  // Lifetime Analytics Metrics (all-time till date)
  const totalLifetimeOrders = orders.length;
  const totalLifetimeRevenue = orders.reduce((acc, o) => acc + (o.total_amount || 0), 0);
  const pendingCount = orders.filter(o => o.status === 'Pending Verification').length;
  const inProgressCount = orders.filter(o => o.status !== 'Delivered').length;

  const STATUS_OPTIONS = [
    { value: 'Pending Verification', label: '⏳ Pending Verification', color: '#f472b6' },
    { value: 'Confirmed', label: '✅ Payment Confirmed', color: '#34d399' },
    { value: 'Printing', label: '🖨️ Printing', color: '#a78bfa' },
    { value: 'Out for Delivery', label: '🚚 Out for Delivery', color: '#fbbf24' },
    { value: 'Delivered', label: '🎉 Delivered', color: '#94a3b8' },
  ];

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', color: '#fff', padding: '0 0 60px' }}>
      
      {/* Top Header Navigation */}
      <div style={{
        background: 'rgba(13, 18, 36, 0.95)',
        backdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(255,255,255,0.08)',
        padding: '18px 28px', sticky: 'top', top: 0, zIndex: 30
      }}>
        <div style={{ maxWidth: 1400, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 44, height: 44, borderRadius: 14,
              background: 'linear-gradient(135deg, #ec4899, #8b5cf6)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 8px 24px rgba(236,72,153,0.35)'
            }}>
              <Shield size={22} color="#fff" />
            </div>
            <div>
              <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: '1.3rem', color: '#fff', lineHeight: 1.1 }}>
                Admin Operations Portal
              </div>
              <div style={{ fontSize: '0.72rem', color: 'rgba(148,163,184,0.6)', fontWeight: 600, marginTop: 2 }}>
                Live Order Verification & Photo Package Management
              </div>
            </div>
          </div>

          {/* Header Action Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              onClick={fetchOrders}
              className="btn-secondary"
              style={{ padding: '9px 16px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
            <button
              onClick={onLogout}
              style={{
                padding: '9px 16px', borderRadius: 12, border: '1px solid rgba(239,68,68,0.3)',
                background: 'rgba(239,68,68,0.12)', color: '#f87171', fontSize: '0.8rem', fontWeight: 700,
                cursor: 'pointer', transition: 'all 0.2s ease'
              }}
            >
              Logout
            </button>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div style={{ maxWidth: 1400, margin: '28px auto 0', padding: '0 24px' }}>

        {/* Store Order Control Banner */}
        <div style={{
          padding: '18px 24px', borderRadius: 20, marginBottom: 24,
          background: ordersPaused
            ? 'linear-gradient(135deg, rgba(239,68,68,0.18), rgba(245,158,11,0.08))'
            : 'linear-gradient(135deg, rgba(16,185,129,0.15), rgba(6,182,212,0.08))',
          border: `1.5px solid ${ordersPaused ? 'rgba(239,68,68,0.4)' : 'rgba(16,185,129,0.3)'}`,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          flexWrap: 'wrap', gap: 16
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{
              width: 44, height: 44, borderRadius: 14,
              background: ordersPaused ? 'rgba(239,68,68,0.2)' : 'rgba(16,185,129,0.2)',
              border: `1px solid ${ordersPaused ? '#f87171' : '#34d399'}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.4rem'
            }}>
              {ordersPaused ? '🔴' : '🟢'}
            </div>
            <div>
              <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: '1.15rem', color: '#fff' }}>
                Store Status: {ordersPaused ? 'ORDERS TEMPORARILY PAUSED ⏸️' : 'TAKING ORDERS NORMALLY 🚀'}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'rgba(148,163,184,0.7)', marginTop: 2 }}>
                {ordersPaused
                  ? 'Customer polaroid selection buttons are currently blocked. Orders taken will be resumed soon.'
                  : 'Customers can freely select polaroids, upload photos, and complete checkout.'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button
              onClick={() => setShowPaymentModal(true)}
              style={{
                padding: '12px 20px', borderRadius: 14,
                background: 'linear-gradient(135deg, rgba(139,92,246,0.2), rgba(236,72,153,0.2))',
                border: '1px solid rgba(139,92,246,0.4)',
                color: '#c084fc', fontFamily: 'Outfit, sans-serif',
                fontWeight: 900, fontSize: '0.85rem', cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: 8,
                transition: 'all 0.25s ease'
              }}
            >
              💳 Payment Scanner & UPI
            </button>

            <button
              onClick={handleToggleOrdersPaused}
              style={{
                padding: '12px 24px', borderRadius: 14, border: 'none',
                background: ordersPaused
                  ? 'linear-gradient(135deg, #10b981, #059669)'
                  : 'linear-gradient(135deg, #ef4444, #dc2626)',
                color: '#fff', fontFamily: 'Outfit, sans-serif',
                fontWeight: 900, fontSize: '0.88rem', cursor: 'pointer',
                boxShadow: ordersPaused ? '0 6px 20px rgba(16,185,129,0.4)' : '0 6px 20px rgba(239,68,68,0.4)',
                transition: 'all 0.25s ease'
              }}
            >
              {ordersPaused ? '▶️ RESUME TAKING ORDERS' : '⏸️ PAUSE NEW ORDERS'}
            </button>
          </div>
        </div>

        {/* Modal: Admin Payment QR Code & UPI Settings */}
        {showPaymentModal && (
          <div style={{
            position: 'fixed', inset: 0, zIndex: 120,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: 20, background: 'rgba(6,9,19,0.92)', backdropFilter: 'blur(16px)'
          }}>
            <div className="glass-card" style={{
              maxWidth: 500, width: '100%', padding: '28px 32px', position: 'relative',
              border: '1px solid rgba(139,92,246,0.4)', boxShadow: '0 24px 60px rgba(0,0,0,0.7)'
            }}>
              <button
                onClick={() => { setShowPaymentModal(false); setNewQrFile(null); setNewQrPreview(null); }}
                style={{
                  position: 'absolute', top: 18, right: 18, width: 32, height: 32,
                  borderRadius: 10, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)',
                  color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}
              >
                <X size={16} />
              </button>

              <h3 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, color: '#fff', fontSize: '1.3rem', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
                💳 Payment Scanner & UPI Settings
              </h3>
              <div style={{ fontSize: '0.75rem', color: 'rgba(148,163,184,0.6)', marginBottom: 20 }}>
                Upload your custom GPay / PhonePe / Paytm UPI QR Scanner image to display during customer checkout.
              </div>

              <form onSubmit={handleSavePaymentConfig} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                
                {/* Current or Uploaded QR Scanner Preview */}
                <div style={{ textAlign: 'center', background: 'rgba(255,255,255,0.02)', padding: 16, borderRadius: 16, border: '1px dashed rgba(255,255,255,0.1)' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'rgba(148,163,184,0.7)', marginBottom: 8 }}>
                    Current Payment Scanner Display:
                  </div>
                  <div style={{ background: '#fff', padding: 10, borderRadius: 12, display: 'inline-block' }}>
                    <img
                      src={newQrPreview || paymentConfig.qrCodeUrl || '/samples/sample_qr.png'}
                      alt="Payment Scanner Preview"
                      style={{ width: 160, height: 160, objectFit: 'contain', display: 'block' }}
                    />
                  </div>
                </div>

                {/* Upload New QR Code Image */}
                <div>
                  <label className="input-label">Upload New QR Code Image *</label>
                  <label style={{
                    display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderRadius: 12,
                    background: 'rgba(139,92,246,0.1)', border: '1px dashed rgba(139,92,246,0.4)',
                    color: '#c084fc', fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer'
                  }}>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={e => {
                        const file = e.target.files[0];
                        if (file) {
                          setNewQrFile(file);
                          setNewQrPreview(URL.createObjectURL(file));
                        }
                      }}
                      style={{ display: 'none' }}
                    />
                    <span>📷 Select QR Scanner Image file...</span>
                  </label>
                  {newQrFile && (
                    <div style={{ fontSize: '0.7rem', color: '#34d399', fontWeight: 700, marginTop: 4 }}>
                      Selected: {newQrFile.name}
                    </div>
                  )}
                </div>

                {/* UPI ID Input */}
                <div>
                  <label className="input-label">UPI ID *</label>
                  <input
                    type="text"
                    placeholder="e.g. yourname@okicici or merchant@upi"
                    value={paymentConfig.upiId || ''}
                    onChange={e => setPaymentConfig({ ...paymentConfig, upiId: e.target.value })}
                    className="input-field"
                    style={{ fontSize: '0.88rem', fontWeight: 700 }}
                  />
                </div>

                {/* Payee Name Input */}
                <div>
                  <label className="input-label">Store / Payee Name *</label>
                  <input
                    type="text"
                    placeholder="e.g. PolaroidSnapzz"
                    value={paymentConfig.payeeName || ''}
                    onChange={e => setPaymentConfig({ ...paymentConfig, payeeName: e.target.value })}
                    className="input-field"
                    style={{ fontSize: '0.88rem' }}
                  />
                </div>

                {/* Actions */}
                <div style={{ display: 'flex', gap: 12, marginTop: 10 }}>
                  <button
                    type="button"
                    onClick={() => { setShowPaymentModal(false); setNewQrFile(null); setNewQrPreview(null); }}
                    className="btn-secondary"
                    style={{ flex: 1, padding: '12px', fontSize: '0.85rem' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingPayment}
                    style={{
                      flex: 1.5, padding: '12px', borderRadius: 12, border: 'none',
                      background: 'linear-gradient(135deg, #ec4899, #8b5cf6)',
                      color: '#fff', fontSize: '0.88rem', fontWeight: 800,
                      cursor: savingPayment ? 'wait' : 'pointer',
                      boxShadow: '0 6px 20px rgba(236,72,153,0.35)'
                    }}
                  >
                    {savingPayment ? 'Saving...' : '💾 Save Payment Scanner'}
                  </button>
                </div>

              </form>
            </div>
          </div>
        )}

        {/* Analytics Summary Cards (Lifetime Till Date) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 18, marginBottom: 24 }}>
          
          <div className="glass-card" style={{ padding: '20px 22px', border: '1px solid rgba(236,72,153,0.25)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'rgba(148,163,184,0.6)' }}>Total Orders</span>
              <div style={{ width: 34, height: 34, borderRadius: 10, background: 'rgba(236,72,153,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Package size={17} color="#ec4899" />
              </div>
            </div>
            <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: '1.8rem', color: '#fff' }}>
              {totalLifetimeOrders}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'rgba(148,163,184,0.5)', marginTop: 4 }}>
              Lifetime total orders till date
            </div>
          </div>

          <div className="glass-card" style={{ padding: '20px 22px', border: '1px solid rgba(52,211,153,0.25)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'rgba(148,163,184,0.6)' }}>Total Revenue</span>
              <div style={{ width: 34, height: 34, borderRadius: 10, background: 'rgba(52,211,153,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <DollarSign size={17} color="#34d399" />
              </div>
            </div>
            <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: '1.8rem', color: '#34d399' }}>
              ₹{totalLifetimeRevenue}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'rgba(148,163,184,0.5)', marginTop: 4 }}>
              Lifetime revenue collected till date
            </div>
          </div>

          <div className="glass-card" style={{ padding: '20px 22px', border: '1px solid rgba(245,158,11,0.25)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'rgba(148,163,184,0.6)' }}>Pending Checks</span>
              <div style={{ width: 34, height: 34, borderRadius: 10, background: 'rgba(245,158,11,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <AlertTriangle size={17} color="#fbbf24" />
              </div>
            </div>
            <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: '1.8rem', color: '#fbbf24' }}>
              {pendingCount}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'rgba(148,163,184,0.5)', marginTop: 4 }}>
              Requires UTR / Screenshot check
            </div>
          </div>

          <div className="glass-card" style={{ padding: '20px 22px', border: '1px solid rgba(167,139,250,0.25)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'rgba(148,163,184,0.6)' }}>In-Progress Orders</span>
              <div style={{ width: 34, height: 34, borderRadius: 10, background: 'rgba(167,139,250,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Clock size={17} color="#a78bfa" />
              </div>
            </div>
            <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: '1.8rem', color: '#a78bfa' }}>
              {inProgressCount}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'rgba(148,163,184,0.5)', marginTop: 4 }}>
              Active queued for printing/delivery
            </div>
          </div>

        </div>

        {/* Current Week Date Pill Selector Bar */}
        <div className="glass-card" style={{ padding: '18px 22px', marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Calendar size={18} color="#ec4899" />
              <span style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '0.95rem', color: '#fff' }}>
                Current Week Single-Click Date Selector
              </span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 }}>
            {weekDays.map(d => {
              const isSelected = dateFilterMode === 'CUSTOM' && customDate === d.iso;
              return (
                <button
                  key={d.iso}
                  onClick={() => {
                    setDateFilterMode('CUSTOM');
                    setCustomDate(d.iso);
                  }}
                  style={{
                    padding: '10px 12px', borderRadius: 14, textAlign: 'center', cursor: 'pointer',
                    background: isSelected
                      ? 'linear-gradient(135deg, #ec4899, #8b5cf6)'
                      : d.isToday
                        ? 'rgba(236,72,153,0.12)'
                        : 'rgba(255,255,255,0.03)',
                    border: `1.5px solid ${isSelected ? '#ec4899' : d.isToday ? 'rgba(236,72,153,0.4)' : 'rgba(255,255,255,0.07)'}`,
                    color: isSelected || d.isToday ? '#fff' : 'rgba(148,163,184,0.85)',
                    boxShadow: isSelected ? '0 6px 20px rgba(236,72,153,0.4)' : 'none',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <div style={{ fontSize: '0.65rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: isSelected ? '#fff' : d.isToday ? '#f472b6' : 'rgba(148,163,184,0.5)' }}>
                    {d.dayName} {d.isToday ? '• Today' : ''}
                  </div>
                  <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: '1.05rem', marginTop: 2 }}>
                    {d.monthName} {d.dayNum}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Filter Controls Bar */}
        <div className="glass-card" style={{ padding: '18px 22px', marginBottom: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          
          {/* Search Input */}
          <div style={{ flex: 1, minWidth: 260, position: 'relative' }}>
            <Search size={16} color="rgba(148,163,184,0.5)" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              placeholder="Search by Name, Reg No, Order ID, UTR..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="input-field"
              style={{ paddingLeft: 40, fontSize: '0.85rem' }}
            />
          </div>

          {/* Status Dropdown */}
          <div style={{ minWidth: 200 }}>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="input-field"
              style={{ fontSize: '0.85rem', cursor: 'pointer' }}
            >
              <option value="ALL">All Order Statuses</option>
              <option value="Pending Verification">⏳ Pending Verification</option>
              <option value="Confirmed">✅ Payment Confirmed</option>
              <option value="Printing">🖨️ Printing</option>
              <option value="Out for Delivery">🚚 Out for Delivery</option>
              <option value="Delivered">🎉 Delivered</option>
            </select>
          </div>

          <div style={{ fontSize: '0.75rem', color: 'rgba(148,163,184,0.5)', fontWeight: 600 }}>
            Showing {filteredOrders.length} of {orders.length} total orders
          </div>

        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div style={{ padding: '14px 18px', borderRadius: 14, marginBottom: 24, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', color: '#f87171', fontSize: '0.85rem' }}>
            ⚠️ {errorMsg}
          </div>
        )}

        {/* Orders Table */}
        <div className="glass-card" style={{ overflow: 'hidden' }}>
          
          {loading ? (
            <div style={{ padding: 60, textAlign: 'center', color: 'rgba(148,163,184,0.6)' }}>
              <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 12px' }} />
              Loading student orders...
            </div>
          ) : filteredOrders.length === 0 ? (
            <div style={{ padding: 60, textAlign: 'center', color: 'rgba(148,163,184,0.6)' }}>
              <Package size={36} style={{ margin: '0 auto 12px', opacity: 0.4 }} />
              <div style={{ fontSize: '1rem', fontWeight: 700, color: '#fff' }}>No orders found</div>
              <div style={{ fontSize: '0.8rem', marginTop: 4 }}>Try selecting a different date from the week bar above.</div>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.82rem' }}>
                <thead>
                  <tr style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid rgba(255,255,255,0.08)', color: 'rgba(148,163,184,0.7)', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                    <th style={{ padding: '16px 20px' }}>Order ID & Date</th>
                    <th style={{ padding: '16px 20px' }}>Student Info</th>
                    <th style={{ padding: '16px 20px' }}>Package & Price</th>
                    <th style={{ padding: '16px 20px' }}>UTR & Payment</th>
                    <th style={{ padding: '16px 20px' }}>Status Progression</th>
                    <th style={{ padding: '16px 20px', textAlign: 'right' }}>Photos Package</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map(order => {
                    const orderDateFormatted = order.created_at
                      ? new Date(order.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                      : 'Recently';

                    return (
                      <tr key={order.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', transition: 'background 0.2s ease' }}>
                        
                        {/* Order ID & Date */}
                        <td style={{ padding: '18px 20px', verticalAlign: 'top' }}>
                          <div style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: '0.9rem', color: '#ec4899' }}>
                            #{order.id}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'rgba(148,163,184,0.6)', marginTop: 4 }}>
                            {orderDateFormatted}
                          </div>
                          <div style={{ marginTop: 6, display: 'inline-block', padding: '3px 8px', borderRadius: 6, background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.25)', fontSize: '0.65rem', color: '#fbbf24', fontWeight: 700 }}>
                            Delivery: {order.expected_delivery_date}
                          </div>
                        </td>

                        {/* Student Info */}
                        <td style={{ padding: '18px 20px', verticalAlign: 'top' }}>
                          <div style={{ fontWeight: 800, color: '#fff', fontSize: '0.9rem' }}>
                            {order.customer_name}
                          </div>
                          {order.college_id && (
                            <div style={{ fontSize: '0.74rem', color: '#a78bfa', fontWeight: 600, marginTop: 1 }}>
                              📍 {order.college_id}
                            </div>
                          )}
                          <div style={{ fontSize: '0.74rem', color: 'rgba(148,163,184,0.7)', marginTop: 2 }}>
                            Reg No: <strong style={{ color: '#fff' }}>{order.reg_no}</strong>
                          </div>
                          <div style={{ fontSize: '0.74rem', color: '#34d399', fontWeight: 700, marginTop: 3 }}>
                            📞 {order.contact_no}
                          </div>
                        </td>

                        {/* Package & Price */}
                        <td style={{ padding: '18px 20px', verticalAlign: 'top' }}>
                          <div style={{ fontWeight: 800, color: '#fff' }}>
                            {order.package_type}
                          </div>
                          <div style={{ fontSize: '0.74rem', color: '#a78bfa', fontWeight: 700, marginTop: 2 }}>
                            {order.package_quantity} Polaroid Prints
                          </div>
                          <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: '1.05rem', color: '#ec4899', marginTop: 4 }}>
                            ₹{order.total_amount}
                          </div>
                        </td>

                        {/* UTR & Payment */}
                        <td style={{ padding: '18px 20px', verticalAlign: 'top' }}>
                          <div style={{ fontSize: '0.68rem', color: 'rgba(148,163,184,0.5)', textTransform: 'uppercase', fontWeight: 800 }}>UTR Number:</div>
                          <div style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '0.85rem', color: '#a78bfa', marginTop: 2 }}>
                            {order.utr_number}
                          </div>
                          {order.payment_screenshot && (
                            <button
                              onClick={() => {
                                const src = (order.payment_screenshot?.startsWith('http') || order.payment_screenshot?.startsWith('/') || order.payment_screenshot?.startsWith('data:'))
                                  ? order.payment_screenshot
                                  : `/uploads/${order.payment_screenshot}`;
                                setSelectedScreenshot(src);
                              }}
                              style={{
                                marginTop: 8, padding: '5px 10px', borderRadius: 8,
                                background: 'rgba(236,72,153,0.12)', border: '1px solid rgba(236,72,153,0.3)',
                                color: '#f472b6', fontSize: '0.7rem', fontWeight: 700,
                                cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4
                              }}
                            >
                              <Eye size={12} /> View Screenshot
                            </button>
                          )}
                        </td>

                        {/* Status Progression */}
                        <td style={{ padding: '18px 20px', verticalAlign: 'top' }}>
                          <select
                            value={order.status}
                            onChange={(e) => handleUpdateStatus(order.id, e.target.value)}
                            style={{
                              padding: '8px 12px', borderRadius: 10, fontSize: '0.78rem', fontWeight: 800,
                              background: order.status === 'Delivered' ? 'rgba(148,163,184,0.15)' : 'rgba(6,9,19,0.8)',
                              border: `1.5px solid ${STATUS_OPTIONS.find(s => s.value === order.status)?.color || '#94a3b8'}`,
                              color: STATUS_OPTIONS.find(s => s.value === order.status)?.color || '#fff',
                              cursor: 'pointer', outline: 'none'
                            }}
                          >
                            {STATUS_OPTIONS.map(opt => (
                              <option key={opt.value} value={opt.value} style={{ background: '#0d1224', color: '#fff' }}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <div style={{ fontSize: '0.68rem', color: 'rgba(148,163,184,0.5)', marginTop: 6 }}>
                            {order.status === 'Delivered' ? 'Completed & delivered' : 'Student sees as in-progress'}
                          </div>
                        </td>

                        {/* Photos Package Actions */}
                        <td style={{ padding: '18px 20px', verticalAlign: 'top', textAlign: 'right' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
                            <button
                              onClick={() => setSelectedOrderPhotos(order.photos || [])}
                              className="btn-secondary"
                              style={{ padding: '6px 12px', fontSize: '0.72rem', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                            >
                              <Eye size={13} /> View {order.photos ? order.photos.length : 0} Photos
                            </button>

                            <button
                              onClick={() => handleDownloadA4Pdf(order.id, order.customer_name)}
                              style={{
                                padding: '6px 12px', borderRadius: 10, border: 'none',
                                background: 'linear-gradient(135deg, #ec4899, #8b5cf6)',
                                color: '#fff', fontSize: '0.72rem', fontWeight: 800,
                                cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5,
                                boxShadow: '0 4px 12px rgba(236,72,153,0.3)'
                              }}
                            >
                              <Printer size={13} /> Print-Ready A4 PDF
                            </button>

                            <button
                              onClick={() => {
                                if (order.drive_folder_link) {
                                  window.open(order.drive_folder_link, '_blank');
                                } else {
                                  handleDownloadZip(order.id, order.customer_name);
                                }
                              }}
                              style={{
                                padding: '6px 12px', borderRadius: 10, border: '1px solid rgba(16,185,129,0.3)',
                                background: 'rgba(16,185,129,0.12)',
                                color: '#34d399', fontSize: '0.72rem', fontWeight: 800,
                                cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5
                              }}
                            >
                              <ExternalLink size={13} /> {order.drive_folder_link ? 'Open Google Drive' : 'Download ZIP'}
                            </button>

                            <button
                              onClick={() => setOrderToDelete(order)}
                              style={{
                                padding: '6px 12px', borderRadius: 10, border: '1px solid rgba(239,68,68,0.3)',
                                background: 'rgba(239,68,68,0.12)',
                                color: '#f87171', fontSize: '0.72rem', fontWeight: 800,
                                cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5,
                                transition: 'all 0.2s ease'
                              }}
                              onMouseEnter={e => e.currentTarget.style.background = 'rgba(239,68,68,0.22)'}
                              onMouseLeave={e => e.currentTarget.style.background = 'rgba(239,68,68,0.12)'}
                            >
                              <Trash2 size={13} /> Delete Order
                            </button>
                          </div>
                        </td>

                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Bottom Action Footer: Print Order Details & Download Images ZIP */}
        <div className="glass-card" style={{ marginTop: 24, padding: '20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1rem', color: '#fff' }}>
              Day Batch Print & Package Export
            </div>
            <div style={{ fontSize: '0.75rem', color: 'rgba(148,163,184,0.6)', marginTop: 2 }}>
              Generate printable order slips or batch download photo packages for the selected date
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <button
              onClick={() => setShowPrintManifest(true)}
              style={{
                padding: '12px 24px', borderRadius: 14, border: '1px solid rgba(167,139,250,0.4)',
                background: 'rgba(167,139,250,0.14)', color: '#a78bfa', fontSize: '0.88rem', fontWeight: 800,
                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, transition: 'all 0.2s ease',
                boxShadow: '0 4px 16px rgba(167,139,250,0.15)'
              }}
            >
              <Printer size={18} />
              Print Order Details
            </button>

            <button
              onClick={handleExportAllZips}
              style={{
                padding: '12px 24px', borderRadius: 14, border: 'none',
                background: 'linear-gradient(135deg, #ec4899, #8b5cf6)', color: '#fff', fontSize: '0.88rem', fontWeight: 800,
                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
                boxShadow: '0 8px 24px rgba(236,72,153,0.35)', transition: 'all 0.2s ease'
              }}
            >
              <FileArchive size={18} />
              Print / Download Images (ZIP)
            </button>
          </div>
        </div>

      </div>

      {/* MODAL 1: Payment Screenshot Viewer */}
      {selectedScreenshot && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 100,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: 20, background: 'rgba(6,9,19,0.9)', backdropFilter: 'blur(16px)'
        }}>
          <div className="glass-card" style={{ maxWidth: 520, width: '100%', padding: 24, position: 'relative', textAlign: 'center' }}>
            <button onClick={() => setSelectedScreenshot(null)} style={{ position: 'absolute', top: 16, right: 16, width: 32, height: 32, borderRadius: 10, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <X size={16} />
            </button>
            <h4 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, color: '#fff', marginBottom: 16 }}>Payment Screenshot Verification</h4>
            <img
              src={selectedScreenshot}
              alt="Payment Screenshot"
              onError={e => {
                e.target.onerror = null;
                e.target.style.display = 'none';
                e.target.parentNode.insertAdjacentHTML('beforeend', '<div style="padding:40px;color:#f87171;font-weight:700;font-size:0.85rem">⚠️ Image file no longer exists on server disk.</div>');
              }}
              style={{ width: '100%', maxHeight: '70vh', objectFit: 'contain', borderRadius: 12, border: '1px solid rgba(255,255,255,0.1)' }}
            />
          </div>
        </div>
      )}

      {/* MODAL 2: Photo Gallery Viewer */}
      {selectedOrderPhotos && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 100,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: 20, background: 'rgba(6,9,19,0.9)', backdropFilter: 'blur(16px)'
        }}>
          <div className="glass-card" style={{ maxWidth: 780, width: '100%', maxHeight: '85vh', overflowY: 'auto', padding: 28, position: 'relative' }}>
            <button onClick={() => setSelectedOrderPhotos(null)} style={{ position: 'absolute', top: 16, right: 16, width: 32, height: 32, borderRadius: 10, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <X size={16} />
            </button>
            <h4 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, color: '#fff', marginBottom: 20 }}>Order Uploaded Photos ({selectedOrderPhotos.length})</h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 14 }}>
              {selectedOrderPhotos.map((photo, i) => (
                <div key={i} style={{ borderRadius: 12, overflow: 'hidden', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', padding: 6, textAlign: 'center' }}>
                  <img
                    src={
                      photo.filename?.startsWith('http') || photo.filename?.startsWith('/')
                        ? photo.filename
                        : `/uploads/${photo.filename}`
                    }
                    alt={photo.original_name}
                    onError={e => {
                      e.target.onerror = null;
                      e.target.src = '/logo.jpg';
                    }}
                    style={{ width: '100%', aspectRatio: '1/1', objectFit: 'cover', borderRadius: 8 }}
                  />
                  {photo.caption && (
                    <div style={{ fontSize: '0.68rem', color: '#a78bfa', fontWeight: 700, marginTop: 4, textAlign: 'center' }}>"{photo.caption}"</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Printable Manifest View */}
      {showPrintManifest && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 100,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: 20, background: 'rgba(6,9,19,0.92)', backdropFilter: 'blur(20px)'
        }}>
          <div className="glass-card" style={{ maxWidth: 1000, width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: 32, position: 'relative', background: '#fff', color: '#000' }}>
            
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, paddingBottom: 16, borderBottom: '2px solid #000' }}>
              <div>
                <h2 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: '1.6rem', color: '#000', margin: 0 }}>
                  PolaroidSnapzz — Orders Manifest
                </h2>
                <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: 4 }}>
                  Generated on {new Date().toLocaleString()} · Total Orders: {filteredOrders.length}
                </div>
              </div>
              
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  onClick={() => window.print()}
                  style={{ padding: '8px 16px', borderRadius: 8, background: '#000', color: '#fff', fontWeight: 800, cursor: 'pointer', border: 'none', display: 'flex', alignItems: 'center', gap: 6 }}
                >
                  <Printer size={16} /> Print Sheet (Ctrl+P)
                </button>
                <button
                  onClick={() => setShowPrintManifest(false)}
                  style={{ padding: '8px 16px', borderRadius: 8, background: '#e2e8f0', color: '#000', fontWeight: 800, cursor: 'pointer', border: 'none' }}
                >
                  Close
                </button>
              </div>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: '#f1f5f9', borderBottom: '2px solid #cbd5e1' }}>
                  <th style={{ padding: '10px 12px' }}>Order ID</th>
                  <th style={{ padding: '10px 12px' }}>Customer Name</th>
                  <th style={{ padding: '10px 12px' }}>College ID / Reg No</th>
                  <th style={{ padding: '10px 12px' }}>Phone</th>
                  <th style={{ padding: '10px 12px' }}>Package & Qty</th>
                  <th style={{ padding: '10px 12px' }}>Amount</th>
                  <th style={{ padding: '10px 12px' }}>UTR Ref</th>
                  <th style={{ padding: '10px 12px' }}>Delivery Batch</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map(o => (
                  <tr key={o.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '10px 12px', fontWeight: 'bold' }}>{o.id}</td>
                    <td style={{ padding: '10px 12px' }}>{o.customer_name}</td>
                    <td style={{ padding: '10px 12px' }}>{o.college_id} ({o.reg_no})</td>
                    <td style={{ padding: '10px 12px' }}>{o.contact_no}</td>
                    <td style={{ padding: '10px 12px' }}>{o.package_type} ({o.package_quantity} prints)</td>
                    <td style={{ padding: '10px 12px', fontWeight: 'bold' }}>₹{o.total_amount}</td>
                    <td style={{ padding: '10px 12px', fontFamily: 'monospace' }}>{o.utr_number}</td>
                    <td style={{ padding: '10px 12px' }}>{o.expected_delivery_date}</td>
                  </tr>
                ))}
              </tbody>
            </table>

          </div>
        </div>
      )}

      {/* MODAL 4: Order Deletion Safety Disclaimer Modal */}
      {orderToDelete && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 110,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: 20, background: 'rgba(6,9,19,0.92)', backdropFilter: 'blur(16px)',
          animation: 'fadeIn 0.2s ease'
        }}>
          <div className="glass-card" style={{ maxWidth: 540, width: '100%', padding: 28, position: 'relative', border: '1px solid rgba(239,68,68,0.4)', boxShadow: '0 20px 60px rgba(239,68,68,0.25)' }}>
            <button onClick={() => setOrderToDelete(null)} style={{ position: 'absolute', top: 16, right: 16, width: 32, height: 32, borderRadius: 10, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <X size={16} />
            </button>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18 }}>
              <div style={{ width: 44, height: 44, borderRadius: 14, background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Trash2 size={22} color="#f87171" />
              </div>
              <div>
                <h4 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, color: '#fff', fontSize: '1.2rem', margin: 0 }}>
                  Confirm Order Deletion
                </h4>
                <div style={{ fontSize: '0.78rem', color: '#f87171', fontWeight: 800, marginTop: 2 }}>
                  Order #{orderToDelete.id}
                </div>
              </div>
            </div>

            {/* Disclaimer Warning Box */}
            <div style={{ padding: '16px 20px', borderRadius: 16, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', marginBottom: 24 }}>
              <div style={{ fontWeight: 800, color: '#f87171', fontSize: '0.82rem', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                <AlertTriangle size={15} /> CAUTION: THIS ACTION IS PERMANENT & CANNOT BE UNDONE!
              </div>
              <div style={{ fontSize: '0.78rem', color: 'rgba(254,202,202,0.9)', lineHeight: 1.6 }}>
                You are about to permanently delete <strong>Order #{orderToDelete.id}</strong> submitted by customer <strong>"{orderToDelete.customer_name}"</strong>.
                <br /><br />
                <strong>This action will permanently erase:</strong>
                <br />• Order record from database
                <br />• All {orderToDelete.photos?.length || 0} uploaded customer polaroid photos from disk
                <br />• Payment verification screenshot
              </div>
            </div>

            {/* Disclaimer Confirmation Actions */}
            <div style={{ display: 'flex', gap: 12 }}>
              <button
                onClick={() => setOrderToDelete(null)}
                className="btn-secondary"
                style={{ flex: 1, padding: '12px', fontSize: '0.85rem' }}
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDeleteOrder}
                style={{
                  flex: 1.6, padding: '12px', borderRadius: 12, border: 'none',
                  background: 'linear-gradient(135deg, #ef4444, #dc2626)', color: '#fff',
                  fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: '0.85rem',
                  cursor: 'pointer', boxShadow: '0 6px 20px rgba(239,68,68,0.4)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
                }}
              >
                <Trash2 size={15} /> Yes, Delete Order #{orderToDelete.id}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
