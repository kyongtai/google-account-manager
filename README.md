# Google Account Manager

A single-user web app for organizing Google accounts the owner legitimately controls.

## Architecture

- Cloudflare Workers serves the API and static web interface.
- Cloudflare D1 stores account metadata: email, alias, creation date, status, and memo.
- Cloudflare Access restricts the site to the owner's Cloudflare login email.
- The Worker independently validates the Cloudflare Access JWT and checks the allowed email.
- Passwords, one-time codes, and Google authentication tokens are not stored.
- GitHub contains source code only. Never commit account records, secrets, or database exports.

## Current web app

- Responsive interface for Mac and iPhone browsers.
- Add, edit, search, and delete account metadata.
- D1 schema: `worker/schema.sql`
- Worker API: `worker/src/index.ts`
- Static frontend: `web/`
- Cloudflare configuration: `wrangler.toml`

## Deployment setup

The app is not deployed yet. Use the existing Cloudflare account:

1. In Cloudflare Dashboard, open **Workers & Pages → D1 SQL Database** and create a database named `google-account-manager`.
2. Open that database's **Console** and execute the complete contents of `worker/schema.sql`.
3. Copy the database ID into `wrangler.toml` as `database_id`.
4. In **Zero Trust → Access → Applications**, create a **Self-hosted** application for the final app hostname. Add an **Allow** policy with the email `kyongtai@gmail.com` as the only Include identity. Do not add a broad Everyone policy.
5. Copy the Access application's **AUD** value. Set `TEAM_DOMAIN` to the Cloudflare Zero Trust team name (the part before `.cloudflareaccess.com`) and `ACCESS_AUD` to that AUD value in `wrangler.toml`.
6. Set the Worker variable `ALLOWED_EMAIL` to the owner's Cloudflare login email in the Worker **Settings → Variables and Secrets**. Keep the email out of GitHub.
7. Deploy the Worker and static assets using Wrangler. Verify that the app redirects unauthenticated visitors to Access and that the authorized account can load the account list.

Do not put Cloudflare API tokens or other secrets in GitHub. The `ALLOWED_EMAIL` value must be configured in Cloudflare, not committed to this repository.

## Legacy macOS prototype

The original Swift/macOS prototype and its build scripts remain in the repository for reference. The active direction is the Cloudflare web app; the macOS prototype is not required for web deployment.
