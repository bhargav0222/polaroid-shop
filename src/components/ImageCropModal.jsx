import React, { useState, useRef, useEffect } from 'react';
import { ZoomIn, ZoomOut, Check, X, Move, RotateCw } from 'lucide-react';

export default function ImageCropModal({ imageSrc, packageType, isSmall: isSmallProp, onSave, onCancel, photoIndex, totalPhotos }) {
  const isSmall = isSmallProp !== undefined ? Boolean(isSmallProp) : (packageType?.toLowerCase().includes('small') || packageType?.toLowerCase().includes('mini'));
  
  // Dimensions ratios matching exact A4 printable polaroid specifications:
  // Mini Polaroid -> Inner 6.0cm (W) x 5.5cm (H) -> aspect ratio 6.0 / 5.5 = 1.0909
  // Large Polaroid -> Inner 7.0cm (W) x 8.0cm (H) -> aspect ratio 7.0 / 8.0 = 0.875
  const targetAspect = isSmall ? (6.0 / 5.5) : (7.0 / 8.0);
  
  // State for transform
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [rotation, setRotation] = useState(0);

  const containerRef = useRef(null);
  const imageRef = useRef(null);

  // Reset transform when imageSrc changes
  useEffect(() => {
    setZoom(1);
    setPosition({ x: 0, y: 0 });
    setRotation(0);
  }, [imageSrc]);

  const handleMouseDown = (e) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Touch support for mobile devices
  const handleTouchStart = (e) => {
    if (e.touches.length === 1) {
      setIsDragging(true);
      setDragStart({ x: e.touches[0].clientX - position.x, y: e.touches[0].clientY - position.y });
    }
  };

  const handleTouchMove = (e) => {
    if (!isDragging || e.touches.length !== 1) return;
    setPosition({
      x: e.touches[0].clientX - dragStart.x,
      y: e.touches[0].clientY - dragStart.y
    });
  };

  const handleConfirmCrop = () => {
    const img = imageRef.current;
    if (!img) return;

    // Create high-resolution output canvas (300 DPI)
    const outputCanvas = document.createElement('canvas');
    const outWidth = isSmall ? 1800 : 2100; // 6.0cm @ 300dpi / 7.0cm @ 300dpi
    const outHeight = Math.round(outWidth / targetAspect);

    outputCanvas.width = outWidth;
    outputCanvas.height = outHeight;

    const ctx = outputCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Fill white background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outWidth, outHeight);

    const container = containerRef.current;
    if (!container) return;

    const cropRect = container.getBoundingClientRect();
    const imgRect = img.getBoundingClientRect();

    const scaleX = img.naturalWidth / imgRect.width;
    const scaleY = img.naturalHeight / imgRect.height;

    const sourceX = (cropRect.left - imgRect.left) * scaleX;
    const sourceY = (cropRect.top - imgRect.top) * scaleY;
    const sourceW = cropRect.width * scaleX;
    const sourceH = cropRect.height * scaleY;

    ctx.save();
    ctx.translate(outWidth / 2, outHeight / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(
      img,
      sourceX, sourceY, sourceW, sourceH,
      -outWidth / 2, -outHeight / 2, outWidth, outHeight
    );
    ctx.restore();

    outputCanvas.toBlob((blob) => {
      onSave(blob);
    }, 'image/jpeg', 0.95);
  };

  // Preview Box dimensions (px)
  const cropBoxWidth = isSmall ? 300 : 280;
  const cropBoxHeight = Math.round(cropBoxWidth / targetAspect);

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 120,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 20, background: 'rgba(6,9,19,0.92)', backdropFilter: 'blur(16px)'
    }}>
      <div className="glass-card" style={{
        maxWidth: 540, width: '100%', padding: '24px 28px',
        position: 'relative', border: '1px solid rgba(236,72,153,0.3)',
        boxShadow: '0 20px 60px rgba(0,0,0,0.6)'
      }}>
        
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div>
            <h3 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: '1.2rem', color: '#fff', margin: 0 }}>
              Adjust & Fit Photo {totalPhotos > 1 ? `(${photoIndex + 1} of ${totalPhotos})` : ''}
            </h3>
            <div style={{ fontSize: '0.75rem', color: '#f472b6', fontWeight: 700, marginTop: 2 }}>
              {isSmall ? 'Mini Polaroid (2.1" × 2.5" · Wallet Size · 5.5 × 6.0 cm Photo)' : 'Large Polaroid (3.5" × 4.2" · Classic Size · 8.0 × 7.0 cm Photo)'}
            </div>
          </div>
          <button
            onClick={onCancel}
            style={{ width: 32, height: 32, borderRadius: 10, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Cropping Area */}
        <div style={{ textAlign: 'center', margin: '0 auto 20px' }}>
          <div style={{ fontSize: '0.72rem', color: 'rgba(148,163,184,0.7)', marginBottom: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <Move size={14} color="#ec4899" /> Drag image to position & use slider to zoom
          </div>

          {/* Polaroid Frame Simulation */}
          <div style={{
            display: 'inline-block',
            background: '#ffffff',
            padding: isSmall ? '10px 8px 22px 8px' : '12px 10px 36px 10px',
            borderRadius: 8,
            boxShadow: '0 12px 36px rgba(0,0,0,0.5)',
            border: '1px solid rgba(255,255,255,0.3)'
          }}>
            {/* Inner Crop Viewport */}
            <div
              ref={containerRef}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleMouseUp}
              style={{
                width: cropBoxWidth,
                height: cropBoxHeight,
                overflow: 'hidden',
                position: 'relative',
                cursor: isDragging ? 'grabbing' : 'grab',
                background: '#1a1f36',
                borderRadius: 4,
                boxShadow: 'inset 0 0 10px rgba(0,0,0,0.5)'
              }}
            >
              <img
                ref={imageRef}
                src={imageSrc}
                alt="Crop preview"
                style={{
                  position: 'absolute',
                  top: '50%', left: '50%',
                  transform: `translate(-50%, -50%) translate(${position.x}px, ${position.y}px) scale(${zoom}) rotate(${rotation}deg)`,
                  maxWidth: 'none',
                  maxHeight: 'none',
                  height: cropBoxHeight,
                  userSelect: 'none',
                  pointerEvents: 'none'
                }}
              />

              <div style={{
                position: 'absolute', inset: 0,
                border: '1px dashed rgba(236,72,153,0.5)',
                pointerEvents: 'none'
              }} />
            </div>

            <div style={{ fontSize: '0.65rem', color: '#64748b', fontWeight: 800, marginTop: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Polaroid Print Preview
            </div>
          </div>
        </div>

        {/* Controls: Zoom & Rotate */}
        <div style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 14, padding: '14px 18px', marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 10 }}>
            <ZoomOut size={16} color="rgba(148,163,184,0.6)" />
            <input
              type="range"
              min="1"
              max="3"
              step="0.05"
              value={zoom}
              onChange={e => setZoom(parseFloat(e.target.value))}
              style={{ flex: 1, accentColor: '#ec4899', cursor: 'pointer' }}
            />
            <ZoomIn size={16} color="#ec4899" />
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#fff', minWidth: 38 }}>
              {Math.round(zoom * 100)}%
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.72rem', color: 'rgba(148,163,184,0.6)', fontWeight: 700 }}>Orientation Rotate:</span>
            <button
              onClick={() => setRotation(r => (r + 90) % 360)}
              style={{
                padding: '5px 12px', borderRadius: 8, background: 'rgba(236,72,153,0.15)',
                border: '1px solid rgba(236,72,153,0.3)', color: '#f472b6', fontSize: '0.75rem', fontWeight: 700,
                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6
              }}
            >
              <RotateCw size={13} /> Rotate 90° ({rotation}°)
            </button>
          </div>
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: 12 }}>
          <button
            onClick={onCancel}
            className="btn-secondary"
            style={{ flex: 1, padding: '12px', fontSize: '0.85rem' }}
          >
            Cancel
          </button>
          <button
            onClick={handleConfirmCrop}
            style={{
              flex: 1.5, padding: '12px', borderRadius: 12, border: 'none',
              background: 'linear-gradient(135deg, #ec4899, #8b5cf6)',
              color: '#fff', fontSize: '0.88rem', fontWeight: 800,
              cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              boxShadow: '0 6px 20px rgba(236,72,153,0.35)'
            }}
          >
            <Check size={16} /> Confirm & Save Crop
          </button>
        </div>

      </div>
    </div>
  );
}
