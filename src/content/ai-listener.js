// BitGreen AI prompt detector.
// Runs only on the AI chat sites listed in manifest.json. A prompt is counted
// when the user submits a non-empty message (Enter or the send button) and the
// composer is cleared afterwards, which is how every chat UI confirms a send.
// No prompt text ever leaves the page: only a "prompt sent" ping is reported.

(() => {
  const KEY = '__bitgreenAiListener';
  // Replace any previous copy (e.g. an orphaned script after an extension update).
  try {
    window[KEY]?.teardown?.();
  } catch {
    /* ignore */
  }

  const COMPOSER = 'textarea, [contenteditable="true"], [contenteditable=""], [role="textbox"]';
  const SEND_BUTTON = [
    'button[data-testid="send-button"]',
    'button[data-testid*="send" i]',
    'button[aria-label*="send" i]',
    'button[aria-label*="submit" i]',
  ].join(',');
  const DEDUPE_MS = 1500;
  const CONFIRM_TIMEOUT_MS = 2500;
  const CONFIRM_INTERVAL_MS = 200;

  let lastReport = 0;
  let pendingCheck = null;

  const isAlive = () => {
    try {
      return Boolean(chrome.runtime?.id);
    } catch {
      return false;
    }
  };

  const textOf = (el) => {
    if (!el) return '';
    const raw = 'value' in el && typeof el.value === 'string' ? el.value : el.innerText || '';
    return raw.trim();
  };

  function report() {
    if (!isAlive()) {
      teardown();
      return;
    }
    const now = Date.now();
    if (now - lastReport < DEDUPE_MS) return;
    lastReport = now;
    try {
      chrome.runtime.sendMessage({ type: 'AI_PROMPT' }, () => void chrome.runtime.lastError);
    } catch {
      teardown(); // extension was reloaded; this copy is orphaned
    }
  }

  /** Report once the composer has been emptied (or replaced) by the app. */
  function confirmSent(composer, before) {
    if (pendingCheck) clearInterval(pendingCheck);
    const started = Date.now();
    pendingCheck = setInterval(() => {
      const gone = !composer.isConnected;
      const now = textOf(composer);
      const cleared = gone || now.length === 0 || now.length < before.length / 2;
      if (cleared) {
        clearInterval(pendingCheck);
        pendingCheck = null;
        report();
      } else if (Date.now() - started > CONFIRM_TIMEOUT_MS) {
        clearInterval(pendingCheck); // Enter inserted a newline, or send was blocked
        pendingCheck = null;
      }
    }, CONFIRM_INTERVAL_MS);
  }

  function onKeyDown(e) {
    if (e.key !== 'Enter' || e.shiftKey || e.altKey || e.repeat) return;
    if (e.isComposing || e.keyCode === 229) return; // IME composition (CJK input)
    const composer = e.target?.closest?.(COMPOSER);
    if (!composer) return;
    const before = textOf(composer);
    if (!before) return;
    confirmSent(composer, before);
  }

  function findComposerNear(button) {
    let node = button.parentElement;
    for (let i = 0; node && i < 8; i++, node = node.parentElement) {
      const found = node.querySelector(COMPOSER);
      if (found) return found;
    }
    return null;
  }

  function onClick(e) {
    const button = e.target?.closest?.('button');
    if (!button || button.disabled || button.getAttribute('aria-disabled') === 'true') return;
    const isSend =
      button.matches(SEND_BUTTON) ||
      (button.type === 'submit' && button.form?.querySelector(COMPOSER));
    if (!isSend) return;

    const composer = findComposerNear(button);
    const before = textOf(composer);
    if (composer && before) confirmSent(composer, before);
    else if (!composer) report(); // explicit send button with no composer we can see
  }

  window.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('click', onClick, true);

  function teardown() {
    window.removeEventListener('keydown', onKeyDown, true);
    document.removeEventListener('click', onClick, true);
    if (pendingCheck) clearInterval(pendingCheck);
    if (window[KEY]?.teardown === teardown) delete window[KEY];
  }

  window[KEY] = { teardown };
})();
