import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  Clock,
  CopyCheck,
  Edit3,
  Eye,
  FileWarning,
  Image as ImageIcon,
  Link2,
  MapPin,
  QrCode,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import LocationScannerModal from './LocationScannerModal';
import {
  CAMPUS_BUILDINGS,
  CAMPUS_FLOORS,
  COMPLAINT_CATEGORIES,
  IMPACT_LEVELS,
  SAFETY_RISKS,
  URGENCY_LEVELS,
} from '../data/campusCatalog';
import {
  analyzeComplaintDetails,
  analyzeWithGeminiAI,
  computePriorityAndDeadline,
  getGeminiConfig,
} from '../services/complaintAnalyzer';
import { detectDuplicateComplaints } from '../services/duplicateDetector';
import { createComplaintRecord, getFirebaseStatus } from '../services/firebaseService';
import { PriorityBadge, StatusBadge, formatDateTime } from './PriorityBadge';
import IdentityConfirmModal from './IdentityConfirmModal';

const INITIAL_FORM = {
  title: '',
  category: 'Electrical',
  issueType: 'Electrical switchboard sparks',
  description: '',
  building: 'M Block (Main Block)',
  floor: '2nd Floor',
  room: 'Room 204',
  impactLevel: 'Single Classroom / Office',
  peopleAffected: 40,
  urgency: 'Immediate',
  safetyRisk: 'Critical',
  images: [],
};

const PRESET_SCENARIOS = [
  {
    label: 'Electrical Sparks (M Block)',
    data: {
      title: 'Electrical switchboard sparks near podium',
      category: 'Electrical',
      issueType: 'Electrical switchboard sparks',
      description:
        'Visible sparks and burning smell coming from the main classroom switchboard whenever the lights are switched on.',
      building: 'M Block (Main Block)',
      floor: '2nd Floor',
      room: 'Room 204',
      impactLevel: 'Single Classroom / Office',
      peopleAffected: 48,
      urgency: 'Immediate',
      safetyRisk: 'Critical',
    },
  },
  {
    label: 'Projector Failure (A Block)',
    data: {
      title: 'Projector not working in Lab 105',
      category: 'AV & Classroom Tech',
      issueType: 'Projector not working',
      description: 'Projector powers on with amber blinking light but outputs no display from HDMI podium.',
      building: 'A Block',
      floor: '1st Floor',
      room: 'Lab 105',
      impactLevel: 'Single Classroom / Office',
      peopleAffected: 55,
      urgency: 'High',
      safetyRisk: 'None',
    },
  },
  {
    label: 'Wi-Fi Down (B Block)',
    data: {
      title: 'Wi-Fi not working in Reading Hall',
      category: 'IT & Network',
      issueType: 'Wi-Fi not working',
      description: 'Access point drops connections every 2 minutes across the 1st Floor Reading Hall.',
      building: 'B Block',
      floor: '1st Floor',
      room: 'Reading Hall',
      impactLevel: 'Entire Floor',
      peopleAffected: 110,
      urgency: 'High',
      safetyRisk: 'None',
    },
  },
  {
    label: 'Water Leakage (C Block)',
    data: {
      title: 'Overhead pipe water leakage near electrical panel',
      category: 'Plumbing & Water',
      issueType: 'Water leakage',
      description: 'Water dripping continuously from corridor ceiling pipe right beside the floor power box.',
      building: 'C Block',
      floor: '3rd Floor',
      room: 'Corridor 3B',
      impactLevel: 'Entire Floor',
      peopleAffected: 45,
      urgency: 'High',
      safetyRisk: 'Moderate Risk',
    },
  },
  {
    label: 'Damaged Furniture (M Block)',
    data: {
      title: 'Broken desk frames in Room 302',
      category: 'Furniture & Civil',
      issueType: 'Classroom furniture damaged',
      description: 'Two rows of wooden benches have fractured welds and sharp metal edges.',
      building: 'M Block (Main Block)',
      floor: '3rd Floor',
      room: 'Room 302',
      impactLevel: 'Single Classroom / Office',
      peopleAffected: 12,
      urgency: 'Medium',
      safetyRisk: 'Minor Hazard',
    },
  },
];

