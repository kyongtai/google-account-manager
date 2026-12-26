# Google Account Manager

A single-user web app for organizing Google accounts the owner legitimately controls.

## Architecture

- Cloudflare Workers serves the API and static web interface.
- Cloudflare D1 stores account metadata: email, alias, creation date, status, and memo.
- Cloudflare Access restricts the site to the owner's Cloudflare login email.
- The Worker validates the Cloudflare Access JWT and checks the configured allowed email.
- Passwords, one-time codes, and Google authentication tokens are not stored.
- GitHub contains source code only. Never commit account records, secrets, or database exports.

## Current web app

- Responsive interface for Mac and iPhone browsers.
- Add, edit, search, and delete account metadata.
- D1 schema: `worker/schema.sql`
- Worker API: `worker/src/index.ts`
- Static frontend: `web/`
- Cloudflare configuration template: `wrangler.toml`

## Deployment setup

The repository is the source of truth. Before deployment:

1. Create a D1 database named `google-account-manager` in the existing Cloudflare account.
2. Apply `worker/schema.sql` to that database.
3. Replace the placeholders in `wrangler.toml` with the D1 database ID, Cloudflare Access team name, Access application audience, and the owner's Cloudflare login email.
4. Configure a Cloudflare Access self-hosted application for the deployed hostname. Allow only the owner's login email.
5. Deploy the Worker and static assets using Wrangler.

Do not put Cloudflare API tokens or other secrets in GitHub. Configure secrets through the Cloudflare dashboard or Wrangler secrets.

## Legacy macOS prototype

The original Swift/macOS prototype and its build scripts remain in the repository for reference. The active direction is the Cloudflare web app; the macOS prototype is not required for web deployment.
