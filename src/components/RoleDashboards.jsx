import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  Bell,
  CheckCircle2,
  Clock,
  Eye,
  Filter,
  Layers,
  Link2,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { VOLUNTEERS_ROSTER } from '../data/campusCatalog';
import { PriorityBadge, RaiserAvatar, SlaTimerBadge, StatusBadge, formatDateTime } from './PriorityBadge';

export function ComplaintsTable({
  complaints,
  title,
  subtitle,
  onSelectComplaint,
  showAssignAction = false,
  onQuickAssign,
}) {
  const [filterPriority, setFilterPriority] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');

  const filtered = useMemo(() => {
    return complaints.filter((c) => {
      const pMatch =
        filterPriority === 'ALL' || (c.finalPriority || c.detectedPriority) === filterPriority;
      const sMatch = filterStatus === 'ALL' || c.status === filterStatus;
      return pMatch && sMatch;
    });
  }, [complaints, filterPriority, filterStatus]);

  return (
    <div className="card" style={{ display: 'grid', gap: '1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h3 style={{ fontSize: '1.08rem', fontWeight: 700 }}>{title}</h3>
          {subtitle && (
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
              {subtitle}
            </p>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Filter size={14} color="#94a3b8" />
          <select
            className="select"
            style={{ width: 'auto', padding: '0.38rem 0.65rem', fontSize: '0.8rem' }}
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
          >
            <option value="ALL">All Urgency Levels</option>
            <option value="CRITICAL">URGENT (CRITICAL)</option>
            <option value="HIGH">HIGH</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="LOW">LOW</option>
          </select>
          <select
            className="select"
            style={{ width: 'auto', padding: '0.38rem 0.65rem', fontSize: '0.8rem' }}
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="ALL">All Statuses</option>
            <option value="Open">Open</option>
            <option value="Assigned">Assigned</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
          </select>
        </div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Raised By & Complaint</th>
              <th>Place</th>
              <th>Priority</th>
              <th>Status</th>
              <th>Time Left</th>
              <th>Volunteer</th>
              <th>View</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1.5rem' }}>
                  No complaints match your filter.
                </td>
              </tr>
            ) : (
              filtered.map((c) => (
                <tr key={c.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.7rem' }}>
                      <RaiserAvatar complaint={c} size={44} />
                      <div style={{ display: 'grid', gap: '0.18rem' }}>
                        <div className="mono" style={{ fontSize: '0.74rem', color: '#7dd3fc', fontWeight: 600 }}>
                          {c.id} · <span style={{ color: '#e2e8f0', fontFamily: 'inherit' }}>{c.submittedBy?.name}</span>
                          {c.linkedParentId && (
                            <span className="badge badge-high" style={{ marginLeft: 6, fontSize: '0.66rem' }}>
                              <Link2 size={10} /> Repeated
                            </span>
                          )}
                        </div>
                        <div style={{ fontWeight: 700 }}>{c.title}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', maxWidth: 340 }}>
                          {c.description}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td style={{ fontSize: '0.8rem' }}>
                    <div style={{ fontWeight: 600 }}>{c.location?.building}</div>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      {c.location?.floor} · {c.location?.room}
                    </div>
                  </td>
                  <td>
                    <PriorityBadge priority={c.finalPriority || c.detectedPriority} />
                  </td>
                  <td>
                    <StatusBadge status={c.status} />
                  </td>
                  <td>
                    <SlaTimerBadge deadlineIso={c.resolutionDeadline} status={c.status} />
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 3 }}>
                      By {formatDateTime(c.resolutionDeadline)}
                    </div>
                  </td>
                  <td style={{ fontSize: '0.8rem' }}>
                    {showAssignAction && !c.assignedVolunteer ? (
                      <select
                        className="select"
                        style={{ padding: '0.32rem 0.5rem', fontSize: '0.76rem' }}
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value && onQuickAssign) {
                            onQuickAssign(c.id, e.target.value);
                          }
                        }}
                      >
                        <option value="">Pick volunteer...</option>
                        {VOLUNTEERS_ROSTER.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span>{c.assignedVolunteer?.name || 'Not assigned'}</span>
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: '0.36rem 0.65rem', fontSize: '0.76rem' }}
                      onClick={() => onSelectComplaint(c)}
                    >
                      <Eye size={13} /> Open
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function NotificationsPanel({ notifications, user, onMarkRead, onSelectComplaintById }) {
  const roleNotifs = notifications.filter((n) => (n.targetRoles || []).includes(user.role));

  return (
    <div className="card" style={{ display: 'grid', gap: '0.85rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <Bell size={16} color="#38bdf8" /> Important Alerts
        </h3>
        <span className="badge badge-medium">{roleNotifs.length} alerts</span>
      </div>

      {roleNotifs.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>No alerts right now.</p>
      ) : (
        <div style={{ display: 'grid', gap: '0.65rem' }}>
          {roleNotifs.map((n) => {
            const isRead = (n.readBy || []).includes(user.id);
            return (
              <div
                key={n.id}
                className="card-elevated"
                style={{
                  borderColor: isRead ? 'var(--border-subtle)' : 'rgba(56, 189, 248, 0.45)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '0.85rem',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'grid', gap: '0.28rem', flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <PriorityBadge priority={n.priority || 'MEDIUM'} />
                    <strong style={{ fontSize: '0.88rem' }}>{n.title}</strong>
                    {!isRead && <span className="badge badge-purple">New</span>}
                  </div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{n.message}</p>
                  <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                    {formatDateTime(n.createdAt)} · ID: <span className="mono">{n.complaintId}</span>
                  </span>
                </div>

                <div style={{ display: 'flex', gap: '0.45rem' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: '0.36rem 0.65rem', fontSize: '0.76rem' }}
                    onClick={() => onSelectComplaintById(n.complaintId)}
                  >
                    View Complaint
                  </button>
                  {!isRead && (
                    <button
                      type="button"
                      className="btn btn-ghost"
                      style={{ padding: '0.36rem 0.65rem', fontSize: '0.76rem' }}
                      onClick={() => onMarkRead(n.id)}
                    >
                      Mark Seen
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function RoleStatsOverview({ complaints, user }) {
  const total = complaints.length;
  const openCount = complaints.filter((c) => c.status !== 'Resolved').length;
  const criticalCount = complaints.filter(
    (c) => (c.finalPriority || c.detectedPriority) === 'CRITICAL' && c.status !== 'Resolved'
  ).length;
  const breachedCount = complaints.filter(
    (c) => c.status !== 'Resolved' && new Date(c.resolutionDeadline).getTime() < Date.now()
  ).length;
  const recurringCount = complaints.filter((c) => Boolean(c.linkedParentId)).length;

  const cards = [
    {
      label: user.role === 'student' ? 'Open Problems' : 'Open Complaints',
      value: openCount,
      sub: `${total} total reported`,
      icon: Clock,
      color: '#38bdf8',
    },
    {
      label: 'Urgent Problems',
      value: criticalCount,
      sub: 'Check within 15 mins',
      icon: AlertOctagon,
      color: '#f43f5e',
    },
    {
      label: 'Past Time Limit',
      value: breachedCount,
      sub: 'Needs quick action',
      icon: ShieldAlert,
      color: '#f59e0b',
    },
    {
      label: 'Repeated Issues',
      value: recurringCount,
      sub: 'Linked to earlier reports',
      icon: Layers,
      color: '#a855f7',
    },
  ];

  return (
    <div className="stats-grid">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <div key={c.label} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                {c.label}
              </div>
              <div style={{ fontSize: '1.7rem', fontWeight: 800, marginTop: '0.2rem' }}>{c.value}</div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                {c.sub}
              </div>
            </div>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: 'rgba(148, 163, 184, 0.08)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon size={22} color={c.color} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function VolunteerQueuePanel({ complaints, user, onSelectComplaint, onUpdateComplaint }) {
  const assignedToMe = complaints.filter(
    (c) => c.assignedVolunteer?.id === user.id || c.assignedVolunteer?.name === user.name
  );
  const unassigned = complaints.filter((c) => !c.assignedVolunteer && c.status !== 'Resolved');

  const handleClaim = async (c) => {
    const nowIso = new Date().toISOString();
    await onUpdateComplaint(c.id, {
      assignedVolunteer: { id: user.id, name: user.name },
      status: 'Assigned',
      updatedAt: nowIso,
      timeline: [
        ...(c.timeline || []),
        { time: nowIso, event: `Picked up by volunteer ${user.name}`, actor: user.name },
      ],
    });
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div className="card" style={{ display: 'grid', gap: '0.9rem' }}>
        <h3 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <Wrench size={16} color="#10b981" /> My Assigned Jobs ({assignedToMe.length})
        </h3>
        {assignedToMe.length === 0 ? (
          <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>No jobs assigned to you yet.</p>
        ) : (
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {assignedToMe.map((c) => (
              <div key={c.id} className="card-elevated" style={{ display: 'grid', gap: '0.65rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <span className="mono badge badge-neutral">{c.id}</span>
                    <PriorityBadge priority={c.finalPriority || c.detectedPriority} />
                    <StatusBadge status={c.status} />
                    <SlaTimerBadge deadlineIso={c.resolutionDeadline} status={c.status} />
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ padding: '0.38rem 0.75rem', fontSize: '0.78rem' }}
                    onClick={() => onSelectComplaint(c)}
                  >
                    Open & Update
                  </button>
                </div>

                {/* Raiser photo beside statement */}
                <div style={{ display: 'flex', gap: '0.8rem', alignItems: 'flex-start' }}>
                  <RaiserAvatar complaint={c} size={56} />
                  <div style={{ display: 'grid', gap: '0.2rem' }}>
                    <div style={{ fontWeight: 700 }}>{c.title}</div>
                    <div style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>{c.description}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                      Raised by <strong>{c.submittedBy?.name}</strong> ({c.submittedBy?.role}) · {c.location?.building} · {c.location?.floor} · {c.location?.room}
                    </div>
                  </div>
                </div>

                <div className="ai-box" style={{ padding: '0.65rem 0.8rem', fontSize: '0.8rem' }}>
                  <strong>Safety Tip:</strong> {c.aiRecommendation}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {unassigned.length > 0 && (
        <div className="card" style={{ display: 'grid', gap: '0.75rem' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>Waiting for a Volunteer ({unassigned.length})</h3>
          {unassigned.map((c) => (
            <div key={c.id} className="card-elevated" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                <RaiserAvatar complaint={c} size={48} />
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <span className="mono" style={{ fontSize: '0.76rem', color: '#7dd3fc' }}>{c.id}</span>
                    <PriorityBadge priority={c.finalPriority || c.detectedPriority} />
                  </div>
                  <div style={{ fontWeight: 600, marginTop: 3 }}>{c.title}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    {c.submittedBy?.name} · {c.location?.building} · {c.location?.floor} · {c.location?.room}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => onSelectComplaint(c)}>
                  View
                </button>
                <button type="button" className="btn btn-emerald" onClick={() => handleClaim(c)}>
                  <CheckCircle2 size={14} /> Take This Job
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
