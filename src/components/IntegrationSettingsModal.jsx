import React, { useState } from 'react';
import { Database, KeyRound, RefreshCw, Sparkles, X } from 'lucide-react';
import {
  getFirebaseConfig,
  getFirebaseStatus,
  saveFirebaseConfig,
  resetLocalDemoData,
} from '../services/firebaseService';
import { getGeminiConfig, setStoredGeminiKey } from '../services/complaintAnalyzer';

export default function IntegrationSettingsModal({ onClose, onSaved }) {
  const existingFb = getFirebaseConfig();
  const existingGemini = getGeminiConfig();

  const [fb, setFb] = useState({
    apiKey: existingFb.apiKey || '',
    authDomain: existingFb.authDomain || '',
    projectId: existingFb.projectId || '',
    storageBucket: existingFb.storageBucket || '',
    messagingSenderId: existingFb.messagingSenderId || '',
    appId: existingFb.appId || '',
  });
  const [geminiKey, setGeminiKey] = useState(existingGemini.apiKey || '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const fbStatus = getFirebaseStatus();

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    try {
      setStoredGeminiKey(geminiKey);
      const res = await saveFirebaseConfig(fb);
      setMsg(res.reason || 'Settings saved.');
      if (onSaved) await onSaved();
    } catch (err) {
      setMsg(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleResetDemo = async () => {
    resetLocalDemoData();
    setMsg('Local demo complaints & notifications reset to initial campus seed records.');
    if (onSaved) await onSaved();
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <div>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Service Integrations & Configuration</h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
              Connect live Firebase Firestore/Storage and Gemini Vision AI, or inspect current status.
            </p>
          </div>
          <button type="button" className="btn btn-ghost" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="card-elevated" style={{ marginBottom: '1rem', display: 'grid', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.84rem', fontWeight: 600 }}>
              <Database size={15} color="#38bdf8" /> Firebase Database Status
            </span>
            <span className={`badge ${fbStatus.connected ? 'badge-low' : 'badge-high'}`}>
              {fbStatus.connected ? 'Connected' : 'Local Demo Store'}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.84rem', fontWeight: 600 }}>
              <Sparkles size={15} color="#a855f7" /> Gemini Vision & LLM Analysis
            </span>
            <span className={`badge ${existingGemini.configured ? 'badge-low' : 'badge-neutral'}`}>
              {existingGemini.configured ? 'Configured' : 'Inactive (Rule-Based Only)'}
            </span>
          </div>
        </div>

        <form onSubmit={handleSave} style={{ display: 'grid', gap: '0.9rem' }}>
          <div className="field-group">
            <label className="field-label">
              <span>
                <KeyRound size={13} style={{ display: 'inline', marginRight: 6 }} />
                Gemini API Key (Optional — enables real image & AI analysis)
              </span>
            </label>
            <input
              type="password"
              className="input mono"
              placeholder="AIza..."
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
            />
          </div>

          <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '0.85rem' }}>
            <p style={{ fontSize: '0.83rem', fontWeight: 700, marginBottom: '0.65rem', color: '#cbd5e1' }}>
              Firebase Web App Config (Firestore + Storage)
            </p>
            <div className="two-col">
              <div className="field-group">
                <label className="field-label">API Key</label>
                <input
                  className="input mono"
                  value={fb.apiKey}
                  onChange={(e) => setFb({ ...fb, apiKey: e.target.value })}
                  placeholder="VITE_FIREBASE_API_KEY"
                />
              </div>
              <div className="field-group">
                <label className="field-label">Project ID</label>
                <input
                  className="input mono"
                  value={fb.projectId}
                  onChange={(e) => setFb({ ...fb, projectId: e.target.value })}
                  placeholder="campus-portal-id"
                />
              </div>
              <div className="field-group">
                <label className="field-label">Auth Domain</label>
                <input
                  className="input mono"
                  value={fb.authDomain}
                  onChange={(e) => setFb({ ...fb, authDomain: e.target.value })}
                  placeholder="project.firebaseapp.com"
                />
              </div>
              <div className="field-group">
                <label className="field-label">Storage Bucket</label>
                <input
                  className="input mono"
                  value={fb.storageBucket}
                  onChange={(e) => setFb({ ...fb, storageBucket: e.target.value })}
                  placeholder="project.appspot.com"
                />
              </div>
              <div className="field-group">
                <label className="field-label">Messaging Sender ID</label>
                <input
                  className="input mono"
                  value={fb.messagingSenderId}
                  onChange={(e) => setFb({ ...fb, messagingSenderId: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label className="field-label">App ID</label>
                <input
                  className="input mono"
                  value={fb.appId}
                  onChange={(e) => setFb({ ...fb, appId: e.target.value })}
                />
              </div>
            </div>
          </div>

          {msg && (
            <div className="card-elevated" style={{ fontSize: '0.82rem', color: '#7dd3fc' }}>
              {msg}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem', marginTop: '0.35rem' }}>
            <button type="button" className="btn btn-secondary" onClick={handleResetDemo}>
              <RefreshCw size={14} /> Reset Local Seed Records
            </button>
            <div style={{ display: 'flex', gap: '0.6rem' }}>
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                Close
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Connecting...' : 'Save & Apply'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
