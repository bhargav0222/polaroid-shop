import React, { useState, useRef } from 'react';
import {
  Printer, UploadCloud, Trash2, Crop, Sparkles, AlertCircle,
  CheckCircle2, FileText, ArrowLeft, RefreshCw, LayoutGrid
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

export default function OfflinePdfGenerator({ onBack }) {
  const [template, setTemplate] = useState('small'); // 'small' (12 per A4) or 'large' (6 per A4)
  const [photos, setPhotos] = useState([]);
  const [editingPhoto, setEditingPhoto] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [dragOver, setDragOver] = useState(false);

  const fileInputRef = useRef(null);

  const perSheet = template === 'small' ? 12 : 6;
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

  const removePhoto = (id) => {
    setPhotos(prev => prev.filter(p => p.id !== id));
  };

  const updateCaption = (id, caption) => {
    setPhotos(prev => prev.map(p => p.id === id ? { ...p, caption } : p));
  };

  const handleSaveCrop = async (croppedBlob) => {
    if (!editingPhoto) return;
    const croppedFile = new File(
      [croppedBlob],
      editingPhoto.originalName || 'cropped.jpg',
      { type: 'image/jpeg' }
    );
    const dataUrl = await readFileAsDataURL(croppedBlob);

    setPhotos(prev => prev.map(p => {
      if (p.id === editingPhoto.id) {
        return { ...p, file: croppedFile, previewUrl: dataUrl };
      }
      return p;
    }));
    setEditingPhoto(null);
  };

  const handleGeneratePdf = async () => {
    if (photos.length === 0) {
      return setErrorMsg('Please upload at least one photo to generate an A4 sheet.');
    }

    setIsGenerating(true);
    setErrorMsg('');

    try {
      const fd = new FormData();
      fd.append('packageType', template === 'small' ? 'Small Pack' : 'Large Pack');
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
      a.download = `Polaroid_Print_Sheet_${template.toUpperCase()}_${photos.length}photos.pdf`;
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

        {/* Template Switcher */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 14, flexWrap: 'wrap' }}>
          <button
            onClick={() => setTemplate('small')}
            style={{
              padding: '16px 24px', borderRadius: 16, cursor: 'pointer',
              background: template === 'small' ? 'linear-gradient(135deg, rgba(139,92,246,0.25), rgba(236,72,153,0.25))' : 'rgba(255,255,255,0.03)',
              border: template === 'small' ? '2px solid #8b5cf6' : '1px solid rgba(255,255,255,0.1)',
              color: '#fff', textAlign: 'left', transition: 'all 0.2s ease', minWidth: 260
            }}
          >
            <div style={{ fontWeight: 800, fontSize: '1.05rem', color: template === 'small' ? '#a78bfa' : '#fff' }}>
              🤏 Mini Polaroid (12 / Sheet)
            </div>
            <div style={{ fontSize: '0.78rem', color: '#fbbf24', fontWeight: 700, marginTop: 4 }}>
              Size: 2.1" × 2.5" · Wallet / Pocket Size
            </div>
            <div style={{ fontSize: '0.7rem', color: 'rgba(148,163,184,0.7)', marginTop: 3 }}>
              Cut: 7.0 × 6.6 cm · Inner Photo: 5.5 × 6.0 cm
            </div>
          </button>

          <button
            onClick={() => setTemplate('large')}
            style={{
              padding: '16px 24px', borderRadius: 16, cursor: 'pointer',
              background: template === 'large' ? 'linear-gradient(135deg, rgba(236,72,153,0.25), rgba(139,92,246,0.25))' : 'rgba(255,255,255,0.03)',
              border: template === 'large' ? '2px solid #ec4899' : '1px solid rgba(255,255,255,0.1)',
              color: '#fff', textAlign: 'left', transition: 'all 0.2s ease', minWidth: 260
            }}
          >
            <div style={{ fontWeight: 800, fontSize: '1.05rem', color: template === 'large' ? '#f472b6' : '#fff' }}>
              🖼️ Large Polaroid (6 / Sheet)
            </div>
            <div style={{ fontSize: '0.78rem', color: '#fbbf24', fontWeight: 700, marginTop: 4 }}>
              Size: 3.5" × 4.2" · Classic Full Size
            </div>
            <div style={{ fontSize: '0.7rem', color: 'rgba(148,163,184,0.7)', marginTop: 3 }}>
              Cut: 10.0 × 7.5 cm · Inner Photo: 8.0 × 7.0 cm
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
        <div style={{ fontSize: '0.78rem', color: 'rgba(148,163,184,0.6)' }}>
          JPG, PNG, WebP supported · High resolution camera photos recommended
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
                    onClick={() => setEditingPhoto({ id: photo.id, originalName: photo.originalName, src: photo.previewUrl })}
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
      {editingPhoto && (
        <ImageCropModal
          imageSrc={editingPhoto.src}
          isSmall={template === 'small'}
          packageType={template === 'small' ? 'mini' : 'large'}
          photoIndex={0}
          totalPhotos={1}
          onSave={handleSaveCrop}
          onCancel={() => setEditingPhoto(null)}
        />
      )}

    </div>
  );
}
