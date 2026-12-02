# TacLine fork of google-health-mcp

Private fork of [davidmosiah/google-health-mcp](https://github.com/davidmosiah/google-health-mcp),
based on upstream commit `6f5b732ea8b06cd1381463fff72f48294315d5c7` (v0.8.0, 2026-11-05), hardened
for hosting as a stdio server in Arc Relay.

## What changed from upstream

1. **API host is fixed.** `GOOGLE_HEALTH_API_BASE_URL` (env or `~/.google-health-mcp/config.json`)
   no longer redirects requests. Upstream sent the Bearer token to whatever host it named.
2. **Four tools removed:** `google_health_get_auth_url`, `google_health_exchange_code`,
   `google_health_revoke_access` and `google_health_profile_update`. Their `explicit_user_intent`
   guard is a flag the calling model sets itself. Sign-in stays available from the CLI
   (`auth --manual`). Revoke access from your Google Account's third-party connections page.
3. **better-sqlite3 dropped.** The SQLite payload cache was never called upstream, and better-sqlite3
   was the only runtime dependency with an install script. The in-memory HTTP cache is unchanged
   and still skips authenticated requests.
4. **Advisories fixed through overrides:** `hono` 4.13.23 and `@hono/node-server` 2.1.11 (both pulled in
   by the MCP SDK), plus `cross-spawn` 7.1.2 for GHSA-ghv9-86vm-4v8m, which appeared after the first
   review. `npm audit` reports 0 vulnerabilities.
5. **Refresh token from the environment.** When no token file exists, `GOOGLE_HEALTH_REFRESH_TOKEN`
   seeds the token store and is exchanged for an access token on the first call. Arc Relay recreates
   the container on every start and mounts no volume, so the token file does not survive restarts.
   A token file, when present, always wins.

Tests: `npm test`. `scripts/fork-hardening-test.mjs` covers the changes above. The tests for the
removed cache and tools were deleted. `test:http-local-only` needs IPv6 loopback, so it fails in
sandboxes without it.

## Running it in Arc Relay

1. On a machine with a browser, sign in once:
   ```
   npm ci && npm run build
   GOOGLE_HEALTH_CLIENT_ID=... GOOGLE_HEALTH_CLIENT_SECRET=... \
   GOOGLE_HEALTH_REDIRECT_URI=http://127.0.0.1:3000/callback \
   node dist/index.js auth --manual
   ```
   Copy `refresh_token` from `~/.google-health-mcp/tokens.json`, then delete that file.
2. In Arc Relay, add a stdio (Docker) server built from this repo's `Dockerfile` (Node 22, runs as the
   unprivileged `node` user, no secrets in the image), with encrypted env vars
   `GOOGLE_HEALTH_CLIENT_ID`, `GOOGLE_HEALTH_CLIENT_SECRET`, `GOOGLE_HEALTH_REDIRECT_URI` and
   `GOOGLE_HEALTH_REFRESH_TOKEN`. Do not set `GOOGLE_HEALTH_SCOPES`, so only read-only scopes apply.
3. Move the Google OAuth app to **In production**. In Testing, Google expires refresh tokens after
   7 days.
