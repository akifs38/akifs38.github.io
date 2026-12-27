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
  private decoder = new SnapshotDecoder(); private own = new Map<number, InputRow>(); private offsets: number[] = []; private rtts: number[] = []; private clock = 0; private synced = false; private sentAt = 0; private last = -1;
  /** round trip, ms */ rtt = 0; jitter = 0; /** ticks the local simulation runs ahead of the server's estimated present */ lead = 0; snapshots = 0; lastError = 0; bytes = 0; quiet = 0;
  constructor(public net: NetSim, readonly you: 0 | 1, private readonly out: (b: ArrayBuffer) => void, private readonly mute: (on: boolean) => void, /** called around a correction so that the view can measure the jump */ private readonly corrected: () => void) { }
  /** a new round: same clock, new simulation */
  swap(net: NetSim, tick: number): void { this.net = net; this.own.clear(); this.decoder = new SnapshotDecoder(); this.last = -1; if (!this.synced) this.clock = tick; this.net.tick = tick; }

  pong(sentMs: number, tick: number, nowMs: number): void {
    const r = nowMs - sentMs; if (r < 0 || r > 5000) return; this.rtts.push(r); if (this.rtts.length > 10) this.rtts.shift(); const s = [...this.rtts].sort((a, b) => a - b); this.rtt = s[s.length >> 1]!; this.jitter = s[s.length - 1]! - s[0]!;
    if (!tick) return; // server tick that belongs to this moment
    const off = tick + (r / 2) * TICK / 1000 - nowMs * TICK / 1000; if (r <= this.rtt * 1.5 + 5) { this.offsets.push(off); if (this.offsets.length > 8) this.offsets.shift(); } const o = [...this.offsets].sort((a, b) => a - b)[this.offsets.length >> 1]!; this.clock = o; this.synced = true;
    // the server forgives inputs up to 12 ticks late; run ahead only by what does not fit into 6 of them, plus the jitter
    this.lead = clamp(Math.ceil(this.rtt / 2 * TICK / 1000 + this.jitter / 2 * TICK / 1000) - 6, 0, 45);
  }
  serverTick(nowMs: number): number { return this.synced ? this.clock + nowMs * TICK / 1000 : this.net.tick; }

  /** advances to the present; input() is asked once for every new tick */
  advance(nowMs: number, input: () => InputRow): void {
    if (!this.synced) return; const want = Math.floor(this.serverTick(nowMs) + this.lead); let n = want - this.net.tick; this.quiet = nowMs - this.sentAt;
    if (n > 30 || n < -30) { this.net.tick = want - 1; this.own.clear(); n = 1; } if (n <= 0) return; if (n > 8) n = 8;
    for (let i = 0; i < n; i++) { const r = input(); this.own.set(this.net.tick, r); this.play(); } this.own.delete(this.net.tick - 90); for (const k of this.own.keys()) if (k < this.net.tick - 90) this.own.delete(k); else break;
    if (this.net.tick - this.last >= 2) { this.last = this.net.tick; const rows: InputRow[] = []; for (let t = this.net.tick - HISTORY; t < this.net.tick; t++) rows.push(this.own.get(t) ?? IDLE); this.out(encodeInputs(this.net.tick - HISTORY, rows)); }
  }
  private other: InputRow = IDLE;
  private play(): void { const me = this.own.get(this.net.tick) ?? IDLE; this.net.step(this.you === 0 ? [me, this.other] : [this.other, me]); }
  /** the opponent's last visible movement, so that prediction keeps him running */
  assume(r: InputRow): void { this.other = r; }

  snapshot(b: ArrayBuffer, nowMs: number): boolean {
    const s = this.decoder.decode(b); if (!s) return false; this.bytes += b.byteLength; this.snapshots++; this.sentAt = nowMs; const here = this.net.tick;
    if (!this.synced) { this.net.pack(new Packer(s.values, false)); this.corrected(); return true; }
    this.mute(true); this.net.pack(new Packer(s.values, false)); let n = 0; while (this.net.tick < here && n++ < 90) this.play(); this.mute(false); this.corrected(); return true;
  }
}
/** 0-3 bars for the player */
export const quality = (rtt: number, jitter: number, silent: number): number => silent > 1500 ? 0 : rtt > 260 || jitter > 180 ? 1 : rtt > 120 || jitter > 80 ? 2 : 3;
