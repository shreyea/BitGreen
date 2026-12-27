import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AI_CO2_PER_PROMPT,
  AI_PLATFORMS,
  BUDGET_MAX,
  BUDGET_MIN,
  EPA_URL,
  FACTORS,
  bucketCo2,
  currentToday,
  emptyStats,
  equivalents,
  platformName,
  sanitizeSettings,
  sanitizeStats,
} from '../shared/model.js';
import { AuditError, auditActiveTab } from './audit.js';
import {
  co2Text,
  daysSince,
  formatBytes,
  formatCo2,
  formatDate,
  formatDistance,
  formatNumber,
  formatSmall,
  formatWater,
} from './utils.js';

const REPO_URL = 'https://github.com/shreyea/BitGreen';
const SUPPORT_URL = 'https://www.buymeacoffee.com/shreyea';
const PHANTOM_TAB_THRESHOLD = 10;

const openTab = (url) => chrome.tabs.create({ url });

function useExtensionState() {
  const [state, setState] = useState({ loaded: false, stats: emptyStats(), settings: sanitizeSettings() });
  const [tabCount, setTabCount] = useState(0);

  const sync = useCallback(async () => {
    const data = await chrome.storage.local.get(['stats', 'settings']);
    setState({
      loaded: true,
      stats: sanitizeStats(data.stats) || emptyStats(),
      settings: sanitizeSettings(data.settings),
    });
  }, []);

  useEffect(() => {
    sync();
    // Count tabs that are actually loaded (discarded tabs use no CPU).
    chrome.tabs.query({}).then((tabs) => setTabCount(tabs.filter((t) => !t.discarded).length));
    const onChanged = (changes, area) => {
      if (area === 'local' && (changes.stats || changes.settings)) sync();
    };
    chrome.storage.onChanged.addListener(onChanged);
    return () => chrome.storage.onChanged.removeListener(onChanged);
  }, [sync]);

  return { ...state, tabCount };
}

export default function App() {
  const { loaded, stats, settings, tabCount } = useExtensionState();
  const [view, setView] = useState('today');
  const [showSettings, setShowSettings] = useState(false);
  const [tipDismissed, setTipDismissed] = useState(false);

  const bucket = view === 'today' ? currentToday(stats) : stats.allTime;

  return (
    <div className="app">
      <header className="header">
        <img src="/icons/icon48.png" alt="" className="logo" width="28" height="28" />
        <div className="brand">
          <h1>BitGreen</h1>
          <p>Digital carbon tracker</p>
        </div>
        <button
          type="button"
          className={`icon-btn ${showSettings ? 'active' : ''}`}
          aria-label={showSettings ? 'Close settings' : 'Settings'}
          aria-expanded={showSettings}
          onClick={() => setShowSettings((s) => !s)}
        >
          {showSettings ? '✕' : '⚙'}
        </button>
      </header>

      {showSettings ? (
        <Settings settings={settings} stats={stats} onClose={() => setShowSettings(false)} />
      ) : (
        <main aria-busy={!loaded}>
          {tabCount > PHANTOM_TAB_THRESHOLD && !tipDismissed && (
            <div className="notice" role="status">
              <div>
                <strong>{tabCount} tabs open.</strong> Background tabs keep using memory and CPU.
                Close the ones you don't need.
              </div>
              <button type="button" className="notice-close" aria-label="Dismiss" onClick={() => setTipDismissed(true)}>
                ✕
              </button>
            </div>
          )}

          <div className="segmented" role="tablist" aria-label="Time range">
            {[
              ['today', 'Today'],
              ['all', 'All time'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={view === id}
                className={view === id ? 'selected' : ''}
                onClick={() => setView(id)}
              >
                {label}
              </button>
            ))}
          </div>

          <Hero bucket={bucket} view={view} settings={settings} />
          <Breakdown bucket={bucket} />
          <Equivalents bucket={bucket} />
          <AiUsage bucket={bucket} />
          <PageAudit />
        </main>
      )}

      <footer className="footer">
        <span>Estimates, not measurements</span>
        <span className="dot">·</span>
        <button type="button" className="link" onClick={() => openTab(`${REPO_URL}#methodology`)}>
          Methodology
        </button>
        <span className="dot">·</span>
        <button type="button" className="link coffee" onClick={() => openTab(SUPPORT_URL)}>
          ☕ Support
        </button>
      </footer>
    </div>
  );
}

