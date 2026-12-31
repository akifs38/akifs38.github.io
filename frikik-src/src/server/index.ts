import { createHash } from 'node:crypto';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { type WebSocket, WebSocketServer } from 'ws';
import { TICK } from '../shared/constants.ts';
import { Hub } from '../shared/net/Hub.ts';
import type { ServerMsg } from '../shared/net/protocol.ts';
import { replayChallenge } from '../shared/sim/Challenge.ts';
import { Store } from './store.ts';

/** Settings come from the environment; see README. */
const env = (k: string, d: string): string => process.env[k] ?? d;
const LOG = { error: 0, warn: 1, info: 2, debug: 3 }[env('LOG_LEVEL', 'info')] ?? 2;
const log = (level: 'error' | 'warn' | 'info' | 'debug', msg: string, x: object = {}): void => { if ({ error: 0, warn: 1, info: 2, debug: 3 }[level] <= LOG) console.log(JSON.stringify({ time: new Date().toISOString(), level, msg, ...x })); };
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.webmanifest': 'application/manifest+json' };

export interface Running { port: number; hub: Hub; close(): Promise<void> }
export function serve(o: { port?: number; origins?: string[]; data?: string; root?: string; maxPlayers?: number } = {}): Promise<Running> {
  const origins = o.origins ?? env('ALLOWED_ORIGINS', '').split(',').map(s => s.trim()).filter(Boolean), root = o.root ?? env('STATIC_DIR', ''), store = new Store(o.data ?? env('DATA_FILE', './data/ranks.json'), (m, x) => log('warn', m, x)), key = (token: string): string => createHash('sha256').update(token).digest('hex').slice(0, 24), max = o.maxPlayers ?? Number(env('MAX_PLAYERS', '400'));
  const keys = new Map<string, string>(), hub = new Hub({
    log: (m, x) => log('info', m, x),
    finished: (r, names) => { const L = [...hub.members.values()].filter(m => m.room?.session && m.room.session.tally === r.tally); for (const m of L) { const i = m.room!.members.indexOf(m), k = keys.get(m.id); if (!k || i < 0) continue; store.points(k, names[i as 0 | 1], r.mode === 'match' ? r.score[i as 0 | 1] * 100 : r.tally[i as 0 | 1].points); if (r.winner === i) store.win(k, names[i as 0 | 1]); } },
    solo: (m, seed, shots) => { const r = replayChallenge(seed, shots), k = keys.get(m.id); if (!k) return null; store.points(k, m.name, r.score); return { t: 'soloResult', score: r.score, ...store.freekick(k, m.name, r.score) }; },
    ranks: m => ({ t: 'ranks', ranks: store.ranks(keys.get(m.id) ?? '') }),
  }, { members: max, rooms: Math.ceil(max / 2) });

  const http = createServer((q: IncomingMessage, a: ServerResponse) => {
    const url = (q.url ?? '/').split('?')[0]!; if (url === '/health') { a.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }).end(JSON.stringify({ ok: true, players: hub.members.size, rooms: hub.rooms.size })); return; }
    if (root && url.endsWith('/config.json')) { a.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end('{"server":"self"}'); return; }
    if (root && (q.method === 'GET' || q.method === 'HEAD')) { let f = normalize(join(root, decodeURIComponent(url))); if (!f.startsWith(normalize(root + sep)) && f !== normalize(root)) { a.writeHead(403).end(); return; } if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html'); if (existsSync(f)) { a.writeHead(200, { 'Content-Type': TYPES[extname(f)] ?? 'application/octet-stream' }); createReadStream(f).pipe(a); return; } }
    a.writeHead(404, { 'Content-Type': 'text/plain' }).end('not found');
  });
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16384, perMessageDeflate: false });
  http.on('upgrade', (q, s, h) => { const from = q.headers.origin, host = q.headers.host; let ok = true; if (from && !(origins.length === 0 || origins.includes('*') || origins.includes(from))) { try { ok = new URL(from).host === host; } catch { ok = false; } } if (!ok) { log('warn', 'origin refused', { from }); s.write('HTTP/1.1 403 Forbidden\r\n\r\n'); s.destroy(); return; } wss.handleUpgrade(q, s, h, ws => wss.emit('connection', ws, q)); });
  const alive = new WeakMap<WebSocket, boolean>();
  wss.on('connection', ws => {
    ws.binaryType = 'arraybuffer'; alive.set(ws, true); let token = ''; const c = hub.connect({ send: (m: ServerMsg) => { if (m.t === 'welcome') { token = m.token; keys.set(m.id, key(token)); } if (ws.readyState === 1) ws.send(JSON.stringify(m)); }, sendBin: b => { if (ws.readyState !== 1 || ws.bufferedAmount > 65536) return false; ws.send(b); return true; }, close: () => ws.close() });
    ws.on('message', (d, bin) => { if (bin) c.binary(d as ArrayBuffer); else { let m: unknown; try { m = JSON.parse(new TextDecoder().decode(d as ArrayBuffer)); } catch { return; } c.message(m); } }); ws.on('pong', () => alive.set(ws, true)); ws.on('close', () => c.closed()); ws.on('error', e => log('warn', 'socket error', { error: String(e) }));
  });
  const beat = setInterval(() => { for (const ws of wss.clients) { if (!alive.get(ws)) { ws.terminate(); continue; } alive.set(ws, false); ws.ping(); } for (const k of keys.keys()) if (!hub.members.has(k)) keys.delete(k); }, 15000);
  // fixed 60 Hz loop that catches up after a delay but never spirals
  let next = performance.now(); const loop = setInterval(() => { const t = performance.now(); if (t - next > 250) next = t - 250; while (next <= t) { hub.step(); next += 1000 / TICK; } }, 4);
  return new Promise(res => http.listen(o.port ?? Number(env('PORT', '8080')), env('HOST', '0.0.0.0'), () => { const port = (http.address() as { port: number }).port; log('info', 'listening', { port }); res({ port, hub, close: () => new Promise(r => { clearInterval(loop); clearInterval(beat); for (const c of wss.clients) c.terminate(); store.flush(); http.close(() => r()); }) }); }));
}
if (process.env.FRIKIK_TEST !== '1') { void serve().then(s => { for (const k of ['SIGINT', 'SIGTERM'] as const) process.on(k, () => { void s.close().then(() => process.exit(0)); }); }); process.on('unhandledRejection', e => log('error', 'unhandled', { error: String(e) })); }
