// Page footprint scanner. `scanPage` is serialized and run inside the active
// tab with chrome.scripting, so it must be fully self-contained.

const RESTRICTED = /^(chrome|edge|brave|opera|vivaldi|about|chrome-extension|devtools|view-source):/i;
const STORE_HOSTS = ['chromewebstore.google.com', 'chrome.google.com', 'microsoftedge.microsoft.com'];

// SWD v4 grams of CO2 per byte, matching the library the background uses.
const G_PER_BYTE = 0.1482 / 1e6;

function scanPage() {
  const nodes = document.getElementsByTagName('*').length;

  // Max DOM depth without recursion (deep pages would blow the stack).
  let maxDepth = 0;
  const stack = document.documentElement ? [[document.documentElement, 1]] : [];
  let visited = 0;
  while (stack.length && visited < 200000) {
    const [el, depth] = stack.pop();
    visited++;
    if (depth > maxDepth) maxDepth = depth;
    for (let c = el.firstElementChild; c; c = c.nextElementSibling) stack.push([c, depth + 1]);
  }

  const nav = performance.getEntriesByType('navigation')[0];
  const resources = performance.getEntriesByType('resource');
  let bytes = nav ? nav.transferSize || nav.encodedBodySize || 0 : 0;
  let hidden = 0; // cross-origin resources that don't expose their size
  for (const r of resources) {
    const size = r.transferSize || r.encodedBodySize || 0;
    if (size === 0 && r.responseStatus !== 304) hidden++;
    bytes += size;
  }

  return {
    host: location.hostname,
    nodes,
    maxDepth,
    requests: resources.length + 1,
    bytes,
    hidden,
    images: document.images.length,
    scripts: document.scripts.length,
    complete: document.readyState === 'complete',
  };
}

// Sustainable Web Design digital carbon rating thresholds (g CO2 per view).
const RATINGS = [
  ['A+', 0.04],
  ['A', 0.079],
  ['B', 0.145],
  ['C', 0.209],
  ['D', 0.278],
  ['E', 0.359],
  ['F', Infinity],
];

function domLevel(nodes, depth) {
  // Lighthouse flags > 800 nodes as a warning and > 1,400 or depth > 32 as heavy.
  if (nodes > 1400 || depth > 32) return 'heavy';
  if (nodes > 800) return 'moderate';
  return 'lean';
}

function tipFor(r) {
  if (r.bytes > 4e6) return 'Heavy page: large images, video or scripts. Blocking autoplay and trackers helps.';
  if (r.domLevel === 'heavy') return 'Very complex page: it keeps your CPU busier and drains battery faster.';
  if (r.requests > 150) return 'Lots of requests: often ads and trackers. A content blocker cuts most of them.';
  if (r.grade.startsWith('A')) return 'Nicely efficient page. 🌱';
  return 'Average footprint. Closing the tab when you\'re done saves background energy.';
}

export function interpret(raw) {
  const co2 = raw.bytes * G_PER_BYTE;
  const grade = RATINGS.find(([, max]) => co2 <= max)[0];
  const result = { ...raw, co2, grade, domLevel: domLevel(raw.nodes, raw.maxDepth) };
  result.tip = tipFor(result);
  return result;
}

export class AuditError extends Error {}

export async function auditActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw new AuditError('No active tab to scan.');

  const url = tab.url || tab.pendingUrl || '';
  let host = '';
  try {
    host = new URL(url).hostname;
  } catch {
    /* no url access: likely a browser page */
  }
  if (!url || RESTRICTED.test(url) || STORE_HOSTS.includes(host)) {
    throw new AuditError('Browser pages and the extension store can\'t be scanned. Open a website and try again.');
  }
  if (url.startsWith('file:')) {
    // Works only when "Allow access to file URLs" is enabled for the extension.
    const allowed = await chrome.extension.isAllowedFileSchemeAccess();
    if (!allowed) throw new AuditError('To scan local files, enable "Allow access to file URLs" for BitGreen in chrome://extensions.');
  }

  let injection;
  try {
    [injection] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: scanPage });
  } catch (err) {
    const msg = String(err?.message || err);
    if (/error page/i.test(msg)) throw new AuditError('This tab is showing an error page. Reload it and try again.');
    throw new AuditError('This page can\'t be scanned (it may be protected by the browser).');
  }
  if (!injection?.result) throw new AuditError('The page didn\'t respond. Reload it and try again.');
  return interpret(injection.result);
}
