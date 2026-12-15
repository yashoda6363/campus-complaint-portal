
import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import {
  Camera,
  CheckCircle2,
  MapPin,
  Printer,
  QrCode,
  Send,
  Upload,
} from 'lucide-react';
import { CAMPUS_BUILDINGS, CAMPUS_FLOORS } from '../data/campusCatalog';
import {
  CAMPUS_QR_DIRECTORY,
  parseLocationQrPayload,
} from '../services/locationQrParser';

// Generate a real website URL containing the campus location.
function createLocationQrUrl(item) {
  const url = new URL('/', window.location.origin);

  url.searchParams.set('building', item.building);
  url.searchParams.set('floor', item.floor);
  url.searchParams.set('room', item.room);

  return url.toString();
}

function captureCanvasSnapshot(sourceCanvasOrVideo, maxW = 640) {
  const canvas = document.createElement('canvas');
  const w = sourceCanvasOrVideo.videoWidth || sourceCanvasOrVideo.width || 480;
  const h = sourceCanvasOrVideo.videoHeight || sourceCanvasOrVideo.height || 360;
  const scale = Math.min(1, maxW / w);

  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);

  const ctx = canvas.getContext('2d');
  ctx.drawImage(sourceCanvasOrVideo, 0, 0, canvas.width, canvas.height);

  return canvas.toDataURL('image/jpeg', 0.85);
}

