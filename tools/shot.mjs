import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = Number(process.env.CDP_PORT || 9333);
const url = process.argv[2] || 'http://127.0.0.1:8787/#/welcome';
const outFile = process.argv[3] || 'jiuko-tryon/.shots/shot.png';
const seedFile = process.argv[4] || '';
const actionFile = process.argv[5] || '';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profileDir = mkdtempSync(path.join(tmpdir(), 'dsh-edge-'));

const child = spawn(
  EDGE,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profileDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank'
  ],
  { stdio: 'ignore' }
);

let list = null;
for (let i = 0; i < 40; i += 1) {
  try {
    const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
    list = await res.json();
    if (list.some((t) => t.type === 'page')) break;
  } catch {
    /* wait */
  }
  await sleep(250);
}
if (!list) {
  console.error('无法连接 CDP');
  child.kill();
  process.exit(1);
}

const target = list.find((t) => t.type === 'page');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.onopen = resolve;
  ws.onerror = reject;
});

let nextId = 0;
const pending = new Map();
const logs = [];

ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
    return;
  }
  if (msg.method === 'Runtime.consoleAPICalled') {
    logs.push(`[${msg.params.type}] ` + msg.params.args.map((a) => a.value ?? a.description ?? a.type).join(' '));
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    const d = msg.params.exceptionDetails;
    logs.push('[exception] ' + (d.exception?.description || d.text));
  }
  if (msg.method === 'Log.entryAdded') {
    logs.push(`[log:${msg.params.entry.level}] ${msg.params.entry.text}`);
  }
};

function send(method, params = {}) {
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

await send('Page.enable');
await send('Runtime.enable');
await send('Log.enable');
await send('Emulation.setDeviceMetricsOverride', {
  width: 460,
  height: 940,
  deviceScaleFactor: 2,
  mobile: true
});


await send('Page.navigate', { url });
await sleep(2500);

if (seedFile) {
  const { readFileSync } = await import('node:fs');
  const code = readFileSync(seedFile, 'utf8');
  const origin = new URL(url).origin;
  await send('Page.navigate', { url: origin + '/' });
  await sleep(1200);
  const res = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true });
  if (res.exceptionDetails) logs.push('[seed-exception] ' + (res.exceptionDetails.exception?.description || res.exceptionDetails.text));
  await sleep(500);
  await send('Page.navigate', { url });
  await sleep(2400);
}

if (actionFile) {
  const { readFileSync } = await import('node:fs');
  const code = readFileSync(actionFile, 'utf8');
  const res = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true });
  if (res.exceptionDetails) logs.push('[action-exception] ' + (res.exceptionDetails.exception?.description || res.exceptionDetails.text));
  if (res.result?.value !== undefined) logs.push('[action-result] ' + JSON.stringify(res.result.value));
  await sleep(1200);
}

const text = await send('Runtime.evaluate', {
  expression: 'document.body.innerText.replace(/\\s+/g, " ").slice(0, 600)',
  returnByValue: true
});

const shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(outFile, Buffer.from(shot.data, 'base64'));

console.log('TEXT:', text.result.value);
console.log('LOGS:');
for (const line of logs) console.log('  ' + line);

ws.close();
child.kill();