export default function SmartComplaintWorkspace({
  user,
  existingComplaints,
  onComplaintSubmitted,
  onOpenSettings,
  prefilledScan,
  onConsumePrefilledScan,
}) {
  const [form, setForm] = useState(INITIAL_FORM);

  // User-editable overrides for AI-generated information (Requirement 6: allow users to review & correct)
  const [priorityOverride, setPriorityOverride] = useState(null);
  const [titleOverride, setTitleOverride] = useState('');
  const [recommendationOverride, setRecommendationOverride] = useState('');
  const [editingAiFields, setEditingAiFields] = useState(false);

  // Gemini Live AI Vision state (only runs if Gemini key configured)
  const [geminiResult, setGeminiResult] = useState(null);
  const [geminiLoading, setGeminiLoading] = useState(false);
  const [geminiError, setGeminiError] = useState('');

  // Duplicate linking state
  const [linkToRecurring, setLinkToRecurring] = useState(true);

  // Apply scanned location & photo sent from the QR Scanner tab
  useEffect(() => {
    if (!prefilledScan) return;
    setForm((prev) => ({
      ...prev,
      building: prefilledScan.location?.building || prev.building,
      floor: prefilledScan.location?.floor || prev.floor,
      room: prefilledScan.location?.room || prev.room,
      images: prefilledScan.photo
        ? [prefilledScan.photo, ...prev.images].slice(0, 3)
        : prev.images,
    }));
    setLocationScannedMsg(
      `QR Scanned: ${prefilledScan.location?.building} · ${prefilledScan.location?.room}`
    );
    if (onConsumePrefilledScan) onConsumePrefilledScan();
  }, [prefilledScan, onConsumePrefilledScan]);

  // Confirmation & Location Scanner modal state
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showLocationScanner, setShowLocationScanner] = useState(false);
  const [locationScannedMsg, setLocationScannedMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const formTopRef = useRef(null);
  const titleInputRef = useRef(null);

  const categoryObj =
    COMPLAINT_CATEGORIES.find((c) => c.id === form.category) || COMPLAINT_CATEGORIES[0];

  // Real-time Smart Analysis (updates automatically on EVERY form change!)
  const analysis = useMemo(() => analyzeComplaintDetails(form), [form]);

  // Real-time Duplicate Complaint Detection against existing records
  const duplicateInfo = useMemo(
    () => detectDuplicateComplaints(form, existingComplaints),
    [form, existingComplaints]
  );

  useEffect(() => {
    // Reset Gemini deep-scan result when core inputs change so stale AI output isn't shown
    setGeminiResult(null);
    setGeminiError('');
  }, [
    form.category,
    form.issueType,
    form.description,
    form.building,
    form.floor,
    form.room,
    form.images.length,
  ]);

  const effectivePriority =
    priorityOverride || geminiResult?.priority || analysis.detectedPriority;

  const effectiveSla = useMemo(
    () => computePriorityAndDeadline(effectivePriority),
    [effectivePriority]
  );

  const effectiveDeadline = useMemo(() => {
    if (!priorityOverride && !geminiResult?.priority) {
      return analysis.estimatedResolutionDeadline;
    }
    return new Date(
      Date.now() + effectiveSla.estimatedResolutionHours * 3600 * 1000
    ).toISOString();
  }, [priorityOverride, geminiResult, analysis.estimatedResolutionDeadline, effectiveSla]);

  const effectiveTitle = titleOverride.trim() || analysis.suggestedTitle;
  const effectiveRecommendation =
    recommendationOverride.trim() ||
    geminiResult?.recommendation ||
    analysis.aiRecommendation;

  const effectiveReasons = useMemo(() => {
    const base = [...analysis.priorityReasons];
    if (geminiResult?.reason) {
      base.unshift(`Gemini AI Assessment: ${geminiResult.reason}`);
    }
    if (priorityOverride) {
      base.unshift(`User corrected priority from ${analysis.detectedPriority} to ${priorityOverride}.`);
    }
    return base;
  }, [analysis, geminiResult, priorityOverride]);

  const handleFieldChange = (field, value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'category') {
        const cat = COMPLAINT_CATEGORIES.find((c) => c.id === value);
        next.issueType = cat?.issues[0] || '';
      }
      return next;
    });
  };

  const handleImageUpload = (e) => {
    const files = Array.from(e.target.files || []).slice(0, 3);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        setForm((prev) => ({
          ...prev,
          images: [
            ...prev.images.slice(0, 2),
            {
              name: file.name,
              size: file.size,
              dataUrl: reader.result,
            },
          ],
        }));
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const removeImage = (idx) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== idx),
    }));
  };

  const handleRunGeminiAnalysis = async () => {
    setGeminiLoading(true);
    setGeminiError('');
    try {
      const res = await analyzeWithGeminiAI(form);
      setGeminiResult(res);
    } catch (err) {
      setGeminiError(err.message);
    } finally {
      setGeminiLoading(false);
    }
  };

  const handleEditComplaint = () => {
    formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => titleInputRef.current?.focus(), 250);
  };

  const handleOpenConfirm = () => {
    if (!form.description.trim()) {
      alert('Please enter a complaint description before confirming submission.');
      return;
    }
    setShowConfirmModal(true);
  };

  const handleConfirmAndSubmit = async ({ verificationMethod, raiserPhoto } = {}) => {
    setSubmitting(true);
    try {
      const nowIso = new Date().toISOString();
      const uniqueNum = Math.floor(1000 + Math.random() * 9000);
      const complaintId = `CMP-${new Date().getFullYear()}-${uniqueNum}`;

      const linkedMatch = duplicateInfo.hasSimilar ? duplicateInfo.primaryMatch : null;
      const recurringGroupId =
        linkToRecurring && linkedMatch
          ? linkedMatch.recurringGroupId || `REC-${linkedMatch.id}`
          : `REC-${complaintId}`;

      const newComplaint = {
        id: complaintId,
        title: effectiveTitle,
        category: form.category,
        issueType: form.issueType,
        description: form.description.trim(),
        location: {
          building: form.building,
          floor: form.floor,
          room: form.room.trim() || 'General Area',
        },
        impactLevel: form.impactLevel,
        peopleAffected: Number(form.peopleAffected) || 1,
        urgency: form.urgency,
        safetyRisk: form.safetyRisk,
        images: form.images,
        imageAnalysisSummary: geminiResult?.imageObservation || analysis.imageAnalysis.message,
        detectedPriority: analysis.detectedPriority,
        finalPriority: effectivePriority,
        priorityOverridden: Boolean(priorityOverride && priorityOverride !== analysis.detectedPriority),
        priorityReasons: effectiveReasons,
        recommendedResponseTime: effectiveSla.recommendedResponseTime,
        estimatedResolutionHours: effectiveSla.estimatedResolutionHours,
        resolutionDeadline: effectiveDeadline,
        aiRecommendation: effectiveRecommendation,
        recommendationSource: geminiResult
          ? 'Gemini AI + Rule-Based Engine'
          : priorityOverride || recommendationOverride
          ? 'Rule-Based Engine (User Reviewed/Edited)'
          : 'Rule-Based Engine',
        status: 'Open',
        assignedVolunteer:
          linkToRecurring && linkedMatch?.assignedVolunteer
            ? linkedMatch.assignedVolunteer
            : null,
        resolutionDetails: '',
        recurringGroupId,
        linkedParentId: linkToRecurring && linkedMatch ? linkedMatch.id : null,
        submittedBy: {
          id: user.id,
          name: user.name,
          role: user.role,
          identityVerificationMethod: verificationMethod || 'Verified',
        },
        identityVerificationMethod: verificationMethod || 'Verified',
        raiserPhoto: raiserPhoto || null,
        createdAt: nowIso,
        updatedAt: nowIso,
        deadlineMonitoring: {
          workflowStatus: 'Active Monitoring',
          escalatedToAdmin: effectivePriority === 'CRITICAL',
          slaHours: effectiveSla.estimatedResolutionHours,
        },
        timeline: [
          {
            time: nowIso,
            event: `Complaint submitted (${effectivePriority} priority)${
              linkToRecurring && linkedMatch ? ` · Linked to recurring issue ${linkedMatch.id}` : ''
            } · Identity: ${verificationMethod || 'Verified'}`,
            actor: `${user.name} (${user.role})`,
          },
          {
            time: nowIso,
            event: `Resolution deadline assigned (${effectiveSla.estimatedResolutionHours}h SLA) & monitoring started`,
            actor: 'Workflow Engine',
          },
          {
            time: nowIso,
            event: 'Faculty Coordinator & Campus Administrator notified',
            actor: 'Notification Service',
          },
        ],
      };

      const notifications = [
        {
          id: `NOTIF-${Date.now()}`,
          complaintId,
          targetRoles: ['faculty', 'admin'],
          title: `${effectivePriority} Complaint: ${effectiveTitle}`,
          message: `${form.building} · ${form.floor} · ${form.room || 'General'}. Response target: ${
            effectiveSla.recommendedResponseTime
          }. Deadline: ${formatDateTime(effectiveDeadline)}.`,
          priority: effectivePriority,
          readBy: [],
          createdAt: nowIso,
        },
      ];

      const result = await createComplaintRecord(newComplaint, notifications);
      setShowConfirmModal(false);
      setForm(INITIAL_FORM);
      setPriorityOverride(null);
      setTitleOverride('');
      setRecommendationOverride('');
      onComplaintSubmitted(result.record, notifications, result);
    } finally {
      setSubmitting(false);
    }
  };

  const fbStatus = getFirebaseStatus();
  const geminiCfg = getGeminiConfig();

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }} ref={formTopRef}>
      {/* Quick Test Scenario Loader Bar */}
      <div className="card" style={{ padding: '0.9rem 1.1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#7dd3fc', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Sparkles size={14} /> Quick Scenarios:
          </span>
          {PRESET_SCENARIOS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              className="btn btn-secondary"
              style={{ padding: '0.34rem 0.65rem', fontSize: '0.76rem' }}
              onClick={() => {
                setForm((prev) => ({ ...prev, ...preset.data }));
                setPriorityOverride(null);
                setTitleOverride('');
                setRecommendationOverride('');
              }}
            >
              {preset.label}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span className={`badge ${fbStatus.connected ? 'badge-low' : 'badge-neutral'}`}>
            {fbStatus.connected ? 'Firebase Live' : 'Local Demo Store'}
          </span>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ padding: '0.35rem 0.6rem', fontSize: '0.76rem' }}
            onClick={onOpenSettings}
          >
            Configure
          </button>
        </div>
      </div>

      {/* Main Split Workspace: Form (Left) + Live Smart Complaint Preview (Right) */}
      <div className="split-workspace">
        {/* LEFT: COMPLAINT FORM */}
        <div className="card" style={{ display: 'grid', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '0.8rem' }}>
            <div>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>1. Write Your Complaint</h2>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                The preview on the right updates as you type. Nothing is sent until you confirm.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ fontSize: '0.78rem', padding: '0.4rem 0.65rem' }}
              onClick={() => {
                setForm(INITIAL_FORM);
                setPriorityOverride(null);
                setTitleOverride('');
                setRecommendationOverride('');
              }}
            >
              <RotateCcw size={13} /> Clear
            </button>
          </div>

          <div className="two-col">
            <div className="field-group">
              <label className="field-label">Complaint Category</label>
              <select
                className="select"
                value={form.category}
                onChange={(e) => handleFieldChange('category', e.target.value)}
              >
                {COMPLAINT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label className="field-label">Issue Type</label>
              <select
                className="select"
                value={form.issueType}
                onChange={(e) => handleFieldChange('issueType', e.target.value)}
              >
                {categoryObj.issues.map((issue) => (
                  <option key={issue} value={issue}>
                    {issue}
                  </option>
                ))}
                <option value="Other">Other (specify in description)</option>
              </select>
            </div>
          </div>

          <div className="field-group">
            <label className="field-label">
              <span>Complaint Title</span>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                Auto-suggested if left blank
              </span>
            </label>
            <input
              ref={titleInputRef}
              className="input"
              placeholder="e.g., Electrical switchboard sparks near projector podium"
              value={form.title}
              onChange={(e) => handleFieldChange('title', e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label">
              <span>Complaint Description *</span>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                {form.description.length} chars
              </span>
            </label>
            <textarea
              className="textarea"
              placeholder="Describe what happened, exact equipment affected, visible hazards, and duration..."
              value={form.description}
              onChange={(e) => handleFieldChange('description', e.target.value)}
            />
          </div>

          {/* Location Row + QR Location Scanner */}
          <div style={{ display: 'grid', gap: '0.55rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span className="field-label" style={{ margin: 0 }}>
                <MapPin size={13} color="#38bdf8" /> Campus Location
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                {locationScannedMsg && (
                  <span className="badge badge-low">{locationScannedMsg}</span>
                )}
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '0.35rem 0.7rem', fontSize: '0.77rem' }}
                  onClick={() => setShowLocationScanner(true)}
                >
                  <QrCode size={14} color="#38bdf8" /> Scan Location QR
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.9fr 0.9fr', gap: '0.75rem' }}>
              <div className="field-group">
                <label className="field-label">Campus Building</label>
                <select
                  className="select"
                  value={form.building}
                  onChange={(e) => {
                    setLocationScannedMsg('');
                    handleFieldChange('building', e.target.value);
                  }}
                >
                  {CAMPUS_BUILDINGS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field-group">
                <label className="field-label">Floor</label>
                <select
                  className="select"
                  value={form.floor}
                  onChange={(e) => {
                    setLocationScannedMsg('');
                    handleFieldChange('floor', e.target.value);
                  }}
                >
                  {CAMPUS_FLOORS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field-group">
                <label className="field-label">Room / Area</label>
                <input
                  className="input"
                  placeholder="e.g., Room 204"
                  value={form.room}
                  onChange={(e) => {
                    setLocationScannedMsg('');
                    handleFieldChange('room', e.target.value);
                  }}
                />
              </div>
            </div>
          </div>

          {/* Impact, People Affected, Urgency, Safety Risk */}
          <div className="two-col">
            <div className="field-group">
              <label className="field-label">Impact Level</label>
              <select
                className="select"
                value={form.impactLevel}
                onChange={(e) => handleFieldChange('impactLevel', e.target.value)}
              >
                {IMPACT_LEVELS.map((lvl) => (
                  <option key={lvl.id} value={lvl.id}>
                    {lvl.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label className="field-label">Number of People Affected</label>
              <input
                type="number"
                min={1}
                max={5000}
                className="input"
                value={form.peopleAffected}
                onChange={(e) => handleFieldChange('peopleAffected', e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label">Urgency</label>
              <select
                className="select"
                value={form.urgency}
                onChange={(e) => handleFieldChange('urgency', e.target.value)}
              >
                {URGENCY_LEVELS.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label className="field-label">Safety Risk</label>
              <select
                className="select"
                value={form.safetyRisk}
                onChange={(e) => handleFieldChange('safetyRisk', e.target.value)}
              >
                {SAFETY_RISKS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Image Upload */}
          <div className="field-group">
            <label className="field-label">
              <span>
                <ImageIcon size={13} style={{ display: 'inline', marginRight: 5 }} />
                Upload Evidence Images (Optional, up to 3)
              </span>
              <span className={`badge ${geminiCfg.configured ? 'badge-low' : 'badge-neutral'}`}>
                {geminiCfg.configured ? 'Vision AI Ready' : 'Vision AI Inactive'}
              </span>
            </label>

            <label
              style={{
                border: '1px dashed var(--border-strong)',
                borderRadius: 12,
                padding: '0.9rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                background: 'var(--bg-input)',
                cursor: 'pointer',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
                <Upload size={16} color="#38bdf8" />
                Attach photos of damage, sparks, leakage, or broken equipment
              </span>
              <span className="btn btn-secondary" style={{ padding: '0.35rem 0.7rem', fontSize: '0.78rem' }}>
                Browse Files
              </span>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleImageUpload}
                style={{ display: 'none' }}
              />
            </label>

            {form.images.length > 0 && (
              <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', marginTop: '0.35rem' }}>
                {form.images.map((img, idx) => (
                  <div
                    key={`${img.name}-${idx}`}
                    style={{
                      position: 'relative',
                      width: 96,
                      borderRadius: 10,
                      overflow: 'hidden',
                      border: '1px solid var(--border-strong)',
                      background: '#050811',
                    }}
                  >
                    <img
                      src={img.dataUrl}
                      alt={img.name}
                      style={{ width: '100%', height: 68, objectFit: 'cover', display: 'block' }}
                    />
                    <button
                      type="button"
                      onClick={() => removeImage(idx)}
                      title="Remove image"
                      style={{
                        position: 'absolute',
                        top: 4,
                        right: 4,
                        background: 'rgba(2,6,15,0.85)',
                        border: 'none',
                        color: '#fda4af',
                        borderRadius: 6,
                        padding: 3,
                        cursor: 'pointer',
                      }}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: LIVE SMART COMPLAINT PREVIEW */}
        <div className="card" style={{ display: 'grid', gap: '1rem', borderColor: 'rgba(56, 189, 248, 0.3)' }}>
          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '0.85rem' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Eye size={17} color="#38bdf8" />
                <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>2. Live Complaint Preview</h2>
              </div>
              <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                Checked by: <span style={{ color: '#cbd5e1' }}>{analysis.engineMode}</span>
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <PriorityBadge priority={effectivePriority} />
              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '0.36rem 0.65rem', fontSize: '0.75rem' }}
                onClick={() => setEditingAiFields((v) => !v)}
              >
                <Edit3 size={13} /> {editingAiFields ? 'Save Changes' : 'Edit AI Details'}
              </button>
            </div>
          </div>

          {/* Preview Summary Card */}
          <div className="card-elevated" style={{ display: 'grid', gap: '0.7rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
              <div>
                <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: '#7dd3fc', fontWeight: 700 }}>
                  {form.category} · {form.issueType}
                </div>
                <h3 style={{ fontSize: '1.04rem', fontWeight: 700, marginTop: '0.2rem' }}>
                  {effectiveTitle}
                </h3>
              </div>
              {priorityOverride && (
                <span className="badge badge-purple">User Corrected</span>
              )}
            </div>

            <p style={{ fontSize: '0.85rem', color: form.description ? '#cbd5e1' : 'var(--text-muted)', lineHeight: 1.55 }}>
              {form.description.trim() || 'Enter a description on the left to complete your complaint preview...'}
            </p>

            {/* Key Metrics Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.6rem', paddingTop: '0.4rem', borderTop: '1px solid var(--border-subtle)', fontSize: '0.8rem' }}>
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.72rem' }}>Campus Location</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600 }}>
                  <MapPin size={13} color="#38bdf8" /> {form.building} · {form.floor} · {form.room || 'General'}
                </span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.72rem' }}>People Affected</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600 }}>
                  <Users size={13} color="#a855f7" /> {form.impactLevel} ({form.peopleAffected || 0} people)
                </span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.72rem' }}>Safety Risk</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600, color: form.safetyRisk === 'Critical' ? '#fda4af' : '#f1f5f9' }}>
                  <ShieldAlert size={13} color={form.safetyRisk === 'Critical' ? '#f43f5e' : '#f59e0b'} /> {form.safetyRisk}
                </span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.72rem' }}>Suggested Reply Time</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontWeight: 700, color: '#7dd3fc' }}>
                  <Clock size={13} /> {effectiveSla.recommendedResponseTime}
                </span>
              </div>
            </div>

            <div style={{ background: 'rgba(7, 11, 20, 0.55)', padding: '0.6rem 0.75rem', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.8rem' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Expected Fix Time:</span>
              <strong className="mono" style={{ color: '#fcd34d' }}>
                {formatDateTime(effectiveDeadline)} ({effectiveSla.estimatedResolutionHours}h time limit)
              </strong>
            </div>

            {/* Reason for Priority Classification */}
            <div style={{ fontSize: '0.8rem' }}>
              <div style={{ fontWeight: 700, color: '#cbd5e1', marginBottom: '0.35rem' }}>
                Why this priority was chosen ({effectivePriority}):
              </div>
              <ul style={{ paddingLeft: '1.15rem', display: 'grid', gap: '0.25rem', color: 'var(--text-secondary)' }}>
                {effectiveReasons.map((reason, idx) => (
                  <li key={idx}>{reason}</li>
                ))}
              </ul>
            </div>

            {/* Editable AI fields drawer when user clicks Review / Correct AI */}
            {editingAiFields && (
              <div style={{ borderTop: '1px dashed var(--border-strong)', paddingTop: '0.75rem', display: 'grid', gap: '0.65rem' }}>
                <div className="field-group">
                  <label className="field-label">Correct Complaint Title</label>
                  <input
                    className="input"
                    value={titleOverride}
                    onChange={(e) => setTitleOverride(e.target.value)}
                    placeholder={analysis.suggestedTitle}
                  />
                </div>
                <div className="field-group">
                  <label className="field-label">Override Detected Priority (AI detected: {analysis.detectedPriority})</label>
                  <select
                    className="select"
                    value={priorityOverride || ''}
                    onChange={(e) => setPriorityOverride(e.target.value || null)}
                  >
                    <option value="">Use AI Detected ({analysis.detectedPriority})</option>
                    <option value="CRITICAL">CRITICAL (15m response / 2h SLA)</option>
                    <option value="HIGH">HIGH (1h response / 6h SLA)</option>
                    <option value="MEDIUM">MEDIUM (4h response / 24h SLA)</option>
                    <option value="LOW">LOW (24h response / 72h SLA)</option>
                  </select>
                </div>
                <div className="field-group">
                  <label className="field-label">Edit / Refine Recommendation Note</label>
                  <textarea
                    className="textarea"
                    style={{ minHeight: 68 }}
                    value={recommendationOverride}
                    onChange={(e) => setRecommendationOverride(e.target.value)}
                    placeholder={analysis.aiRecommendation}
                  />
                </div>
              </div>
            )}
          </div>

          {/* 3. AI Recommendation & Image Analysis */}
          <div className="ai-box" style={{ display: 'grid', gap: '0.6rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, fontSize: '0.88rem', color: '#e0e7ff' }}>
                <Bot size={16} color="#818cf8" /> 3. Helpful Suggestion
              </span>
              {geminiCfg.configured ? (
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '0.32rem 0.65rem', fontSize: '0.75rem' }}
                  onClick={handleRunGeminiAnalysis}
                  disabled={geminiLoading}
                >
                  <Sparkles size={13} color="#a855f7" />
                  {geminiLoading ? 'Analyzing with Gemini...' : 'Run Gemini AI & Vision Scan'}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ padding: '0.28rem 0.55rem', fontSize: '0.73rem', color: '#a5b4fc' }}
                  onClick={onOpenSettings}
                >
                  Connect Gemini Key for Vision AI
                </button>
              )}
            </div>

            <p style={{ fontSize: '0.88rem', lineHeight: 1.55, color: '#f8fafc', fontWeight: 500 }}>
              “{effectiveRecommendation}”
            </p>

            {geminiResult?.imageObservation && (
              <div style={{ background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.35)', borderRadius: 8, padding: '0.5rem 0.7rem', fontSize: '0.79rem', color: '#a7f3d0' }}>
                <strong>Gemini Vision Observation:</strong> {geminiResult.imageObservation}
              </div>
            )}

            {geminiError && (
              <div className="badge badge-critical" style={{ borderRadius: 8, padding: '0.45rem 0.65rem', whiteSpace: 'normal' }}>
                {geminiError}
              </div>
            )}

            {/* Honest Image Analysis Status */}
            <div style={{ fontSize: '0.76rem', color: '#cbd5e1', background: 'rgba(7, 11, 20, 0.45)', padding: '0.5rem 0.7rem', borderRadius: 8 }}>
              <strong>Image Analysis Status:</strong> {analysis.imageAnalysis.message}
            </div>

            <div style={{ fontSize: '0.74rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <AlertTriangle size={13} color="#f59e0b" />
              <span>{analysis.safetyDisclaimer}</span>
            </div>
          </div>

          {/* 4. Duplicate Complaint Warning */}
          {duplicateInfo.hasSimilar ? (
            <div className="duplicate-banner" style={{ display: 'grid', gap: '0.65rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 800, fontSize: '0.9rem', color: '#fcd34d' }}>
                  <FileWarning size={17} /> SIMILAR COMPLAINT FOUND ({duplicateInfo.primaryScope})
                </span>
                <span className="badge badge-high">
                  {duplicateInfo.similarCount} similar {duplicateInfo.similarCount === 1 ? 'record' : 'records'}
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.5rem', fontSize: '0.79rem', background: 'rgba(7, 11, 20, 0.52)', padding: '0.7rem', borderRadius: 10 }}>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Previous Complaint ID:</span>
                  <div className="mono" style={{ fontWeight: 700, color: '#f8fafc' }}>
                    {duplicateInfo.primaryMatch.id}
                  </div>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Previous Complaint Date:</span>
                  <div style={{ fontWeight: 600 }}>{formatDateTime(duplicateInfo.primaryMatch.createdAt)}</div>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Previous Complaint Status:</span>
                  <div style={{ marginTop: 2 }}>
                    <StatusBadge status={duplicateInfo.primaryMatch.status} />
                  </div>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Previously Assigned Volunteer:</span>
                  <div style={{ fontWeight: 600 }}>
                    {duplicateInfo.primaryMatch.assignedVolunteer?.name || 'Unassigned'}
                  </div>
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Previous Resolution Details:</span>
                  <div style={{ color: '#e2e8f0', marginTop: 2 }}>
                    {duplicateInfo.primaryMatch.resolutionDetails || 'Pending inspection / no resolution notes yet.'}
                  </div>
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.55rem', fontSize: '0.81rem', cursor: 'pointer', color: '#fef3c7' }}>
                <input
                  type="checkbox"
                  checked={linkToRecurring}
                  onChange={(e) => setLinkToRecurring(e.target.checked)}
                  style={{ marginTop: 3 }}
                />
                <span>
                  <Link2 size={13} style={{ display: 'inline', marginRight: 4 }} />
                  Issue is still present — continue submitting and link to recurring issue{' '}
                  <strong className="mono">{duplicateInfo.primaryMatch.recurringGroupId || duplicateInfo.primaryMatch.id}</strong>
                </span>
              </label>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', padding: '0.7rem 0.9rem', borderRadius: 12, background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.25)', fontSize: '0.81rem', color: '#a7f3d0' }}>
              <CopyCheck size={16} />
              <span>
                Duplicate Check ({fbStatus.connected ? 'Firestore' : 'Local Records'}): No conflicting complaints found for{' '}
                <strong>{form.building} · {form.floor} · {form.room || 'General'}</strong>.
              </span>
            </div>
          )}

          {/* 5. Final Submission Confirmation Buttons */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', paddingTop: '0.6rem', borderTop: '1px solid var(--border-subtle)', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary" onClick={handleEditComplaint}>
              <Edit3 size={15} /> Edit Complaint
            </button>

            <button type="button" className="btn btn-primary" onClick={handleOpenConfirm}>
              <Send size={15} /> Confirm and Submit
            </button>
          </div>
        </div>
      </div>

      {showLocationScanner && (
        <LocationScannerModal
          onClose={() => setShowLocationScanner(false)}
          onLocationScanned={(loc, photoObj) => {
            setForm((prev) => ({
              ...prev,
              building: loc.building,
              floor: loc.floor,
              room: loc.room,
              images: photoObj ? [photoObj, ...prev.images].slice(0, 3) : prev.images,
            }));
            setLocationScannedMsg(
              photoObj ? `QR + Photo Added: ${loc.room}` : `QR Scanned: ${loc.room}`
            );
          }}
        />
      )}

      {showConfirmModal && (
        <IdentityConfirmModal
          user={user}
          previewSummary={{
            finalTitle: effectiveTitle,
            finalPriority: effectivePriority,
            locationText: `${form.building} · ${form.floor} · ${form.room || 'General'}`,
            recommendedResponseTime: effectiveSla.recommendedResponseTime,
            estimatedResolutionDeadline: effectiveDeadline,
          }}
          linkedMatch={duplicateInfo.primaryMatch}
          linkToRecurring={linkToRecurring}
          onCancel={() => setShowConfirmModal(false)}
          onConfirmSubmit={handleConfirmAndSubmit}
          submitting={submitting}
        />
      )}
    </div>
  );
}
