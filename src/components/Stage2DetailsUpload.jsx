import React, { useState, useRef, useEffect } from 'react';
import {
  User, FileText, Phone, MapPin, UploadCloud, Trash2,
  ArrowLeft, ArrowRight, AlertCircle, Sparkles, CheckCircle2, Type, Crop
} from 'lucide-react';
import ImageCropModal from './ImageCropModal';

/**
 * Read File or Blob as Base64 Data URI for 100% reliable image previews
 */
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

      const grad = ctx.createRadialGradient(600, 600, 150, 600, 600, 750);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(1, '#f1f5f9');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1200, 1200);

      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, 1186, 1186);

      const isShort = text.length <= 4;
      const fontSize = isShort ? 540 : Math.max(120, Math.floor(950 / Math.max(text.length * 0.65, 1)));
      ctx.font = `bold ${fontSize}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", "Segoe UI Symbol", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(text, 600, 615);

      canvas.toBlob((blob) => {
        if (!blob) return resolve(null);
        const file = new File([blob], `emoji_${Date.now()}.png`, { type: 'image/png' });
        resolve(file);
      }, 'image/png');
    } catch {
      resolve(null);
    }
  });
}

function compressImage(file, maxDim = 1200, quality = 0.85) {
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

export default function Stage2DetailsUpload({
  orderConfig, customerData, setCustomerData,
  photos, setPhotos, onBack, onNext, cutoffInfo
}) {
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [dragOver, setDragOver] = useState(false);
  
  // Photo Cropping State for Single Edit
  const [editingPhoto, setEditingPhoto] = useState(null);

  const fileInputRef = useRef(null);
  const reqCount = orderConfig?.qty || 5;

  const handleInput = (field, val) => {
    setCustomerData(prev => ({ ...prev, [field]: val }));
    if (errorMsg) setErrorMsg('');
  };

  const processFiles = async (files) => {
    if (cutoffInfo?.ordersPaused) {
      setErrorMsg('Orders are currently paused by the store admin. Image uploads are disabled.');
      return;
    }
    const arr = Array.from(files);
    if (!arr.length) return;

    const remaining = reqCount - photos.length;
    if (remaining <= 0) {
      setErrorMsg(`You have already uploaded the required ${reqCount} photo(s). Delete a photo to replace it.`);
      return;
    }

    setErrorMsg('');

    const validFiles = arr.filter(file =>
      ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'].includes(file.type.toLowerCase())
    );

    if (validFiles.length < arr.length) {
      setErrorMsg('Some invalid files were skipped. Only JPG, PNG, WebP allowed.');
    }

    if (!validFiles.length) return;

    // Strictly limit selected files to remaining package capacity
    const cappedFiles = validFiles.slice(0, remaining);
    if (validFiles.length > remaining) {
      setErrorMsg(`Selected ${validFiles.length} photos, but only the first ${remaining} photo(s) were added to fit your package limit of ${reqCount}.`);
    }

    // Convert and compress files into 100% reliable Data URIs and optimized upload files
    const newItems = await Promise.all(cappedFiles.map(async file => {
      const optimizedFile = await compressImage(file, 1200, 0.85);
      const dataUrl = await readFileAsDataURL(optimizedFile);
      return {
        id: 'photo_' + Math.random().toString(36).substring(2, 9),
        file: optimizedFile,
        originalName: file.name,
        previewUrl: dataUrl,
        caption: '',
        sizeMB: (optimizedFile.size / 1048576).toFixed(2)
      };
    }));

    setPhotos(prev => [...prev, ...newItems].slice(0, reqCount));
  };

  // Clipboard paste listener (Ctrl+V)
  useEffect(() => {
    const handlePaste = async (e) => {
      const targetTag = e.target?.tagName?.toLowerCase();
      const isInput = targetTag === 'input' || targetTag === 'textarea';

      const clipboardData = e.clipboardData || window.clipboardData;
      if (!clipboardData) return;

      const items = Array.from(clipboardData.items || []);
      const imageItems = items.filter(item => item.type && item.type.startsWith('image/'));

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
  }, [photos, reqCount]);

  const handleEditPhotoCrop = (photo) => {
    setEditingPhoto({
      id: photo.id,
      originalName: photo.originalName || photo.file?.name || 'polaroid_photo.jpg',
      src: photo.previewUrl
    });
  };

  const currentPhotoIndex = editingPhoto ? photos.findIndex(p => p.id === editingPhoto.id) : -1;

  const handleSaveCrop = async (croppedBlob, advanceNext = false) => {
    if (!editingPhoto) return;

    const croppedFile = new File(
      [croppedBlob],
      editingPhoto.originalName || 'cropped_photo.jpg',
      { type: 'image/jpeg' }
    );

    const croppedDataUrl = await readFileAsDataURL(croppedBlob);

    setPhotos(prev => prev.map(p => {
      if (p.id === editingPhoto.id) {
        return {
          ...p,
          file: croppedFile,
          previewUrl: croppedDataUrl,
          sizeMB: (croppedBlob.size / 1048576).toFixed(2)
        };
      }
      return p;
    }));

    if (advanceNext && currentPhotoIndex >= 0 && currentPhotoIndex < photos.length - 1) {
      const nextPhoto = photos[currentPhotoIndex + 1];
      setEditingPhoto({
        id: nextPhoto.id,
        originalName: nextPhoto.originalName || nextPhoto.file?.name || 'polaroid_photo.jpg',
        src: nextPhoto.previewUrl
      });
    } else {
      setEditingPhoto(null);
    }
  };

  const handleCancelCrop = () => {
    setEditingPhoto(null);
  };

  const handleFileChange = e => processFiles(e.target.files);

  const handleDrop = e => {
    e.preventDefault();
    setDragOver(false);
    processFiles(e.dataTransfer.files);
  };

  const removePhoto = (id) => {
    setPhotos(prev => prev.filter(p => p.id !== id));
  };

  const updateCaption = (id, caption) => {
    setPhotos(prev => prev.map(p => p.id === id ? { ...p, caption } : p));
  };

  const handleNext = () => {
    if (!customerData.name?.trim()) return setErrorMsg('Please enter your Full Name.');
    if (!customerData.collegeName?.trim()) return setErrorMsg('Please enter your College Name.');
    if (!customerData.regNo?.trim()) return setErrorMsg('Please enter your Registration Number.');
    if (!customerData.contactNo?.trim()) return setErrorMsg('Please enter your Contact/WhatsApp Number.');
    if (photos.length !== reqCount) {
      return setErrorMsg(`Upload exactly ${reqCount} photos. (${photos.length}/${reqCount} done)`);
    }
    setErrorMsg('');
    onNext();
  };

  const FIELDS = [
    { key: 'name', label: 'Full Name', icon: User, placeholder: 'e.g. Bhargav Sharma', type: 'text' },
    { key: 'collegeName', label: 'College Name', icon: MapPin, placeholder: 'e.g. VIT Vellore', type: 'text' },
    { key: 'regNo', label: 'Registration Number', icon: FileText, placeholder: 'e.g. 21BCE1042', type: 'text' },
    { key: 'contactNo', label: 'WhatsApp / Contact No', icon: Phone, placeholder: 'e.g. +91 9876543210', type: 'tel' },
  ];

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      
      {/* Interactive Crop Modal */}
      {editingPhoto && currentPhotoIndex >= 0 && (
        <ImageCropModal
          imageSrc={editingPhoto.src}
          packageType={orderConfig?.name}
          onSave={handleSaveCrop}
          onCancel={handleCancelCrop}
          photoIndex={currentPhotoIndex}
          totalPhotos={photos.length}
          hasPrev={currentPhotoIndex > 0}
          hasNext={currentPhotoIndex < photos.length - 1}
          onPrev={() => {
            const prevPhoto = photos[currentPhotoIndex - 1];
            if (prevPhoto) {
              setEditingPhoto({
                id: prevPhoto.id,
                originalName: prevPhoto.originalName || prevPhoto.file?.name || 'polaroid_photo.jpg',
                src: prevPhoto.previewUrl
              });
            }
          }}
          onNext={() => {
            const nextPhoto = photos[currentPhotoIndex + 1];
            if (nextPhoto) {
              setEditingPhoto({
                id: nextPhoto.id,
                originalName: nextPhoto.originalName || nextPhoto.file?.name || 'polaroid_photo.jpg',
                src: nextPhoto.previewUrl
              });
            }
          }}
        />
      )}

      {/* Header bar */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 28, flexWrap: 'wrap', gap: 12
      }}>
        <div>
          <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#ec4899' }}>
            Stage 2 of 3
          </span>
          <h2 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 900, fontSize: '1.8rem', color: '#fff', margin: '4px 0 0' }}>
            Student Details & Photo Upload
          </h2>
        </div>
        <button onClick={onBack} className="btn-secondary" style={{ padding: '9px 16px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 6 }}>
          <ArrowLeft size={15} /> Change Package
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 24 }}>
        
        {/* LEFT COLUMN: Student Details Form */}
        <div className="glass-card" style={{ padding: '24px 26px' }}>
          <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1.05rem', color: '#fff', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
            <User size={18} color="#ec4899" /> Student Campus Information
          </div>
          <div style={{ fontSize: '0.75rem', color: 'rgba(148,163,184,0.6)', marginBottom: 20 }}>
            Required for delivery batch verification & order pickup.
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {FIELDS.map(f => {
              const IconComp = f.icon;
              return (
                <div key={f.key}>
                  <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: 'rgba(148,163,184,0.85)', marginBottom: 6 }}>
                    {f.label} <span style={{ color: '#ec4899' }}>*</span>
                  </label>
                  <div style={{ position: 'relative' }}>
                    <IconComp size={16} color="rgba(148,163,184,0.5)" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }} />
                    <input
                      type={f.type}
                      placeholder={f.placeholder}
                      value={customerData[f.key] || ''}
                      onChange={e => handleInput(f.key, e.target.value)}
                      className="input-field"
                      style={{ paddingLeft: 40, fontSize: '0.88rem' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN: Photo Upload & Crop Center */}
        <div className="glass-card" style={{ padding: '24px 26px' }}>
          
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <div>
              <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1.05rem', color: '#fff', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Crop size={18} color="#a78bfa" /> Photo Upload & Instant Preview
              </div>
              <div style={{ fontSize: '0.74rem', color: 'rgba(148,163,184,0.6)', marginTop: 2 }}>
                Upload photos to view live previews. Click ✂️ Crop on any photo to adjust framing.
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
              <div style={{ fontSize: '0.68rem', fontWeight: 800, color: photos.length === reqCount ? '#10b981' : '#a78bfa' }}>
                {photos.length}/{reqCount}
              </div>
              <div style={{ width: 80, height: 5, borderRadius: 3, background: 'rgba(255,255,255,0.06)' }}>
                <div style={{
                  height: '100%', borderRadius: 3,
                  width: `${(photos.length / reqCount) * 100}%`,
                  background: photos.length === reqCount
                    ? 'linear-gradient(90deg, #10b981, #059669)'
                    : 'linear-gradient(90deg, #8b5cf6, #ec4899)',
                  transition: 'width 0.4s ease'
                }} />
              </div>
            </div>
          </div>

          {/* Drop Zone */}
          {photos.length < reqCount && (
            <label
              className={`dropzone ${dragOver ? 'drag-over' : ''}`}
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              style={{ cursor: 'pointer', marginBottom: 20 }}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
              <div style={{ pointerEvents: 'none' }}>
                <div style={{
                  width: 54, height: 54, borderRadius: '50%',
                  background: 'rgba(139,92,246,0.1)', margin: '0 auto 12px',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  border: '1px solid rgba(139,92,246,0.2)'
                }}>
                  <UploadCloud size={24} color="#a78bfa" />
                </div>
                <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 700, color: '#fff', fontSize: '0.9rem', marginBottom: 4 }}>
                  Click or Drag Photos Here
                </div>
                <div style={{ fontSize: '0.72rem', color: '#f472b6', fontWeight: 700 }}>
                  PNG, JPG, WebP · Fit {reqCount - photos.length} more photo{reqCount - photos.length !== 1 ? 's' : ''} into Polaroid frame
                </div>
              </div>
            </label>
          )}

          {photos.length === reqCount && (
            <div style={{
              padding: '12px 16px', borderRadius: 12, marginBottom: 20,
              background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.25)',
              display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.8rem', color: '#34d399', fontWeight: 700
            }}>
              <CheckCircle2 size={16} />
              All {reqCount} photos cropped & ready! Add optional captions below.
            </div>
          )}

          {/* Photos Grid Header & Action Bar */}
          {photos.length > 0 && (
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              marginBottom: 12, padding: '8px 12px', borderRadius: 10,
              background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)'
            }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#e2e8f0' }}>
                Uploaded ({photos.length}/{reqCount})
              </span>
              <button
                type="button"
                onClick={() => handleEditPhotoCrop(photos[0])}
                style={{
                  padding: '5px 12px', borderRadius: 8,
                  background: 'rgba(168,85,247,0.18)', border: '1px solid rgba(168,85,247,0.4)',
                  color: '#c084fc', fontSize: '0.72rem', fontWeight: 800,
                  cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5
                }}
              >
                <Crop size={12} /> Review & Crop All
              </button>
            </div>
          )}

          {/* Uploaded Photos Grid */}
          {photos.length > 0 && (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
              gap: 14, overflowY: 'auto', maxHeight: 400,
              paddingRight: 4
            }}>
              {photos.map((photo, idx) => (
                <div
                  key={photo.id}
                  style={{
                    position: 'relative', borderRadius: 12, overflow: 'hidden',
                    background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
                    padding: 8, display: 'flex', flexDirection: 'column', gap: 6
                  }}
                >
                  {/* Photo Preview Thumbnail */}
                  <div style={{ position: 'relative', width: '100%', aspectRatio: '1/1', borderRadius: 8, overflow: 'hidden', background: '#000' }}>
                    <img
                      src={photo.previewUrl}
                      alt={`Photo ${idx + 1}`}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                    
                    {/* Re-crop button */}
                    <button
                      onClick={() => handleEditPhotoCrop(photo)}
                      title="Adjust Crop"
                      style={{
                        position: 'absolute', top: 6, left: 6,
                        width: 26, height: 26, borderRadius: 6,
                        background: 'rgba(6,9,19,0.75)', border: '1px solid rgba(255,255,255,0.2)',
                        color: '#a78bfa', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center'
                      }}
                    >
                      <Crop size={13} />
                    </button>

                    {/* Delete button */}
                    <button
                      onClick={() => removePhoto(photo.id)}
                      title="Delete photo"
                      style={{
                        position: 'absolute', top: 6, right: 6,
                        width: 26, height: 26, borderRadius: 6,
                        background: 'rgba(239,68,68,0.85)', border: 'none',
                        color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center'
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>

                  {/* Caption Input */}
                  <div style={{ position: 'relative' }}>
                    <input
                      type="text"
                      placeholder="Add caption..."
                      maxLength={40}
                      value={photo.caption}
                      onChange={e => updateCaption(photo.id, e.target.value)}
                      style={{
                        width: '100%', padding: '4px 8px', borderRadius: 6,
                        background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
                        color: '#fff', fontSize: '0.68rem', outline: 'none'
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

        </div>

      </div>

      {/* Error Alert */}
      {errorMsg && (
        <div style={{
          marginTop: 20, padding: '14px 18px', borderRadius: 14,
          background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)',
          color: '#f87171', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: 10
        }}>
          <AlertCircle size={18} /> {errorMsg}
        </div>
      )}

      {/* Navigation Footer */}
      <div style={{
        marginTop: 32, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        gap: 16, paddingTop: 20, borderTop: '1px solid rgba(255,255,255,0.08)'
      }}>
        <button onClick={onBack} className="btn-secondary" style={{ padding: '12px 24px', fontSize: '0.88rem' }}>
          Back
        </button>

        <button
          onClick={handleNext}
          className="btn-primary"
          style={{ padding: '12px 32px', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: 8 }}
        >
          Proceed to Payment <ArrowRight size={16} />
        </button>
      </div>

    </div>
  );
}
