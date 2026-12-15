import React, { useEffect, useRef, useState } from 'react';
import * as faceapi from '@vladmandic/face-api';
import { Camera, CheckCircle2, RefreshCw, ScanFace, ShieldAlert, Trash2 } from 'lucide-react';
import {
  clearEnrolledFaceProfile,
  compareFaceDescriptors,
  detectSingleFaceDescriptor,
  getEnrolledFaceProfile,
  loadFaceModels,
  saveEnrolledFaceProfile,
} from '../services/faceRecognitionService';

function captureFaceSnapshot(video) {
  const canvas = document.createElement('canvas');
  const w = video.videoWidth || 320;
  const h = video.videoHeight || 240;
  const maxW = 320;
  const scale = Math.min(1, maxW / w);
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  // Mirror horizontally to match preview
  ctx.translate(canvas.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
}

export default function FaceVerificationWidget({ user, onFaceVerified, onFallbackRequested }) {
  const videoRef = useRef(null);
  const overlayRef = useRef(null);
  const streamRef = useRef(null);
  const loopRef = useRef(null);

  const [modelsReady, setModelsReady] = useState(false);
  const [modelError, setModelError] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [enrolledProfile, setEnrolledProfile] = useState(() => getEnrolledFaceProfile(user.id));
  const [processing, setProcessing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [verifiedInfo, setVerifiedInfo] = useState(null);
  const [faceDetectedLive, setFaceDetectedLive] = useState(false);

  const stopCamera = () => {
    if (loopRef.current) {
      clearTimeout(loopRef.current);
      loopRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    let mounted = true;
    loadFaceModels()
      .then(() => {
        if (mounted) setModelsReady(true);
      })
      .catch((err) => {
        if (mounted) setModelError(`Could not load face check tools: ${err.message}`);
      });

    return () => {
      mounted = false;
      stopCamera();
    };
  }, []);

  const runLiveDetectionLoop = async () => {
    const video = videoRef.current;
    const canvas = overlayRef.current;
    if (!video || !canvas || !streamRef.current || video.readyState < 2) {
      loopRef.current = setTimeout(runLiveDetectionLoop, 250);
      return;
    }

    try {
      const displaySize = { width: video.clientWidth || 360, height: video.clientHeight || 240 };
      faceapi.matchDimensions(canvas, displaySize);
      const det = await faceapi
        .detectSingleFace(
          video,
          new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.45 })
        )
        .withFaceLandmarks(true);

      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (det) {
        setFaceDetectedLive(true);
        const resized = faceapi.resizeResults(det, displaySize);
        const box = resized.detection.box;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.strokeRect(box.x, box.y, box.width, box.height);
        faceapi.draw.drawFaceLandmarks(canvas, resized);
      } else {
        setFaceDetectedLive(false);
      }
    } catch {
      // ignore transient frame errors
    }

    if (streamRef.current) {
      loopRef.current = setTimeout(runLiveDetectionLoop, 260);
    }
  };

  const startCamera = async () => {
    setCameraError('');
    setStatusMsg('');
    setVerifiedInfo(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      if (modelsReady) {
        loopRef.current = setTimeout(runLiveDetectionLoop, 250);
      }
    } catch (err) {
      setCameraError(`Camera is not available (${err.message}).`);
    }
  };

  const handleVerifyOrEnroll = async () => {
    if (!videoRef.current || !modelsReady) return;
    setProcessing(true);
    setStatusMsg('Checking your face...');
    try {
      const detection = await detectSingleFaceDescriptor(videoRef.current);
      if (!detection) {
        setStatusMsg('No face seen. Look straight into the camera with good light and try again.');
        setProcessing(false);
        return;
      }

      const photoDataUrl = captureFaceSnapshot(videoRef.current);

      if (!enrolledProfile) {
        saveEnrolledFaceProfile(user.id, detection.descriptor);
        const saved = getEnrolledFaceProfile(user.id);
        setEnrolledProfile(saved);
        const info = {
          verified: true,
          mode: 'saved_and_checked',
          confidencePct: 100,
          photoDataUrl,
          label: `Face Saved & Checked for ${user.name}`,
        };
        setVerifiedInfo(info);
        setStatusMsg(info.label);
        stopCamera();
        onFaceVerified(info);
      } else {
        const match = compareFaceDescriptors(detection.descriptor, enrolledProfile.descriptor);
        if (match.matched) {
          const info = {
            verified: true,
            mode: 'face_matched',
            confidencePct: match.confidencePct,
            photoDataUrl,
            label: `Face Checked (${match.confidencePct}% match)`,
          };
          setVerifiedInfo(info);
          setStatusMsg(info.label);
          stopCamera();
          onFaceVerified(info);
        } else {
          setStatusMsg(
            `Face did not match ${user.name}'s saved face (${match.confidencePct}% match). Please try again or reset your saved face.`
          );
        }
      }
    } catch (err) {
      setStatusMsg(`Face check error: ${err.message}`);
    } finally {
      setProcessing(false);
    }
  };

  const handleResetFace = () => {
    clearEnrolledFaceProfile(user.id);
    setEnrolledProfile(null);
    setVerifiedInfo(null);
    setStatusMsg('Saved face cleared. Take a new photo to save your face again.');
  };

  return (
    <div className="card-elevated" style={{ display: 'grid', gap: '0.75rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, fontSize: '0.92rem' }}>
          <ScanFace size={18} color="#38bdf8" />
          Face Check (Shown to Volunteer & Admin)
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <span className={`badge ${modelsReady ? 'badge-low' : 'badge-high'}`}>
            {modelsReady ? 'Face Check Ready' : 'Starting Face Check...'}
          </span>
          {enrolledProfile && (
            <button
              type="button"
              className="btn btn-ghost"
              style={{ padding: '0.25rem 0.5rem', fontSize: '0.72rem' }}
              onClick={handleResetFace}
              title="Clear saved face photo for this account"
            >
              <Trash2 size={12} /> Reset Face
            </button>
          )}
        </div>
      </div>

      <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
        {enrolledProfile
          ? `Look at the camera to confirm you are ${user.name}. Your photo will be attached to the complaint for Volunteer & Admin to view.`
          : `First time raising a complaint: take a quick camera photo to confirm it is you (${user.name}). Your photo will be attached for Volunteer & Admin to view.`}
      </p>

      {modelError && (
        <div className="badge badge-critical" style={{ borderRadius: 8, padding: '0.5rem 0.75rem', whiteSpace: 'normal' }}>
          {modelError}
        </div>
      )}

      {/* Camera Preview Box */}
      <div
        style={{
          position: 'relative',
          borderRadius: 12,
          overflow: 'hidden',
          background: '#050811',
          border: verifiedInfo
            ? '1px solid rgba(16, 185, 129, 0.55)'
            : '1px solid var(--border-strong)',
          minHeight: 195,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <video
          ref={videoRef}
          playsInline
          muted
          style={{
            width: '100%',
            maxHeight: 240,
            objectFit: 'cover',
            display: cameraActive ? 'block' : 'none',
            transform: 'scaleX(-1)',
          }}
        />
        <canvas
          ref={overlayRef}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            display: cameraActive ? 'block' : 'none',
            transform: 'scaleX(-1)',
          }}
        />

        {!cameraActive && !verifiedInfo && (
          <div style={{ textAlign: 'center', padding: '1.2rem', display: 'grid', gap: '0.6rem', justifyItems: 'center' }}>
            <ScanFace size={36} color="#38bdf8" />
            <button
              type="button"
              className="btn btn-primary"
              disabled={!modelsReady}
              onClick={startCamera}
            >
              <Camera size={15} />
              {enrolledProfile ? 'Open Camera for Face Check' : 'Open Camera & Take Photo'}
            </button>
          </div>
        )}

        {verifiedInfo && (
          <div style={{ textAlign: 'center', padding: '1rem', display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center' }}>
            {verifiedInfo.photoDataUrl && (
              <img
                src={verifiedInfo.photoDataUrl}
                alt={`Captured face of ${user.name}`}
                style={{
                  width: 84,
                  height: 84,
                  borderRadius: 12,
                  objectFit: 'cover',
                  border: '2px solid #10b981',
                }}
              />
            )}
            <div style={{ display: 'grid', gap: '0.4rem', textAlign: 'left' }}>
              <div style={{ fontWeight: 700, color: '#6ee7b7', fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <CheckCircle2 size={17} color="#10b981" /> {verifiedInfo.label}
              </div>
              <div style={{ fontSize: '0.77rem', color: 'var(--text-secondary)' }}>
                This photo will be visible to Volunteer and Admin alongside your complaint.
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ fontSize: '0.75rem', padding: '0.32rem 0.65rem', justifySelf: 'start' }}
                onClick={startCamera}
              >
                <RefreshCw size={12} /> Take Photo Again
              </button>
            </div>
          </div>
        )}

        {cameraActive && (
          <div
            style={{
              position: 'absolute',
              bottom: 10,
              left: 10,
              right: 10,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <span className={`badge ${faceDetectedLive ? 'badge-low' : 'badge-high'}`}>
              {faceDetectedLive ? 'Face Found' : 'Look Into Camera'}
            </span>
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: '0.42rem 0.85rem', fontSize: '0.8rem' }}
              disabled={processing || !modelsReady}
              onClick={handleVerifyOrEnroll}
            >
              <ScanFace size={14} />
              {processing ? 'Checking...' : enrolledProfile ? 'Check Face & Capture' : 'Take Photo & Save'}
            </button>
          </div>
        )}
      </div>

      {statusMsg && !verifiedInfo && (
        <div className="badge badge-high" style={{ borderRadius: 8, padding: '0.5rem 0.75rem', whiteSpace: 'normal' }}>
          {statusMsg}
        </div>
      )}

      {cameraError && (
        <div style={{ display: 'grid', gap: '0.45rem' }}>
          <div className="badge badge-critical" style={{ borderRadius: 8, padding: '0.5rem 0.75rem', whiteSpace: 'normal' }}>
            <ShieldAlert size={14} /> {cameraError}
          </div>
          {onFallbackRequested && (
            <button
              type="button"
              className="btn btn-secondary"
              style={{ fontSize: '0.78rem', padding: '0.4rem 0.75rem', justifySelf: 'start' }}
              onClick={onFallbackRequested}
            >
              No Camera? Use ID & PIN Instead
            </button>
          )}
        </div>
      )}
    </div>
  );
}
