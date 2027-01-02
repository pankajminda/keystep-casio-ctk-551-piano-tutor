import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getCliFlag(name: string): string | undefined {
  const idx = process.argv.indexOf(name);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  const eq = process.argv.find((arg) => arg.startsWith(`${name}=`));
  return eq ? eq.slice(name.length + 1) : undefined;
}

const PORT = Number(getCliFlag('--port') || process.env.PORT) || 3000;
const HOST = getCliFlag('--host') || '0.0.0.0';
const GEMMA_MODEL = 'gemma-4-26b-a4b-it';

const MODEL_CANDIDATES: Array<{
  model: string;
  supportsThinking: boolean;
  timeoutMs: number;
}> = [
  { model: 'gemma-4-26b-a4b-it', supportsThinking: false, timeoutMs: 12_000 },
  { model: 'gemma-4-31b-it', supportsThinking: false, timeoutMs: 12_000 },
  { model: 'gemini-helium', supportsThinking: true, timeoutMs: 18_000 },
  { model: 'gemini-3.5-flash-lite', supportsThinking: true, timeoutMs: 18_000 },
];

let sharedAiClient: GoogleGenAI | null = null;
async function getAiClient(): Promise<GoogleGenAI> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw Object.assign(
      new Error('GEMINI_API_KEY is not configured. Check Settings > Secrets in AI Studio.'),
      { statusCode: 503 }
    );
  }
  if (!sharedAiClient) {
    const { GoogleGenAI: GoogleGenAICtor } = await import('@google/genai');
    sharedAiClient = new GoogleGenAICtor({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return sharedAiClient;
}

// Lightweight in-memory sliding-window rate limiter for /api/ai/* (25 req / 60s per IP)
const rateBuckets = new Map<string, number[]>();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 25;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const prev = rateBuckets.get(ip) ?? [];
  const recent = prev.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(ip, recent);
    return false;
  }
  recent.push(now);
  rateBuckets.set(ip, recent);
  if (rateBuckets.size > 500) {
    for (const [k, v] of rateBuckets) {
      if (v.length === 0 || now - v[v.length - 1] > RATE_WINDOW_MS) {
        rateBuckets.delete(k);
      }
    }
  }
  return true;
}

function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new Error('Model returned invalid JSON format.');
  }
}

// Remember temporarily overloaded models for 60s so repeat requests stay snappy
// while automatically returning to Gemma 4 once high-demand spikes pass.
const modelCooldownUntil = new Map<string, number>();
const MODEL_COOLDOWN_MS = 60_000;

async function runGemmaJsonInteraction(params: {
  systemInstruction: string;
  input: string;
  schema?: Record<string, unknown>;
}): Promise<{ data: unknown; model: string }> {
  const ai = await getAiClient();
  let lastError: unknown;
  const now = Date.now();

  // Order candidates: healthy ones first (preserving Gemma-first priority), cooled-down ones last
  const orderedCandidates = [
    ...MODEL_CANDIDATES.filter((c) => (modelCooldownUntil.get(c.model) ?? 0) <= now),
    ...MODEL_CANDIDATES.filter((c) => (modelCooldownUntil.get(c.model) ?? 0) > now),
  ];

  for (const candidate of orderedCandidates) {
    try {
      const interaction = await ai.interactions.create(
        {
          model: candidate.model,
          input: params.input,
          system_instruction: params.systemInstruction,
          ...(candidate.supportsThinking
            ? { generation_config: { thinking_level: 'low' as const } }
            : {}),
          response_format: params.schema
            ? {
                type: 'text',
                mime_type: 'application/json',
                schema: params.schema,
              }
            : {
                type: 'text',
                mime_type: 'application/json',
              },
          store: false,
        },
        {
          timeout_ms: candidate.timeoutMs,
          retries: { strategy: 'none' },
        }
      );

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        throw new Error(`${candidate.model} returned an empty response.`);
      }
      modelCooldownUntil.delete(candidate.model);
      return { data: extractJsonObject(rawText), model: candidate.model };
    } catch (err: unknown) {
      lastError = err;
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode?: unknown }).statusCode)
            : 0;
      const msg =
        typeof err === 'object' && err !== null && 'message' in err && typeof (err as { message?: unknown }).message === 'string'
          ? (err as { message: string }).message
          : '';

      const isAuthOrClientError =
        status === 401 ||
        status === 403 ||
        msg.includes('API_KEY_INVALID') ||
        msg.includes('PERMISSION_DENIED');

      if (isAuthOrClientError) {
        break;
      }

      // Transient high-demand (503), rate limit (429), timeout, server error, or parse issue -> fail over to next model
      const canFailOver =
        status === 0 ||
        status === 408 ||
        status === 429 ||
        status === 500 ||
        status === 502 ||
        status === 503 ||
        status === 504 ||
        msg.toLowerCase().includes('timeout') ||
        msg.toLowerCase().includes('abort') ||
        msg.toLowerCase().includes('high demand') ||
        msg.toLowerCase().includes('json');

      if (!canFailOver) {
        break;
      }

      if (status === 503 || status === 429 || status === 0 || msg.toLowerCase().includes('timeout') || msg.toLowerCase().includes('abort')) {
        modelCooldownUntil.set(candidate.model, Date.now() + MODEL_COOLDOWN_MS);
      }
    }
  }

  throw lastError;
}

