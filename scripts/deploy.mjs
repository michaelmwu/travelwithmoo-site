import {spawnSync} from 'node:child_process';
import {cp, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sentryEndpoint} from '../public/diagnostics-transport.mjs';

const publicSentryDsn = process.env.PUBLIC_SENTRY_DSN?.trim();
if (publicSentryDsn && !sentryEndpoint(publicSentryDsn)) {
  console.error('PUBLIC_SENTRY_DSN must be a public client key for Moo Sentry.');
  process.exit(1);
}

const staging = await mkdtemp(join(tmpdir(), 'travelwithmoo-deploy-'));
try {
  const assets = join(staging, 'public');
  await cp(new URL('../public/', import.meta.url), assets, {recursive: true});
  if (publicSentryDsn) {
    await writeFile(join(assets, 'diagnostics-config.json'), JSON.stringify({publicSentryDsn}));
  }
  const result = spawnSync('wrangler', [
    'pages', 'deploy', assets, '--project-name', 'travelwithmoo-site',
    '--branch', process.argv[2] ?? 'main',
  ], {stdio: 'inherit', env: {...process.env, PUBLIC_SENTRY_DSN: undefined}});
  if (result.error) console.error('Could not start Wrangler.');
  process.exitCode = result.status ?? 1;
} finally {
  await rm(staging, {recursive: true, force: true});
}
