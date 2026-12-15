import { CAMPUS_BUILDINGS, CAMPUS_FLOORS } from '../data/campusCatalog.js';

const BUILDING_ALIASES = [
  { building: 'M Block (Main Block)', keys: ['mblock', 'm block', 'm-block', 'main block', 'main academic block'] },
  { building: 'Sports Complex', keys: ['sportscomplex', 'sports complex', 'sports'] },
  { building: 'A Block', keys: ['ablock', 'a block', 'a-block', 'block a'] },
  { building: 'B Block', keys: ['bblock', 'b block', 'b black', 'b-block', 'block b'] },
  { building: 'C Block', keys: ['cblock', 'c block', 'c-block', 'block c'] },
  { building: 'Administrator Office', keys: ['administrator office', 'administetor office', 'admin office', 'admin block'] },
  { building: 'Faculty Block', keys: ['faculty block', 'facultyblock', 'faculty'] },
  { building: 'D Block', keys: ['dblock', 'dblok', 'd block', 'd-block', 'block d'] },
  { building: 'E Block', keys: ['eblock', 'e block', 'e-block', 'block e'] },
];

function matchKnownBuilding(raw) {
  if (!raw) return null;
  const norm = raw.trim().toLowerCase();
  const exact = CAMPUS_BUILDINGS.find((opt) => opt.toLowerCase() === norm);
  if (exact) return exact;
  for (const entry of BUILDING_ALIASES) {
    if (entry.keys.some((k) => norm === k || norm.includes(k))) {
      return entry.building;
    }
  }
  return CAMPUS_BUILDINGS.find((opt) => opt.toLowerCase().includes(norm)) || null;
}

function matchKnownFloor(raw) {
  if (!raw) return null;
  const norm = raw.trim().toLowerCase();
  return (
    CAMPUS_FLOORS.find((opt) => opt.toLowerCase() === norm) ||
    CAMPUS_FLOORS.find((opt) => opt.toLowerCase().includes(norm) || norm.includes(opt.toLowerCase())) ||
    null
  );
}

export function parseLocationQrPayload(rawText) {
  const text = (rawText || '').trim();
  if (!text) return null;

  // 1. JSON format: {"building":"...", "floor":"...", "room":"..."}
  if (text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text);
      const building = matchKnownBuilding(parsed.building) || parsed.building;
      const floor = matchKnownFloor(parsed.floor) || parsed.floor;
      const room = (parsed.room || '').trim();
      if (building || room) {
        return {
          building: building || CAMPUS_BUILDINGS[0],
          floor: floor || CAMPUS_FLOORS[0],
          room: room || 'Main Entrance',
          raw: text,
        };
      }
    } catch {
      // fall through
    }
  }

  // 2. Pipe format: LOC|M Block (Main Block)|2nd Floor|Room 204
  if (text.includes('|')) {
    const parts = text.split('|').map((p) => p.trim()).filter(Boolean);
    const offset = parts[0]?.toUpperCase() === 'LOC' ? 1 : 0;
    const building = matchKnownBuilding(parts[offset]) || parts[offset];
    const floor = matchKnownFloor(parts[offset + 1]) || parts[offset + 1];
    const room = parts[offset + 2] || '';
    if (building) {
      return {
        building,
        floor: floor || CAMPUS_FLOORS[0],
        room: room || 'Main Entrance',
        raw: text,
      };
    }
  }

  // 3. Query string format: building=...&floor=...&room=...
  if (text.includes('building=')) {
    const params = new URLSearchParams(text.includes('?') ? text.split('?')[1] : text);
    const building = matchKnownBuilding(params.get('building')) || params.get('building');
    const floor = matchKnownFloor(params.get('floor')) || params.get('floor');
    const room = params.get('room') || '';
    if (building) {
      return {
        building,
        floor: floor || CAMPUS_FLOORS[0],
        room: room || 'Main Entrance',
        raw: text,
      };
    }
  }

  // 4. Plain text or alias match: "Main Block 2nd Floor Room 204"
  const matchedBuilding = matchKnownBuilding(text);
  const matchedFloor = matchKnownFloor(text);
  const roomMatch = text.match(/\b(room|lab|hall|corridor|court|office|gate)\s*[a-z0-9-]*\b/i);

  if (matchedBuilding || matchedFloor || roomMatch) {
    return {
      building: matchedBuilding || CAMPUS_BUILDINGS[0],
      floor: matchedFloor || CAMPUS_FLOORS[0],
      room: roomMatch ? roomMatch[0] : 'General Area',
      raw: text,
    };
  }

  return null;
}

export const CAMPUS_QR_DIRECTORY = [
  {
    label: 'M Block (Main Block)',
    building: 'M Block (Main Block)',
    floor: '2nd Floor',
    room: 'Room 204',
    payload: 'LOC|M Block (Main Block)|2nd Floor|Room 204',
  },
  {
    label: 'Sports Complex',
    building: 'Sports Complex',
    floor: 'Ground Floor',
    room: 'Main Court',
    payload: 'LOC|Sports Complex|Ground Floor|Main Court',
  },
  {
    label: 'A Block',
    building: 'A Block',
    floor: '1st Floor',
    room: 'Lab 105',
    payload: 'LOC|A Block|1st Floor|Lab 105',
  },
  {
    label: 'B Block',
    building: 'B Block',
    floor: '1st Floor',
    room: 'Reading Hall',
    payload: 'LOC|B Block|1st Floor|Reading Hall',
  },
  {
    label: 'C Block',
    building: 'C Block',
    floor: '3rd Floor',
    room: 'Corridor 3B',
    payload: 'LOC|C Block|3rd Floor|Corridor 3B',
  },
  {
    label: 'Administrator Office',
    building: 'Administrator Office',
    floor: 'Ground Floor',
    room: 'Admin Desk',
    payload: 'LOC|Administrator Office|Ground Floor|Admin Desk',
  },
  {
    label: 'Faculty Block',
    building: 'Faculty Block',
    floor: '1st Floor',
    room: 'Staff Room 102',
    payload: 'LOC|Faculty Block|1st Floor|Staff Room 102',
  },
  {
    label: 'D Block',
    building: 'D Block',
    floor: '2nd Floor',
    room: 'Room D-201',
    payload: 'LOC|D Block|2nd Floor|Room D-201',
  },
  {
    label: 'E Block',
    building: 'E Block',
    floor: '1st Floor',
    room: 'Room E-104',
    payload: 'LOC|E Block|1st Floor|Room E-104',
  },
];

export const SAMPLE_LOCATION_QR_TAGS = CAMPUS_QR_DIRECTORY;