function Hero({ bucket, view, settings }) {
  const total = bucketCo2(bucket);
  const { value, unit } = formatCo2(total);
  const budget = settings.dailyBudget;
  const ratio = total / budget;
  const level = ratio >= 1 ? 'over' : ratio >= 0.75 ? 'warn' : 'ok';

  return (
    <section className="hero" aria-label="Carbon footprint">
      <div className="hero-label">CO₂ {view === 'today' ? 'today' : 'all time'}</div>
      <div className={`hero-value ${view === 'today' ? level : 'ok'}`}>
        {value}
        <span className="unit">{unit}</span>
      </div>
      {view === 'today' ? (
        <>
          <div
            className="bar"
            role="progressbar"
            aria-label="Daily goal used"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.min(100, Math.round(ratio * 100))}
          >
            <div className={`bar-fill ${level}`} style={{ width: `${Math.min(100, ratio * 100)}%` }} />
          </div>
          <div className="hero-sub">
            {ratio >= 1
              ? `Over your ${co2Text(budget)} daily goal by ${co2Text(total - budget)}`
              : `${formatNumber(ratio * 100, 0)}% of your ${co2Text(budget)} daily goal`}
          </div>
        </>
      ) : (
        <div className="hero-sub">
          Since {formatDate(bucket.since)} · avg {co2Text(total / daysSince(bucket.since))}/day
        </div>
      )}
    </section>
  );
}

function Breakdown({ bucket }) {
  return (
    <div className="breakdown">
      <div className="stat">
        <div className="stat-label">🌐 Browsing</div>
        <div className="stat-value">{co2Text(bucket.netCo2)}</div>
        <div className="stat-sub">
          {formatBytes(bucket.bytes)} · {formatNumber(bucket.requests)} requests
        </div>
      </div>
      <div className="stat">
        <div className="stat-label">🤖 AI prompts</div>
        <div className="stat-value">{co2Text(bucket.aiCo2)}</div>
        <div className="stat-sub">
          {formatNumber(bucket.prompts)} prompt{bucket.prompts === 1 ? '' : 's'}
        </div>
      </div>
    </div>
  );
}

