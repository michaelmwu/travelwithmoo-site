# Travel With Moo

A static directory for travelwithmoo.com. The site uses plain HTML and CSS in `public/`.

## Cloudflare Pages

The `travelwithmoo-site` Pages project is connected to this GitHub repository.
Cloudflare deploys `public/` automatically on every push to `main`, including
pull request merges. The static site requires no build command.

Check production builds in the Pages project's Deployments tab. Manage the
repository connection under Settings → Build → Git repository. Automatic
preview builds are disabled.

Manage the apex domain through the Pages project's Custom domains settings.

## Optional error diagnostics

The site has no server runtime. `SENTRY_DSN` is unused. To enable browser
diagnostics, provision the `travelwithmoo-site` project on Moo Sentry and
supply its public client DSN as `PUBLIC_SENTRY_DSN` through the scoped
deployment environment. Allow the website origin in Sentry and configure
ingestion to omit client IP addresses. For a manual deployment, the script
uses authenticated Wrangler to publish the public client configuration in
the static output.

```sh
node scripts/deploy.mjs
```

Automatic deployments and manual deployments with no configured DSN leave
diagnostics disabled. For a Pages preview, pass the preview branch as the
script's first argument. Configure a preview origin separately if testing live
ingestion from it.

Visitors can opt in or withdraw at the bottom of the directory. Global Privacy
Control overrides the saved choice. Reports contain an event ID, a fixed
error category, platform, and severity. The browser submits at most one event
per category per page.

Run `node --test` for the local diagnostics tests. The tests intercept transport
and send no events to Moo Sentry.
