import React, { useEffect, useState } from 'react';
import { AlertOctagon, AlertTriangle, CheckCircle2, Clock, Info, ShieldAlert } from 'lucide-react';

export function PriorityBadge({ priority }) {
  const map = {
    CRITICAL: { cls: 'badge-critical', icon: AlertOctagon, label: 'URGENT (CRITICAL)' },
    HIGH: { cls: 'badge-high', icon: AlertTriangle, label: 'HIGH' },
    MEDIUM: { cls: 'badge-medium', icon: Info, label: 'MEDIUM' },
    LOW: { cls: 'badge-low', icon: CheckCircle2, label: 'LOW' },
  };
  const cfg = map[priority] || map.MEDIUM;
  const Icon = cfg.icon;
  return (
    <span className={`badge ${cfg.cls}`}>
      <Icon size={12} />
      {cfg.label}
    </span>
  );
}

export function StatusBadge({ status }) {
  const map = {
    Open: 'badge-critical',
    Assigned: 'badge-purple',
    'In Progress': 'badge-high',
    Resolved: 'badge-low',
  };
  return <span className={`badge ${map[status] || 'badge-neutral'}`}>{status}</span>;
}

export function RaiserAvatar({ complaint, size = 42 }) {
  const name = complaint?.submittedBy?.name || 'User';
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (complaint?.raiserPhoto) {
    return (
      <img
        src={complaint.raiserPhoto}
        alt={`Photo of ${name}`}
        title={`Raised by ${name}`}
        style={{
          width: size,
          height: size,
          borderRadius: 10,
          objectFit: 'cover',
          border: '1.5px solid rgba(56, 189, 248, 0.55)',
          flexShrink: 0,
        }}
      />
    );
  }

  return (
    <div
      title={`${name} (No webcam photo saved)`}
      style={{
        width: size,
        height: size,
        borderRadius: 10,
        background: 'rgba(56, 189, 248, 0.14)',
        border: '1px solid rgba(56, 189, 248, 0.35)',
        color: '#7dd3fc',
        fontWeight: 700,
        fontSize: Math.max(12, Math.round(size * 0.34)),
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      {initials}
    </div>
  );
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function SlaTimerBadge({ deadlineIso, status }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (status === 'Resolved') return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [status]);

  if (status === 'Resolved') {
    return (
      <span className="badge badge-low">
        <CheckCircle2 size={12} />
        Done
      </span>
    );
  }

  const target = new Date(deadlineIso).getTime();
  const diffMs = target - now;

  if (Number.isNaN(target)) {
    return <span className="badge badge-neutral">No Time Limit</span>;
  }

  if (diffMs <= 0) {
    const overdueMins = Math.abs(Math.floor(diffMs / 60000));
    const hrs = Math.floor(overdueMins / 60);
    const mins = overdueMins % 60;
    return (
      <span className="badge badge-critical mono">
        <ShieldAlert size={12} />
        Late by {hrs > 0 ? `${hrs}h ` : ''}{mins}m
      </span>
    );
  }

  const totalSecs = Math.floor(diffMs / 1000);
  const hrs = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;
  const isUrgent = totalSecs < 3600;

  return (
    <span className={`badge mono ${isUrgent ? 'badge-high' : 'badge-medium'}`}>
      <Clock size={12} />
      {hrs}h {String(mins).padStart(2, '0')}m {String(secs).padStart(2, '0')}s left
    </span>
  );
}
