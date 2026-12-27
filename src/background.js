import { co2 } from '@tgwf/co2';
import {
  AI_CO2_PER_PROMPT,
  HISTORY_DAYS,
  bucketCo2,
  currentToday,
  emptyBucket,
  emptyStats,
  platformForHost,
  platformForUrl,
  sanitizeSettings,
  sanitizeStats,
  todayKey,
} from './shared/model.js';

// Sustainable Web Design model (the library's default): grams of CO2 per byte.
const swd = new co2();

const LEGACY_KEYS = ['totalBytes', 'totalCo2', 'aiPrompts', 'llmStats', 'queryHistory'];
const FLUSH_DELAY_MS = 1500;

// ---------------------------------------------------------------------------
// Serialized storage access. Every read-modify-write of `stats` goes through
// this queue so concurrent events can never overwrite each other.
// ---------------------------------------------------------------------------
let queue = Promise.resolve();
function serialized(fn) {
  const run = queue.then(fn);
  queue = run.catch((err) => console.error('[BitGreen]', err));
  return run;
}

async function loadStats() {
  const data = await chrome.storage.local.get(['stats', ...LEGACY_KEYS]);
  const stats = sanitizeStats(data.stats);
  if (stats) return stats;
  return migrateLegacy(data);
}

/** v1.0.0 stored flat counters; carry over what is still meaningful. */
function migrateLegacy(data) {
  const stats = emptyStats();
  const hasLegacy = LEGACY_KEYS.some((k) => data[k] !== undefined);
  if (!hasLegacy) return stats;

  const bytes = Number(data.totalBytes) || 0;
  stats.allTime.bytes = bytes;
  stats.allTime.netCo2 = swd.perByte(bytes);

  // v1 counted every Enter key on every site; keep only real AI platforms.
  for (const [host, count] of Object.entries(data.llmStats || {})) {
    const id = platformForHost(host) || platformForHost(`www.${host}`);
    const n = Number(count) || 0;
    if (!id || n <= 0) continue;
    const p = stats.allTime.platforms[id] || { prompts: 0, co2: 0 };
    p.prompts += n;
    p.co2 += n * AI_CO2_PER_PROMPT;
    stats.allTime.platforms[id] = p;
    stats.allTime.prompts += n;
    stats.allTime.aiCo2 += n * AI_CO2_PER_PROMPT;
  }
  chrome.storage.local.remove(LEGACY_KEYS);
  return stats;
}

/** Moves a finished day into history and starts a fresh one. */
function rollover(stats) {
  const key = todayKey();
  if (stats.today.date === key) return stats;
  const t = stats.today;
  if (bucketCo2(t) > 0 || t.bytes > 0 || t.prompts > 0) {
    stats.history.push({ date: t.date, co2: bucketCo2(t), bytes: t.bytes, prompts: t.prompts });
    stats.history = stats.history.slice(-HISTORY_DAYS);
  }
  stats.today = emptyBucket({ date: key });
  return stats;
}

// ---------------------------------------------------------------------------
// Pending counters, flushed to storage in small batches.
// ---------------------------------------------------------------------------
let pending = { bytes: 0, requests: 0, prompts: {} };
let flushTimer = null;

function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    flush();
  }, FLUSH_DELAY_MS);
}

function flush() {
  return serialized(async () => {
    const batch = pending;
    pending = { bytes: 0, requests: 0, prompts: {} };
    const stats = rollover(await loadStats());

    const netCo2 = batch.bytes > 0 ? swd.perByte(batch.bytes) : 0;
    for (const bucket of [stats.today, stats.allTime]) {
      bucket.bytes += batch.bytes;
      bucket.requests += batch.requests;
      bucket.netCo2 += netCo2;
      for (const [id, n] of Object.entries(batch.prompts)) {
        const c = n * AI_CO2_PER_PROMPT;
        const p = bucket.platforms[id] || { prompts: 0, co2: 0 };
        p.prompts += n;
        p.co2 += c;
        bucket.platforms[id] = p;
        bucket.prompts += n;
        bucket.aiCo2 += c;
      }
    }
    await chrome.storage.local.set({ stats });
    await updateBadge(stats);
  });
}

