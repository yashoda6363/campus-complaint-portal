import { IMPACT_LEVELS, SAFETY_RISKS, URGENCY_LEVELS } from '../data/campusCatalog.js';

const SAFETY_DISCLAIMER =
  'These recommendations are suggestions and must not replace professional safety assessment.';

const ISSUE_RECOMMENDATION_RULES = [
  {
    match: ['spark', 'switchboard', 'short circuit', 'burning', 'smoke', 'shock', 'exposed wire'],
    recommendation:
      'Potential electrical hazard. Immediately alert authorized maintenance personnel and prevent access to the affected area.',
    hazardBoost: 30,
  },
  {
    match: ['projector', 'hdmi', 'display', 'smartboard', 'screen'],
    recommendation:
      'Check the projector power supply, HDMI connection and display system.',
    hazardBoost: 0,
  },
  {
    match: ['wi-fi', 'wifi', 'internet', 'network', 'router', 'access point', 'lan'],
    recommendation:
      'Check the access point, network connectivity and router status.',
    hazardBoost: 0,
  },
  {
    match: ['water leakage', 'leak', 'pipe', 'seepage', 'flood', 'drip', 'overflow'],
    recommendation:
      'Inspect the leakage source and check whether nearby electrical equipment is affected.',
    hazardBoost: 12,
  },
  {
    match: ['furniture', 'desk', 'chair', 'bench', 'table', 'door', 'lock', 'window'],
    recommendation:
      'Inspect the damaged furniture and arrange repair or replacement.',
    hazardBoost: 5,
  },
  {
    match: ['fire', 'extinguisher', 'exit', 'gas', 'collapse', 'ceiling', 'railing'],
    recommendation:
      'Restrict access near the hazard zone immediately and dispatch Campus Safety & Maintenance officers.',
    hazardBoost: 28,
  },
  {
    match: ['power outage', 'blackout', 'breaker', 'trip'],
    recommendation:
      'Verify main breaker panel status, inspect for overloaded circuits, and notify campus electrical maintenance.',
    hazardBoost: 15,
  },
  {
    match: ['sanitation', 'spill', 'slippery', 'washroom', 'waste'],
    recommendation:
      'Place caution signage around wet or hazardous surfaces and assign housekeeping team for immediate sanitization.',
    hazardBoost: 8,
  },
];

export function getGeminiConfig() {
  const envKey = (import.meta.env && import.meta.env.VITE_GEMINI_API_KEY) || '';
  const storedKey = typeof window !== 'undefined' ? localStorage.getItem('campuscare_gemini_key') || '' : '';
  const apiKey = (storedKey || envKey).trim();
  return {
    configured: Boolean(apiKey),
    apiKey,
  };
}

export function setStoredGeminiKey(key) {
  if (typeof window === 'undefined') return;
  if (key && key.trim()) {
    localStorage.setItem('campuscare_gemini_key', key.trim());
  } else {
    localStorage.removeItem('campuscare_gemini_key');
  }
}

function getScoreFromList(list, id, fallback = 1) {
  return list.find((item) => item.id === id)?.score ?? fallback;
}

export function computePriorityAndDeadline(priority) {
  switch (priority) {
    case 'CRITICAL':
      return {
        recommendedResponseTime: '15 minutes',
        responseMinutes: 15,
        estimatedResolutionHours: 2,
      };
    case 'HIGH':
      return {
        recommendedResponseTime: '1 hour',
        responseMinutes: 60,
        estimatedResolutionHours: 6,
      };
    case 'MEDIUM':
      return {
        recommendedResponseTime: '4 hours',
        responseMinutes: 240,
        estimatedResolutionHours: 24,
      };
    default:
      return {
        recommendedResponseTime: '24 hours',
        responseMinutes: 1440,
        estimatedResolutionHours: 72,
      };
  }
}

