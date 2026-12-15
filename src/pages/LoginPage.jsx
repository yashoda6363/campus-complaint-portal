import React, { useState } from 'react';
import {
  Building2,
  GraduationCap,
  KeyRound,
  Settings,
  Shield,
  Sparkles,
  UserCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { DEMO_USERS } from '../data/campusCatalog';
import { getFirebaseStatus } from '../services/firebaseService';

const ROLE_META = [
  {
    role: 'student',
    label: 'Student',
    icon: GraduationCap,
    desc: 'Report campus issues and see when they will be fixed',
  },
  {
    role: 'faculty',
    label: 'Faculty',
    icon: Users,
    desc: 'Report problems, get urgent alerts, and check progress',
  },
  {
    role: 'volunteer',
    label: 'Volunteer',
    icon: Wrench,
    desc: 'View assigned jobs, see who raised them, and mark fixed',
  },
  {
    role: 'admin',
    label: 'Administrator',
    icon: Shield,
    desc: 'Watch all complaints, assign helpers, and check time limits',
  },
];

export default function LoginPage({ onLogin, onOpenSettings }) {
  const [selectedRole, setSelectedRole] = useState('student');
  const activeDemo = DEMO_USERS.find((u) => u.role === selectedRole) || DEMO_USERS[0];
  const [email, setEmail] = useState(activeDemo.email);
  const [password, setPassword] = useState('campus@2026');
  const [error, setError] = useState('');

  const fbStatus = getFirebaseStatus();

  const handleSelectRole = (role) => {
    setSelectedRole(role);
    const match = DEMO_USERS.find((u) => u.role === role);
    if (match) {
      setEmail(match.email);
      setError('');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError('Please enter your campus email and password.');
      return;
    }
    const matched =
      DEMO_USERS.find((u) => u.email.toLowerCase() === email.trim().toLowerCase()) || {
        ...activeDemo,
        email: email.trim(),
        name: email.split('@')[0],
      };
    onLogin({ ...matched, role: selectedRole });
  };

  return (
    <div className="login-shell">
      <div className="login-bg-image" aria-hidden="true" />
      <div className="login-bg-overlay" aria-hidden="true" />

      <div className="login-grid">
        {/* Left Campus Hero */}
        <div style={{ display: 'grid', gap: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <span className="badge badge-medium">
              <Building2 size={13} /> Campus Help & Fix Portal
            </span>
            <span className={`badge ${fbStatus.connected ? 'badge-low' : 'badge-neutral'}`}>
              {fbStatus.connected ? `Firebase: ${fbStatus.projectId}` : 'Demo Mode'}
            </span>
          </div>

          <h1 style={{ fontSize: 'clamp(1.9rem, 3.6vw, 2.85rem)', fontWeight: 800, lineHeight: 1.12, letterSpacing: '-0.02em' }}>
            Easy Campus{' '}
            <span style={{ background: 'linear-gradient(135deg, #38bdf8, #a855f7)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              Complaint & Safety Check
            </span>
          </h1>

          <p style={{ color: '#cbd5e1', fontSize: '0.98rem', lineHeight: 1.65, maxWidth: 560 }}>
            Preview your complaint before sending—see how urgent it is, get helpful safety tips, spot earlier complaints in the same room, scan room QR codes, and confirm with your face photo.
          </p>

          {/* Campus Preview Card using the uploaded campus image */}
          <div className="glass-panel" style={{ padding: '0.9rem', display: 'grid', gridTemplateColumns: '140px 1fr', gap: '1rem', alignItems: 'center' }}>
            <img
              src="/campus-bg.jpg"
              alt="Campus aerial overview"
              style={{
                width: '100%',
                height: 88,
                objectFit: 'cover',
                borderRadius: 12,
                border: '1px solid rgba(148, 163, 184, 0.25)',
              }}
            />
            <div style={{ display: 'grid', gap: '0.35rem' }}>
              <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Sparkles size={15} color="#38bdf8" /> Unified 4-Role Dark Workspace
              </div>
              <p style={{ fontSize: '0.78rem', color: '#94a3b8', lineHeight: 1.45 }}>
                Covers Main Academic Block, Science & Engineering Wing, Library & IT Center, Hostels, and Campus Grounds with live SLA deadline monitoring.
              </p>
            </div>
          </div>
        </div>

        {/* Right Dark Glass Login Card */}
        <div className="glass-panel" style={{ padding: '1.75rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.2rem' }}>
            <div>
              <h2 style={{ fontSize: '1.3rem', fontWeight: 700 }}>Campus Portal Sign In</h2>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                Select your dashboard role to sign in
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '0.45rem 0.7rem', fontSize: '0.78rem' }}
              onClick={onOpenSettings}
            >
              <Settings size={14} /> Integrations
            </button>
          </div>

          {/* 4 Role Selector Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', marginBottom: '1.15rem' }}>
            {ROLE_META.map((item) => {
              const Icon = item.icon;
              const active = selectedRole === item.role;
              return (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => handleSelectRole(item.role)}
                  style={{
                    textAlign: 'left',
                    padding: '0.75rem',
                    borderRadius: 12,
                    border: active ? '1px solid #38bdf8' : '1px solid rgba(148,163,184,0.16)',
                    background: active ? 'rgba(56, 189, 248, 0.14)' : 'rgba(10, 16, 29, 0.68)',
                    color: '#f1f5f9',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, fontSize: '0.86rem', color: active ? '#7dd3fc' : '#f1f5f9' }}>
                    <Icon size={15} /> {item.label}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '0.28rem', lineHeight: 1.35 }}>
                    {item.desc}
                  </div>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '0.9rem' }}>
            <div className="field-group">
              <label className="field-label">
                <span>Campus Email</span>
                <span className="mono" style={{ fontSize: '0.72rem', color: '#7dd3fc' }}>
                  {activeDemo.id}
                </span>
              </label>
              <input
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@campus.edu"
              />
            </div>

            <div className="field-group">
              <label className="field-label">
                <span>Password</span>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  Demo PIN on submit: 1234
                </span>
              </label>
              <input
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
              />
            </div>

            {error && (
              <div className="badge badge-critical" style={{ borderRadius: 8, padding: '0.5rem 0.75rem' }}>
                {error}
              </div>
            )}

            <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '0.78rem' }}>
              <UserCheck size={16} />
              Sign In to {ROLE_META.find((r) => r.role === selectedRole)?.label} Dashboard
            </button>
          </form>

          <div style={{ marginTop: '1rem', paddingTop: '0.85rem', borderTop: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            <span>
              <KeyRound size={12} style={{ display: 'inline', marginRight: 4 }} />
              Signed-in profile: <strong style={{ color: '#cbd5e1' }}>{activeDemo.name}</strong>
            </span>
            <span>Dark Theme Active</span>
          </div>
        </div>
      </div>
    </div>
  );
}
