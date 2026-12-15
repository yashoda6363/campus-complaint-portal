import React, { useState } from 'react';
import { CheckCircle2, Lock, ScanFace, ShieldCheck, X } from 'lucide-react';
import { PriorityBadge, formatDateTime } from './PriorityBadge';
import FaceVerificationWidget from './FaceVerificationWidget';

export default function IdentityConfirmModal({
  user,
  previewSummary,
  linkedMatch,
  linkToRecurring,
  onCancel,
  onConfirmSubmit,
  submitting,
}) {
  const [faceResult, setFaceResult] = useState(null);
  const [usePinFallback, setUsePinFallback] = useState(false);
  const [pinOrId, setPinOrId] = useState('');
  const [confirmedAccurate, setConfirmedAccurate] = useState(true);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!faceResult && !usePinFallback) {
      setError('Please complete the Face Check above before sending your complaint.');
      return;
    }

    let verificationMethod = faceResult?.label || '';
    if (usePinFallback && !faceResult) {
      const cleaned = pinOrId.trim();
      if (!cleaned) {
        setError(`Enter your Campus ID (${user.id}) or PIN (1234).`);
        return;
      }
      const valid =
        cleaned.toUpperCase() === user.id.toUpperCase() ||
        cleaned === (user.verificationPin || '1234');
      if (!valid) {
        setError(`Wrong ID or PIN. Enter ${user.id} or PIN ${user.verificationPin || '1234'}.`);
        return;
      }
      verificationMethod = 'Confirmed with ID / PIN (No camera)';
    }

    if (!confirmedAccurate) {
      setError('Please tick the box to confirm your details are right.');
      return;
    }

    setError('');
    onConfirmSubmit({
      verificationMethod,
      raiserPhoto: faceResult?.photoDataUrl || null,
    });
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-panel" style={{ maxWidth: 660 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
            <ShieldCheck size={22} color="#38bdf8" />
            <div>
              <h2 style={{ fontSize: '1.12rem', fontWeight: 700 }}>Face Check & Final Submit</h2>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Confirm who you are before sending this complaint.
              </p>
            </div>
          </div>
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            <X size={18} />
          </button>
        </div>

        <div className="card-elevated" style={{ display: 'grid', gap: '0.5rem', marginBottom: '0.9rem', fontSize: '0.83rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <strong style={{ fontSize: '0.94rem' }}>{previewSummary.finalTitle}</strong>
            <PriorityBadge priority={previewSummary.finalPriority} />
          </div>
          <div style={{ color: 'var(--text-secondary)' }}>
            Place: <strong style={{ color: 'var(--text-primary)' }}>{previewSummary.locationText}</strong>
          </div>
          <div style={{ color: 'var(--text-secondary)' }}>
            Reply Time: <strong style={{ color: '#7dd3fc' }}>{previewSummary.recommendedResponseTime}</strong> · Fix By:{' '}
            <strong style={{ color: '#fcd34d' }}>{formatDateTime(previewSummary.estimatedResolutionDeadline)}</strong>
          </div>
          {linkToRecurring && linkedMatch && (
            <div style={{ color: '#fcd34d', fontSize: '0.79rem' }}>
              Linked to earlier complaint <strong>{linkedMatch.id}</strong>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '0.9rem' }}>
          <FaceVerificationWidget
            user={user}
            onFaceVerified={(info) => {
              setFaceResult(info);
              setError('');
            }}
            onFallbackRequested={() => {
              setUsePinFallback(true);
              setError('');
            }}
          />

          {usePinFallback && !faceResult && (
            <div className="field-group">
              <label className="field-label">
                <span>
                  <Lock size={13} style={{ display: 'inline', marginRight: 5 }} />
                  Enter Your Campus ID or PIN ({user.name})
                </span>
                <span className="mono" style={{ fontSize: '0.74rem', color: '#7dd3fc' }}>
                  ID: {user.id} / PIN: 1234
                </span>
              </label>
              <input
                type="password"
                className="input"
                placeholder={`Enter ${user.id} or PIN (1234)`}
                value={pinOrId}
                onChange={(e) => setPinOrId(e.target.value)}
              />
            </div>
          )}

          <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', fontSize: '0.82rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={confirmedAccurate}
              onChange={(e) => setConfirmedAccurate(e.target.checked)}
              style={{ marginTop: 3 }}
            />
            <span>
              I checked the complaint preview and details, and I want to send this complaint now.
            </span>
          </label>

          {error && (
            <div className="badge badge-critical" style={{ borderRadius: 8, padding: '0.55rem 0.75rem', whiteSpace: 'normal' }}>
              {error}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.76rem', color: faceResult ? '#6ee7b7' : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <ScanFace size={14} />
              {faceResult ? 'Face Check Passed' : usePinFallback ? 'Using ID / PIN' : 'Waiting for Face Check'}
            </span>

            <div style={{ display: 'flex', gap: '0.65rem' }}>
              <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={submitting}>
                Back to Edit
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                <CheckCircle2 size={16} />
                {submitting ? 'Sending...' : 'Confirm and Submit'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
