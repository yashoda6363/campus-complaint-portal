const STOP_WORDS = new Set([
  'the',
  'is',
  'in',
  'at',
  'of',
  'and',
  'or',
  'to',
  'a',
  'an',
  'on',
  'near',
  'with',
  'for',
  'not',
  'room',
  'floor',
  'block',
]);

function tokenize(text) {
  return new Set(
    (text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP_WORDS.has(w))
  );
}

function jaccardSimilarity(setA, setB) {
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function detectDuplicateComplaints(form, existingComplaints = []) {
  const building = (form.building || '').trim().toLowerCase();
  const floor = (form.floor || '').trim().toLowerCase();
  const room = (form.room || '').trim().toLowerCase();
  const category = (form.category || '').trim().toLowerCase();
  const issueType = (form.issueType || '').trim().toLowerCase();

  const inputTokens = tokenize(`${form.title} ${form.issueType} ${form.description}`);

  if (!building) {
    return {
      hasSimilar: false,
      similarCount: 0,
      primaryMatch: null,
      matches: [],
    };
  }

  const matches = [];

  for (const record of existingComplaints) {
    const recBuilding = (record.location?.building || '').trim().toLowerCase();
    const recFloor = (record.location?.floor || '').trim().toLowerCase();
    const recRoom = (record.location?.room || '').trim().toLowerCase();
    const recCategory = (record.category || '').trim().toLowerCase();
    const recIssue = (record.issueType || '').trim().toLowerCase();

    const sameBuilding = recBuilding === building;
    if (!sameBuilding) continue;

    const sameFloor = Boolean(floor && recFloor === floor);
    const sameRoom = Boolean(room && recRoom && (recRoom === room || recRoom.includes(room) || room.includes(recRoom)));
    const sameCategory = recCategory === category;
    const sameIssue = Boolean(issueType && recIssue === issueType);

    const recordTokens = tokenize(`${record.title} ${record.issueType} ${record.description}`);
    const textSim = jaccardSimilarity(inputTokens, recordTokens);

    let score = 0;
    const matchReasons = [];

    if (sameRoom) {
      score += 45;
      matchReasons.push(`Same room (${record.location.room})`);
    } else if (sameFloor) {
      score += 28;
      matchReasons.push(`Same floor (${record.location.floor})`);
    } else {
      score += 12;
      matchReasons.push(`Same building (${record.location.building})`);
    }

    if (sameIssue) {
      score += 35;
      matchReasons.push('Identical issue type');
    } else if (sameCategory) {
      score += 18;
      matchReasons.push('Same category');
    }

    if (textSim >= 0.15) {
      score += Math.round(textSim * 30);
      matchReasons.push(`${Math.round(textSim * 100)}% description overlap`);
    }

    // Threshold: must share location + either same issue/category or meaningful text similarity
    const qualifies =
      (sameRoom && (sameCategory || sameIssue || textSim >= 0.1)) ||
      (sameFloor && (sameIssue || (sameCategory && textSim >= 0.1))) ||
      (sameBuilding && sameIssue && textSim >= 0.12);

    if (qualifies && score >= 40) {
      matches.push({
        record,
        score,
        matchScope: sameRoom ? 'Same Room' : sameFloor ? 'Same Floor' : 'Same Building',
        matchReasons,
      });
    }
  }

  matches.sort((a, b) => b.score - a.score);

  return {
    hasSimilar: matches.length > 0,
    similarCount: matches.length,
    primaryMatch: matches[0]?.record || null,
    primaryScope: matches[0]?.matchScope || null,
    matches,
  };
}