export default function QRScannerTab({ onRaiseComplaintWithLocation }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [scanResult, setScanResult] = useState(null);
  const [capturedPhoto, setCapturedPhoto] = useState(null);
  const [rawDecoded, setRawDecoded] = useState('');
  const [selectedLabelBuilding, setSelectedLabelBuilding] = useState(CAMPUS_BUILDINGS[0]);
  const [selectedLabelFloor, setSelectedLabelFloor] = useState(CAMPUS_FLOORS[0]);
  const [selectedLabelRoom, setSelectedLabelRoom] = useState('');
  const [qrImagesMap, setQrImagesMap] = useState({});

  const stopCamera = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    setCameraActive(false);
  };

  // Generate QR codes using the deployed website URL, not plain text.
  useEffect(() => {
    let active = true;

    const generateQrCodes = async () => {
      try {
        const entries = await Promise.all(
          CAMPUS_QR_DIRECTORY.map(async (item) => {
            const locationUrl = createLocationQrUrl(item);

            const image = await QRCode.toDataURL(locationUrl, {
              width: 400,
              margin: 4,
              errorCorrectionLevel: 'H',
              color: {
                dark: '#000000',
                light: '#ffffff',
              },
            });

            return [item.label, image];
          })
        );

        if (active) {
          setQrImagesMap(Object.fromEntries(entries));
        }
      } catch (error) {
        console.error('QR generation failed:', error);
        if (active) {
          setCameraError('Unable to generate QR codes. Please refresh the page.');
        }
      }
    };

    generateQrCodes();

    return () => {
      active = false;
      stopCamera();
    };
  }, []);

  const processDecodedQr = (rawText, photoDataUrl) => {
    setRawDecoded(rawText);

    if (photoDataUrl) {
      setCapturedPhoto(photoDataUrl);
    }

    const parsed = parseLocationQrPayload(rawText);

    if (parsed) {
      setScanResult(parsed);
      setSelectedLabelBuilding(parsed.building);
      setSelectedLabelFloor(parsed.floor);
      setSelectedLabelRoom(parsed.room);
      setCameraError('');
    } else {
      setScanResult({
        building: selectedLabelBuilding,
        floor: selectedLabelFloor,
        room: rawText.slice(0, 40),
        raw: rawText,
        needsLabelChoice: true,
      });

      setSelectedLabelRoom(rawText.slice(0, 40));
      setCameraError('');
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

    const code = jsQR(
      imageData.data,
      imageData.width,
      imageData.height,
      { inversionAttempts: 'attemptBoth' }
    );

    if (code && code.data) {
      const snapshot = captureCanvasSnapshot(video);
      stopCamera();
      processDecodedQr(code.data, snapshot);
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
    } catch (error) {
      setCameraError(
        `Camera is not available (${error.message}). You can upload a QR photo instead.`
      );
    }
  };

  const handleUploadQrPhoto = (event) => {
    const file = event.target.files?.[0];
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

        const imageData = ctx.getImageData(
          0, 0, canvas.width, canvas.height
        );

        const code = jsQR(
          imageData.data,
          imageData.width,
          imageData.height,
          { inversionAttempts: 'attemptBoth' }
        );

        if (code && code.data) {
          processDecodedQr(code.data, dataUrl);
        } else {
          setCapturedPhoto(dataUrl);
          setRawDecoded('Photo uploaded (select block label below)');

          setScanResult({
            building: selectedLabelBuilding,
            floor: selectedLabelFloor,
            room: selectedLabelRoom || 'Main Entrance',
            needsLabelChoice: true,
          });

          setCameraError(
            'Could not read a QR code from this photo. Select the correct block manually.'
          );
        }
      };

      img.src = dataUrl;
    };

    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleSendToComplaint = () => {
    const locationPayload = {
      building: selectedLabelBuilding,
      floor: selectedLabelFloor,
      room: selectedLabelRoom.trim() || 'General Area',
    };

    const photoObj = capturedPhoto
      ? {
          name: `qr-scan-${selectedLabelBuilding
            .replace(/\s+/g, '-')
            .toLowerCase()}.jpg`,
          size: capturedPhoto.length,
          dataUrl: capturedPhoto,
        }
      : null;

    onRaiseComplaintWithLocation(locationPayload, photoObj);
  };

  return (
    <div style={{ display: 'grid', gap: '1.35rem' }}>
      <div className="split-workspace">
        <div className="card" style={{ display: 'grid', gap: '1rem' }}>
          <div>
            <h2 style={{
              fontSize: '1.15rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}>
              <QrCode size={20} color="#38bdf8" />
              Live Location QR Scanner
            </h2>

            <p style={{
              fontSize: '0.82rem',
              color: 'var(--text-secondary)',
              marginTop: '0.2rem',
            }}>
              Scan a campus QR code with your camera or upload a QR photo.
            </p>
          </div>

          <div style={{
            position: 'relative',
            borderRadius: 14,
            overflow: 'hidden',
            background: '#050811',
            border: '1px solid var(--border-strong)',
            minHeight: 240,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <video
              ref={videoRef}
              playsInline
              muted
              style={{
                width: '100%',
                maxHeight: 300,
                objectFit: 'cover',
                display: cameraActive ? 'block' : 'none',
              }}
            />

            <canvas ref={canvasRef} style={{ display: 'none' }} />

            {!cameraActive && !capturedPhoto && (
              <div style={{
                textAlign: 'center',
                padding: '1.5rem',
                display: 'grid',
                gap: '0.75rem',
                justifyItems: 'center',
              }}>
                <QrCode size={46} color="#38bdf8" />

                <div style={{
                  display: 'flex',
                  gap: '0.65rem',
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={startCamera}
                  >
                    <Camera size={15} /> Scan Live Location
                  </button>

                  <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
                    <Upload size={15} /> Upload QR Photo
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadQrPhoto}
                      style={{ display: 'none' }}
                    />
                  </label>
                </div>
              </div>
            )}

            {!cameraActive && capturedPhoto && (
              <div style={{
                padding: '0.8rem',
                width: '100%',
                display: 'grid',
                gap: '0.6rem',
                justifyItems: 'center',
              }}>
                <img
                  src={capturedPhoto}
                  alt="Scanned location QR photo"
                  style={{
                    maxHeight: 220,
                    borderRadius: 10,
                    border: '1px solid var(--border-strong)',
                    objectFit: 'contain',
                  }}
                />

                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={startCamera}
                >
                  <Camera size={14} /> Scan Again
                </button>
              </div>
            )}

            {cameraActive && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={stopCamera}
                style={{
                  position: 'absolute',
                  bottom: 12,
                  right: 12,
                  padding: '0.4rem 0.8rem',
                  fontSize: '0.78rem',
                }}
              >
                Stop Camera
              </button>
            )}
          </div>

          {cameraError && (
            <div className="badge badge-high" style={{
              borderRadius: 10,
              padding: '0.6rem 0.8rem',
              whiteSpace: 'normal',
            }}>
              {cameraError}
            </div>
          )}
        </div>

        <div className="card" style={{
          display: 'grid',
          gap: '1rem',
          borderColor: scanResult
            ? 'rgba(16, 185, 129, 0.45)'
            : 'var(--border-subtle)',
        }}>
          <div>
            <h3 style={{
              fontSize: '1.08rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
            }}>
              <MapPin size={18} color="#38bdf8" />
              Scanned Location & Photo
            </h3>
          </div>

          {scanResult && (
            <div className="card-elevated" style={{
              borderColor: 'rgba(16, 185, 129, 0.4)',
              display: 'grid',
              gap: '0.35rem',
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                color: '#6ee7b7',
                fontWeight: 700,
                fontSize: '0.86rem',
              }}>
                <CheckCircle2 size={16} /> Location Ready
              </div>

              {rawDecoded && (
                <div className="mono" style={{
                  fontSize: '0.74rem',
                  color: 'var(--text-muted)',
                  overflowWrap: 'anywhere',
                }}>
                  QR Content: {rawDecoded}
                </div>
              )}
            </div>
          )}

          <div className="field-group">
            <label className="field-label">Block / Area Label</label>
            <select
              className="select"
              value={selectedLabelBuilding}
              onChange={(event) => setSelectedLabelBuilding(event.target.value)}
            >
              {CAMPUS_BUILDINGS.map((building) => (
                <option key={building} value={building}>
                  {building}
                </option>
              ))}
            </select>
          </div>

          <div className="two-col">
            <div className="field-group">
              <label className="field-label">Floor</label>
              <select
                className="select"
                value={selectedLabelFloor}
                onChange={(event) => setSelectedLabelFloor(event.target.value)}
              >
                {CAMPUS_FLOORS.map((floor) => (
                  <option key={floor} value={floor}>
                    {floor}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label className="field-label">Room / Spot</label>
              <input
                className="input"
                placeholder="e.g., Room 204"
                value={selectedLabelRoom}
                onChange={(event) => setSelectedLabelRoom(event.target.value)}
              />
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSendToComplaint}
          >
            <Send size={15} />
            Raise Complaint with This Location
          </button>
        </div>
      </div>

      <div className="card" style={{ display: 'grid', gap: '1rem' }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}>
          <div>
            <h3 style={{ fontSize: '1.08rem', fontWeight: 700 }}>
              Campus Block QR Labels
            </h3>
            <p style={{
              fontSize: '0.8rem',
              color: 'var(--text-secondary)',
            }}>
              These QR codes contain your public website address and campus location.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => window.print()}
          >
            <Printer size={15} /> Print QR Labels
          </button>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
          gap: '1rem',
        }}>
          {CAMPUS_QR_DIRECTORY.map((item) => (
            <div
              key={item.label}
              className="card-elevated"
              style={{
                display: 'grid',
                gap: '0.65rem',
                justifyItems: 'center',
                textAlign: 'center',
                padding: '1rem',
              }}
            >
              {qrImagesMap[item.label] ? (
                <img
                  src={qrImagesMap[item.label]}
                  alt={`QR code for ${item.label}`}
                  style={{
                    width: 240,
                    height: 240,
                    maxWidth: '100%',
                    background: '#ffffff',
                    padding: 10,
                    borderRadius: 4,
                    imageRendering: 'pixelated',
                  }}
                />
              ) : (
                <div style={{
                  width: 240,
                  height: 240,
                  maxWidth: '100%',
                  background: '#ffffff',
                }} />
              )}

              <div style={{
                fontWeight: 700,
                fontSize: '0.88rem',
                color: '#f1f5f9',
              }}>
                {item.label}
              </div>

              <div style={{
                fontSize: '0.74rem',
                color: 'var(--text-secondary)',
              }}>
                {item.floor} · {item.room}
              </div>

              <button
                type="button"
                className="btn btn-secondary"
                style={{
                  width: '100%',
                  padding: '0.5rem 0.6rem',
                  fontSize: '0.8rem',
                }}
                onClick={() => {
                  setSelectedLabelBuilding(item.building);
                  setSelectedLabelFloor(item.floor);
                  setSelectedLabelRoom(item.room);
                  setCapturedPhoto(null);
                  setRawDecoded(createLocationQrUrl(item));
                  setScanResult(item);
                }}
              >
                Select {item.label}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
