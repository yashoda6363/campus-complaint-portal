import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Building2,
  ClipboardList,
  LogOut,
  PlusCircle,
  QrCode,
  Settings,
  Shield,
  Sparkles,
  Wrench,
} from 'lucide-react';
import QRScannerTab from './components/QRScannerTab';
import { DEMO_USERS, VOLUNTEERS_ROSTER } from './data/campusCatalog';
import {
  fetchAllData,
  getFirebaseStatus,
  initFirebase,
  markNotificationRead,
  updateComplaintRecord,
} from './services/firebaseService';
import LoginPage from './pages/LoginPage';
import SmartComplaintWorkspace from './components/SmartComplaintWorkspace';
import ComplaintTrackingView from './components/ComplaintTrackingView';
import IntegrationSettingsModal from './components/IntegrationSettingsModal';
import {
  ComplaintsTable,
  NotificationsPanel,
  RoleStatsOverview,
  VolunteerQueuePanel,
} from './components/RoleDashboards';

function getDefaultTabForRole(role) {
  if (role === 'student') return 'submit';
  if (role === 'faculty') return 'submit';
  if (role === 'volunteer') return 'queue';
  return 'monitor';
}

export default function App() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('submit');
  const [complaints, setComplaints] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [saveStatusBanner, setSaveStatusBanner] = useState('');
  const [prefilledScan, setPrefilledScan] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [dataSource, setDataSource] = useState('local');
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    initFirebase();
    const res = await fetchAllData();
    setComplaints(res.complaints || []);
    setNotifications(res.notifications || []);
    setDataSource(res.source || 'local');
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleLogin = (loggedUser) => {
    setUser(loggedUser);
    setSelectedComplaint(null);
    setSaveStatusBanner('');
    setActiveTab(getDefaultTabForRole(loggedUser.role));
  };

  const handleSwitchRoleDemo = (role) => {
    const match = DEMO_USERS.find((u) => u.role === role);
    if (match) {
      handleLogin(match);
    }
  };

  const handleComplaintSubmitted = (savedRecord, createdNotifs, saveResult) => {
    setComplaints((prev) => [savedRecord, ...prev.filter((c) => c.id !== savedRecord.id)]);
    setNotifications((prev) => [...createdNotifs, ...prev]);
    setSelectedComplaint(savedRecord);
    setSaveStatusBanner(
      saveResult.savedTo === 'firebase'
        ? `Saved to Firebase Firestore (${savedRecord.id}) · SLA monitoring started & Faculty/Admin notified`
        : `Saved to Local Demo Store (${savedRecord.id}) · SLA monitoring started & Faculty/Admin notified`
    );
    setActiveTab('tracking');
  };

  const handleUpdateComplaint = async (complaintId, patch) => {
    const updated = await updateComplaintRecord(complaintId, patch);
    if (updated) {
      setComplaints((prev) => prev.map((c) => (c.id === complaintId ? updated : c)));
      if (selectedComplaint?.id === complaintId) {
        setSelectedComplaint(updated);
      }
    }
  };

  const handleQuickAssign = async (complaintId, volunteerId) => {
    const vol = VOLUNTEERS_ROSTER.find((v) => v.id === volunteerId);
    const target = complaints.find((c) => c.id === complaintId);
    if (!vol || !target) return;
    const nowIso = new Date().toISOString();
    await handleUpdateComplaint(complaintId, {
      assignedVolunteer: { id: vol.id, name: vol.name },
      status: target.status === 'Open' ? 'Assigned' : target.status,
      updatedAt: nowIso,
      timeline: [
        ...(target.timeline || []),
        {
          time: nowIso,
          event: `Assigned to volunteer ${vol.name}`,
          actor: `${user.name} (${user.role})`,
        },
      ],
    });
  };

  const handleSelectComplaint = (complaint) => {
    setSelectedComplaint(complaint);
    setSaveStatusBanner('');
    setActiveTab('tracking');
  };

  const handleSelectComplaintById = (complaintId) => {
    const found = complaints.find((c) => c.id === complaintId);
    if (found) {
      handleSelectComplaint(found);
    }
  };

  const handleMarkNotifRead = async (notifId) => {
    if (!user) return;
    const updated = await markNotificationRead(notifId, user.id);
    setNotifications(updated);
  };

  if (!user) {
    return (
      <>
        <LoginPage onLogin={handleLogin} onOpenSettings={() => setShowSettings(true)} />
        {showSettings && (
          <IntegrationSettingsModal
            onClose={() => setShowSettings(false)}
            onSaved={loadData}
          />
        )}
      </>
    );
  }

  const fbStatus = getFirebaseStatus();
  const unreadCount = notifications.filter(
    (n) => (n.targetRoles || []).includes(user.role) && !(n.readBy || []).includes(user.id)
  ).length;

  const navTabs = [];
  if (user.role === 'student' || user.role === 'faculty') {
    navTabs.push({ id: 'submit', label: 'Raise Complaint', icon: PlusCircle });
  }
  if (user.role === 'volunteer') {
    navTabs.push({ id: 'queue', label: 'My Volunteer Jobs', icon: Wrench });
  }
  if (user.role === 'admin') {
    navTabs.push({ id: 'monitor', label: 'All Complaints & Time Limits', icon: Shield });
  }
  if (user.role === 'faculty' || user.role === 'admin') {
    navTabs.push({
      id: 'notifications',
      label: `Alerts${unreadCount > 0 ? ` (${unreadCount})` : ''}`,
      icon: Bell,
    });
  }
  if (user.role !== 'admin') {
    navTabs.push({ id: 'list', label: 'All Complaints', icon: ClipboardList });
  }
  if (user.role === 'volunteer' || user.role === 'admin') {
    navTabs.push({ id: 'submit', label: 'Raise Complaint', icon: Sparkles });
  }
  navTabs.push({ id: 'scanner', label: 'QR Scanner', icon: QrCode });
  if (selectedComplaint) {
    navTabs.push({ id: 'tracking', label: `Track ${selectedComplaint.id}`, icon: Building2 });
  }

  return (
    <div className="app-layout">
      <div className="dashboard-bg-image" aria-hidden="true" />
      <div className="dashboard-bg-overlay" aria-hidden="true" />
      {/* Top Bar */}
      <header className="topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: 'linear-gradient(135deg, #0ea5e9, #6366f1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
              }}
            >
              CC
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.96rem', letterSpacing: '-0.01em' }}>
                CampusCare AI
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                {user.role.toUpperCase()} DASHBOARD · {user.name}
              </div>
            </div>
          </div>

          <nav className="nav-pills">
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  className={`nav-pill ${activeTab === tab.id ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  <Icon size={15} />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
          <span className={`badge ${fbStatus.connected && dataSource === 'firebase' ? 'badge-low' : 'badge-neutral'}`}>
            {fbStatus.connected && dataSource === 'firebase'
              ? `Firestore: ${fbStatus.projectId}`
              : 'Local Demo Store'}
          </span>

          {/* Quick Role Switcher for reviewing all 4 integrated dashboards */}
          <select
            aria-label="Switch dashboard role"
            className="select"
            style={{ width: 'auto', padding: '0.38rem 0.65rem', fontSize: '0.78rem' }}
            value={user.role}
            onChange={(e) => handleSwitchRoleDemo(e.target.value)}
          >
            <option value="student">Student View</option>
            <option value="faculty">Faculty View</option>
            <option value="volunteer">Volunteer View</option>
            <option value="admin">Admin View</option>
          </select>

          <button
            type="button"
            className="btn btn-secondary"
            style={{ padding: '0.42rem 0.7rem', fontSize: '0.78rem' }}
            onClick={() => setShowSettings(true)}
          >
            <Settings size={14} /> Integrations
          </button>

          <button
            type="button"
            className="btn btn-ghost"
            style={{ padding: '0.42rem 0.7rem', fontSize: '0.78rem' }}
            onClick={() => setUser(null)}
          >
            <LogOut size={14} /> Sign Out
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="main-container">
        {loading ? (
          <div className="card" style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text-secondary)' }}>
            Loading campus records and SLA timers...
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '1.35rem' }}>
            {activeTab !== 'tracking' && (
              <RoleStatsOverview complaints={complaints} user={user} />
            )}

            {activeTab === 'submit' && (
              <SmartComplaintWorkspace
                user={user}
                existingComplaints={complaints}
                onComplaintSubmitted={handleComplaintSubmitted}
                onOpenSettings={() => setShowSettings(true)}
                prefilledScan={prefilledScan}
                onConsumePrefilledScan={() => setPrefilledScan(null)}
              />
            )}

            {activeTab === 'scanner' && (
              <QRScannerTab
                onRaiseComplaintWithLocation={(location, photo) => {
                  setPrefilledScan({ location, photo, key: Date.now() });
                  setActiveTab('submit');
                }}
              />
            )}

            {activeTab === 'queue' && (
              <VolunteerQueuePanel
                complaints={complaints}
                user={user}
                onSelectComplaint={handleSelectComplaint}
                onUpdateComplaint={handleUpdateComplaint}
              />
            )}

            {activeTab === 'monitor' && (
              <ComplaintsTable
                complaints={complaints}
                title="Admin Dashboard — All Complaints & Time Limits"
                subtitle="See who raised each complaint (with photo), time left to fix, and assign volunteers."
                onSelectComplaint={handleSelectComplaint}
                showAssignAction
                onQuickAssign={handleQuickAssign}
              />
            )}

            {activeTab === 'list' && (
              <ComplaintsTable
                complaints={
                  user.role === 'student'
                    ? complaints
                    : complaints
                }
                title={
                  user.role === 'student'
                    ? 'Campus Complaints'
                    : 'Department & Campus Complaints'
                }
                subtitle="Click Open on any complaint to see updates, time left, and details."
                onSelectComplaint={handleSelectComplaint}
                showAssignAction={user.role === 'faculty'}
                onQuickAssign={handleQuickAssign}
              />
            )}

            {activeTab === 'notifications' && (
              <NotificationsPanel
                notifications={notifications}
                user={user}
                onMarkRead={handleMarkNotifRead}
                onSelectComplaintById={handleSelectComplaintById}
              />
            )}

            {activeTab === 'tracking' && (
              <ComplaintTrackingView
                complaint={selectedComplaint}
                allComplaints={complaints}
                user={user}
                saveStatusBanner={saveStatusBanner}
                onBack={() => setActiveTab(getDefaultTabForRole(user.role))}
                onUpdateComplaint={handleUpdateComplaint}
                onSelectComplaint={handleSelectComplaint}
              />
            )}
          </div>
        )}
      </main>

      {showSettings && (
        <IntegrationSettingsModal
          onClose={() => setShowSettings(false)}
          onSaved={loadData}
        />
      )}
    </div>
  );
}