export function analyzeComplaintDetails(form) {
  const textBlob = `${form.title || ''} ${form.category || ''} ${form.issueType || ''} ${
    form.description || ''
  }`.toLowerCase();

  const impactScore = getScoreFromList(IMPACT_LEVELS, form.impactLevel, 1);
  const urgencyScore = getScoreFromList(URGENCY_LEVELS, form.urgency, 1);
  const safetyScore = getScoreFromList(SAFETY_RISKS, form.safetyRisk, 0);
  const peopleCount = Math.max(0, Number(form.peopleAffected) || 0);

  let matchedRule = null;
  for (const rule of ISSUE_RECOMMENDATION_RULES) {
    if (rule.match.some((kw) => textBlob.includes(kw))) {
      matchedRule = rule;
      break;
    }
  }

  // Fallback category recommendation
  let aiRecommendation = matchedRule?.recommendation;
  if (!aiRecommendation) {
    if (form.category === 'Electrical') {
      aiRecommendation =
        'Isolate faulty circuit if safe to do so and alert campus electrical maintenance team for inspection.';
    } else if (form.category === 'IT & Network') {
      aiRecommendation = 'Check local switch/port connectivity, restart terminal or access point, and log network ticket.';
    } else if (form.category === 'AV & Classroom Tech') {
      aiRecommendation = 'Check power cables, input source selection, and classroom AV rack connections.';
    } else if (form.category === 'Plumbing & Water') {
      aiRecommendation = 'Shut off local isolation valve if leaking and verify no electrical outlets are nearby.';
    } else if (form.category === 'Safety & Security') {
      aiRecommendation = 'Alert campus security desk immediately and secure the perimeter if hazard is active.';
    } else {
      aiRecommendation =
        'Document exact room coordinates and route to the assigned campus maintenance volunteer for on-site verification.';
    }
  }

  // Contextual augmentation if water + electrical risk coexist
  if (
    textBlob.includes('water') &&
    (textBlob.includes('electric') || textBlob.includes('switch') || textBlob.includes('wire') || textBlob.includes('socket'))
  ) {
    aiRecommendation =
      'Inspect the leakage source and check whether nearby electrical equipment is affected. Keep students clear until power is isolated.';
  }

  // Compute transparent priority score (0 - 100)
  let score = 0;
  const reasons = [];

  // Safety risk contribution
  if (safetyScore >= 5) {
    score += 45;
    reasons.push(`Critical safety risk selected (${form.safetyRisk}).`);
  } else if (safetyScore >= 3) {
    score += 28;
    reasons.push(`Moderate safety risk selected (${form.safetyRisk}).`);
  } else if (safetyScore === 1) {
    score += 10;
    reasons.push('Minor physical safety hazard flagged.');
  }

  // Urgency contribution
  if (urgencyScore >= 4) {
    score += 30;
    reasons.push('Urgency marked as Immediate / Emergency.');
  } else if (urgencyScore === 3) {
    score += 20;
    reasons.push('High urgency — classes or essential operations disrupted.');
  } else if (urgencyScore === 2) {
    score += 10;
    reasons.push('Medium urgency — disrupts normal schedule.');
  } else {
    score += 4;
  }

  // Impact contribution
  if (impactScore >= 4) {
    score += 20;
    reasons.push(`Broad operational impact (${form.impactLevel}).`);
  } else if (impactScore === 3) {
    score += 14;
    reasons.push('Entire floor affected.');
  } else if (impactScore === 2) {
    score += 8;
    reasons.push('Single classroom or office impacted.');
  } else {
    score += 3;
  }

  // People affected contribution
  if (peopleCount >= 100) {
    score += 16;
    reasons.push(`High headcount impacted (${peopleCount} people).`);
  } else if (peopleCount >= 30) {
    score += 10;
    reasons.push(`Classroom-scale headcount impacted (${peopleCount} people).`);
  } else if (peopleCount >= 10) {
    score += 5;
    reasons.push(`${peopleCount} people affected.`);
  }

  // Keyword hazard boost
  if (matchedRule && matchedRule.hazardBoost > 0) {
    score += matchedRule.hazardBoost;
    reasons.push(
      `Hazard-related indicators detected in issue/description ("${matchedRule.match.find((k) => textBlob.includes(k))}").`
    );
  }

  if (reasons.length === 0) {
    reasons.push('Routine low-impact maintenance request with no active safety hazard.');
  }

  let detectedPriority = 'LOW';
  if (score >= 70 || safetyScore >= 5 || (urgencyScore >= 4 && safetyScore >= 3)) {
    detectedPriority = 'CRITICAL';
  } else if (score >= 45 || urgencyScore >= 3 || impactScore >= 4) {
    detectedPriority = 'HIGH';
  } else if (score >= 22) {
    detectedPriority = 'MEDIUM';
  }

  const sla = computePriorityAndDeadline(detectedPriority);
  const deadlineIso = new Date(
    Date.now() + sla.estimatedResolutionHours * 3600 * 1000
  ).toISOString();

  const roomPart = form.room ? ` in ${form.room}` : '';
  const buildingPart = form.building ? ` (${form.building})` : '';
  const suggestedTitle =
    form.title?.trim() ||
    `${form.issueType || form.category || 'Campus Issue'}${roomPart}${buildingPart}`;

  const gemini = getGeminiConfig();
  const hasImages = Array.isArray(form.images) && form.images.length > 0;

  return {
    suggestedTitle,
    detectedPriority,
    priorityScore: Math.min(100, score),
    priorityReasons: reasons,
    recommendedResponseTime: sla.recommendedResponseTime,
    responseMinutes: sla.responseMinutes,
    estimatedResolutionHours: sla.estimatedResolutionHours,
    estimatedResolutionDeadline: deadlineIso,
    aiRecommendation,
    safetyDisclaimer: SAFETY_DISCLAIMER,
    engineMode: gemini.configured
      ? 'Smart Rules + Gemini AI'
      : 'Smart Check Rules',
    imageAnalysis: hasImages
      ? gemini.configured
        ? {
            supported: true,
            status: 'ready',
            message: `${form.images.length} photo(s) added. Click "Check Photo with Gemini AI" to scan for safety issues.`,
          }
        : {
            supported: false,
            status: 'unavailable',
            message: `${form.images.length} photo(s) saved for staff to view. Automatic photo scanning is off (add a Gemini API key in Settings to turn it on).`,
          }
      : {
          supported: gemini.configured,
          status: 'none',
          message: 'No photos added.',
        },
  };
}

