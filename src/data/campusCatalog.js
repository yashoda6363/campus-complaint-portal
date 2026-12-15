export const COMPLAINT_CATEGORIES = [
  {
    id: 'Electrical',
    label: 'Electrical',
    issues: [
      'Electrical switchboard sparks',
      'Exposed wiring or short circuit',
      'Power outage in room/wing',
      'Flickering lights or faulty fan',
      'AC unit overheating / tripping breaker',
    ],
  },
  {
    id: 'AV & Classroom Tech',
    label: 'AV & Classroom Tech',
    issues: [
      'Projector not working',
      'Smartboard / touch display unresponsive',
      'Audio / microphone failure',
      'HDMI / VGA port damaged',
    ],
  },
  {
    id: 'IT & Network',
    label: 'IT & Network',
    issues: [
      'Wi-Fi not working',
      'Slow or dropping campus network',
      'Lab workstation failure',
      'LAN port / switch down',
    ],
  },
  {
    id: 'Plumbing & Water',
    label: 'Plumbing & Water',
    issues: [
      'Water leakage',
      'No water supply in washroom',
      'Drinking water cooler malfunction',
      'Blocked drain / overflow',
    ],
  },
  {
    id: 'Furniture & Civil',
    label: 'Furniture & Civil',
    issues: [
      'Classroom furniture damaged',
      'Broken door lock or hinge',
      'Damaged window glass',
      'Ceiling tile / plaster falling',
    ],
  },
  {
    id: 'Safety & Security',
    label: 'Safety & Security',
    issues: [
      'Fire extinguisher expired / missing',
      'Emergency exit blocked',
      'CCTV camera offline',
      'Staircase railing loose',
    ],
  },
  {
    id: 'Sanitation & Housekeeping',
    label: 'Sanitation & Housekeeping',
    issues: [
      'Overflowing waste bins',
      'Washroom sanitation urgent',
      'Spill / slippery floor hazard',
    ],
  },
];

export const CAMPUS_BUILDINGS = [
  'M Block (Main Block)',
  'Sports Complex',
  'A Block',
  'B Block',
  'C Block',
  'Administrator Office',
  'Faculty Block',
  'D Block',
  'E Block',
];

export const CAMPUS_FLOORS = [
  'Ground Floor',
  '1st Floor',
  '2nd Floor',
  '3rd Floor',
  '4th Floor',
  'Outdoor / Common Area',
];

export const IMPACT_LEVELS = [
  { id: 'Individual', label: 'Individual (1–2 people)', score: 1 },
  { id: 'Single Classroom / Office', label: 'Single Classroom / Office', score: 2 },
  { id: 'Entire Floor', label: 'Entire Floor', score: 3 },
  { id: 'Building-wide', label: 'Building-wide', score: 4 },
  { id: 'Campus-wide', label: 'Campus-wide', score: 5 },
];

export const URGENCY_LEVELS = [
  { id: 'Low', label: 'Low — Routine maintenance', score: 1 },
  { id: 'Medium', label: 'Medium — Disrupts regular work', score: 2 },
  { id: 'High', label: 'High — Classes or operations halted', score: 3 },
  { id: 'Immediate', label: 'Immediate — Emergency / Active hazard', score: 4 },
];

export const SAFETY_RISKS = [
  { id: 'None', label: 'None — No physical safety risk', score: 0 },
  { id: 'Minor Hazard', label: 'Minor Hazard — Caution needed', score: 1 },
  { id: 'Moderate Risk', label: 'Moderate Risk — Potential injury / equipment damage', score: 3 },
  { id: 'Critical', label: 'Critical — Fire, electrical shock, structural or life hazard', score: 5 },
];

export const DEMO_USERS = [
  {
    id: 'STU-2026-104',
    name: 'Aarav Sharma',
    email: 'aarav.sharma@campus.edu',
    role: 'student',
    department: 'Computer Science (3rd Year)',
    verificationPin: '1234',
  },
  {
    id: 'FAC-2026-019',
    name: 'Dr. Meera Nair',
    email: 'meera.nair@campus.edu',
    role: 'faculty',
    department: 'Electrical & Electronics Engineering',
    assignedBuilding: 'M Block (Main Block)',
    verificationPin: '1234',
  },
  {
    id: 'VOL-2026-007',
    name: 'Rohan Kulkarni',
    email: 'rohan.k@campus.edu',
    role: 'volunteer',
    department: 'Campus Maintenance & NSS Rapid Team',
    verificationPin: '1234',
  },
  {
    id: 'ADM-2026-001',
    name: 'Vikram Deshmukh',
    email: 'admin.estate@campus.edu',
    role: 'admin',
    department: 'Campus Estate & Operations Control',
    verificationPin: '1234',
  },
];

export const VOLUNTEERS_ROSTER = [
  { id: 'VOL-2026-007', name: 'Rohan Kulkarni', specialty: 'Electrical & Safety' },
  { id: 'VOL-2026-012', name: 'Priya Menon', specialty: 'IT, Wi-Fi & AV Systems' },
  { id: 'VOL-2026-015', name: 'Karthik Reddy', specialty: 'Plumbing & Civil' },
  { id: 'VOL-2026-021', name: 'Ananya Verma', specialty: 'General Campus Support' },
];
