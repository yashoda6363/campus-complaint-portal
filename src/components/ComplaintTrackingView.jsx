import React, { useState } from 'react';
import {
  ArrowLeft,
  BellRing,
  Bot,
  CheckCircle2,
  Clock,
  Link2,
  MapPin,
  ShieldAlert,
  Users,
  Wrench,
} from 'lucide-react';
import { VOLUNTEERS_ROSTER } from '../data/campusCatalog';
import { PriorityBadge, RaiserAvatar, SlaTimerBadge, StatusBadge, formatDateTime } from './PriorityBadge';

export default function ComplaintTrackingView({
  complaint,
  allComplaints,
  user,
  saveStatusBanner,
  onBack,
  onUpdateComplaint,
  onSelectComplaint,
}) {
  const [resolutionNote, setResolutionNote] = useState(complaint?.resolutionDetails || '');
  const [selectedVolunteerId, setSelectedVolunteerId] = useState(
    complaint?.assignedVolunteer?.id || ''
  );

  if (!complaint) {
    return (
      <div className="card">
        <p style={{ color: 'var(--text-secondary)' }}>Pick a complaint to see its details.</p>
      </div>
    );
  }

  const relatedRecurring = allComplaints.filter(
    (c) =>
      c.id !== complaint.id &&
      complaint.recurringGroupId &&
      c.recurringGroupId === complaint.recurringGroupId
  );

  const canManage = user.role === 'admin' || user.role === 'volunteer' || user.role === 'faculty';

  const handleAssignVolunteer = async () => {
    const vol = VOLUNTEERS_ROSTER.find((v) => v.id === selectedVolunteerId);
    if (!vol) return;
    const nowIso = new Date().toISOString();
    await onUpdateComplaint(complaint.id, {
      assignedVolunteer: { id: vol.id, name: vol.name },
      status: complaint.status === 'Open' ? 'Assigned' : complaint.status,
      updatedAt: nowIso,
      timeline: [
        ...(complaint.timeline || []),
        {
          time: nowIso,
          event: `Assigned to volunteer ${vol.name} (${vol.specialty})`,
          actor: `${user.name} (${user.role})`,
        },
      ],
    });
  };

  const handleStatusChange = async (newStatus) => {
    const nowIso = new Date().toISOString();
    const isResolved = newStatus === 'Resolved';
    await onUpdateComplaint(complaint.id, {
      status: newStatus,
      resolutionDetails: resolutionNote.trim() || complaint.resolutionDetails,
      updatedAt: nowIso,
      deadlineMonitoring: {
        ...(complaint.deadlineMonitoring || {}),
        workflowStatus: isResolved ? 'Completed on time' : 'Checking time limit',
      },
      timeline: [
        ...(complaint.timeline || []),
        {
          time: nowIso,
          event: `Status changed to ${newStatus}${
            resolutionNote.trim() ? `: ${resolutionNote.trim()}` : ''
          }`,
          actor: `${user.name} (${user.role})`,
        },
      ],
    });
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft size={15} /> Back
        </button>
        {saveStatusBanner && (
          <span className="badge badge-low" style={{ padding: '0.4rem 0.85rem' }}>
            <CheckCircle2 size={14} /> {saveStatusBanner}
          </span>
        )}
      </div>

      {/* Main Tracking Header Card + Raiser Photo beside Complaint Statement */}
      <div className="card" style={{ display: 'grid', gap: '1rem', borderColor: 'rgba(56, 189, 248, 0.32)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.85rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span className="mono badge badge-neutral" style={{ fontSize: '0.82rem' }}>
                {complaint.id}
              </span>
              <PriorityBadge priority={complaint.finalPriority || complaint.detectedPriority} />
              <StatusBadge status={complaint.status} />
              <SlaTimerBadge deadlineIso={complaint.resolutionDeadline} status={complaint.status} />
            </div>
            <h2 style={{ fontSize: '1.35rem', fontWeight: 800, marginTop: '0.65rem' }}>
              {complaint.title}
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: '0.3rem' }}>
              {complaint.category} · {complaint.issueType} · Sent on {formatDateTime(complaint.createdAt)}
            </p>
          </div>
        </div>

        {/* Complaint Statement + Raiser Picture (visible for Volunteer, Admin, Faculty, Student) */}
        <div
          style={{
            display: 'flex',
            gap: '1rem',
            alignItems: 'flex-start',
            background: 'var(--bg-input)',
            padding: '1rem',
            borderRadius: 14,
            border: '1px solid var(--border-subtle)',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'grid', gap: '0.35rem', justifyItems: 'center', minWidth: 94 }}>
            <RaiserAvatar complaint={complaint} size={86} />
            <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#f1f5f9', textAlign: 'center' }}>
              {complaint.submittedBy?.name}
            </span>
            <span className="badge badge-neutral" style={{ fontSize: '0.67rem', textTransform: 'capitalize' }}>
              {complaint.submittedBy?.role}
            </span>
          </div>

          <div style={{ flex: 1, minWidth: 220, display: 'grid', gap: '0.45rem' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#7dd3fc', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Complaint Statement
            </div>
            <p style={{ fontSize: '0.95rem', lineHeight: 1.6, color: '#f1f5f9' }}>
              {complaint.description}
            </p>
            <div style={{ fontSize: '0.77rem', color: complaint.raiserPhoto ? '#6ee7b7' : 'var(--text-muted)' }}>
              {complaint.raiserPhoto
                ? `Photo taken during face check · ${complaint.identityVerificationMethod || 'Face Checked'}`
                : complaint.identityVerificationMethod || 'No webcam photo saved for this older record'}
            </div>
          </div>
        </div>

        {/* Simple Details Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.85rem' }}>
          <div className="card-elevated">
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Place</div>
            <div style={{ fontWeight: 700, marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.86rem' }}>
              <MapPin size={14} color="#38bdf8" />
              {complaint.location?.building} · {complaint.location?.floor} · {complaint.location?.room}
            </div>
          </div>

          <div className="card-elevated">
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>People & Safety</div>
            <div style={{ fontWeight: 700, marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.86rem' }}>
              <Users size={14} color="#a855f7" />
              {complaint.impactLevel} ({complaint.peopleAffected} people) · {complaint.safetyRisk}
            </div>
          </div>

          <div className="card-elevated">
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Fix By Time</div>
            <div style={{ fontWeight: 700, marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.86rem', color: '#fcd34d' }}>
              <Clock size={14} />
              {formatDateTime(complaint.resolutionDeadline)}
            </div>
            <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 3 }}>
              Status: {complaint.deadlineMonitoring?.workflowStatus || 'Checking time limit'}
            </div>
          </div>

          <div className="card-elevated">
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Assigned Helper & Alerts</div>
            <div style={{ fontWeight: 700, marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.86rem' }}>
              <Wrench size={14} color="#10b981" />
              {complaint.assignedVolunteer?.name || 'Not assigned yet'}
            </div>
            <div style={{ fontSize: '0.74rem', color: '#7dd3fc', marginTop: 3, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <BellRing size={12} /> Faculty & Admin Notified
            </div>
          </div>
        </div>
      </div>

      {/* Why this priority + Helpful Suggestion */}
      <div className="two-col">
        <div className="card" style={{ display: 'grid', gap: '0.75rem' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <ShieldAlert size={16} color="#f59e0b" /> Why This Priority & Advice
          </h3>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            <div>
              Suggested Priority: <strong>{complaint.detectedPriority}</strong> · Final Priority:{' '}
              <strong>{complaint.finalPriority}</strong>
              {complaint.priorityOverridden && <span className="badge badge-purple" style={{ marginLeft: 8 }}>Changed by User</span>}
            </div>
            <ul style={{ paddingLeft: '1.1rem', marginTop: '0.45rem', display: 'grid', gap: '0.25rem' }}>
              {(complaint.priorityReasons || []).map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>

          <div className="ai-box" style={{ fontSize: '0.85rem' }}>
            <div style={{ fontWeight: 700, color: '#c7d2fe', display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.3rem' }}>
              <Bot size={15} /> Helpful Suggestion
            </div>
            <p style={{ color: '#f8fafc', lineHeight: 1.5 }}>{complaint.aiRecommendation}</p>
            <p style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: '0.4rem' }}>
              These suggestions do not replace a trained safety check.
            </p>
          </div>

          {complaint.images?.length > 0 && (
            <div>
              <div style={{ fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                Problem Photos ({complaint.images.length})
              </div>
              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                {complaint.images.map((img, i) => (
                  <img
                    key={i}
                    src={img.url || img.dataUrl}
                    alt={img.name}
                    style={{ width: 108, height: 76, objectFit: 'cover', borderRadius: 10, border: '1px solid var(--border-strong)' }}
                  />
                ))}
              </div>
              {complaint.imageAnalysisSummary && (
                <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.35rem' }}>
                  {complaint.imageAnalysisSummary}
                </p>
              )}
            </div>
          )}
        </div>

        {/* History & Linked Repeated Complaints */}
        <div className="card" style={{ display: 'grid', gap: '0.85rem' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>Updates & Steps Taken</h3>
          <div style={{ display: 'grid', gap: '0.65rem' }}>
            {(complaint.timeline || []).map((item, idx) => (
              <div
                key={idx}
                style={{
                  borderLeft: '2px solid #38bdf8',
                  paddingLeft: '0.8rem',
                  display: 'grid',
                  gap: '0.15rem',
                }}
              >
                <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#f1f5f9' }}>{item.event}</div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                  {formatDateTime(item.time)} · {item.actor}
                </div>
              </div>
            ))}
          </div>

          {relatedRecurring.length > 0 && (
            <div className="duplicate-banner" style={{ marginTop: '0.3rem' }}>
              <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#fcd34d', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Link2 size={14} /> Related Earlier Complaints ({complaint.recurringGroupId})
              </div>
              <div style={{ display: 'grid', gap: '0.45rem', marginTop: '0.5rem' }}>
                {relatedRecurring.map((rel) => (
                  <button
                    key={rel.id}
                    type="button"
                    className="btn btn-secondary"
                    style={{ justifyContent: 'space-between', padding: '0.45rem 0.7rem', fontSize: '0.78rem' }}
                    onClick={() => onSelectComplaint(rel)}
                  >
                    <span className="mono">{rel.id}</span>
                    <span>{rel.status}</span>
                    <span>{formatDateTime(rel.createdAt)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Staff Controls */}
      {canManage && (
        <div className="card" style={{ display: 'grid', gap: '0.9rem' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>
            Update Fix Status ({user.role.toUpperCase()})
          </h3>
          <div className="two-col">
            {(user.role === 'admin' || user.role === 'faculty') && (
              <div className="field-group">
                <label className="field-label">Assign Volunteer</label>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <select
                    className="select"
                    value={selectedVolunteerId}
                    onChange={(e) => setSelectedVolunteerId(e.target.value)}
                  >
                    <option value="">Choose volunteer...</option>
                    {VOLUNTEERS_ROSTER.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} — {v.specialty}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="btn btn-secondary" onClick={handleAssignVolunteer}>
                    Assign
                  </button>
                </div>
              </div>
            )}

            <div className="field-group">
              <label className="field-label">Fix Notes</label>
              <input
                className="input"
                placeholder="Write what you checked or fixed..."
                value={resolutionNote}
                onChange={(e) => setResolutionNote(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary" onClick={() => handleStatusChange('In Progress')}>
              Mark In Progress
            </button>
            <button type="button" className="btn btn-emerald" onClick={() => handleStatusChange('Resolved')}>
              <CheckCircle2 size={15} /> Mark Fixed (Done)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
