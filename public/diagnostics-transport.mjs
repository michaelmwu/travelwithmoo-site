export function sentryEndpoint(dsn) {
  try {
    const url = new URL(dsn);
    if (url.origin !== 'https://sentry.travelwithmoo.com' ||
        !/^[a-zA-Z0-9]+$/.test(url.username) || url.password ||
        url.search || url.hash || !/^\/[1-9]\d*\/?$/.test(url.pathname)) {
      return null;
    }
    const project = url.pathname.split('/')[1];
    return new URL(`/api/${project}/envelope/?sentry_key=${url.username}&sentry_version=7`, url.origin);
  } catch {
    return null;
  }
}

const categories = new Map([
  ['error', 'Travel With Moo browser error'],
  ['unhandledrejection', 'Travel With Moo unhandled promise rejection'],
]);

export function sendDiagnostic(endpoint, category, signal) {
  const message = categories.get(category);
  if (!endpoint || !message) return;

  const eventId = crypto.randomUUID().replaceAll('-', '');
  const body = [
    JSON.stringify({event_id: eventId}),
    JSON.stringify({type: 'event'}),
    JSON.stringify({event_id: eventId, platform: 'javascript', level: 'error', message}),
  ].join('\n');

  return fetch(endpoint, {
    method: 'POST',
    body,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    signal,
    headers: {'Content-Type': 'text/plain;charset=UTF-8'},
  });
}
