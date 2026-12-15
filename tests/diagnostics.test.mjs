import assert from 'node:assert/strict';
import {setImmediate} from 'node:timers/promises';
import test from 'node:test';
import {sentryEndpoint} from '../public/diagnostics-transport.mjs';

const fixture = new URL('https://sentry.travelwithmoo.com/1');
fixture.username = 'fixture';
const dsn = fixture.href;

test('only the dedicated HTTPS ingest host and a public key are accepted', () => {
  const endpoint = sentryEndpoint(dsn);
  assert.equal(endpoint.pathname, '/api/1/envelope/');
  assert.equal(sentryEndpoint(''), null);
  for (const changes of [
    {protocol: 'http:'},
    {hostname: 'example.test'},
    {password: 'fixture'},
    {search: '?query=data'},
  ]) {
    assert.equal(sentryEndpoint(Object.assign(new URL(dsn), changes)), null);
  }
});

const preference = 'travelwithmoo.diagnostics.v1';

async function loadPage(t, {dsn, savedChoice, gpc = false, storageThrows = false} = {}) {
  const choice = Object.assign(new EventTarget(), {checked: false, disabled: false});
  const status = {hidden: true};
  const settings = {
    hidden: true,
    querySelector: selector => selector === 'input' ? choice : status,
  };
  const page = new EventTarget();
  const reports = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url === '/diagnostics-config.json') {
      return {ok: true, json: async () => ({publicSentryDsn: dsn})};
    }
    reports.push({url, options});
    return {ok: true};
  });
  const globals = {
    document: {querySelector: () => settings},
    navigator: {globalPrivacyControl: gpc},
    localStorage: {
      getItem: () => {
        if (storageThrows) throw new Error('blocked');
        return savedChoice;
      },
      setItem: (key, value) => {
        assert.equal(key, preference);
        savedChoice = value;
      },
    },
    window: page,
  };
  for (const [key, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, {value, configurable: true});
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else delete globalThis[key];
    });
  }
  await import(`../public/diagnostics.mjs?case=${crypto.randomUUID()}`);
  await setImmediate();
  return {
    choice, settings, status, reports,
    choose(checked) {
      choice.checked = checked;
      choice.dispatchEvent(new Event('change'));
    },
    failure(type) {
      const event = Object.assign(new Event(type), {
        message: 'sensitive message', filename: 'https://example.test/private',
        reason: {email: 'private@example.test'},
      });
      page.dispatchEvent(event);
    },
    withdrawElsewhere() {
      savedChoice = 'decline';
      page.dispatchEvent(Object.assign(new Event('storage'), {key: preference}));
    },
  };
}

test('unconfigured diagnostics stay hidden and never send', async t => {
  const page = await loadPage(t, {savedChoice: 'allow'});
  page.failure('error');
  assert.equal(page.settings.hidden, true);
  assert.deepEqual(page.reports, []);
});

test('opt-in sends fixed categories only, explicit decline and withdrawal stop reporting', async t => {
  const page = await loadPage(t, {dsn});
  assert.equal(page.settings.hidden, false);
  assert.equal(page.choice.checked, false);
  page.failure('error');
  page.choose(false);
  page.failure('error');
  assert.equal(page.reports.length, 0);

  page.choose(true);
  assert.equal(page.status.textContent, '');
  page.failure('error');
  page.failure('error');
  assert.equal(page.reports.length, 1);
  const [{url, options}] = page.reports;
  assert.equal(url.origin, 'https://sentry.travelwithmoo.com');
  const [header, item, payload] = options.body.split('\n').map(JSON.parse);
  assert.match(header.event_id, /^[0-9a-f]{32}$/);
  assert.deepEqual(item, {type: 'event'});
  assert.deepEqual(payload, {
    event_id: header.event_id, platform: 'javascript', level: 'error',
    message: 'Travel With Moo browser error',
  });
  assert.equal(options.credentials, 'omit');
  assert.equal(options.referrerPolicy, 'no-referrer');
  assert.equal(options.redirect, 'error');

  page.choose(false);
  assert.equal(options.signal.aborted, true);
  page.failure('unhandledrejection');
  assert.equal(page.reports.length, 1);
  page.choose(true);
  page.withdrawElsewhere();
  page.failure('unhandledrejection');
  assert.equal(page.choice.checked, false);
  assert.equal(page.reports.length, 1);
});

test('Global Privacy Control overrides saved consent', async t => {
  const page = await loadPage(t, {dsn, gpc: true, savedChoice: 'allow'});
  page.failure('unhandledrejection');
  assert.equal(page.choice.disabled, true);
  assert.match(page.status.textContent, /Global Privacy Control/);
  assert.equal(page.choice.checked, false);
  assert.deepEqual(page.reports, []);
});

test('blocked storage fails closed', async t => {
  const page = await loadPage(t, {dsn, storageThrows: true});
  page.failure('error');
  assert.equal(page.choice.disabled, true);
  assert.deepEqual(page.reports, []);
});

test('a rejected promise emits its fixed category without inspecting the rejection', async t => {
  const page = await loadPage(t, {dsn, savedChoice: 'allow'});
  page.failure('unhandledrejection');
  const [{options}] = page.reports;
  const [, , event] = options.body.split('\n').map(JSON.parse);
  assert.deepEqual(Object.keys(event).sort(), ['event_id', 'level', 'message', 'platform']);
  assert.equal(event.message, 'Travel With Moo unhandled promise rejection');
});