// ---------------------------------------------------------------------------
// Toolbar badge: today's grams, coloured against the daily budget.
// ---------------------------------------------------------------------------
function badgeText(g) {
  if (g < 0.05) return '';
  if (g < 10) return g.toFixed(1);
  if (g < 1000) return String(Math.round(g));
  if (g < 10000) return `${(g / 1000).toFixed(1)}k`;
  return `${Math.round(g / 1000)}k`;
}

async function updateBadge(stats) {
  const { settings: raw } = await chrome.storage.local.get('settings');
  const settings = sanitizeSettings(raw);
  const today = currentToday(stats);
  const g = bucketCo2(today);
  const ratio = g / settings.dailyBudget;

  await chrome.action.setBadgeText({ text: settings.showBadge ? badgeText(g) : '' });
  await chrome.action.setBadgeBackgroundColor({
    color: ratio >= 1 ? '#e5484d' : ratio >= 0.75 ? '#f5a524' : '#12a150',
  });
  if (chrome.action.setBadgeTextColor) {
    await chrome.action.setBadgeTextColor({ color: '#ffffff' });
  }
  await chrome.action.setTitle({
    title: `BitGreen: ${g.toFixed(g < 10 ? 2 : 0)} g CO₂ today (budget ${settings.dailyBudget} g)`,
  });
}

function refresh() {
  return serialized(async () => {
    const before = await chrome.storage.local.get('stats');
    const stats = rollover(await loadStats());
    if (JSON.stringify(before.stats) !== JSON.stringify(stats)) {
      await chrome.storage.local.set({ stats });
    }
    await updateBadge(stats);
  });
}

// ---------------------------------------------------------------------------
// Event listeners (registered synchronously at top level, as MV3 requires).
// ---------------------------------------------------------------------------
chrome.runtime.onInstalled.addListener(async () => {
  // Never wipe data here: this also fires on updates and browser updates.
  await refresh();
  chrome.alarms.create('rollover', { periodInMinutes: 15 });
  injectIntoOpenAiTabs();
});

chrome.runtime.onStartup.addListener(() => {
  chrome.alarms.create('rollover', { periodInMinutes: 15 });
  refresh();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'rollover') refresh();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.settings) refresh();
});

chrome.webRequest.onCompleted.addListener(
  (details) => {
    // Ignore requests not made by a page (extensions, browser) and cache hits.
    if (details.tabId < 0 || details.fromCache) return;
    const header = details.responseHeaders?.find((h) => h.name.toLowerCase() === 'content-length');
    if (!header) return;
    const bytes = Number.parseInt(header.value, 10);
    if (!Number.isFinite(bytes) || bytes <= 0) return;
    pending.bytes += bytes;
    pending.requests += 1;
    scheduleFlush();
  },
  { urls: ['<all_urls>'] },
  ['responseHeaders'],
);

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) return false;

  if (message?.type === 'AI_PROMPT') {
    // Trust the sender's URL, not anything the page could put in the message.
    const id = platformForUrl(sender.tab?.url || sender.url);
    if (!id) {
      sendResponse({ ok: false });
      return false;
    }
    pending.prompts[id] = (pending.prompts[id] || 0) + 1;
    scheduleFlush();
    sendResponse({ ok: true });
    return false;
  }

  if (message?.type === 'RESET_STATS') {
    serialized(async () => {
      pending = { bytes: 0, requests: 0, prompts: {} };
      let stats;
      if (message.scope === 'today') {
        stats = rollover(await loadStats());
        stats.today = emptyBucket({ date: todayKey() });
      } else {
        stats = emptyStats();
      }
      await chrome.storage.local.set({ stats });
      await updateBadge(stats);
    }).then(
      () => sendResponse({ ok: true }),
      (err) => sendResponse({ ok: false, error: String(err) }),
    );
    return true; // async response
  }

  return false;
});

// Content scripts only load on page load, so after install/update the AI tabs
// that are already open would not be tracked until refreshed. Inject now.
async function injectIntoOpenAiTabs() {
  const cs = chrome.runtime.getManifest().content_scripts?.[0];
  if (!cs?.js?.length) return;
  try {
    const tabs = await chrome.tabs.query({ url: cs.matches });
    await Promise.all(
      tabs.map((tab) =>
        chrome.scripting
          .executeScript({ target: { tabId: tab.id }, files: cs.js })
          .catch(() => {}),
      ),
    );
  } catch {
    // Not fatal: tracking starts after the next reload of those tabs.
  }
}