function formatApiError(err: unknown): { status: number; message: string } {
  if (typeof err === 'object' && err !== null) {
    const status =
      'statusCode' in err
        ? Number((err as { statusCode?: unknown }).statusCode)
        : 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 500;
    const rawMsg =
      'message' in err && typeof (err as { message?: unknown }).message === 'string'
        ? (err as { message: string }).message
        : 'Unexpected AI service error.';

    if (status === 403 || rawMsg.includes('API_KEY_INVALID') || rawMsg.includes('PERMISSION_DENIED')) {
      return {
        status: 403,
        message: 'API key was rejected. Please check your Gemini API key in Settings > Secrets.',
      };
    }
    if (status === 429 || rawMsg.includes('RESOURCE_EXHAUSTED')) {
      return {
        status: 429,
        message: 'Gemma rate limit reached right now. Wait a few seconds and try again.',
      };
    }
    if (status === 503) {
      return { status: 503, message: rawMsg };
    }
    return { status: status >= 400 && status < 600 ? status : 500, message: rawMsg };
  }
  return { status: 500, message: 'Unexpected AI service error.' };
}

const INDIAN_SA_META: Record<number, { shortLabel: string; indianName: string; madhyaSaMidi: number }> = {
  0: { shortLabel: 'C', indianName: 'Safed 1', madhyaSaMidi: 60 },
  1: { shortLabel: 'C♯', indianName: 'Kali 1', madhyaSaMidi: 61 },
  2: { shortLabel: 'D', indianName: 'Safed 2', madhyaSaMidi: 62 },
  3: { shortLabel: 'E♭', indianName: 'Kali 2', madhyaSaMidi: 63 },
  4: { shortLabel: 'E', indianName: 'Safed 3', madhyaSaMidi: 64 },
  5: { shortLabel: 'F', indianName: 'Safed 4', madhyaSaMidi: 65 },
  6: { shortLabel: 'F♯', indianName: 'Kali 3', madhyaSaMidi: 66 },
  7: { shortLabel: 'G', indianName: 'Safed 5', madhyaSaMidi: 67 },
  8: { shortLabel: 'A♭', indianName: 'Kali 4', madhyaSaMidi: 56 },
  9: { shortLabel: 'A', indianName: 'Safed 6', madhyaSaMidi: 57 },
  10: { shortLabel: 'B♭', indianName: 'Kali 5', madhyaSaMidi: 58 },
  11: { shortLabel: 'B', indianName: 'Safed 7', madhyaSaMidi: 59 },
};

const VALID_DURATIONS = [0.5, 1, 1.5, 2, 3, 4];
function normalizeDuration(val: unknown): number {
  const num = typeof val === 'number' && Number.isFinite(val) ? val : 1;
  let best = 1;
  let bestDiff = Infinity;
  for (const d of VALID_DURATIONS) {
    const diff = Math.abs(num - d);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = d;
    }
  }
  return best;
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const num = typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : fallback;
  return Math.max(min, Math.min(max, num));
}

function cleanString(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.replace(/\s+/g, ' ').trim().slice(0, maxLen) || fallback;
}

const COACH_SCHEMA = {
  type: 'object',
  properties: {
    headline: {
      type: 'string',
      description: 'One concise, encouraging sentence diagnosing the take (max 140 chars).',
    },
    tips: {
      type: 'array',
      items: { type: 'string' },
      description: '2 to 3 specific, actionable piano/harmonium practice tips referencing fingerings, rhythm, or measure numbers.',
    },
    recommendedAction: {
      type: 'object',
      properties: {
        label: {
          type: 'string',
          description: 'Short button label (3-6 words) for the best immediate next drill.',
        },
        actionType: {
          type: 'string',
          enum: ['loop-tricky', 'slow-hands', 'full-tempo', 'next-lesson'],
        },
      },
      required: ['label', 'actionType'],
    },
  },
  required: ['headline', 'tips', 'recommendedAction'],
};

const STUDIO_CHAT_SCHEMA = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description: 'Concise, friendly, directly actionable coaching answer (2-4 short sentences, plain text, no markdown headers).',
    },
    suggestedAction: {
      type: 'object',
      properties: {
        actionType: {
          type: 'string',
          enum: ['none', 'slow-down', 'loop-current-bar', 'hands-separate', 'micro-drill'],
        },
        label: {
          type: 'string',
          description: 'Short action button label (3-5 words) when actionType is not none, otherwise empty string.',
        },
      },
      required: ['actionType', 'label'],
    },
  },
  required: ['reply', 'suggestedAction'],
};

// All Indian lessons in KeyStep are canonically authored with Madhya Sa = C4 (MIDI 60)
// so PracticeStudio's transposeLessonForSa() shifts them cleanly to the user's chosen Sa (e.g. Bb = 58).
const CANONICAL_SA_MIDI = 60;

