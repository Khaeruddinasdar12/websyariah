import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

function loadLocalEnv() {
  const file = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const separator = trimmed.indexOf('=');
    if (separator < 1) continue;
    const key = trimmed.slice(0, separator).trim();
    if (process.env[key]) continue;
    let value = trimmed.slice(separator + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

loadLocalEnv();

const relayKey = process.env.SEVIMA_RELAY_KEY || '';
const appKey = process.env.SEVIMA_APP_KEY || '';
const secretKey = process.env.SEVIMA_SECRET_KEY || '';
const port = Number(process.env.PORT || 8787);
const host = process.env.HOST || '127.0.0.1';

if (!relayKey || !appKey || !secretKey) {
  console.error('Set SEVIMA_RELAY_KEY, SEVIMA_APP_KEY, and SEVIMA_SECRET_KEY.');
  process.exit(1);
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url || '/', 'http://127.0.0.1');
  const match = url.pathname.match(/^\/siakadcloud\/v1\/mahasiswa\/([A-Za-z0-9]{5,20})$/);

  if (request.method !== 'GET' || !match) {
    response.writeHead(404, { 'content-type': 'text/plain' });
    response.end('not found');
    return;
  }

  if (request.headers['x-relay-key'] !== relayKey) {
    response.writeHead(401, { 'content-type': 'text/plain' });
    response.end('unauthorized');
    return;
  }

  try {
    const upstream = await fetch(
      `https://api.sevimaplatform.com/siakadcloud/v1/mahasiswa/${match[1]}`,
      {
        headers: {
          Accept: 'application/json',
          'X-App-Key': appKey,
          'X-Secret-Key': secretKey,
        },
      }
    );
    const body = await upstream.text();
    console.log(`mahasiswa -> ${upstream.status}`);
    response.writeHead(upstream.status, { 'content-type': 'application/json; charset=utf-8' });
    response.end(body);
  } catch {
    response.writeHead(502, { 'content-type': 'text/plain' });
    response.end('upstream failed');
  }
});

server.listen(port, host, () => {
  console.log(`sevima relay listening on http://${host}:${port}`);
});
