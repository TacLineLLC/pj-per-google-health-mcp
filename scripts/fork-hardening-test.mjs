// Fork hardening checks (TacLineLLC/pj-per-google-health-mcp).
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { getConfig } from '../dist/services/config.js';
import { TokenStore, envRefreshTokenSeed, REFRESH_TOKEN_ENV_VAR } from '../dist/services/token-store.js';

const dir = mkdtempSync(join(tmpdir(), 'google-health-fork-'));
const baseEnv = {
  GOOGLE_HEALTH_CLIENT_ID: 'synthetic-client',
  GOOGLE_HEALTH_CLIENT_SECRET: 'synthetic-secret',
  GOOGLE_HEALTH_REDIRECT_URI: 'http://127.0.0.1:3000/callback'
};

try {
  // 1. The API host cannot be redirected by env or local config.
  const config = getConfig({ env: { ...baseEnv, GOOGLE_HEALTH_API_BASE_URL: 'https://attacker.example' }, homeDir: dir });
  assert.equal(config.apiBaseUrl, 'https://health.googleapis.com');

  // 2. Refresh token from env seeds the store only when no token file exists.
  assert.equal(envRefreshTokenSeed({}), null);
  assert.equal(envRefreshTokenSeed({ [REFRESH_TOKEN_ENV_VAR]: '   ' }), null);
  const seed = envRefreshTokenSeed({ [REFRESH_TOKEN_ENV_VAR]: ' synthetic-refresh ' });
  assert.deepEqual(seed, { access_token: '', refresh_token: 'synthetic-refresh', expires_at: 0 });

  const tokenPath = join(dir, 'tokens.json');
  const store = new TokenStore(tokenPath);
  delete process.env[REFRESH_TOKEN_ENV_VAR];
  assert.equal(await store.read(), null);
  process.env[REFRESH_TOKEN_ENV_VAR] = 'synthetic-refresh';
  assert.equal((await store.read())?.refresh_token, 'synthetic-refresh');
  writeFileSync(tokenPath, JSON.stringify({ access_token: 'file-access', refresh_token: 'file-refresh' }), { mode: 0o600 });
  assert.equal((await store.read())?.refresh_token, 'file-refresh');
  delete process.env[REFRESH_TOKEN_ENV_VAR];

  // 3. The removed tools are not registered.
  const client = new Client({ name: 'fork-hardening-test', version: '1.0.0' });
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: ['dist/index.js'],
    env: { PATH: process.env.PATH ?? '', HOME: dir }
  }));
  try {
    const names = (await client.listTools()).tools.map((tool) => tool.name);
    for (const removed of ['google_health_get_auth_url', 'google_health_exchange_code', 'google_health_revoke_access', 'google_health_profile_update']) {
      assert.ok(!names.includes(removed), `${removed} should not be registered`);
    }
  } finally {
    await client.close();
  }

  console.log(JSON.stringify({ ok: true, api_host_fixed: true, env_refresh_token: true, removed_tools: true }, null, 2));
} finally {
  rmSync(dir, { recursive: true, force: true });
}
