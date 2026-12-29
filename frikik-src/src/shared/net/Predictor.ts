import { TICK } from '../constants.ts';
import { clamp, Packer } from '../math.ts';
import { IDLE, type NetSim } from './adapters.ts';
import { encodeInputs, HISTORY, type InputRow, SnapshotDecoder } from './protocol.ts';

/**
 * Client side of the netcode. It runs the same simulation a little ahead of the server, applies its own input at once
 * (prediction), and on every snapshot goes back to the server's state and replays the inputs the server has not seen
 * (reconciliation). The difference that remains is handed to the view as an offset that fades out (smoothing).
 */
export class Predictor {
  private decoder = new SnapshotDecoder(); private own = new Map<number, InputRow>(); private offsets: number[] = []; private rtts: number[] = []; private clock = 0; private synced = false; private sentAt = 0; private last = -1; private pending: { tick: number; values: Float32Array } | null = null; private fix = false; private slack = Infinity; private slackAt = 0;
  /** round trip, ms */ rtt = 0; jitter = 0; /** ticks the local simulation runs ahead of the server's estimated present */ lead = 0; snapshots = 0; lastError = 0; bytes = 0; quiet = 0;
  constructor(public net: NetSim, readonly you: 0 | 1, private readonly out: (b: ArrayBuffer) => void, private readonly mute: (on: boolean) => void, /** called around a correction so that the view can measure the jump */ private readonly corrected: () => void) { }
  /** a new round: same clock, new simulation */
  swap(net: NetSim, tick: number): void { this.net = net; this.own.clear(); this.decoder = new SnapshotDecoder(); this.pending = null; this.last = -1; if (!this.synced) this.clock = tick; this.net.tick = tick; }

  pong(sentMs: number, tick: number, nowMs: number): void {
    const r = nowMs - sentMs; if (r < 0 || r > 5000) return; this.rtts.push(r); if (this.rtts.length > 10) this.rtts.shift(); const s = [...this.rtts].sort((a, b) => a - b); this.rtt = s[s.length >> 1]!; this.jitter = s[s.length - 1]! - s[0]!;
    if (!tick) return; // server tick that belongs to this moment
    const off = tick + (r / 2) * TICK / 1000 - nowMs * TICK / 1000; if (r <= this.rtt * 1.5 + 5) { this.offsets.push(off); if (this.offsets.length > 8) this.offsets.shift(); } if (this.offsets.length) { this.clock = [...this.offsets].sort((a, b) => a - b)[this.offsets.length >> 1]!; this.synced = true; }
    // the server forgives inputs up to 12 ticks late; run ahead only by what does not fit into 6 of them, plus the jitter
    this.lead = clamp(Math.ceil(this.rtt / 2 * TICK / 1000 + this.jitter / 2 * TICK / 1000) - 6, 0, 45);
  }
  /** The other side stood still (a locked phone, a long pause): its clock is taken from the next snapshot again. */
  resync(): void { this.fix = true; }
  /** Pings are rare, snapshots are not. A server that lost time is noticed within a second instead of after half a dozen pings. */
  private follow(tick: number, nowMs: number): void {
    const T = TICK / 1000, off = tick + this.rtt / 2 * T - nowMs * T, ahead = this.clock - off; if (!this.synced) return;
    if (this.fix || tick > this.serverTick(nowMs) + 2) { this.fix = false; this.clock = off; this.offsets = []; this.slack = Infinity; this.slackAt = nowMs; return; }
    this.slack = Math.min(this.slack, ahead); if (nowMs - this.slackAt > 900) { if (this.slack > 10) { this.clock -= this.slack; this.offsets = []; } this.slack = Infinity; this.slackAt = nowMs; }
  }
  serverTick(nowMs: number): number { return this.synced ? this.clock + nowMs * TICK / 1000 : this.net.tick; }

  /** advances to the present; input() is asked once for every new tick */
  advance(nowMs: number, input: () => InputRow): void {
    if (!this.synced) return; const want = Math.floor(this.serverTick(nowMs) + this.lead); let n = want - this.net.tick; this.quiet = nowMs - this.sentAt;
    if (n > 30 || n < -30) { this.net.tick = want - 1; this.own.clear(); n = 1; } if (n <= 0) return; if (n > 8) n = 8;
    for (let i = 0; i < n; i++) { const r = input(); this.own.set(this.net.tick, r); this.play(); } this.own.delete(this.net.tick - 90); for (const k of this.own.keys()) if (k < this.net.tick - 90) this.own.delete(k); else break;
    if (Math.abs(this.net.tick - this.last) >= 2) { this.last = this.net.tick; const rows: InputRow[] = []; for (let t = this.net.tick - HISTORY; t < this.net.tick; t++) rows.push(this.own.get(t) ?? IDLE); this.out(encodeInputs(this.net.tick - HISTORY, rows)); }
  }
  private other: InputRow = IDLE;
  private play(): void { const me = this.own.get(this.net.tick) ?? IDLE; this.net.step(this.you === 0 ? [me, this.other] : [this.other, me]); }
  /** the opponent's last visible movement, so that prediction keeps him running */
  assume(r: InputRow): void { this.other = r; }

  /** milliseconds without news from the other side */
  silence(nowMs: number): number { return this.snapshots ? nowMs - this.sentAt : 0; }
  /** Unpacks a snapshot. Only the newest one is worth replaying, so a burst after a hiccup costs no more than a single one. */
  receive(b: ArrayBuffer, nowMs: number): boolean { const s = this.decoder.decode(b); if (!s) return false; this.bytes += b.byteLength; this.snapshots++; this.sentAt = nowMs; this.pending = s; this.follow(s.tick, nowMs); return true; }
  get waiting(): boolean { return this.pending !== null; }
  snapshot(b: ArrayBuffer, nowMs: number): boolean { return this.receive(b, nowMs) && this.apply(nowMs); }
  apply(nowMs: number): boolean {
    const s = this.pending; if (!s) return false; this.pending = null; const want = Math.floor(this.serverTick(nowMs) + this.lead), here = this.synced && Math.abs(this.net.tick - want) > 4 ? Math.max(want, s.tick) : this.net.tick;
    if (!this.synced) { this.net.pack(new Packer(s.values, false)); this.corrected(); return true; }
    this.mute(true); this.net.pack(new Packer(s.values, false)); let n = 0; while (this.net.tick < here && n++ < 90) this.play(); this.mute(false); this.corrected(); return true;
  }
}
/** 0-3 bars for the player */
export const quality = (rtt: number, jitter: number, silent: number): number => silent > 1500 ? 0 : rtt > 260 || jitter > 180 ? 1 : rtt > 120 || jitter > 80 ? 2 : 3;