export async function analyzeWithGeminiAI(form) {
  const { configured, apiKey } = getGeminiConfig();
  if (!configured) {
    throw new Error(
      'Gemini API key is not configured. Automated LLM & Image Analysis cannot run without a valid key.'
    );
  }

  const parts = [
    {
      text: `You are a campus safety & facility operations analyst. Analyze this complaint and any attached images.
Return ONLY valid JSON with keys:
- "priority": one of "CRITICAL", "HIGH", "MEDIUM", "LOW"
- "reason": concise 1-2 sentence rationale referencing inputs and visual evidence if images provided
- "recommendation": practical 1-2 sentence actionable recommendation (not replacing professional safety assessment)
- "imageObservation": concise description of what is visible in the uploaded images (or "No images provided")

Complaint Details:
Category: ${form.category}
Issue Type: ${form.issueType}
Title: ${form.title}
Description: ${form.description}
Location: ${form.building}, ${form.floor}, ${form.room}
Impact Level: ${form.impactLevel}
People Affected: ${form.peopleAffected}
Urgency: ${form.urgency}
Safety Risk: ${form.safetyRisk}`,
    },
  ];

  if (Array.isArray(form.images)) {
    for (const img of form.images.slice(0, 3)) {
      if (img.dataUrl && img.dataUrl.includes(',')) {
        const [meta, base64] = img.dataUrl.split(',');
        const mimeMatch = meta.match(/data:(.*?);base64/);
        const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
        parts.push({
          inlineData: {
            mimeType,
            data: base64,
          },
        });
      }
    }
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
      apiKey
    )}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errText.slice(0, 200)}`);
  }

  const json = await response.json();
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Gemini API returned an empty response.');
  }

  const parsed = JSON.parse(rawText);
  return {
    priority: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].includes(parsed.priority)
      ? parsed.priority
      : null,
    reason: parsed.reason || '',
    recommendation: parsed.recommendation || '',
    imageObservation: parsed.imageObservation || '',
  };
}
