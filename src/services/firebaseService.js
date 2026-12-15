import { initializeApp, getApps, deleteApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  orderBy,
  query,
} from 'firebase/firestore';
import { getStorage, ref, uploadString, getDownloadURL } from 'firebase/storage';
import { SEED_COMPLAINTS, SEED_NOTIFICATIONS } from '../data/seedComplaints.js';

const STORAGE_KEYS = {
  FIREBASE_CFG: 'campuscare_firebase_cfg_v1',
  COMPLAINTS: 'campuscare_complaints_v1',
  NOTIFICATIONS: 'campuscare_notifications_v1',
};

let firebaseApp = null;
let firestoreDb = null;
let firebaseStorage = null;

export function getFirebaseConfig() {
  const envConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
  };

  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.FIREBASE_CFG);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.apiKey && parsed?.projectId) {
          return parsed;
        }
      }
    } catch {
      // ignore malformed storage
    }
  }

  return envConfig;
}

export function isFirebaseConfigured(cfg = getFirebaseConfig()) {
  return Boolean(cfg?.apiKey && cfg?.projectId && cfg?.appId);
}

export async function saveFirebaseConfig(cfg) {
  if (typeof window !== 'undefined') {
    if (cfg && cfg.apiKey && cfg.projectId) {
      localStorage.setItem(STORAGE_KEYS.FIREBASE_CFG, JSON.stringify(cfg));
    } else {
      localStorage.removeItem(STORAGE_KEYS.FIREBASE_CFG);
    }
  }
  if (firebaseApp) {
    try {
      await deleteApp(firebaseApp);
    } catch {
      // ignore
    }
    firebaseApp = null;
    firestoreDb = null;
    firebaseStorage = null;
  }
  return initFirebase();
}

export function initFirebase() {
  const cfg = getFirebaseConfig();
  if (!isFirebaseConfigured(cfg)) {
    return {
      connected: false,
      mode: 'local',
      projectId: null,
      reason: 'Firebase credentials not configured — using Local Persistence Store.',
    };
  }

  try {
    const existing = getApps().find((a) => a.name === 'campuscare');
    firebaseApp = existing || initializeApp(cfg, 'campuscare');
    firestoreDb = getFirestore(firebaseApp);
    if (cfg.storageBucket) {
      firebaseStorage = getStorage(firebaseApp);
    }
    return {
      connected: true,
      mode: 'firebase',
      projectId: cfg.projectId,
      reason: `Connected to Firebase Firestore (${cfg.projectId})`,
    };
  } catch (err) {
    return {
      connected: false,
      mode: 'local',
      projectId: null,
      reason: `Firebase initialization failed: ${err.message}`,
    };
  }
}

export function getFirebaseStatus() {
  const cfg = getFirebaseConfig();
  if (!isFirebaseConfigured(cfg)) {
    return {
      connected: false,
      mode: 'local',
      projectId: null,
      label: 'Local Demo Store (Firebase Not Configured)',
    };
  }
  if (!firestoreDb) {
    const res = initFirebase();
    return {
      connected: res.connected,
      mode: res.mode,
      projectId: res.projectId,
      label: res.connected
        ? `Firebase Firestore (${res.projectId})`
        : res.reason,
    };
  }
  return {
    connected: true,
    mode: 'firebase',
    projectId: cfg.projectId,
    label: `Firebase Firestore (${cfg.projectId})`,
  };
}

function readLocalComplaints() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.COMPLAINTS);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(SEED_COMPLAINTS));
  return SEED_COMPLAINTS;
}

function writeLocalComplaints(list) {
  localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(list));
}

function readLocalNotifications() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(SEED_NOTIFICATIONS));
  return SEED_NOTIFICATIONS;
}

function writeLocalNotifications(list) {
  localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(list));
}

export async function fetchAllData() {
  const status = getFirebaseStatus();
  if (status.connected && firestoreDb) {
    try {
      const cSnap = await getDocs(
        query(collection(firestoreDb, 'complaints'), orderBy('createdAt', 'desc'))
      );
      const nSnap = await getDocs(
        query(collection(firestoreDb, 'notifications'), orderBy('createdAt', 'desc'))
      );

      let complaints = cSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      let notifications = nSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

      if (complaints.length === 0) {
        // Seed initial campus history into Firestore once
        for (const c of SEED_COMPLAINTS) {
          await setDoc(doc(firestoreDb, 'complaints', c.id), c);
        }
        complaints = SEED_COMPLAINTS;
      }
      if (notifications.length === 0) {
        for (const n of SEED_NOTIFICATIONS) {
          await setDoc(doc(firestoreDb, 'notifications', n.id), n);
        }
        notifications = SEED_NOTIFICATIONS;
      }

      return { complaints, notifications, source: 'firebase' };
    } catch (err) {
      console.warn('Firestore read failed, falling back to local store:', err);
      return {
        complaints: readLocalComplaints(),
        notifications: readLocalNotifications(),
        source: 'local',
        error: err.message,
      };
    }
  }

  return {
    complaints: readLocalComplaints(),
    notifications: readLocalNotifications(),
    source: 'local',
  };
}

