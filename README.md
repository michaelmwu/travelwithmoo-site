# Travel With Moo

A static directory for travelwithmoo.com. The site uses plain HTML and CSS in `public/`.

## Cloudflare Pages

The `travelwithmoo` Pages project uses Direct Upload with `main` as its production branch.
From this checkout, deploy with an authenticated Wrangler CLI:

```sh
wrangler pages deploy public --project-name travelwithmoo --branch main
```

Manage the apex domain through the Pages project's Custom domains settings.

## Optional error diagnostics

The site has no server runtime. `SENTRY_DSN` is unused. To enable browser
diagnostics, provision the `travelwithmoo-site` project on Moo Sentry and
supply its public client DSN as `PUBLIC_SENTRY_DSN` through the scoped
deployment environment. Allow the website origin in Sentry and configure
ingestion to omit client IP addresses. The deployment script publishes the
public client configuration in the static output.

```sh
node scripts/deploy.mjs
```

Both the regular static upload and the script with no configured DSN leave
diagnostics disabled. For a Pages preview, pass the preview branch as the
script's first argument. Configure a preview origin separately if testing live
ingestion from it.

Visitors can opt in or withdraw at the bottom of the directory. Global Privacy
Control overrides the saved choice. Reports contain an event ID, a fixed
error category, platform, and severity. The browser submits at most one event
per category per page.

Run `node --test` for the local diagnostics tests. The tests intercept transport
and send no events to Moo Sentry.
