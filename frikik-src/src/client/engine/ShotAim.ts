import { clamp, DEG, lerp } from '../../shared/math.ts';
import type { Spot } from '../../shared/sim/SetPieceSim.ts';
import { aimAt, chipPower, crossing } from '../../shared/systems/AimSolver.ts';
import { neutralShot, type ShotCommand, TECH, type TechniqueId, TECHNIQUES } from '../../shared/systems/ShootingSystem.ts';
import { hud, settings } from '../ui/store.ts';
import type { InputManager } from './InputManager.ts';

const USUAL: Record<TechniqueId, { power: number; elev: number; side: number }> = { power: { power: 0.86, elev: 11, side: 0 }, curve: { power: 0.74, elev: 17, side: -0.8 }, knuckle: { power: 0.76, elev: 12, side: 0 }, low: { power: 0.72, elev: 2, side: 0 }, chip: { power: 0.7, elev: 33, side: 0 }, outside: { power: 0.74, elev: 13, side: 0.8 }, placed: { power: 0.7, elev: 12, side: -0.5 } };
const FILL = 1.25;
/** Turns the player's hands into a ShotCommand: direction, elevation, contact point on the ball, run-up and power are separate controls. */
export class ShotAim {
  readonly cmd: ShotCommand = neutralShot(); charging = false; private charge = 0; private base = 0; private span = 0.42; private usedMouse = -1; private sent = ''; private spot: Spot = { x: 0, z: 20, wall: 0 }; private fresh = true;
  reset(spot: Spot): void { this.charging = false; this.charge = 0; this.base = Math.atan2(-spot.x, spot.z); this.span = clamp(Math.atan2(9, Math.hypot(spot.x, spot.z)), 0.22, 0.6); this.spot = spot; this.cmd.yaw = this.base; if (this.fresh) { this.cmd.side = USUAL[this.cmd.technique].side; this.fresh = false; } this.settle(this.cmd.technique, true); this.at(0); this.cmd.run = 0; this.usedMouse = performance.now(); this.publish(); this.meter(0); }
  /** another technique, same corner: the bend is allowed for, as a player would */
  technique(t: TechniqueId): void { if (t === this.cmd.technique) return; const x = clamp(crossing(this.spot, this.cmd), -6, 6); this.settle(t, false); this.at(x); this.cmd.yaw = clamp(this.cmd.yaw, this.base - this.span * 1.5, this.base + this.span * 1.5); this.follow = 0; }
  /** the usual shot of this technique, straight at a point under the bar */
  private at(x: number): void { const c = this.cmd; if (c.technique === 'chip') { c.power = this.usual = chipPower(this.spot, x, c.side); this.mark(); } const a = aimAt(this.spot, x, this.spot.z < 12 ? 0.9 : 1.9, c.technique, c.side, c.power); c.yaw = a.yaw; c.elev = a.elev; }
  private settle(t: TechniqueId, keep: boolean): void { const u = USUAL[t], sg = this.cmd.side < 0 !== u.side < 0 && keep ? -1 : 1; if (!keep || this.cmd.technique !== t) this.cmd.side = u.side * sg; this.cmd.technique = t; this.cmd.elev = u.elev * DEG; this.cmd.lift = 0; this.cmd.power = this.usual = u.power; this.mark(); this.publish(); }
  private usual = 0.75; private mark(): void { document.documentElement.style.setProperty('--usual', this.usual.toFixed(2)); }
  step(n: number): void { this.technique(TECHNIQUES[(TECHNIQUES.indexOf(this.cmd.technique) + n + TECHNIQUES.length) % TECHNIQUES.length]!); }
  spin(side: number, lift: number): void { this.cmd.side = clamp(side, -1, 1); this.cmd.lift = clamp(lift, -1, 1); this.publish(); }
  run(v: number): void { this.cmd.run = clamp(v, -1, 1); this.publish(); }
  start(): void { this.charging = true; this.charge = 0; hud.set({ charging: true }); }
  /** the power is what the meter shows when the button is let go */
  release(): ShotCommand | null { if (!this.charging) return null; this.charging = false; hud.set({ charging: false }); const c = { ...this.cmd }; this.cmd.power = this.usual; return c.power < 0.08 ? (this.meter(0), null) : c; }
  cancel(): void { this.charging = false; this.cmd.power = this.usual; this.meter(0); hud.set({ charging: false }); }
  private meter(v: number): void { document.documentElement.style.setProperty('--power', v.toFixed(3)); }
  private publish(): void { const c = this.cmd, k = [c.technique, c.side.toFixed(2), c.lift.toFixed(2), c.run.toFixed(2)].join(); if (k === this.sent) return; this.sent = k; hud.set({ technique: c.technique, side: c.side, lift: c.lift, run: c.run }); }

  update(dt: number, i: InputManager): void {
    const c = this.cmd, s = settings.get().sensitivity, lim = TECH[c.technique].elev, lo = lim[0] * DEG, hi = lim[1] * DEG, m = i.move(), slow = i.held('sprint') ? 0.35 : 1, d = i.takeDrag(); let e = c.elev, y = c.yaw;
    y += m.x * dt * 0.34 * slow * s; e += m.y * dt * 0.3 * slow * s; y += d.x * this.span * 1.5 * s; e -= d.y * 0.62 * s;
    // the pointer is a finger on the picture: left-right is direction, up-down is elevation
    if (i.mouse.seen > this.usedMouse) { this.usedMouse = i.mouse.seen; this.wantY = this.base + (i.mouse.x - 0.5) * 2 * this.span * 1.15; this.wantE = lerp(hi, lo, clamp((i.mouse.y - 0.08) / 0.8, 0, 1)); this.follow = 0.35; } if (this.follow > 0) { this.follow -= dt; const k = 1 - Math.exp(-dt * 14); y += (this.wantY - y) * k; e += (this.wantE - e) * k; }
    c.yaw = clamp(y, this.base - this.span * 1.5, this.base + this.span * 1.5); c.elev = clamp(e, lo, hi);
    const q = dt * 1.1, sx = (i.held('spinR') ? q : 0) - (i.held('spinL') ? q : 0), sy = (i.held('spinD') ? q : 0) - (i.held('spinU') ? q : 0), r = (i.held('runR') ? q : 0) - (i.held('runL') ? q : 0); if (i.spinDrag) this.spin(i.rx, i.ry); else if (Math.hypot(i.rx, i.ry) > 0.05) this.spin(c.side + i.rx * q * 1.6, c.lift + i.ry * q * 1.6); if (sx || sy) this.spin(c.side + sx, c.lift + sy); if (r) this.run(c.run + r);
    if (this.charging) { this.charge = Math.min(1, this.charge + dt / FILL); c.power = 0.05 + 0.95 * this.charge; this.meter(this.charge); }
  }
  private wantY = 0; private wantE = 0; private follow = 0;
}
