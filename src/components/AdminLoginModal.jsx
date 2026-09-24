import React, { useState } from 'react';
import { Lock, Key, AlertCircle, X, ShieldAlert, RefreshCw } from 'lucide-react';

export default function AdminLoginModal({ onLoginSuccess, onClose }) {
  const [password, setPassword] = useState('');
  const [failedAttempt, setFailedAttempt] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!password.trim()) return;

    setLoading(true);
    setFailedAttempt(false);

    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setFailedAttempt(true);
        return;
      }

      onLoginSuccess(data.token);
    } catch (err) {
      setFailedAttempt(true);
    } finally {
      setLoading(false);
    }
  };

  const handleResetAttempt = () => {
    setPassword('');
    setFailedAttempt(false);
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 100,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 16,
      background: 'rgba(6,9,19,0.88)',
      backdropFilter: 'blur(16px)',
      animation: 'fadeIn 0.25s ease'
    }}>
      <div className="glass-card" style={{
        maxWidth: 440, width: '100%', padding: '28px 24px',
        border: '1px solid rgba(236,72,153,0.3)',
        boxShadow: '0 30px 80px rgba(0,0,0,0.8), 0 0 30px rgba(236,72,153,0.15)',
        borderRadius: 24, position: 'relative',
        animation: 'scaleIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)'
      }}>

        {/* Close Button */}
        <button
          onClick={onClose}
          style={{
            position: 'absolute', top: 16, right: 16,
            width: 32, height: 32, borderRadius: 10,
            background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)',
            cursor: 'pointer', color: 'rgba(148,163,184,0.6)',
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}
        >
          <X size={15} />
        </button>

        {/* IF WRONG PASSCODE: SHOW CAUGHT IN 4K MEME + DISCLAIMER */}
        {failedAttempt ? (
          <div style={{ textAlign: 'center', animation: 'fadeInUp 0.3s ease' }}>
            <div style={{
              borderRadius: 16, overflow: 'hidden', marginBottom: 16,
              border: '2px solid rgba(239,68,68,0.4)',
              boxShadow: '0 12px 30px rgba(239,68,68,0.2)'
            }}>
              <img
                src="/caught_in_4k.png"
                alt="Caught in 4K"
                style={{ width: '100%', height: 'auto', display: 'block' }}
              />
            </div>

            <div style={{
              fontFamily: 'Outfit, sans-serif', fontWeight: 800,
              fontSize: '0.95rem', color: '#f472b6', marginBottom: 8
            }}>
              Nice Try! 📸
            </div>

            <p style={{
              fontSize: '0.82rem', color: '#cbd5e1', lineHeight: 1.5,
              fontStyle: 'italic', background: 'rgba(255,255,255,0.04)',
              padding: '10px 14px', borderRadius: 12, border: '1px solid rgba(255,255,255,0.08)',
              marginBottom: 18
            }}>
              "haha, go order your polaroids" - else try breaking in!!
            </p>

            <button
              onClick={handleResetAttempt}
              className="btn-primary"
              style={{
                width: '100%', padding: '12px', fontSize: '0.88rem',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
              }}
            >
              <RefreshCw size={15} />
              Try Breaking In Again
            </button>
          </div>
        ) : (
          /* NORMAL PASSCODE INPUT FORM */
          <div>
            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              <div style={{
                width: 46, height: 46, borderRadius: 14,
                background: 'rgba(236,72,153,0.12)', border: '1px solid rgba(236,72,153,0.25)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                margin: '0 auto 12px', color: '#f472b6'
              }}>
                <Lock size={22} />
              </div>
              <h3 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: '1.25rem', color: '#fff', margin: 0 }}>
                Admin Portal Access
              </h3>
              <p style={{ fontSize: '0.75rem', color: 'rgba(148,163,184,0.6)', marginTop: 4 }}>
                Enter local admin passcode to access management tools
              </p>
            </div>

            {/* Customer Support Contact Card */}
            <div style={{
              padding: '12px 14px', borderRadius: 14, marginBottom: 18,
              background: 'linear-gradient(135deg, rgba(236,72,153,0.12), rgba(139,92,246,0.08))',
              border: '1px solid rgba(236,72,153,0.25)',
              fontSize: '0.78rem', color: '#fff', textAlign: 'center', lineHeight: 1.5
            }}>
              <div style={{ fontWeight: 800, color: '#f472b6', marginBottom: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <span>💬 For Any Issues Regarding Orders:</span>
              </div>
              {import.meta.env.VITE_SUPPORT_WHATSAPP && (
                <div>
                  📞 Contact: <a href={`https://wa.me/${import.meta.env.VITE_SUPPORT_WHATSAPP}`} target="_blank" rel="noopener noreferrer" style={{ color: '#34d399', fontWeight: 800, textDecoration: 'none' }}>{import.meta.env.VITE_SUPPORT_PHONE || import.meta.env.VITE_SUPPORT_WHATSAPP}</a>
                </div>
              )}
              <div style={{ marginTop: 3 }}>
                📸 Message me on Insta: <a href="https://instagram.com/polaroidsnapzz" target="_blank" rel="noopener noreferrer" style={{ color: '#a78bfa', fontWeight: 800, textDecoration: 'none' }}>@polaroidsnapzz</a>
              </div>
            </div>

            <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label className="input-label" style={{ fontSize: '0.75rem', color: 'rgba(148,163,184,0.8)' }}>
                  Admin Passcode *
                </label>
                <div className="input-wrapper">
                  <Key className="input-icon" size={16} />
                  <input
                    type="password"
                    maxLength={100}
                    placeholder="Enter passcode..."
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input-field"
                    autoFocus
                    style={{ fontSize: '0.9rem', letterSpacing: '0.05em' }}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !password.trim()}
                className="btn-primary"
                style={{
                  width: '100%', padding: '13px', fontSize: '0.9rem',
                  opacity: (!password.trim() || loading) ? 0.6 : 1,
                  cursor: (!password.trim() || loading) ? 'not-allowed' : 'pointer'
                }}
              >
                {loading ? 'Authenticating...' : 'Log Into Admin Dashboard'}
              </button>
            </form>
          </div>
        )}

      </div>
    </div>
  );
}
