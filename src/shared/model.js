// Shared data model, emission factors and helpers used by the background
// service worker and the popup. Keep this file free of DOM / chrome APIs.

export const SCHEMA_VERSION = 2;
export const HISTORY_DAYS = 30;

// ---------------------------------------------------------------------------
// AI platforms we track. Hostnames must also be listed in manifest.json
// (content_scripts.matches) for prompt detection to run there.
// ---------------------------------------------------------------------------
export const AI_PLATFORMS = [
  { id: 'chatgpt', name: 'ChatGPT', hosts: ['chatgpt.com', 'chat.openai.com'] },
  { id: 'claude', name: 'Claude', hosts: ['claude.ai'] },
  { id: 'gemini', name: 'Gemini', hosts: ['gemini.google.com'] },
  { id: 'copilot', name: 'Copilot', hosts: ['copilot.microsoft.com'] },
  { id: 'perplexity', name: 'Perplexity', hosts: ['perplexity.ai', 'www.perplexity.ai'] },
  { id: 'deepseek', name: 'DeepSeek', hosts: ['chat.deepseek.com'] },
  { id: 'grok', name: 'Grok', hosts: ['grok.com'] },
  { id: 'mistral', name: 'Mistral', hosts: ['chat.mistral.ai'] },
];

const HOST_TO_PLATFORM = new Map(
  AI_PLATFORMS.flatMap((p) => p.hosts.map((h) => [h, p.id])),
);

export function platformForHost(hostname) {
  if (!hostname) return null;
  return HOST_TO_PLATFORM.get(hostname.toLowerCase()) || null;
}

export function platformForUrl(url) {
  try {
    return platformForHost(new URL(url).hostname);
  } catch {
    return null;
  }
}

export function platformName(id) {
  return AI_PLATFORMS.find((p) => p.id === id)?.name || id;
}

// ---------------------------------------------------------------------------
// Emission factors. These are deliberately simple, published averages: the
// extension shows estimates, not measurements.
// ---------------------------------------------------------------------------
export const FACTORS = {
  // Energy for one text prompt + response. Google reports 0.24 Wh for a median
  // Gemini prompt (2025), OpenAI ~0.34 Wh for an average ChatGPT query.
  aiWhPerPrompt: 0.3,
  // Global average grid carbon intensity, ~470 g CO2 per kWh (Ember 2024).
  gridGPerWh: 0.47,
  // Water for cooling + electricity generation: ~500 ml per 20–50 responses
  // ("Making AI Less Thirsty", UC Riverside, 2023) -> upper bound 25 ml each.
  aiWaterMlPerPrompt: 25,
  // Equivalents below all come from the US EPA Greenhouse Gas Equivalencies
  // Calculator (page last updated Aug 4, 2026):
  // https://www.epa.gov/energy/greenhouse-gas-equivalencies-calculator-calculations-and-references
  //
  // Average gasoline passenger vehicle: 3.93e-4 t CO2e/mile = 393 g/mile -> g/km.
  carGPerKm: 393 / 1.609344, // ~244.2 g/km
  // One smartphone charge: 1.24e-5 t CO2 = 12.4 g.
  phoneChargeG: 12.4,
  // Urban tree seedling grown for 10 years: 0.060 t CO2 per tree per year -> per day.
  treeGPerDay: 60000 / 365.25, // ~164 g/day
};

export const EPA_URL =
  'https://www.epa.gov/energy/greenhouse-gas-equivalencies-calculator-calculations-and-references';

export const AI_CO2_PER_PROMPT = FACTORS.aiWhPerPrompt * FACTORS.gridGPerWh; // ~0.14 g

export const DEFAULT_SETTINGS = {
  dailyBudget: 100, // grams of CO2 per day
  showBadge: true,
};

export const BUDGET_MIN = 1;
export const BUDGET_MAX = 100000;

// ---------------------------------------------------------------------------
// Stats buckets
// ---------------------------------------------------------------------------
export function todayKey(date = new Date()) {
  // YYYY-MM-DD in the user's local time zone
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function emptyBucket(extra = {}) {
  return {
    bytes: 0, // bytes transferred (Content-Length of network responses)
    requests: 0,
    netCo2: 0, // grams from data transfer
    prompts: 0,
    aiCo2: 0, // grams from AI inference
    platforms: {}, // { [platformId]: { prompts, co2 } }
    ...extra,
  };
}

export function emptyStats(now = Date.now()) {
  return {
    schema: SCHEMA_VERSION,
    today: emptyBucket({ date: todayKey(new Date(now)) }),
    allTime: emptyBucket({ since: now }),
    history: [], // [{ date, co2, bytes, prompts }], newest last
  };
}

export function bucketCo2(b) {
  return (b?.netCo2 || 0) + (b?.aiCo2 || 0);
}

/** Returns today's bucket, or an empty one if the stored day is stale. */
export function currentToday(stats) {
  const key = todayKey();
  if (stats?.today?.date === key) return stats.today;
  return emptyBucket({ date: key });
}

/** Coerce anything read from storage into a valid stats object. */
export function sanitizeStats(raw) {
  if (!raw || typeof raw !== 'object' || raw.schema !== SCHEMA_VERSION) return null;
  const base = emptyStats();
  return {
    schema: SCHEMA_VERSION,
    today: { ...emptyBucket(), ...raw.today, date: raw.today?.date || base.today.date },
    allTime: { ...emptyBucket(), ...raw.allTime, since: raw.allTime?.since || base.allTime.since },
    history: Array.isArray(raw.history) ? raw.history.slice(-HISTORY_DAYS) : [],
  };
}

export function sanitizeSettings(raw) {
  const s = { ...DEFAULT_SETTINGS, ...(raw && typeof raw === 'object' ? raw : {}) };
  const budget = Number(s.dailyBudget);
  s.dailyBudget = Number.isFinite(budget)
    ? Math.min(BUDGET_MAX, Math.max(BUDGET_MIN, budget))
    : DEFAULT_SETTINGS.dailyBudget;
  s.showBadge = s.showBadge !== false;
  return s;
}

// ---------------------------------------------------------------------------
// Human-scale equivalents
// ---------------------------------------------------------------------------
export function equivalents(co2Grams, prompts) {
  return {
    drivingMeters: (co2Grams / FACTORS.carGPerKm) * 1000,
    waterMl: prompts * FACTORS.aiWaterMlPerPrompt,
    phoneCharges: co2Grams / FACTORS.phoneChargeG,
    treeDays: co2Grams / FACTORS.treeGPerDay,
  };
}
