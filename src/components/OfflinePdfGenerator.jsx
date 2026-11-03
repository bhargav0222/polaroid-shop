import React, { useState, useRef, useEffect } from 'react';
import {
  Printer, UploadCloud, Trash2, Crop, Sparkles, AlertCircle,
  CheckCircle2, FileText, ArrowLeft, RefreshCw, LayoutGrid, Clipboard
} from 'lucide-react';
import ImageCropModal from './ImageCropModal';

function readFileAsDataURL(file) {
  return new Promise((resolve) => {
    if (typeof file === 'string') return resolve(file);
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

function createEmojiGraphic(text) {
  return new Promise((resolve) => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 1200;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(null);

      // Clean, bright polaroid background with soft gradient
      const grad = ctx.createRadialGradient(600, 600, 150, 600, 600, 750);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(1, '#f1f5f9');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1200, 1200);

      // Soft aesthetic frame border
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, 1186, 1186);

      // Dynamic font sizing
      const isShort = text.length <= 4;
      const fontSize = isShort ? 540 : Math.max(120, Math.floor(950 / Math.max(text.length * 0.65, 1)));
      ctx.font = `bold ${fontSize}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", "Segoe UI Symbol", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(text, 600, 615);

      canvas.toBlob((blob) => {
        if (!blob) return resolve(null);
        const file = new File([blob], `pasted_emoji_${Date.now()}.png`, { type: 'image/png' });
        resolve(file);
      }, 'image/png');
    } catch {
      resolve(null);
    }
  });
}

export default function OfflinePdfGenerator({ onBack }) {
  const [template, setTemplate] = useState('small'); // 'small' (12 per A4) or 'large' (6 per A4)
  const [photos, setPhotos] = useState([]);
  const [editingIndex, setEditingIndex] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');

  const fileInputRef = useRef(null);

  const perSheet = template === 'micro' ? 56 : template === 'medium' ? 9 : 12;
  const sheetsNeeded = Math.ceil(photos.length / perSheet) || 1;

  const handleFiles = async (files) => {
    const arr = Array.from(files);
    if (!arr.length) return;
    setErrorMsg('');

    const validFiles = arr.filter(f =>
      ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'].includes(f.type.toLowerCase())
    );

    if (validFiles.length < arr.length) {
      setErrorMsg('Some non-image files were skipped. Only JPG, PNG, and WebP allowed.');
    }

    const newItems = await Promise.all(validFiles.map(async file => {
      const dataUrl = await readFileAsDataURL(file);
      return {
        id: 'photo_' + Math.random().toString(36).substring(2, 9),
        file,
        originalName: file.name,
        previewUrl: dataUrl,
        caption: ''
      };
    }));

    setPhotos(prev => [...prev, ...newItems]);
  };

  // Global clipboard paste listener (Ctrl+V)
  useEffect(() => {
    const handlePaste = async (e) => {
      const targetTag = e.target?.tagName?.toLowerCase();
      const isInput = targetTag === 'input' || targetTag === 'textarea';

      const clipboardData = e.clipboardData || window.clipboardData;
      if (!clipboardData) return;

      const items = Array.from(clipboardData.items || []);
      const imageItems = items.filter(item => item.type && item.type.startsWith('image/'));

      // 1. If clipboard contains image data (e.g. copied from WhatsApp, web, screenshot)
      if (imageItems.length > 0) {
        e.preventDefault();
        const files = [];
        for (const item of imageItems) {
          const file = item.getAsFile();
          if (file) {
            const ext = item.type.split('/')[1] || 'png';
            const namedFile = new File([file], `pasted_image_${Date.now()}.${ext}`, { type: item.type });
            files.push(namedFile);
          }
        }
        if (files.length > 0) {
          await handleFiles(files);
        }
        return;
      }

      // 2. If not focused on an input field, convert pasted emoji/text to a Polaroid photo
      if (!isInput) {
        const text = clipboardData.getData('text/plain')?.trim();
        if (text) {
          e.preventDefault();
          const emojiFile = await createEmojiGraphic(text);
          if (emojiFile) {
            await handleFiles([emojiFile]);
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, []);

  const handlePasteClick = async (e) => {
    e.stopPropagation();
    try {
      if (navigator.clipboard?.read) {
        const items = await navigator.clipboard.read();
        const files = [];
        for (const item of items) {
          const imgType = item.types.find(t => t.startsWith('image/'));
          if (imgType) {
            const blob = await item.getType(imgType);
            files.push(new File([blob], `pasted_image_${Date.now()}.png`, { type: imgType }));
          }
        }
        if (files.length > 0) {
          await handleFiles(files);
          return;
        }
      }

      if (navigator.clipboard?.readText) {
        const text = await navigator.clipboard.readText();
        if (text && text.trim()) {
          const emojiFile = await createEmojiGraphic(text.trim());
          if (emojiFile) {
            await handleFiles([emojiFile]);
            return;
          }
        }
      }

      setErrorMsg('No image or emoji found in clipboard. Copy an image or emoji first, then press Ctrl+V here!');
    } catch {
      setErrorMsg('Simply press Ctrl+V on your keyboard to paste the copied image or emoji directly!');
    }
  };

  const removePhoto = (id) => {
    setPhotos(prev => prev.filter(p => p.id !== id));
  };

  const updateCaption = (id, caption) => {
    setPhotos(prev => prev.map(p => p.id === id ? { ...p, caption } : p));
  };

  const handleSaveCrop = async (croppedBlob, advanceNext = false) => {
    if (editingIndex === null || !photos[editingIndex]) return;
    const currentPhoto = photos[editingIndex];
    const croppedFile = new File(
      [croppedBlob],
      currentPhoto.originalName || 'cropped.jpg',
      { type: 'image/jpeg' }
    );
    const dataUrl = await readFileAsDataURL(croppedBlob);

    setPhotos(prev => prev.map((p, idx) => {
      if (idx === editingIndex) {
        return { ...p, file: croppedFile, previewUrl: dataUrl };
      }
      return p;
    }));

    if (advanceNext && editingIndex < photos.length - 1) {
      setEditingIndex(editingIndex + 1);
    } else {
      setEditingIndex(null);
    }
  };

  const handleGeneratePdf = () => {
    if (photos.length === 0) {
      return setErrorMsg('Please upload at least one photo to generate an A4 sheet.');
    }
    setErrorMsg('');
    setShowDetailsModal(true);
  };

  const executePdfDownload = async () => {
    setIsGenerating(true);
    setErrorMsg('');

    try {
      const fd = new FormData();
      fd.append('packageType', template === 'micro' ? 'Phone Case Pack' : template === 'medium' ? 'Medium Pack' : 'Small Pack');
      fd.append('customerName', customerName);
      fd.append('phoneNumber', phoneNumber);
      fd.append('captions', JSON.stringify(photos.map(p => p.caption || '')));
      photos.forEach(p => fd.append('photos', p.file, p.originalName));

      const res = await fetch('/api/generate-pdf', {
        method: 'POST',
        body: fd
      });

      if (!res.ok) {
        let errText = 'Failed to generate PDF';
        try {
          const errData = await res.json();
          errText = errData.error || errText;
        } catch {
          // ignore parse error
        }
        throw new Error(errText);
      }

      // Download PDF blob
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeName = customerName.trim().replace(/[^a-zA-Z0-9_\s-]/g, '').replace(/\s+/g, '_');
      const safePhone = phoneNumber.trim().replace(/[^0-9]/g, '');
      const baseTag = [safeName, safePhone].filter(Boolean).join('_') || 'Order';
      const typeTag = template === 'micro' ? 'PhoneCase_Nano_56perSheet' : template === 'medium' ? 'Medium_9perSheet' : 'Mini_12perSheet';
      a.download = `${typeTag}_Polaroids_${baseTag}_${photos.length}photos.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(err.message || 'Error generating PDF. Please retry.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '20px 16px 80px' }}>
      
      {/* Top Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 }}>
        <button
          onClick={onBack}
          className="btn-secondary"
          style={{ padding: '8px 16px', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 6 }}
        >
          <ArrowLeft size={16} /> Back to Home
        </button>

        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 6,
          padding: '6px 14px', borderRadius: 100,
          background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.3)',
          color: '#34d399', fontSize: '0.75rem', fontWeight: 800
        }}>
          <Sparkles size={13} /> Instant Offline Studio (No Payments / No Setup)
        </div>
      </div>

      {/* Main Title Card */}
      <div className="glass-card" style={{ padding: '32px 28px', marginBottom: 24, textAlign: 'center', position: 'relative' }}>
        <h1 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: '2rem', color: '#fff', marginBottom: 8 }}>
          ⚡ Instant <span style={{ color: '#ec4899' }}>A4 Polaroid</span> PDF Generator
        </h1>
        <p style={{ color: 'rgba(148,163,184,0.8)', fontSize: '0.9rem', maxWidth: 620, margin: '0 auto 24px' }}>
          Drop your photos here, arrange and crop them, and download an exact 300 DPI print-ready A4 PDF document ready for any color printer.
        </p>

        {/* Template Selector: 12 Mini vs 9 Medium vs 30 Phone Case */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 14, flexWrap: 'wrap' }}>
          {/* Option 1: Mini Polaroid (12 / A4) */}
          <button
            type="button"
            onClick={() => setTemplate('small')}
            style={{
              padding: '16px 20px', borderRadius: 16, cursor: 'pointer',
              background: template === 'small' ? 'linear-gradient(135deg, rgba(139,92,246,0.25), rgba(236,72,153,0.25))' : 'rgba(255,255,255,0.03)',
              border: template === 'small' ? '2px solid #8b5cf6' : '1px solid rgba(255,255,255,0.1)',
              color: '#fff', textAlign: 'left', transition: 'all 0.2s ease', minWidth: 240, flex: 1, maxWidth: 330
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontWeight: 800, fontSize: '1.05rem', color: template === 'small' ? '#a78bfa' : '#fff' }}>
                🤏 Mini Polaroid
              </span>
              <span style={{ fontSize: '0.72rem', padding: '3px 8px', borderRadius: 100, background: template === 'small' ? '#8b5cf6' : 'rgba(255,255,255,0.1)', color: '#fff', fontWeight: 800 }}>
                12 / Sheet
              </span>
            </div>
            <div style={{ fontSize: '0.8rem', color: '#fbbf24', fontWeight: 700, marginTop: 6 }}>
              Wallet Size (2.1" × 2.5") · 62 × 68 mm
            </div>
            <div style={{ fontSize: '0.72rem', color: 'rgba(148,163,184,0.8)', marginTop: 3 }}>
              Photo: 55 × 48 mm · 3 cols × 4 rows
            </div>
          </button>

          {/* Option 2: Medium Polaroid (9 / A4) */}
          <button
            type="button"
            onClick={() => setTemplate('medium')}
            style={{
              padding: '16px 20px', borderRadius: 16, cursor: 'pointer',
              background: template === 'medium' ? 'linear-gradient(135deg, rgba(6,182,212,0.25), rgba(59,130,246,0.25))' : 'rgba(255,255,255,0.03)',
              border: template === 'medium' ? '2px solid #06b6d4' : '1px solid rgba(255,255,255,0.1)',
              color: '#fff', textAlign: 'left', transition: 'all 0.2s ease', minWidth: 240, flex: 1, maxWidth: 330
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontWeight: 800, fontSize: '1.05rem', color: template === 'medium' ? '#38bdf8' : '#fff' }}>
                📐 Medium Polaroid
              </span>
              <span style={{ fontSize: '0.72rem', padding: '3px 8px', borderRadius: 100, background: template === 'medium' ? '#06b6d4' : 'rgba(255,255,255,0.1)', color: '#fff', fontWeight: 800 }}>
                9 / Sheet (Bigger!)
              </span>
            </div>
            <div style={{ fontSize: '0.8rem', color: '#38bdf8', fontWeight: 700, marginTop: 6 }}>
              Classic Size (2.5" × 3.5") · 63 × 88 mm
            </div>
            <div style={{ fontSize: '0.72rem', color: 'rgba(148,163,184,0.8)', marginTop: 3 }}>
              Photo: 55 × 63 mm · 3 cols × 3 rows
            </div>
          </button>

          {/* Option 3: Nano Phone Case Polaroid (56 / A4) */}
          <button
            type="button"
            onClick={() => setTemplate('micro')}
            style={{
              padding: '16px 20px', borderRadius: 16, cursor: 'pointer',
              background: template === 'micro' ? 'linear-gradient(135deg, rgba(236,72,153,0.25), rgba(244,63,94,0.25))' : 'rgba(255,255,255,0.03)',
              border: template === 'micro' ? '2px solid #ec4899' : '1px solid rgba(255,255,255,0.1)',
              color: '#fff', textAlign: 'left', transition: 'all 0.2s ease', minWidth: 240, flex: 1, maxWidth: 330
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontWeight: 800, fontSize: '1.05rem', color: template === 'micro' ? '#f472b6' : '#fff' }}>
                📱 Nano Phone Case
              </span>
              <span style={{ fontSize: '0.72rem', padding: '3px 8px', borderRadius: 100, background: template === 'micro' ? '#ec4899' : 'rgba(255,255,255,0.1)', color: '#fff', fontWeight: 800 }}>
                56 / Sheet (Tiny Collage)
              </span>
            </div>
            <div style={{ fontSize: '0.8rem', color: '#f472b6', fontWeight: 700, marginTop: 6 }}>
              Nano Fit (1.0" × 1.25") · 25 × 32 mm
            </div>
            <div style={{ fontSize: '0.72rem', color: 'rgba(148,163,184,0.8)', marginTop: 3 }}>
              Photo: 21 × 22 mm · Fits 4–6 in cover
            </div>
          </button>
        </div>
      </div>

      {/* Upload Dropzone */}
      <div
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={e => { e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer.files); }}
        onClick={() => fileInputRef.current?.click()}
        style={{
          border: `2px dashed ${dragOver ? '#ec4899' : 'rgba(236,72,153,0.3)'}`,
          borderRadius: 20, padding: '36px 20px', textAlign: 'center',
          background: dragOver ? 'rgba(236,72,153,0.08)' : 'rgba(6,9,19,0.5)',
          cursor: 'pointer', marginBottom: 24, transition: 'all 0.25s ease'
        }}
      >
        <input
          type="file"
          ref={fileInputRef}
          multiple
          accept="image/jpeg,image/png,image/webp"
          style={{ display: 'none' }}
          onChange={e => handleFiles(e.target.files)}
        />
        <div style={{
          width: 52, height: 52, borderRadius: 16, margin: '0 auto 14px',
          background: 'rgba(236,72,153,0.12)', border: '1px solid rgba(236,72,153,0.25)',
          display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
          <UploadCloud size={26} color="#ec4899" />
        </div>
        <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, color: '#fff', fontSize: '1.05rem', marginBottom: 4 }}>
          Click or Drag & Drop Photos Here
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 12, marginBottom: 12 }}>
          <button
            type="button"
            onClick={handlePasteClick}
            style={{
              padding: '8px 16px', borderRadius: 10,
              background: 'rgba(236,72,153,0.18)', border: '1px solid rgba(236,72,153,0.4)',
              color: '#f472b6', fontSize: '0.8rem', fontWeight: 800, cursor: 'pointer',
              display: 'inline-flex', alignItems: 'center', gap: 6, transition: 'all 0.2s ease'
            }}
          >
            📋 Paste Image or Emoji (Ctrl+V)
          </button>
        </div>
        <div style={{ fontSize: '0.74rem', color: 'rgba(148,163,184,0.6)' }}>
          JPG, PNG, WebP supported · You can also copy any image or emoji and press <strong>Ctrl+V</strong> anywhere!
        </div>
      </div>

      {/* Error Banner */}
      {errorMsg && (
        <div style={{
          padding: '12px 18px', borderRadius: 12, marginBottom: 20,
          background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)',
          color: '#f87171', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 8
        }}>
          <AlertCircle size={16} /> {errorMsg}
        </div>
      )}

      {/* Photos Grid & Action Bar */}
      {photos.length > 0 && (
        <div style={{ marginBottom: 40 }}>
          {/* Header Bar */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            marginBottom: 16, padding: '12px 18px', borderRadius: 14,
            background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, color: '#fff', fontSize: '0.95rem' }}>
                {photos.length} Photo{photos.length > 1 ? 's' : ''} Ready
              </div>
              <span style={{
                padding: '3px 10px', borderRadius: 100, fontSize: '0.7rem', fontWeight: 700,
                background: 'rgba(168,85,247,0.15)', border: '1px solid rgba(168,85,247,0.3)', color: '#c084fc'
              }}>
                Will generate {sheetsNeeded} A4 Sheet{sheetsNeeded > 1 ? 's' : ''}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button
                type="button"
                onClick={() => setEditingIndex(0)}
                style={{
                  padding: '7px 14px', borderRadius: 8,
                  background: 'rgba(236,72,153,0.18)', border: '1px solid rgba(236,72,153,0.4)',
                  color: '#f472b6', fontSize: '0.78rem', fontWeight: 800,
                  cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
                  transition: 'all 0.2s ease'
                }}
              >
                <Crop size={14} /> Review & Crop All ({photos.length})
              </button>

              <button
                onClick={() => setPhotos([])}
                style={{
                  background: 'none', border: 'none', color: '#f87171',
                  fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 4
                }}
              >
                <Trash2 size={14} /> Clear All
              </button>
            </div>
          </div>

          {/* Cards Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
            gap: 16, marginBottom: 28
          }}>
            {photos.map((photo, idx) => (
              <div
                key={photo.id}
                style={{
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 14, padding: 12, display: 'flex', flexDirection: 'column', gap: 10
                }}
              >
                {/* Image Preview with Polaroid Look */}
                <div style={{
                  position: 'relative', borderRadius: 10, overflow: 'hidden',
                  background: '#000', aspectRatio: '1/1'
                }}>
                  <img
                    src={photo.previewUrl}
                    alt={photo.originalName}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  <div style={{
                    position: 'absolute', top: 6, left: 6,
                    padding: '2px 8px', borderRadius: 6,
                    background: 'rgba(0,0,0,0.6)', color: '#fff',
                    fontSize: '0.65rem', fontWeight: 800
                  }}>
                    #{idx + 1}
                  </div>
                </div>

                {/* Caption Input */}
                <input
                  type="text"
                  placeholder="Optional frame caption..."
                  value={photo.caption}
                  onChange={e => updateCaption(photo.id, e.target.value)}
                  style={{
                    width: '100%', padding: '6px 10px', borderRadius: 8,
                    background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
                    color: '#fff', fontSize: '0.75rem', outline: 'none'
                  }}
                />

                {/* Actions */}
                <div style={{ display: 'flex', gap: 6, marginTop: 'auto' }}>
                  <button
                    onClick={() => setEditingIndex(idx)}
                    style={{
                      flex: 1, padding: '6px 10px', borderRadius: 8,
                      background: 'rgba(236,72,153,0.15)', border: '1px solid rgba(236,72,153,0.3)',
                      color: '#f472b6', fontSize: '0.72rem', fontWeight: 700,
                      cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4
                    }}
                  >
                    <Crop size={12} /> Crop & Fit
                  </button>

                  <button
                    onClick={() => removePhoto(photo.id)}
                    style={{
                      padding: '6px 10px', borderRadius: 8,
                      background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.25)',
                      color: '#f87171', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center'
                    }}
                    title="Remove photo"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Big Download Button */}
          <div style={{ textAlign: 'center' }}>
            <button
              onClick={handleGeneratePdf}
              disabled={isGenerating}
              style={{
                padding: '16px 42px', borderRadius: 100, border: 'none',
                background: 'linear-gradient(135deg, #ec4899, #8b5cf6)',
                color: '#fff', fontFamily: 'Outfit, sans-serif', fontWeight: 900,
                fontSize: '1.1rem', cursor: isGenerating ? 'not-allowed' : 'pointer',
                display: 'inline-flex', alignItems: 'center', gap: 10,
                boxShadow: '0 8px 30px rgba(236,72,153,0.45)',
                transition: 'all 0.25s ease', opacity: isGenerating ? 0.7 : 1
              }}
            >
              {isGenerating ? (
                <>
                  <RefreshCw size={20} className="animate-spin" /> Generating 300 DPI A4 PDF...
                </>
              ) : (
                <>
                  <Printer size={20} /> Download Print-Ready A4 PDF ({photos.length} Photos)
                </>
              )}
            </button>
            <div style={{ fontSize: '0.75rem', color: 'rgba(148,163,184,0.6)', marginTop: 10 }}>
              Direct instant download · Crisp 300 DPI vectors with cut borders
            </div>
          </div>
        </div>
      )}

      {/* Image Crop Modal */}
      {editingIndex !== null && photos[editingIndex] && (
        <ImageCropModal
          imageSrc={photos[editingIndex].previewUrl}
          isSmall={template === 'small'}
          packageType={template === 'micro' ? 'micro' : template === 'medium' ? 'medium' : 'mini'}
          photoIndex={editingIndex}
          totalPhotos={photos.length}
          hasPrev={editingIndex > 0}
          hasNext={editingIndex < photos.length - 1}
          onPrev={() => setEditingIndex(prev => Math.max(0, prev - 1))}
          onNext={() => setEditingIndex(prev => Math.min(photos.length - 1, prev + 1))}
          onSave={handleSaveCrop}
          onCancel={() => setEditingIndex(null)}
        />
      )}

      {/* Customer Info Modal for naming the PDF */}
      {showDetailsModal && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 9999,
          background: 'rgba(0, 0, 0, 0.75)', backdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16
        }}>
          <div className="glass-card" style={{
            width: '100%', maxWidth: 440, padding: 28, borderRadius: 24,
            background: '#0f172a', border: '1px solid rgba(255, 255, 255, 0.15)',
            boxShadow: '0 25px 50px rgba(0,0,0,0.8)'
          }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#fff', marginBottom: 6 }}>
              📋 Order Details for PDF
            </h3>
            <p style={{ fontSize: '0.82rem', color: '#94a3b8', marginBottom: 20 }}>
              Enter the customer's name and phone number. The generated PDF will be named with these details!
            </p>

            <form onSubmit={(e) => {
              e.preventDefault();
              setShowDetailsModal(false);
              executePdfDownload();
            }}>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#cbd5e1', marginBottom: 6 }}>
                  Customer Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Rahul, Sneha"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  style={{
                    width: '100%', padding: '12px 14px', borderRadius: 12,
                    background: 'rgba(255, 255, 255, 0.06)', border: '1px solid rgba(255, 255, 255, 0.15)',
                    color: '#fff', fontSize: '0.95rem', outline: 'none'
                  }}
                />
              </div>

              <div style={{ marginBottom: 24 }}>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#cbd5e1', marginBottom: 6 }}>
                  Phone / WhatsApp Number *
                </label>
                <input
                  type="tel"
                  required
                  placeholder="e.g. 9876543210"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  style={{
                    width: '100%', padding: '12px 14px', borderRadius: 12,
                    background: 'rgba(255, 255, 255, 0.06)', border: '1px solid rgba(255, 255, 255, 0.15)',
                    color: '#fff', fontSize: '0.95rem', outline: 'none'
                  }}
                />
              </div>

              <div style={{ display: 'flex', gap: 12 }}>
                <button
                  type="button"
                  onClick={() => setShowDetailsModal(false)}
                  style={{
                    flex: 1, padding: '12px', borderRadius: 12,
                    background: 'rgba(255, 255, 255, 0.08)', border: '1px solid rgba(255, 255, 255, 0.15)',
                    color: '#cbd5e1', fontWeight: 700, cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{
                    flex: 1.5, padding: '12px', borderRadius: 12,
                    background: 'linear-gradient(135deg, #ec4899, #8b5cf6)', border: 'none',
                    color: '#fff', fontWeight: 800, cursor: 'pointer',
                    boxShadow: '0 4px 16px rgba(236, 72, 153, 0.4)'
                  }}
                >
                  Download PDF 🖨️
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
