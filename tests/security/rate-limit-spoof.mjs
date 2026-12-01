// Checks that per-visitor rate limits can't be dodged by faking the X-Forwarded-For header.
//
// On Render, every request reaches the app through 3 proxies, and each one appends the address it saw:
//   X-Forwarded-For: <anything the visitor typed>, <visitor's real IP>, <Cloudflare>, <Render load balancer>
// The app trusts exactly 3 hops counted from the right, so the visitor's real IP is the entry those
// proxies wrote. Whatever the visitor puts on the left is never read.
//
// This test starts the app in hosted mode on this laptop and sends headers shaped like Render's, with a
// different fake entry on the left of every request. No Claude calls are made: the requests have no
// resume, so the server rejects them before Claude, but the rate limiter still counts them.
//
// Run: node tests/security/rate-limit-spoof.mjs
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 3599;
const base = `http://127.0.0.1:${PORT}`;
const CLOUDFLARE = '172.70.1.1';
const LOAD_BALANCER = '10.0.0.5';

const server = spawn(process.execPath, [path.join(root, 'app/server.js')], {
  // RENDER=1 turns on hosted mode (trust 3 proxy hops). HOST keeps it on this laptop only.
  // The key is a placeholder: these requests are rejected before any Claude call.
  env: { ...process.env, RENDER: '1', HOST: '127.0.0.1', PORT: String(PORT), ANTHROPIC_API_KEY: 'test-not-a-real-key' },
  stdio: 'ignore',
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function send(visitorIp, fakeEntry) {
  const res = await fetch(`${base}/api/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Forwarded-For': `${fakeEntry}, ${visitorIp}, ${CLOUDFLARE}, ${LOAD_BALANCER}`,
    },
    body: '{}',
  });
  return res.status;
}

let failed = false;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); if (!ok) failed = true; };

try {
  for (let i = 0; i < 40; i++) {
    await sleep(250);
    try { if ((await fetch(`${base}/api/tones`)).ok) break; } catch { /* still starting */ }
  }

  // 1. One visitor, a new fake entry every time: still blocked after 10.
  const statuses = [];
  for (let i = 0; i < 15; i++) statuses.push(await send('203.0.113.7', `198.51.100.${i + 1}`));
  const allowed = statuses.filter((s) => s !== 429).length;
  console.log(`visitor A, 15 requests with 15 different fake IPs: ${statuses.join(' ')}`);
  check(allowed === 10 && statuses.slice(10).every((s) => s === 429), 'faked entries are ignored: exactly 10 allowed, then 429');

  // 2. Faking the visitor's own IP format on the left doesn't help either.
  check(await send('203.0.113.7', '127.0.0.1') === 429, 'a fake "127.0.0.1" on the left is still blocked');

  // 3. A different real visitor still gets their own limit.
  check(await send('203.0.113.99', '198.51.100.1') !== 429, 'a different real visitor is not blocked');
} finally {
  server.kill();
}
process.exit(failed ? 1 : 0);