function parseSinglePitch(rawToken: string, style: 'western' | 'indian', defaultOctave: number): number | null {
  const tok = rawToken.trim();
  if (!tok || tok === '-' || tok === '_' || tok.toLowerCase() === 'rest') return null;

  // 1. Western pitch syntax: e.g., C4, F#4, Bb3, Eb4, G#3
  const westernMatch = tok.match(/^([A-Ga-g])([#♯b♭]?)(-?\d)?$/);
  if (westernMatch) {
    const letterMap: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    const base = letterMap[westernMatch[1].toUpperCase()];
    const acc =
      westernMatch[2] === '#' || westernMatch[2] === '♯'
        ? 1
        : westernMatch[2] === 'b' || westernMatch[2] === '♭'
          ? -1
          : 0;
    const oct = westernMatch[3] !== undefined ? Number(westernMatch[3]) : defaultOctave;
    if (base !== undefined && Number.isFinite(oct)) {
      return clampInt((oct + 1) * 12 + base + acc, 36, 96, CANONICAL_SA_MIDI);
    }
  }

  // 2. Hindustani swar syntax (canonical Sa = MIDI 60)
  if (style === 'indian') {
    let octShift = 0;
    let cleaned = tok;
    if (cleaned.includes("'") || cleaned.includes('′') || cleaned.includes('’')) {
      octShift += 12;
      cleaned = cleaned.replace(/['′’]/g, '');
    }
    if (cleaned.includes('.') || cleaned.includes('̣')) {
      octShift -= 12;
      cleaned = cleaned.replace(/[.̣]/g, '');
    }
    const swarMap: Record<string, number> = {
      Sa: 0, sa: 0, S: 0,
      re: 1, r: 1,
      Re: 2, R: 2,
      ga: 3, g: 3,
      Ga: 4, G: 4,
      Ma: 5, ma: 5, m: 5,
      'Ma#': 6, 'Ma♯': 6, 'ma#': 6, 'M#': 6, M: 6, TivraMa: 6,
      Pa: 7, pa: 7, P: 7,
      dha: 8, d: 8,
      Dha: 9, D: 9,
      ni: 10, n: 10,
      Ni: 11, N: 11,
    };
    if (cleaned in swarMap) {
      const baseMidi = defaultOctave <= 3 ? CANONICAL_SA_MIDI - 12 : CANONICAL_SA_MIDI;
      return clampInt(baseMidi + swarMap[cleaned] + octShift, 36, 96, CANONICAL_SA_MIDI);
    }
  }

  // 3. Raw integer MIDI fallback
  const asNum = Number(tok);
  if (Number.isInteger(asNum) && asNum >= 36 && asNum <= 96) {
    return asNum;
  }
  return null;
}

function parseTrackTokens(
  trackStr: string,
  noteHand: 'right' | 'left',
  style: 'western' | 'indian'
): Array<{ midis: number[]; duration: number }> {
  const defaultOct = noteHand === 'left' ? 3 : 4;
  const tokens = trackStr
    .replace(/[,|]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 32);

  return tokens.map((token) => {
    const [pitchPart, durPart] = token.split(':');
    const duration = durPart ? normalizeDuration(Number(durPart)) : 1;
    if (!pitchPart || pitchPart === '-' || pitchPart === '_') {
      return { midis: [], duration };
    }
    const midis: number[] = [];
    for (const sub of pitchPart.split('+').slice(0, 4)) {
      const m = parseSinglePitch(sub, style, defaultOct);
      if (m !== null && !midis.includes(m)) midis.push(m);
    }
    midis.sort((a, b) => a - b);
    return { midis, duration };
  });
}

function assignFingers(
  midis: number[],
  noteHand: 'right' | 'left',
  anchorMidi: number
): Array<{ midi: number; hand: 'right' | 'left'; finger: 1 | 2 | 3 | 4 | 5 }> {
  if (midis.length >= 3) {
    const chordFingers: (1 | 2 | 3 | 4 | 5)[] =
      noteHand === 'right' ? [1, 3, 5, 5] : [5, 3, 1, 1];
    return midis.map((midi, i) => ({
      midi,
      hand: noteHand,
      finger: chordFingers[Math.min(i, chordFingers.length - 1)],
    }));
  }
  if (midis.length === 2) {
    return [
      { midi: midis[0], hand: noteHand, finger: noteHand === 'right' ? 1 : 5 },
      { midi: midis[1], hand: noteHand, finger: noteHand === 'right' ? 5 : 1 },
    ];
  }
  const m = midis[0];
  const delta = m - anchorMidi;
  let finger: 1 | 2 | 3 | 4 | 5;
  if (noteHand === 'right') {
    if (delta <= 0) finger = 1;
    else if (delta <= 2) finger = 2;
    else if (delta <= 4) finger = 3;
    else if (delta <= 6) finger = 4;
    else if (delta <= 8) finger = 5;
    else {
      const mod = ((delta % 12) + 12) % 12;
      finger = mod <= 1 ? 1 : mod <= 3 ? 2 : mod <= 5 ? 3 : mod <= 8 ? 4 : 5;
    }
  } else {
    if (delta <= 0) finger = 5;
    else if (delta <= 2) finger = 4;
    else if (delta <= 4) finger = 3;
    else if (delta <= 6) finger = 2;
    else finger = 1;
  }
  return [{ midi: m, hand: noteHand, finger }];
}

function buildStepsFromTrackStrings(params: {
  rhStr: string;
  lhStr: string;
  hand: 'right' | 'left' | 'both';
  learningStyle: 'western' | 'indian';
  beatsPerMeasure: number;
  idPrefix: string;
}) {
  const rhTrack =
    params.hand !== 'left' && params.rhStr.trim()
      ? parseTrackTokens(params.rhStr, 'right', params.learningStyle)
      : [];
  const lhTrack =
    params.hand !== 'right' && params.lhStr.trim()
      ? parseTrackTokens(params.lhStr, 'left', params.learningStyle)
      : [];

  const totalTokens = Math.max(rhTrack.length, lhTrack.length);
  const allRhMidis = rhTrack.flatMap((t) => t.midis);
  const allLhMidis = lhTrack.flatMap((t) => t.midis);
  const rhAnchor = allRhMidis.length > 0 ? Math.min(...allRhMidis) : CANONICAL_SA_MIDI;
  const lhAnchor = allLhMidis.length > 0 ? Math.min(...allLhMidis) : 48;

  const steps: Array<{
    id: string;
    beat: number;
    duration: number;
    measure: number;
    notes: Array<{ midi: number; hand: 'right' | 'left'; finger: 1 | 2 | 3 | 4 | 5 }>;
  }> = [];

  let currentBeat = 0;
  let minMidi = 96;
  let maxMidi = 36;
  let hasRight = false;
  let hasLeft = false;

  for (let i = 0; i < totalTokens; i++) {
    const rItem = rhTrack[i];
    const lItem = lhTrack[i];
    const notes: Array<{ midi: number; hand: 'right' | 'left'; finger: 1 | 2 | 3 | 4 | 5 }> = [];
    const seen = new Set<number>();

    if (rItem && rItem.midis.length > 0) {
      for (const n of assignFingers(rItem.midis, 'right', rhAnchor)) {
        if (!seen.has(n.midi)) {
          seen.add(n.midi);
          notes.push(n);
          minMidi = Math.min(minMidi, n.midi);
          maxMidi = Math.max(maxMidi, n.midi);
          hasRight = true;
        }
      }
    }
    if (lItem && lItem.midis.length > 0) {
      for (const n of assignFingers(lItem.midis, 'left', lhAnchor)) {
        if (!seen.has(n.midi)) {
          seen.add(n.midi);
          notes.push(n);
          minMidi = Math.min(minMidi, n.midi);
          maxMidi = Math.max(maxMidi, n.midi);
          hasLeft = true;
        }
      }
    }

    if (notes.length === 0) continue;

    const duration = rItem?.duration ?? lItem?.duration ?? 1;
    const measure = Math.floor(currentBeat / params.beatsPerMeasure) + 1;

    steps.push({
      id: `${params.idPrefix}-${steps.length + 1}`,
      beat: Number(currentBeat.toFixed(3)),
      duration,
      measure,
      notes,
    });
    currentBeat += duration;
  }

  const defaultHands: 'both' | 'right' | 'left' =
    hasRight && hasLeft ? 'both' : hasLeft ? 'left' : 'right';
  const rangeMin = Math.max(36, minMidi - 2);
  const rangeMax = Math.min(96, Math.max(rangeMin + 12, maxMidi + 2));

  return { steps, defaultHands, range: [rangeMin, rangeMax] as [number, number] };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, model: GEMMA_MODEL });
  });

  // ─── 1. Smart Practice Coach (Post-Take Feedback via Gemma 4) ───
  app.post('/api/ai/practice-coach', async (req, res) => {
    const ip = req.ip || 'local';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment before asking Coach again.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const lessonTitle = cleanString(body.lessonTitle, 120);
    if (!lessonTitle) {
      res.status(400).json({ error: 'lessonTitle is required.' });
      return;
    }

    const learningStyle = body.learningStyle === 'indian' ? 'indian' : 'western';
    const difficulty =
      body.difficulty === 'Medium' || body.difficulty === 'Hard' ? body.difficulty : 'Easy';
    const accuracy = clampInt(body.accuracy, 0, 100, 80);
    const mistakes = clampInt(body.mistakes, 0, 500, 0);
    const stars = clampInt(body.stars, 0, 3, 2);
    const handFilter =
      body.handFilter === 'right' || body.handFilter === 'left' ? body.handFilter : 'both';
    const speed =
      typeof body.speed === 'number' && Number.isFinite(body.speed)
        ? Math.max(0.25, Math.min(2, body.speed))
        : 1;
    const tempoBpm = clampInt(body.tempoBpm, 30, 240, 80);
    const keyOrScale = cleanString(body.keyOrScale, 60, learningStyle === 'indian' ? 'B♭ Bilawal' : 'C Major');
    const isTwoHandLesson = Boolean(body.isTwoHandLesson);
    const trickyMeasures = Array.isArray(body.trickyMeasures)
      ? body.trickyMeasures
          .filter((m): m is number => typeof m === 'number' && Number.isInteger(m) && m >= 1 && m <= 200)
          .slice(0, 10)
      : [];
    const rhAccuracy =
      typeof body.rhAccuracy === 'number' ? clampInt(body.rhAccuracy, 0, 100, accuracy) : undefined;
    const lhAccuracy =
      typeof body.lhAccuracy === 'number' ? clampInt(body.lhAccuracy, 0, 100, accuracy) : undefined;

    const systemInstruction =
      learningStyle === 'indian'
        ? 'You are a warm, practical Hindustani Harmonium & Keyboard Guru coaching a beginner-to-intermediate learner on a 61-key Casio keyboard. Give concise, concrete advice mentioning swaras (Sa Re Ga Ma Pa Dha Ni), thumb-under crossings, relaxed wrist/bellows phrasing, and specific measure numbers when provided. Keep tips short (1 sentence each) and motivating.'
        : 'You are a warm, practical conservatory piano teacher coaching a beginner-to-intermediate learner on a 61-key Casio CTK-551 keyboard. Give concise, concrete advice referencing exact measures, hand coordination (RH vs LH), fingerings (1-5), relaxed curved-finger posture, and tempo discipline. Keep tips short (1 sentence each) and motivating.';

    const promptLines = [
      `Tradition: ${learningStyle === 'indian' ? 'Hindustani Classical / Harmonium' : 'Western Piano'}`,
      `Piece / Drill: ${lessonTitle}`,
      `Key / Scale: ${keyOrScale}`,
      `Difficulty: ${difficulty} | Two-hand piece: ${isTwoHandLesson ? 'Yes' : 'No'} | Practiced hand: ${handFilter}`,
      `Tempo: ${tempoBpm} BPM at ${Math.round(speed * 100)}% speed`,
      `Result: ${accuracy}% accuracy, ${stars}/3 stars, ${mistakes} mistakes`,
      rhAccuracy !== undefined && lhAccuracy !== undefined
        ? `Hand split: Right Hand ${rhAccuracy}%, Left Hand ${lhAccuracy}%`
        : '',
      trickyMeasures.length > 0
        ? `Weakest measures where misses happened: Measures ${trickyMeasures.join(', ')}`
        : 'Weakest measures: None (clean pass!)',
      'Choose the best recommendedAction.actionType:',
      '- "loop-tricky" if trickyMeasures is non-empty and accuracy < 95%',
      '- "slow-hands" if isTwoHandLesson is true and either accuracy < 88% or one hand lagged behind',
      '- "full-tempo" if speed < 1 and accuracy >= 90%',
      '- "next-lesson" if accuracy >= 92% at full tempo with clean execution',
    ].filter(Boolean);

    try {
      const { data, model: usedModel } = await runGemmaJsonInteraction({
        systemInstruction,
        input: promptLines.join('\n'),
        schema: COACH_SCHEMA,
      });
      const parsed = data as Record<string, unknown>;

      const headline = cleanString(
        parsed.headline,
        180,
        accuracy >= 90
          ? 'Strong, musical pass — your hand control is settling in nicely!'
          : 'Solid progress — slow down the tricky spots for 2 clean loops.'
      );
      const rawTips = Array.isArray(parsed.tips) ? parsed.tips : [];
      const tips = rawTips
        .map((t) => cleanString(t, 200))
        .filter(Boolean)
        .slice(0, 3);
      if (tips.length === 0) {
        tips.push('Keep your wrist level and play the tricky bars twice at 75% tempo before speeding up.');
      }

      const rawAction = (parsed.recommendedAction ?? {}) as Record<string, unknown>;
      const validTypes = new Set(['loop-tricky', 'slow-hands', 'full-tempo', 'next-lesson']);
      let actionType =
        typeof rawAction.actionType === 'string' && validTypes.has(rawAction.actionType)
          ? rawAction.actionType
          : trickyMeasures.length > 0
            ? 'loop-tricky'
            : accuracy >= 92 && speed >= 1
              ? 'next-lesson'
              : 'full-tempo';
      if (actionType === 'loop-tricky' && trickyMeasures.length === 0) {
        actionType = isTwoHandLesson && accuracy < 90 ? 'slow-hands' : 'full-tempo';
      }

      const label = cleanString(
        rawAction.label,
        48,
        actionType === 'loop-tricky'
          ? 'Loop Weakest Bars (75%)'
          : actionType === 'slow-hands'
            ? 'Practice Hands Separately'
            : actionType === 'full-tempo'
              ? 'Try Full Tempo (100%)'
              : 'Move to Next Lesson'
      );

      res.json({
        model: usedModel,
        headline,
        tips,
        recommendedAction: { label, actionType },
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // ─── 2. Custom Playable Exercise & Alankar Builder (via Gemma 4) ───
  app.post('/api/ai/generate-exercise', async (req, res) => {
    const ip = req.ip || 'local';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const userPrompt = cleanString(body.prompt, 400);
    if (userPrompt.length < 3) {
      res.status(400).json({ error: 'Please describe the exercise or alankar you want to practice.' });
      return;
    }

    const learningStyle = body.learningStyle === 'indian' ? 'indian' : 'western';
    const hand = body.hand === 'left' || body.hand === 'both' ? body.hand : 'right';
    const difficulty =
      body.difficulty === 'Medium' || body.difficulty === 'Hard' ? body.difficulty : 'Easy';
    const saPitchClass = clampInt(body.saPitchClass, 0, 11, 10);
    const bars = clampInt(body.bars, 2, 8, 4);
    const saMeta = INDIAN_SA_META[saPitchClass] ?? INDIAN_SA_META[10];

    const systemInstruction =
      learningStyle === 'indian'
        ? [
            'You are a Hindustani Harmonium & Keyboard Guru composing short, authentic, playable exercises.',
            'Output compact JSON only. Represent melody notes as space-separated Hindustani swaras in `rh`:',
            'Use Sa, re (komal), Re, ga (komal), Ga, Ma, Ma# (tivra), Pa, dha (komal), Dha, ni (komal), Ni, and Sa\' (upper octave).',
            'Add :2 after a swar for a 2-beat hold (e.g. Sa:2 or Pa:2). Default beat length is 1.',
            'If left hand is requested, put aligned tokens in `lh` using Sa., Pa., Sa.+Pa., or - for rest.',
            'Always stay strictly in the requested Thaat/Raag and resolve back to Sa at the end.',
          ].join(' ')
        : [
            'You are a piano teacher composing short, musical, playable exercises for a 61-key Casio keyboard.',
            'Output compact JSON only. Represent notes as space-separated tokens in `rh` (C4-C5) and `lh` (C3-G3).',
            'Use note names like C4, D4, F#4, Bb3, chords joined with + like C4+E4+G4, holds with :2 like G4:2, and - for a rest step.',
            'Keep sequences clean, idiomatic, and resolve cleanly to the tonic.',
          ].join(' ');

    const exampleShape =
      learningStyle === 'indian'
        ? '{"title":"Bilawal Steps of 3","subtitle":"Bilawal · Alankar","description":"Smooth 3-swar repeating steps.","tip":"Tuck thumb cleanly under finger 3 on Ma.","tempoBpm":80,"beatsPerMeasure":4,"thaat":"Bilawal","raag":"","rh":"Sa Re Ga Re Ga Ma Ga Ma Pa Ma Pa Dha Pa Dha Ni Sa\':2","lh":""}'
        : '{"title":"Pop I-V-vi-IV Groove","subtitle":"C Major · Both Hands","description":"Four-bar pop chord progression.","tip":"Keep wrists relaxed on chord transitions.","tempoBpm":84,"beatsPerMeasure":4,"thaat":"","raag":"","rh":"E4 G4 E4 C4 D4 G4 D4 B3 C4 E4 C4 A3 C4 F4 C4:2","lh":"C3+G3 - - - G3+B3 - - - A3+E4 - - - F3+C4 - - -"}';

    const promptText = [
      `Request: "${userPrompt}"`,
      `Tradition: ${learningStyle === 'indian' ? `Hindustani (displayed at Sa=${saMeta.shortLabel} · ${saMeta.indianName})` : 'Western Piano'}`,
      `Hands: ${hand} (leave unused hand string empty "") | Level: ${difficulty} | Length: ~${bars * 4} tokens (12 to 20 tokens).`,
      `Return ONLY valid JSON matching this format: ${exampleShape}`,
    ].join('\n');

    try {
      const { data, model: usedModel } = await runGemmaJsonInteraction({
        systemInstruction,
        input: promptText,
      });
      const parsed = data as Record<string, unknown>;

      const beatsPerMeasure = parsed.beatsPerMeasure === 3 ? 3 : 4;
      const tempoBpm = clampInt(parsed.tempoBpm, 50, 130, difficulty === 'Easy' ? 76 : 90);

      const { steps: sanitizedSteps, defaultHands, range } = buildStepsFromTrackStrings({
        rhStr: typeof parsed.rh === 'string' ? parsed.rh : '',
        lhStr: typeof parsed.lh === 'string' ? parsed.lh : '',
        hand,
        learningStyle,
        beatsPerMeasure,
        idPrefix: 'gstep',
      });

      if (sanitizedSteps.length < 4) {
        res.status(502).json({
          error: 'AI generated too few playable notes. Please try phrasing your prompt a little more specifically.',
        });
        return;
      }

      const lesson = {
        id: `${learningStyle === 'indian' ? 'ind-gemma' : 'gemma'}-${Date.now()}`,
        stageId: learningStyle === 'indian' ? 2 : 3,
        orderInStage: 99,
        title: cleanString(
          parsed.title,
          60,
          learningStyle === 'indian' ? 'Custom Riyaz Alankar' : 'Custom Piano Exercise'
        ),
        subtitle: cleanString(
          parsed.subtitle,
          80,
          learningStyle === 'indian'
            ? `${saMeta.shortLabel} ${cleanString(parsed.thaat, 24, 'Bilawal')} · Custom Drill`
            : `Custom ${difficulty} Drill`
        ),
        description: cleanString(parsed.description, 180, userPrompt),
        tempoBpm,
        timeSignature: [beatsPerMeasure, 4] as [number, number],
        range,
        defaultHands,
        tip: cleanString(
          parsed.tip,
          180,
          'Start at 75% tempo with curved fingers and a relaxed wrist before speeding up.'
        ),
        difficulty,
        keySignature: 'C Major' as const,
        isDrill: true,
        ...(learningStyle === 'indian'
          ? {
              indianMeta: {
                thaat: cleanString(parsed.thaat, 32, 'Bilawal'),
                raag: cleanString(parsed.raag, 32) || undefined,
                taal: beatsPerMeasure === 3 ? 'dadra' : 'teentaal',
                taalLabel: beatsPerMeasure === 3 ? 'Dadra (6m)' : 'Teentaal (16m)',
                tanpuraMode: 'pa' as const,
                recommendedInstrument: 'harmonium' as const,
              },
            }
          : {}),
        steps: sanitizedSteps,
      };

      res.json({ model: usedModel, lesson });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // ─── 3. Adaptive Micro-Drill Rescue (Artie-inspired targeted fix for struggled bars) ───
  app.post('/api/ai/micro-drill', async (req, res) => {
    const ip = req.ip || 'local';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const lessonTitle = cleanString(body.lessonTitle, 120);
    if (!lessonTitle) {
      res.status(400).json({ error: 'lessonTitle is required.' });
      return;
    }

    const learningStyle = body.learningStyle === 'indian' ? 'indian' : 'western';
    const hand = body.handFilter === 'left' || body.handFilter === 'both' ? body.handFilter : 'right';
    const difficulty =
      body.difficulty === 'Medium' || body.difficulty === 'Hard' ? body.difficulty : 'Easy';
    const saPitchClass = clampInt(body.saPitchClass, 0, 11, 10);
    const tempoBpm = clampInt(body.tempoBpm, 40, 200, 80);
    const saMeta = INDIAN_SA_META[saPitchClass] ?? INDIAN_SA_META[10];
    const trickyMeasures = Array.isArray(body.trickyMeasures)
      ? body.trickyMeasures
          .filter((m): m is number => typeof m === 'number' && Number.isInteger(m) && m >= 1 && m <= 300)
          .slice(0, 6)
      : [1];
    const snippetSummary = cleanString(body.snippetSummary, 600, 'Transition across the tricky bars');
    const thaat = cleanString(body.thaat, 32, 'Bilawal');

    const systemInstruction =
      learningStyle === 'indian'
        ? [
            'You are a Hindustani Harmonium & Keyboard Guru creating a short Adaptive Micro-Drill Rescue.',
            'Given the student’s struggled swaras from a piece, compose a gentle 12-to-16 token repeating micro-exercise in `rh` (and optional `lh`) that isolates and smooths out those exact transitions, building confidence before returning to the song.',
            'Output compact JSON only. Use Sa, re, Re, ga, Ga, Ma, Ma#, Pa, dha, Dha, ni, Ni, Sa\' (canonical Sa) with optional :2 holds.',
          ].join(' ')
        : [
            'You are an adaptive piano teacher creating a short Micro-Drill Rescue for a student who stumbled on specific bars.',
            'Given the exact notes from their tricky bars, compose a focused 12-to-16 token preparatory micro-exercise that repeats and smooths out those exact note jumps, finger crossings, or hand alignments slowly before returning to the full song.',
            'Output compact JSON only. Use note names like C4, D4, F#4, Bb3, chords like C4+E4+G4, holds like G4:2, and - for rest.',
          ].join(' ');

    const exampleShape =
      learningStyle === 'indian'
        ? '{"title":"Rescue Drill: Bar 3 Crossing","focusReason":"Smooths the Ga-Ma thumb tuck twice slowly before resolving to Pa.","tip":"Keep your thumb relaxed as it glides under finger 3 onto Ma.","tempoBpm":68,"beatsPerMeasure":4,"rh":"Re Ga Ma Ga Re Ga Ma Pa Ga Ma Pa Ma Ga Re Sa:2","lh":""}'
        : '{"title":"Rescue Drill: Bar 3 Transition","focusReason":"Isolates the E4-G4 leap and left-hand bass landing at a calm tempo.","tip":"Prep your thumb early before the leap and keep your wrist level.","tempoBpm":68,"beatsPerMeasure":4,"rh":"E4 G4 E4 G4 F4 A4 G4 E4 D4 F4 E4 C4:2","lh":"C3+G3 - - - F3+C4 - - - G3+B3 - C3+G3:2"}';

    const rescueTempoTarget = Math.max(56, Math.round(tempoBpm * 0.78));
    const promptText = [
      `Original Piece: "${lessonTitle}"`,
      `Struggled Measures: ${trickyMeasures.length > 0 ? trickyMeasures.join(', ') : 'Current passage'}`,
      `Exact Notes in Struggled Passage: ${snippetSummary}`,
      `Tradition: ${learningStyle === 'indian' ? `Hindustani (${thaat}, Sa=${saMeta.shortLabel})` : 'Western Piano'}`,
      `Target Hand(s): ${hand} (leave unused hand string empty "") | Calm Rescue Tempo: ~${rescueTempoTarget} BPM | 12 to 16 tokens.`,
      `Return ONLY valid JSON matching this format: ${exampleShape}`,
    ].join('\n');

    try {
      const { data, model: usedModel } = await runGemmaJsonInteraction({
        systemInstruction,
        input: promptText,
      });
      const parsed = data as Record<string, unknown>;
      const beatsPerMeasure = parsed.beatsPerMeasure === 3 ? 3 : 4;
      const drillTempo = clampInt(parsed.tempoBpm, 50, 110, rescueTempoTarget);

      const { steps: sanitizedSteps, defaultHands, range } = buildStepsFromTrackStrings({
        rhStr: typeof parsed.rh === 'string' ? parsed.rh : '',
        lhStr: typeof parsed.lh === 'string' ? parsed.lh : '',
        hand,
        learningStyle,
        beatsPerMeasure,
        idPrefix: 'rstep',
      });

      if (sanitizedSteps.length < 4) {
        res.status(502).json({
          error: 'Could not build a playable rescue drill for those bars. Please try again.',
        });
        return;
      }

      const focusReason = cleanString(
        parsed.focusReason,
        180,
        `Targets measures ${trickyMeasures.join(', ')} at a calm tempo to lock in muscle memory.`
      );

      const lesson = {
        id: `${learningStyle === 'indian' ? 'ind-rescue' : 'rescue'}-${Date.now()}`,
        stageId: learningStyle === 'indian' ? 2 : 3,
        orderInStage: 98,
        title: cleanString(
          parsed.title,
          64,
          `Rescue Drill · Bar${trickyMeasures.length > 1 ? 's' : ''} ${trickyMeasures.join('–')}`
        ),
        subtitle: `Adaptive Rescue for ${lessonTitle}`,
        description: focusReason,
        tempoBpm: drillTempo,
        timeSignature: [beatsPerMeasure, 4] as [number, number],
        range,
        defaultHands,
        tip: cleanString(
          parsed.tip,
          180,
          'Play this short rescue drill twice cleanly, then jump straight back into your song.'
        ),
        difficulty,
        keySignature: 'C Major' as const,
        isDrill: true,
        ...(learningStyle === 'indian'
          ? {
              indianMeta: {
                thaat,
                taal: beatsPerMeasure === 3 ? 'dadra' : 'teentaal',
                taalLabel: beatsPerMeasure === 3 ? 'Dadra (6m)' : 'Teentaal (16m)',
                tanpuraMode: 'pa' as const,
                recommendedInstrument: 'harmonium' as const,
              },
            }
          : {}),
        steps: sanitizedSteps,
      };

      res.json({ model: usedModel, focusReason, lesson });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // ─── 4. Interactive Mid-Practice Studio Coach Chat ───
  app.post('/api/ai/studio-chat', async (req, res) => {
    const ip = req.ip || 'local';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Too many coach questions right now. Pause a few seconds and try again.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const question = cleanString(body.question, 300);
    const lessonTitle = cleanString(body.lessonTitle, 120);
    if (!question || !lessonTitle) {
      res.status(400).json({ error: 'Both lessonTitle and question are required.' });
      return;
    }

    const learningStyle = body.learningStyle === 'indian' ? 'indian' : 'western';
    const keyOrScale = cleanString(body.keyOrScale, 60, learningStyle === 'indian' ? 'B♭ Bilawal' : 'C Major');
    const currentMeasure = clampInt(body.currentMeasure, 1, 400, 1);
    const totalMeasures = clampInt(body.totalMeasures, 1, 400, 8);
    const upcomingSummary = cleanString(body.upcomingSummary, 400, 'Not available');
    const handFilter =
      body.handFilter === 'right' || body.handFilter === 'left' ? body.handFilter : 'both';
    const speed =
      typeof body.speed === 'number' && Number.isFinite(body.speed)
        ? Math.max(0.25, Math.min(2, body.speed))
        : 1;
    const tempoBpm = clampInt(body.tempoBpm, 30, 240, 80);
    const isTwoHandLesson = Boolean(body.isTwoHandLesson);
    const trickyMeasures = Array.isArray(body.trickyMeasures)
      ? body.trickyMeasures
          .filter((m): m is number => typeof m === 'number' && Number.isInteger(m) && m >= 1 && m <= 400)
          .slice(0, 8)
      : [];

    const rawHistory = Array.isArray(body.history) ? body.history.slice(-6) : [];
    const safeHistory = rawHistory
      .map((item) => {
        if (!item || typeof item !== 'object') return null;
        const rec = item as Record<string, unknown>;
        const role = rec.role === 'coach' ? 'Coach' : 'Student';
        const text = cleanString(rec.text, 240);
        return text ? `${role}: ${text}` : null;
      })
      .filter((line): line is string => Boolean(line));

    const systemInstruction =
      learningStyle === 'indian'
        ? 'You are a warm, practical Hindustani Harmonium & Keyboard Guru sitting beside the student during practice. Answer their question directly in 2-4 crisp plain-text sentences referencing their exact current bar, swaras, finger numbers, and relaxed hand technique. Suggest a studio quick-action ONLY when it genuinely helps right now.'
        : 'You are a warm, practical piano teacher sitting beside the student during live keyboard practice. Answer their question directly in 2-4 crisp plain-text sentences referencing their exact current bar, notes, finger numbers (1-5), hand coordination, or rhythm. Suggest a studio quick-action ONLY when it genuinely helps right now.';

    const contextBlock = [
      `Piece: ${lessonTitle} (${keyOrScale})`,
      `Position: Bar ${currentMeasure} of ${totalMeasures} | Practiced hand: ${handFilter} | Two-hand piece: ${isTwoHandLesson ? 'Yes' : 'No'}`,
      `Tempo: ${tempoBpm} BPM at ${Math.round(speed * 100)}% speed`,
      `Current & upcoming notes around Bar ${currentMeasure}: ${upcomingSummary}`,
      trickyMeasures.length > 0 ? `Recent missed bars: ${trickyMeasures.join(', ')}` : 'Recent missed bars: None yet',
      safeHistory.length > 0 ? `Recent chat:\n${safeHistory.join('\n')}` : '',
      `Student question: "${question}"`,
      'For suggestedAction.actionType choose one of: "none", "slow-down" (drop tempo to 75%), "loop-current-bar" (loop current bar), "hands-separate" (only if two-hand piece), or "micro-drill" (build targeted rescue drill for this bar).',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const { data, model: usedModel } = await runGemmaJsonInteraction({
        systemInstruction,
        input: contextBlock,
        schema: STUDIO_CHAT_SCHEMA,
      });
      const parsed = data as Record<string, unknown>;
      const reply = cleanString(
        parsed.reply,
        650,
        `Try bar ${currentMeasure} slowly once with curved fingers, focusing on landing each note cleanly before speeding up.`
      );

      const rawAction = (parsed.suggestedAction ?? {}) as Record<string, unknown>;
      const validActions = new Set(['none', 'slow-down', 'loop-current-bar', 'hands-separate', 'micro-drill']);
      const rawType = typeof rawAction.actionType === 'string' ? rawAction.actionType : rawAction.type;
      let actionType =
        typeof rawType === 'string' && validActions.has(rawType)
          ? rawType
          : 'none';
      if (actionType === 'hands-separate' && !isTwoHandLesson) {
        actionType = 'slow-down';
      }
      const actionLabel =
        actionType === 'none'
          ? ''
          : cleanString(
              rawAction.label,
              40,
              actionType === 'slow-down'
                ? 'Slow Down to 75%'
                : actionType === 'loop-current-bar'
                  ? `Loop Bar ${currentMeasure}`
                  : actionType === 'hands-separate'
                    ? 'Practice Hands Separately'
                    : `Build Bar ${currentMeasure} Micro-Drill`
            );

      res.json({
        model: usedModel,
        reply,
        suggestedAction: {
          type: actionType,
          label: actionLabel,
        },
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    // Serve a clean no-WebSocket /@vite/client when HMR is disabled so CSS
    // injection and hot-context stubs work without failing WebSocket probes.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if ("document" in globalThis) {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = void 0; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll(\`link[rel="stylesheet"][data-vite-dev-id="\${CSS.escape(id)}"]\`).forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return \`\${pathname}?\${queryToInject}\${search ? "&" + search.slice(1) : ""}\${hash || ""}\`;
}
export class ErrorOverlay extends (globalThis.HTMLElement || Object) {}
`);
    });

    // If a browser still has a previously installed dev-sw.js, serve a tiny
    // valid self-unregistering worker so SW update checks never fail.
    app.get('/dev-sw.js', (_req, res) => {
      res.type('application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(
        'self.addEventListener("install", () => self.skipWaiting());' +
          'self.addEventListener("activate", (e) => e.waitUntil(self.registration.unregister()));',
      );
    });

    // Initialize Vite in the background so port 3000 binds immediately on cold start
    // while incoming page/module requests transparently wait for Vite to finish booting.
    const viteReadyPromise = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: { middlewareMode: true, hmr: false, ws: false },
        appType: 'spa',
      })
    );
    viteReadyPromise.catch((err) => {
      console.error('Failed to initialize Vite dev middleware:', err);
    });

    app.use((req, res, next) => {
      viteReadyPromise
        .then((vite) => vite.middlewares(req, res, next))
        .catch(next);
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`KeyStep server running on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('KeyStep server failed to start:', err);
  process.exit(1);
});
