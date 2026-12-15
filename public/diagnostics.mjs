import {sendDiagnostic, sentryEndpoint} from './diagnostics-transport.mjs';

const preference = 'travelwithmoo.diagnostics.v1';

async function startDiagnostics() {
  const response = await fetch('/diagnostics-config.json', {cache: 'no-store'});
  if (!response.ok) return;

  const {publicSentryDsn} = await response.json();
  const endpoint = sentryEndpoint(publicSentryDsn);
  if (!endpoint) return;

  const settings = document.querySelector('#diagnostics');
  const choice = settings.querySelector('input');
  const status = settings.querySelector('small');
  const sent = new Set();
  let controller;
  let storageFailed = false;

  function syncConsent() {
    const blocked = navigator.globalPrivacyControl === true;
    let allowed = false;
    try {
      allowed = !blocked && !storageFailed && localStorage.getItem(preference) === 'allow';
    } catch {
      storageFailed = true;
    }
    choice.checked = allowed;
    choice.disabled = blocked || storageFailed;
    status.hidden = !choice.disabled;
    status.textContent = blocked
      ? 'Diagnostics are off because Global Privacy Control is enabled.'
      : storageFailed
        ? 'Diagnostics are off because this browser blocks preference storage.'
        : '';

    if (!allowed) {
      controller?.abort();
      controller = undefined;
    }
    return allowed;
  }

  choice.addEventListener('change', () => {
    try {
      if (navigator.globalPrivacyControl !== true) {
        localStorage.setItem(preference, choice.checked ? 'allow' : 'decline');
      }
    } catch {
      storageFailed = true;
    }
    syncConsent();
  });

  window.addEventListener('storage', event => {
    if (event.key === preference || event.key === null) syncConsent();
  });

  for (const category of ['error', 'unhandledrejection']) {
    window.addEventListener(category, () => {
      if (!syncConsent() || sent.has(category)) return;
      sent.add(category);
      controller ??= new AbortController();
      sendDiagnostic(endpoint, category, controller.signal).catch(() => {});
    });
  }

  syncConsent();
  settings.hidden = false;
}

startDiagnostics().catch(() => {});
