import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, CheckCircle2, MapPin, QrCode, Upload, X } from 'lucide-react';
import { SAMPLE_LOCATION_QR_TAGS, parseLocationQrPayload } from '../services/locationQrParser';

function captureSnap(video, maxW = 640) {
  const canvas = document.createElement('canvas');
  const w = video.videoWidth || 480;
  const h = video.videoHeight || 360;
  const scale = Math.min(1, maxW / w);
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

export default function LocationScannerModal({ onLocationScanned, onClose }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [scanResult, setScanResult] = useState(null);
  const [capturedPhoto, setCapturedPhoto] = useState(null);
  const [rawDecoded, setRawDecoded] = useState('');

  const stopCamera = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const handleDecodedString = (text, photoDataUrl = null) => {
    setRawDecoded(text);
    if (photoDataUrl) setCapturedPhoto(photoDataUrl);
    const parsed = parseLocationQrPayload(text);
    if (parsed) {
      setScanResult(parsed);
      stopCamera();
    } else {
      setCameraError(
        `QR read ("${text}"), but no block name was found. Please pick a block label or use the QR Scanner tab.`
      );
    }
  };

  const scanFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) {
      rafRef.current = requestAnimationFrame(scanFrame);
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'attemptBoth',
    });

    if (code && code.data) {
      const snap = captureSnap(video);
      handleDecodedString(code.data, snap);
      return;
    }

    rafRef.current = requestAnimationFrame(scanFrame);
  };

  const startCamera = async () => {
    setCameraError('');
    setScanResult(null);
    setCapturedPhoto(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      rafRef.current = requestAnimationFrame(scanFrame);
    } catch (err) {
      setCameraError(
        `Camera not available (${err.message}). Upload a QR photo or pick a sample block below.`
      );
    }
  };

  const handleUploadQrImage = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError('');
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (code && code.data) {
          handleDecodedString(code.data, dataUrl);
        } else {
          setCameraError('Could not read a QR code from that photo.');
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleApplyLocation = () => {
    if (!scanResult) return;
    const photoObj = capturedPhoto
      ? {
          name: `qr-location-${scanResult.building.replace(/\s+/g, '-').toLowerCase()}.jpg`,
          size: capturedPhoto.length,
          dataUrl: capturedPhoto,
        }
      : null;
    onLocationScanned(scanResult, photoObj);
    onClose();
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
            <QrCode size={22} color="#38bdf8" />
            <div>
              <h2 style={{ fontSize: '1.12rem', fontWeight: 700 }}>Scan Location QR</h2>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Scan a campus QR sticker to fill the block, floor, room, and attach the photo.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              stopCamera();
              onClose();
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Camera Viewport */}
        <div
          style={{
            position: 'relative',
            borderRadius: 14,
            overflow: 'hidden',
            background: '#050811',
            border: '1px solid var(--border-strong)',
            minHeight: 210,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '0.9rem',
          }}
        >
          <video
            ref={videoRef}
            playsInline
            muted
            style={{
              width: '100%',
              maxHeight: 260,
              objectFit: 'cover',
              display: cameraActive ? 'block' : 'none',
            }}
          />
          <canvas ref={canvasRef} style={{ display: 'none' }} />

          {!cameraActive && !scanResult && (
            <div style={{ textAlign: 'center', padding: '1.4rem', display: 'grid', gap: '0.7rem', justifyItems: 'center' }}>
              <QrCode size={40} color="#38bdf8" />
              <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', maxWidth: 340 }}>
                Point your camera at a campus block QR sticker, or upload a QR photo.
              </p>
              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                <button type="button" className="btn btn-primary" onClick={startCamera}>
                  <Camera size={15} /> Open Camera
                </button>
                <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
                  <Upload size={15} /> Upload QR Photo
                  <input type="file" accept="image/*" onChange={handleUploadQrImage} style={{ display: 'none' }} />
                </label>
              </div>
            </div>
          )}

          {cameraActive && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={stopCamera}
              style={{ position: 'absolute', bottom: 12, right: 12, padding: '0.38rem 0.75rem', fontSize: '0.78rem' }}
            >
              Stop Camera
            </button>
          )}
        </div>

        {cameraError && (
          <div className="badge badge-high" style={{ borderRadius: 10, padding: '0.6rem 0.8rem', whiteSpace: 'normal', marginBottom: '0.85rem', width: '100%' }}>
            {cameraError}
          </div>
        )}

        {scanResult && (
          <div className="card-elevated" style={{ borderColor: 'rgba(16, 185, 129, 0.45)', marginBottom: '0.9rem', display: 'flex', gap: '0.85rem', alignItems: 'center' }}>
            {capturedPhoto && (
              <img
                src={capturedPhoto}
                alt="Scanned QR"
                style={{ width: 68, height: 68, borderRadius: 8, objectFit: 'cover', border: '1px solid var(--border-strong)' }}
              />
            )}
            <div style={{ display: 'grid', gap: '0.3rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#6ee7b7', fontWeight: 700, fontSize: '0.9rem' }}>
                <CheckCircle2 size={16} /> Location Found
              </div>
              <div style={{ fontSize: '0.86rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <MapPin size={14} color="#38bdf8" />
                <strong>{scanResult.building}</strong> · {scanResult.floor} · <strong>{scanResult.room}</strong>
              </div>
              <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                QR Text: {rawDecoded}
              </div>
            </div>
          </div>
        )}

        <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '0.85rem', display: 'grid', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
            Sample Campus Block Tags (click to pick):
          </span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.4rem' }}>
            {SAMPLE_LOCATION_QR_TAGS.map((tag) => (
              <button
                key={tag.payload}
                type="button"
                className="btn btn-secondary"
                style={{ justifyContent: 'flex-start', padding: '0.42rem 0.55rem', fontSize: '0.72rem', textAlign: 'left' }}
                onClick={() => handleDecodedString(tag.payload)}
              >
                <QrCode size={12} color="#38bdf8" style={{ flexShrink: 0 }} />
                <span>{tag.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '1rem' }}>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              stopCamera();
              onClose();
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!scanResult}
            onClick={handleApplyLocation}
          >
            {capturedPhoto ? 'Use Location & Photo' : 'Use Location'}
          </button>
        </div>
      </div>
    </div>
  );
}
