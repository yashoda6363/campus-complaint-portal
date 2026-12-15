import * as faceapi from '@vladmandic/face-api';

const FACE_PROFILE_STORAGE_KEY = 'campuscare_face_profiles_v1';
const MATCH_DISTANCE_THRESHOLD = 0.55;

let modelsLoaded = false;
let modelsLoadingPromise = null;

export async function loadFaceModels() {
  if (modelsLoaded) return true;
  if (!modelsLoadingPromise) {
    modelsLoadingPromise = Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri('/models'),
      faceapi.nets.faceLandmark68TinyNet.loadFromUri('/models'),
      faceapi.nets.faceRecognitionNet.loadFromUri('/models'),
    ])
      .then(() => {
        modelsLoaded = true;
        return true;
      })
      .catch((err) => {
        modelsLoadingPromise = null;
        throw err;
      });
  }
  return modelsLoadingPromise;
}

export function getEnrolledFaceProfile(userId) {
  if (typeof window === 'undefined' || !userId) return null;
  try {
    const raw = localStorage.getItem(FACE_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const all = JSON.parse(raw);
    return all[userId] || null;
  } catch {
    return null;
  }
}

export function saveEnrolledFaceProfile(userId, descriptorArray) {
  if (typeof window === 'undefined' || !userId) return;
  let all = {};
  try {
    all = JSON.parse(localStorage.getItem(FACE_PROFILE_STORAGE_KEY) || '{}');
  } catch {
    all = {};
  }
  all[userId] = {
    descriptor: Array.from(descriptorArray),
    enrolledAt: new Date().toISOString(),
  };
  localStorage.setItem(FACE_PROFILE_STORAGE_KEY, JSON.stringify(all));
}

export function clearEnrolledFaceProfile(userId) {
  if (typeof window === 'undefined' || !userId) return;
  try {
    const all = JSON.parse(localStorage.getItem(FACE_PROFILE_STORAGE_KEY) || '{}');
    delete all[userId];
    localStorage.setItem(FACE_PROFILE_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}

export async function detectSingleFaceDescriptor(videoOrImageElement) {
  await loadFaceModels();
  const options = new faceapi.TinyFaceDetectorOptions({
    inputSize: 320,
    scoreThreshold: 0.45,
  });

  const detection = await faceapi
    .detectSingleFace(videoOrImageElement, options)
    .withFaceLandmarks(true)
    .withFaceDescriptor();

  return detection || null;
}

export function compareFaceDescriptors(liveDescriptor, enrolledDescriptorArray) {
  const enrolledFloat = new Float32Array(enrolledDescriptorArray);
  const distance = faceapi.euclideanDistance(liveDescriptor, enrolledFloat);
  const confidencePct = Math.max(0, Math.min(100, Math.round((1 - distance / 1.1) * 100)));
  return {
    matched: distance < MATCH_DISTANCE_THRESHOLD,
    distance: Number(distance.toFixed(4)),
    confidencePct,
    threshold: MATCH_DISTANCE_THRESHOLD,
  };
}