function Equivalents({ bucket }) {
  const eq = equivalents(bucketCo2(bucket), bucket.prompts);
  const cards = [
    { icon: '🚗', value: formatDistance(eq.drivingMeters), label: 'driven in a gasoline car' },
    { icon: '💧', value: formatWater(eq.waterMl), label: 'water to cool AI servers' },
    { icon: '🔋', value: formatSmall(eq.phoneCharges), label: 'smartphone charges' },
    { icon: '🌳', value: formatSmall(eq.treeDays), label: "days of a tree's CO₂ uptake" },
  ];
  return (
    <section aria-label="What that equals">
      <h2 className="section-title">That's about</h2>
      <div className="cards">
        {cards.map((c) => (
          <div className="card" key={c.label}>
            <div className="card-value">
              <span aria-hidden="true">{c.icon}</span> {c.value}
            </div>
            <div className="card-label">{c.label}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

function AiUsage({ bucket }) {
  const rows = Object.entries(bucket.platforms || {})
    .filter(([, p]) => p?.prompts > 0)
    .sort((a, b) => b[1].prompts - a[1].prompts);
  const max = rows[0]?.[1].prompts || 1;

  return (
    <section className="panel" aria-label="AI usage">
      <h2 className="section-title">AI usage</h2>
      {rows.length === 0 ? (
        <p className="empty">
          No prompts yet. BitGreen counts prompts you send on{' '}
          {AI_PLATFORMS.slice(0, 4)
            .map((p) => p.name)
            .join(', ')}{' '}
          and more.
        </p>
      ) : (
        <ul className="ai-list">
          {rows.map(([id, p]) => (
            <li key={id}>
              <div className="ai-row">
                <span className="ai-name">{platformName(id)}</span>
                <span className="ai-meta">
                  {formatNumber(p.prompts)} · {co2Text(p.co2)}
                </span>
              </div>
              <div className="mini-bar">
                <div style={{ width: `${(p.prompts / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PageAudit() {
  const [status, setStatus] = useState('idle'); // idle | running | done | error
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const run = async () => {
    setStatus('running');
    setError('');
    try {
      setResult(await auditActiveTab());
      setStatus('done');
    } catch (err) {
      setError(err instanceof AuditError ? err.message : 'Something went wrong while scanning this page.');
      setStatus('error');
    }
  };

  return (
    <section className="panel" aria-label="Page scan" aria-live="polite">
      <div className="panel-head">
        <h2 className="section-title">This page</h2>
        {status === 'done' && (
          <button type="button" className="link" onClick={run}>
            Rescan
          </button>
        )}
      </div>

      {status === 'done' && result ? (
        <div className="audit">
          <div className={`grade grade-${result.grade.replace('+', 'plus')}`} aria-label={`Rating ${result.grade}`}>
            {result.grade}
          </div>
          <div className="audit-body">
            <div className="audit-host" title={result.host}>
              {result.host}
            </div>
            <div className="audit-line">
              {co2Text(result.co2)} per visit · {formatBytes(result.bytes)}
              {result.hidden > 0 ? '+' : ''} · {formatNumber(result.requests)} requests
            </div>
            <div className="audit-line">
              DOM: {formatNumber(result.nodes)} elements, depth {result.maxDepth} ·{' '}
              <span className={`dom-${result.domLevel}`}>{result.domLevel}</span>
            </div>
            <div className="audit-tip">{result.tip}</div>
            {!result.complete && <div className="audit-note">Page was still loading; rescan for full results.</div>}
          </div>
        </div>
      ) : (
        <>
          {status === 'error' && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button type="button" className="primary" onClick={run} disabled={status === 'running'}>
            {status === 'running' ? 'Scanning…' : status === 'error' ? 'Try again' : 'Scan page footprint'}
          </button>
        </>
      )}
    </section>
  );
}

function ConfirmButton({ children, confirmText, onConfirm, className = '' }) {
  const [armed, setArmed] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const click = () => {
    if (armed) {
      clearTimeout(timer.current);
      setArmed(false);
      onConfirm();
      return;
    }
    setArmed(true);
    timer.current = setTimeout(() => setArmed(false), 3000);
  };

  return (
    <button type="button" className={`danger ${armed ? 'armed' : ''} ${className}`} onClick={click}>
      {armed ? confirmText : children}
    </button>
  );
}

function Settings({ settings, stats, onClose }) {
  const [budget, setBudget] = useState(String(settings.dailyBudget));
  const [message, setMessage] = useState('');

  useEffect(() => setBudget(String(settings.dailyBudget)), [settings.dailyBudget]);

  const parsed = Number(budget);
  const budgetValid = budget.trim() !== '' && Number.isFinite(parsed) && parsed >= BUDGET_MIN && parsed <= BUDGET_MAX;

  const save = (patch) => chrome.storage.local.set({ settings: sanitizeSettings({ ...settings, ...patch }) });

  const saveBudget = async (e) => {
    e.preventDefault();
    if (!budgetValid) return;
    await save({ dailyBudget: Math.round(parsed * 10) / 10 });
    setMessage('Budget saved.');
  };

  const reset = async (scope) => {
    const res = await chrome.runtime.sendMessage({ type: 'RESET_STATS', scope }).catch(() => null);
    setMessage(res?.ok ? (scope === 'today' ? "Today's data cleared." : 'All data cleared.') : 'Could not reset. Try again.');
  };

  return (
    <main className="settings">
      <form className="field" onSubmit={saveBudget}>
        <label htmlFor="budget">Daily CO₂ goal (grams)</label>
        <div className="field-row">
          <input
            id="budget"
            type="number"
            inputMode="decimal"
            min={BUDGET_MIN}
            max={BUDGET_MAX}
            step="any"
            value={budget}
            aria-invalid={!budgetValid}
            onChange={(e) => {
              setBudget(e.target.value);
              setMessage('');
            }}
          />
          <button type="submit" className="primary small" disabled={!budgetValid || parsed === settings.dailyBudget}>
            Save
          </button>
        </div>
        <p className={`hint ${budgetValid ? '' : 'invalid'}`}>
          {budgetValid
            ? 'A personal goal, not an official limit. Typical browsing is 50–300 g a day; video uses the most.'
            : `Enter a number between ${BUDGET_MIN} and ${formatNumber(BUDGET_MAX)}.`}
        </p>
      </form>

      <label className="toggle">
        <input type="checkbox" checked={settings.showBadge} onChange={(e) => save({ showBadge: e.target.checked })} />
        <span>Show today's grams on the toolbar icon</span>
      </label>

      <div className="field">
        <div className="label">Data</div>
        <p className="hint">
          Tracking since {formatDate(stats.allTime.since)}. Everything stays on this device; nothing is sent anywhere.
        </p>
        <div className="field-row">
          <ConfirmButton confirmText="Click to confirm" onConfirm={() => reset('today')}>
            Reset today
          </ConfirmButton>
          <ConfirmButton confirmText="Click to confirm" onConfirm={() => reset('all')}>
            Reset all data
          </ConfirmButton>
        </div>
      </div>

      {message && (
        <p className="success" role="status">
          {message}
        </p>
      )}

      <details className="method">
        <summary>How estimates work</summary>
        <ul>
          <li>
            <strong>Browsing:</strong> bytes downloaded × Sustainable Web Design model (~0.15 g CO₂ per MB).
            Cached files aren't counted.
          </li>
          <li>
            <strong>AI prompts:</strong> ~{FACTORS.aiWhPerPrompt} Wh each × {FACTORS.gridGPerWh * 1000} g/kWh grid ≈{' '}
            {AI_CO2_PER_PROMPT.toFixed(2)} g CO₂ and up to {FACTORS.aiWaterMlPerPrompt} ml of water.
          </li>
          <li>
            <strong>Equivalents</strong> (
            <button type="button" className="link" onClick={() => openTab(EPA_URL)}>
              US EPA
            </button>
            ): gasoline car 393 g/mile ({formatNumber(FACTORS.carGPerKm, 0)} g/km), smartphone charge{' '}
            {FACTORS.phoneChargeG} g, urban tree 0.060 t/year ({formatNumber(FACTORS.treeGPerDay, 0)} g/day).
          </li>
          <li>The daily budget is a personal goal you set, not an official limit.</li>
          <li>Prompt text is never read or stored. Only a count per site.</li>
        </ul>
      </details>

      <button type="button" className="secondary" onClick={onClose}>
        Done
      </button>
    </main>
  );
}
