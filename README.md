# Travel With Moo

A static directory for travelwithmoo.com. The site uses plain HTML and CSS in `public/`.

## Cloudflare Pages

The `travelwithmoo` Pages project uses Direct Upload with `main` as its production branch.
From this checkout, deploy with an authenticated Wrangler CLI:

```sh
wrangler pages deploy public --project-name travelwithmoo --branch main
```

Manage the apex domain through the Pages project's Custom domains settings.
