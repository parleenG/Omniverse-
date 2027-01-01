import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const port = 4179;
const baseUrl = `http://127.0.0.1:${port}`;

test('Vite serves the game shell and main gameplay module', { timeout: 20_000 }, async (t) => {
  const server = spawn(process.execPath, [
    'node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort',
  ], {
    stdio: 'ignore',
    env: { ...process.env, CI: '1' },
  });

  t.after(() => {
    if (!server.killed) server.kill('SIGTERM');
  });

  let response;
  let lastError;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (server.exitCode !== null) {
      throw new Error(`Vite exited before becoming ready (code ${server.exitCode}).`);
    }
    try {
      response = await fetch(baseUrl);
      if (response.ok) break;
      lastError = new Error(`Vite returned HTTP ${response.status}.`);
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  assert.ok(response?.ok, `Vite did not become ready: ${lastError?.message ?? 'no response'}`);
  const html = await response.text();
  assert.match(html, /<title>Omniverse Chronicles<\/title>/);
  assert.match(html, /src="\/src\/main\.ts"/);
  assert.match(html, /id="shipyard"/);
  assert.match(html, /id="destinations"/);

  const moduleResponse = await fetch(`${baseUrl}/src/main.ts`);
  assert.equal(moduleResponse.status, 200);
  const moduleSource = await moduleResponse.text();
  assert.match(moduleSource, /THREE/);
  assert.match(moduleSource, /createStarship|shipBuilt/);
});