export async function createComplaintRecord(complaint, notificationsToCreate = []) {
  const status = getFirebaseStatus();
  let savedTo = 'local';
  let firebaseError = null;

  // Strip heavy base64 if saving to Firestore and upload to Firebase Storage when available
  const processedImages = [];
  if (Array.isArray(complaint.images)) {
    for (let i = 0; i < complaint.images.length; i += 1) {
      const img = complaint.images[i];
      if (status.connected && firebaseStorage && img.dataUrl) {
        try {
          const imgRef = ref(
            firebaseStorage,
            `complaints/${complaint.id}/${Date.now()}-${i}-${img.name}`
          );
          await uploadString(imgRef, img.dataUrl, 'data_url');
          const url = await getDownloadURL(imgRef);
          processedImages.push({ name: img.name, size: img.size, url });
        } catch {
          processedImages.push({ name: img.name, size: img.size, dataUrl: img.dataUrl });
        }
      } else {
        processedImages.push({ name: img.name, size: img.size, dataUrl: img.dataUrl });
      }
    }
  }

  let savedRaiserPhoto = complaint.raiserPhoto || null;
  if (savedRaiserPhoto && status.connected && firebaseStorage && savedRaiserPhoto.startsWith('data:')) {
    try {
      const faceRef = ref(firebaseStorage, `complaints/${complaint.id}/raiser-face.jpg`);
      await uploadString(faceRef, savedRaiserPhoto, 'data_url');
      savedRaiserPhoto = await getDownloadURL(faceRef);
    } catch {
      // keep dataUrl fallback
    }
  }

  const recordToSave = {
    ...complaint,
    images: processedImages,
    raiserPhoto: savedRaiserPhoto,
  };

  if (status.connected && firestoreDb) {
    try {
      await setDoc(doc(firestoreDb, 'complaints', recordToSave.id), recordToSave);
      for (const notif of notificationsToCreate) {
        await setDoc(doc(firestoreDb, 'notifications', notif.id), notif);
      }
      if (recordToSave.recurringGroupId && recordToSave.linkedParentId) {
        await setDoc(
          doc(firestoreDb, 'recurringIssues', recordToSave.recurringGroupId),
          {
            groupId: recordToSave.recurringGroupId,
            parentComplaintId: recordToSave.linkedParentId,
            location: recordToSave.location,
            issueType: recordToSave.issueType,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      }
      savedTo = 'firebase';
    } catch (err) {
      firebaseError = err.message;
    }
  }

  // Always update local cache too
  const existing = readLocalComplaints();
  writeLocalComplaints([recordToSave, ...existing.filter((c) => c.id !== recordToSave.id)]);

  const existingNotifs = readLocalNotifications();
  writeLocalNotifications([...notificationsToCreate, ...existingNotifs]);

  return {
    record: recordToSave,
    savedTo,
    firebaseError,
  };
}

export async function updateComplaintRecord(complaintId, patch) {
  const status = getFirebaseStatus();
  if (status.connected && firestoreDb) {
    try {
      await updateDoc(doc(firestoreDb, 'complaints', complaintId), patch);
    } catch (err) {
      console.warn('Firestore updateDoc failed:', err);
    }
  }

  const existing = readLocalComplaints();
  const updated = existing.map((c) => (c.id === complaintId ? { ...c, ...patch } : c));
  writeLocalComplaints(updated);
  return updated.find((c) => c.id === complaintId);
}

export async function markNotificationRead(notifId, userId) {
  const existing = readLocalNotifications();
  let targetNotif = null;
  const updated = existing.map((n) => {
    if (n.id === notifId && !(n.readBy || []).includes(userId)) {
      targetNotif = { ...n, readBy: [...(n.readBy || []), userId] };
      return targetNotif;
    }
    return n;
  });
  writeLocalNotifications(updated);

  const status = getFirebaseStatus();
  if (status.connected && firestoreDb && targetNotif) {
    try {
      await updateDoc(doc(firestoreDb, 'notifications', notifId), {
        readBy: targetNotif.readBy,
      });
    } catch {
      // ignore
    }
  }
  return updated;
}

export function resetLocalDemoData() {
  localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(SEED_COMPLAINTS));
  localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(SEED_NOTIFICATIONS));
  return { complaints: SEED_COMPLAINTS, notifications: SEED_NOTIFICATIONS };
}
