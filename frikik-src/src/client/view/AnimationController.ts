import { Quaternion, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, wrapAngle } from '../../shared/math.ts';
import type { TechniqueId } from '../../shared/systems/ShootingSystem.ts';
import { blend, type Clip, Pose, type Rig, Solver, stance, type Stance, STAND } from './rig.ts';

/** What the view tells the animator each frame. All of it comes from the simulation; nothing here moves the body in the world. */
export interface Motion { /** speed along and across the body, m/s */ fwd: number; side: number; /** turn rate, rad/s */ spin: number; /** where the eyes look, model space, or null */ look: Vector3 | null }
/** a strike of the ball, one for every technique */
export type StrikeName = `strike-${TechniqueId}`;
export type ActionName = StrikeName | 'pass' | 'tackle' | 'slide' | 'stumble' | 'rise' | 'header' | 'fists' | 'wings' | 'hands' | 'wall' | 'hit' | 'ready' | 'aim' | 'hips' | 'hold';
type Key = [number, Stance];
const S = stance;
const HIGH = { Lx: 0.18, Ly: 0.42, Lz: 0.05, Rx: -0.18, Ry: 0.42, Rz: 0.05 };
/** keys in seconds from the start of the action */
const ACTIONS: Record<Exclude<ActionName, StrikeName>, Key[]> = {
  pass: [
    [0, S({ y: -0.05, t: -0.3, st: 0.3, lx: 0.1, lz: 0.12, rx: -0.18, ry: 0.2, rz: -0.34, rp: 0.3, rt: -0.7, Lx: 0.34, Ly: -0.2, Lz: -0.06, Rx: -0.26, Ry: -0.36, Rz: 0.1 })],
    [0.11, S({ y: -0.06, t: -0.05, sp: 0.12, np: 0.15, lx: 0.1, lz: 0, rx: -0.08, ry: 0.04, rz: 0.24, rp: -0.1, rt: -1.15, Lx: 0.36, Ly: -0.24, Lz: 0.04, Rx: -0.34, Ry: -0.34, Rz: 0.04 })],
    [0.22, S({ y: -0.03, t: 0.18, sp: 0.1, lx: 0.1, lz: -0.1, lp: 0.2, rx: -0.02, ry: 0.22, rz: 0.46, rt: -0.8, Lx: 0.24, Ly: -0.34, Lz: 0.12, Rx: -0.34, Ry: -0.36, Rz: -0.08 })], [0.38, S({ lx: 0.1, lz: -0.12, lp: 0.3, rz: 0.16 })],
  ],
  tackle: [[0, S({ y: -0.14, p: 0.1, sp: 0.2, lz: -0.2, lp: 0.4, rz: 0.2, ry: 0.1, e: 0.1, Lx: 0.36, Ly: -0.2, Rx: -0.36, Ry: -0.2 })], [0.13, S({ y: -0.24, p: 0.05, sp: 0.2, lz: -0.32, lp: 0.55, rx: -0.1, rz: 0.66, ry: 0.05, rt: -0.6, Lx: 0.44, Ly: -0.14, Lz: 0, Rx: -0.44, Ry: -0.16, Rz: -0.05, jaw: 0.2 })], [0.42, S({ y: -0.08, lz: -0.12, rz: 0.15 })]],
  slide: [[0, S({ y: -0.35, p: -0.3, sp: 0.2, lz: -0.1, ly: 0.05, rz: 0.4, ry: 0.1, Lx: 0.3, Ly: -0.3, Lz: -0.3, Rx: -0.4, Ry: -0.1, Rz: 0.1 })], [0.14, S({ y: -0.76, z: -0.1, p: -0.72, t: 0.35, sp: 0.35, np: 0.3, lx: 0.24, ly: 0.02, lz: 0.12, lp: 0.9, lt: 0.9, rx: -0.06, ry: 0.1, rz: 0.92, rp: -0.3, Lx: 0.3, Ly: -0.34, Lz: -0.34, Rx: -0.52, Ry: 0.08, Rz: 0.1, jaw: 0.35 })], [0.75, S({ y: -0.78, z: -0.1, p: -0.78, t: 0.4, sp: 0.45, np: 0.3, lx: 0.26, ly: 0.02, lz: 0.1, lp: 0.9, lt: 0.9, rx: -0.08, ry: 0.03, rz: 0.9, rp: -0.2, Lx: 0.28, Ly: -0.4, Lz: -0.3, Rx: -0.42, Ry: -0.2, Rz: 0.1, jaw: 0.1 })]],
  rise: [[0, S({ y: -0.7, z: -0.05, p: -0.4, sp: 0.4, lx: 0.2, lz: 0.1, lp: 0.6, rx: -0.1, rz: 0.6, Lx: 0.2, Ly: -0.42, Lz: -0.2, Rx: -0.3, Ry: -0.3 })], [0.24, S({ y: -0.42, p: 0.25, sp: 0.35, lx: 0.18, lz: 0.16, rx: -0.14, rz: -0.24, rp: 0.7, Lx: 0.12, Ly: -0.36, Lz: 0.28, Rx: -0.2, Ry: -0.44, Rz: 0.1 })], [0.45, S({ y: -0.04 })]],
  stumble: [[0, S({ y: -0.05, p: 0.2, sp: 0.2 })], [0.16, S({ y: -0.24, p: 0.55, sp: 0.35, np: -0.4, r: 0.1, lx: 0.16, lz: 0.4, rx: -0.12, ry: 0.14, rz: -0.36, rp: 0.9, Lx: 0.4, Ly: 0.05, Lz: 0.34, Rx: -0.4, Ry: -0.05, Rz: 0.3, f: 0, jaw: 0.5 })], [0.4, S({ y: -0.3, p: 0.6, sp: 0.3, np: -0.4, lx: 0.14, lz: -0.2, lp: 0.6, ly: 0.05, rx: -0.14, rz: 0.36, Lx: 0.3, Ly: -0.2, Lz: 0.42, Rx: -0.3, Ry: -0.2, Rz: 0.42, f: 0, jaw: 0.3 })], [0.7, S({ y: -0.05, p: 0.05 })]],
  header: [[0, S({ y: -0.2, sp: -0.1, lz: 0.05, rz: -0.1, rp: 0.3, Lx: 0.2, Ly: -0.4, Lz: -0.3, Rx: -0.2, Ry: -0.4, Rz: -0.3 })], [0.13, S({ y: 0.02, p: -0.1, sp: -0.35, np: -0.35, lz: -0.2, ly: 0.1, lp: 0.7, rz: -0.25, ry: 0.14, rp: 0.7, Lx: 0.42, Ly: 0.05, Lz: 0.2, Rx: -0.42, Ry: 0.05, Rz: 0.2, jaw: 0.1 })], [0.22, S({ y: 0.02, p: 0.12, sp: 0.4, np: 0.35, lz: -0.05, ly: 0.08, lp: 0.6, rz: 0.05, ry: 0.1, rp: 0.6, Lx: 0.4, Ly: -0.2, Lz: -0.24, Rx: -0.4, Ry: -0.2, Rz: -0.24, jaw: 0.3 })], [0.5, S({ y: -0.12 })]],
  fists: [[0, S({ y: -0.1 })], [0.3, S({ y: -0.2, sp: 0.35, np: 0.2, lx: 0.24, rx: -0.24, Lx: 0.14, Ly: -0.2, Lz: 0.36, Rx: -0.14, Ry: -0.2, Rz: 0.36, f: 1, jaw: 0.6 })], [0.55, S({ y: -0.02, sp: -0.18, np: -0.25, lx: 0.24, rx: -0.24, ...HIGH, f: 1, jaw: 1 })], [0.9, S({ y: -0.1, sp: -0.05, np: -0.15, lx: 0.24, rx: -0.24, Lx: 0.2, Ly: 0.2, Lz: 0.16, Rx: -0.2, Ry: 0.2, Rz: 0.16, f: 1, jaw: 0.8 })], [1.2, S({ y: 0, sp: -0.2, np: -0.3, lx: 0.24, rx: -0.24, ...HIGH, f: 1, jaw: 1 })], [1.6, S({ y: -0.08, sp: -0.05, lx: 0.24, rx: -0.24, Lx: 0.22, Ly: 0.22, Lz: 0.14, Rx: -0.22, Ry: 0.22, Rz: 0.14, f: 1, jaw: 0.7 })], [2.1, S({ sp: -0.18, np: -0.3, lx: 0.24, rx: -0.24, ...HIGH, f: 1, jaw: 0.9 })], [3, S({ sp: -0.05, lx: 0.2, rx: -0.2, ...HIGH, f: 0.6, jaw: 0.4 })]],
  wings: [[0, S({})], [0.35, S({ sp: -0.1, np: -0.15, r: 0.1, Lx: 0.54, Ly: 0.06, Lz: 0, Rx: -0.54, Ry: 0.02, Rz: 0, f: 0, jaw: 0.8 })], [3, S({ sp: -0.1, np: -0.15, r: -0.1, Lx: 0.54, Ly: 0.02, Lz: 0, Rx: -0.54, Ry: 0.08, Rz: 0, f: 0, jaw: 0.6 })]],
  hands: [[0, S({})], [0.5, S({ y: -0.03, sp: 0.1, np: 0.3, Lx: 0.1, Ly: 0.32, Lz: 0.08, Rx: -0.1, Ry: 0.32, Rz: 0.08, e: 0.5, f: 0.3, jaw: 0.3 })], [2.6, S({ y: -0.03, sp: 0.16, np: 0.42, Lx: 0.08, Ly: 0.32, Lz: 0.06, Rx: -0.08, Ry: 0.32, Rz: 0.06, e: 0.5, f: 0.3, jaw: 0.1 })], [3.4, S({ sp: 0.1, np: 0.3 })]],
  wall: [[0, S({ y: -0.04, sp: 0.08, np: -0.05, lx: 0.1, rx: -0.1, lt: 0.05, rt: -0.05, Lx: -0.15, Ly: -0.47, Lz: 0.2, Rx: 0.13, Ry: -0.49, Rz: 0.17, f: 0.2 })]],
  hit: [[0, S({ y: -0.04, sp: 0.08, lx: 0.1, rx: -0.1, Lx: -0.15, Ly: -0.47, Lz: 0.2, Rx: 0.13, Ry: -0.49, Rz: 0.17 })], [0.08, S({ y: -0.14, p: 0.12, t: 0.5, sp: 0.4, st: 0.5, np: 0.35, nt: 0.4, lx: 0.12, lz: -0.05, rx: -0.12, rz: 0.12, Lx: -0.05, Ly: -0.24, Lz: 0.36, Rx: 0.02, Ry: -0.26, Rz: 0.34, f: 0.7, jaw: 0.5 })], [0.5, S({ y: -0.06, sp: 0.12, np: 0.1, lx: 0.12, rx: -0.12, Lx: -0.05, Ly: -0.4, Lz: 0.22, Rx: 0.05, Ry: -0.42, Rz: 0.2 })]],
  ready: [[0, S({ y: -0.13, p: 0.16, sp: 0.22, np: -0.22, lx: 0.3, rx: -0.3, lt: 0.3, rt: -0.3, lp: 0.05, rp: 0.05, Lx: 0.14, Ly: -0.3, Lz: 0.34, Rx: -0.14, Ry: -0.3, Rz: 0.34, f: 0.05 })]],
  aim: [[0, S({ y: -0.03, sp: 0.03, np: 0.06, lx: 0.25, rx: -0.25, lt: 0.22, rt: -0.22, Lx: 0.2, Ly: -0.47, Lz: 0.05, Rx: -0.2, Ry: -0.47, Rz: 0.05, f: 0.4 })]],
  hips: [[0, S({ y: -0.02, lx: 0.2, rx: -0.2, lt: 0.25, rt: -0.25, Lx: 0.02, Ly: -0.42, Lz: 0.04, Rx: -0.02, Ry: -0.42, Rz: 0.04, e: 1.4, f: 0.5 })]],
  hold: [[0, S({ y: -0.03, sp: 0.1, np: 0.1, lx: 0.15, rx: -0.15, Lx: -0.06, Ly: -0.2, Lz: 0.32, Rx: 0.06, Ry: -0.2, Rz: 0.32, f: 0.3 })]],
};
/** seconds from the start of a strike to the touch of the ball */
export const CONTACT = 0.25;
/** the last stride is the same for all: the standing foot reaches for the ball, the hips stay behind the shoulders */
const STRIDE = { y: -0.04, p: 0.05, t: -0.3, sp: 0.02, st: 0.45, lx: 0.12, ly: 0.12, lz: 0.4, lp: -0.2, rx: -0.16, ry: 0.3, rz: -0.45, rp: 0.6, Lx: 0.48, Ly: -0.02, Lz: 0, Rx: -0.28, Ry: -0.36, Rz: 0.2, f: 0.2 }, LAND = { y: -0.05, sp: 0.12, lx: 0.12, ly: 0.05, lz: -0.22, lp: 0.5, rx: -0.12, rz: 0.28, Lx: 0.2, Ly: -0.42, Lz: 0.14, Rx: -0.24, Ry: -0.42, Rz: 0.02 };
/** Strikes of a right-footed player at 0, 0.12 (leg fully back), 0.19, 0.25 (contact), 0.33, 0.44 (end of the swing), 0.6 and 0.8 s. The left foot uses the mirror image. */
const strike = (back: Partial<Stance>, whip: Partial<Stance>, hit: Partial<Stance>, through: Partial<Stance>, end: Partial<Stance>, down: Partial<Stance> = {}): Key[] => { const b = S({ ...STRIDE, ly: 0.04, lz: 0.42, ...back }), w = stance({ ly: 0, lz: 0.36, ...whip }, b), h = stance({ lz: 0.27, ...hit }, w), t = stance({ lz: 0.05, lp: 0.15, ...through }, h), e = stance({ lz: -0.1, ...end }, t); return [[0, S({ ...STRIDE, rx: (back.rx ?? STRIDE.rx) * 0.8 + STRIDE.rx * 0.2 })], [0.12, b], [0.19, w], [0.25, h], [0.33, t], [0.44, e], [0.6, S({ ...LAND, ...down })], [0.8, S({ y: -0.03, sp: 0.06, lz: 0.14, rz: -0.12, rp: 0.3 })]]; };
const STRIKES: Record<TechniqueId, Key[]> = {
  // laces: long backswing, chest over the ball, the leg flies straight through and lifts the player off the turf
  power: strike({ p: -0.05, t: -0.5, sp: -0.06, st: 0.8, rx: -0.2, ry: 0.54, rz: -0.56, rp: 0.9, Lx: 0.52, Ly: 0.12, Lz: -0.16, Rx: -0.34, Ry: -0.28, Rz: 0.16, jaw: 0.15 }, { y: -0.1, p: -0.1, t: -0.2, sp: 0.1, st: 0.4, rx: -0.16, ry: 0.3, rz: -0.14, Ly: 0.06, Lz: 0 }, { p: -0.12, t: 0.1, sp: 0.26, st: -0.05, np: 0.18, rx: -0.07, ry: 0.05, rz: 0.2, rp: 0.85, Lx: 0.42, Ly: -0.06, Lz: 0.12, Rx: -0.42, Ry: -0.22, Rz: -0.08, jaw: 0.4 }, { y: -0.02, p: -0.2, t: 0.3, sp: 0.38, st: -0.3, np: 0, ly: 0.03, rx: -0.03, ry: 0.48, rz: 0.72, rp: 0.6, Lx: 0.24, Ly: -0.14, Lz: 0.34, Rx: -0.48, Ry: -0.14, Rz: -0.2 }, { y: 0.05, p: -0.3, t: 0.4, sp: 0.48, st: -0.4, np: -0.15, ly: 0.1, lp: 0.6, rx: 0.02, ry: 0.92, rz: 0.72, rp: 0.4, Lx: 0.1, Ly: -0.12, Lz: 0.42, Rx: -0.5, Ry: -0.08, Rz: -0.28 }, { sp: 0.24, p: 0.05, ly: 0.18, lz: -0.4, lp: 0.8, rz: 0.36 }),
  // inside of the foot: hip open, body leaning away, the leg wraps across to the other side
  curve: strike({ p: -0.06, t: -0.62, r: -0.1, sp: -0.02, st: 0.7, rx: -0.46, ry: 0.4, rz: -0.48, rp: 0.5, rt: -0.7, Lx: 0.54, Ly: 0.1, Lz: -0.1, Rx: -0.3, Ry: -0.34, Rz: 0.2 }, { y: -0.1, p: -0.12, t: -0.3, r: -0.2, sp: 0.05, st: 0.4, rx: -0.4, ry: 0.22, rz: -0.12, rt: -0.9 }, { p: -0.14, t: 0.05, r: -0.26, sp: 0.16, st: 0.05, sr: 0.08, np: 0.15, rx: -0.12, ry: 0.03, rz: 0.24, rp: 0.2, rt: -1.05, Lx: 0.5, Ly: 0, Lz: 0.08, Rx: -0.4, Ry: -0.3, Rz: -0.06, jaw: 0.25 }, { y: -0.05, p: -0.14, t: 0.42, r: -0.2, sp: 0.24, st: -0.2, np: 0, rx: 0.16, ry: 0.36, rz: 0.62, rp: 0.2, rt: -0.6, Lx: 0.44, Ly: 0, Lz: 0.24, Rx: -0.42, Ry: -0.24, Rz: -0.2 }, { p: -0.14, t: 0.78, r: -0.12, sp: 0.28, st: -0.35, rx: 0.44, ry: 0.56, rz: 0.52, rt: 0.1, Lx: 0.46, Ly: 0.02, Lz: 0.1, Rx: -0.36, Ry: -0.2, Rz: 0.1 }, { t: 0.4, st: -0.2, rx: 0.1, rz: 0.36, lz: -0.14 }),
  // a stab: normal swing, locked ankle, and the leg is pulled up right after the touch
  knuckle: strike({ p: 0, t: -0.42, sp: 0.02, st: 0.6, rx: -0.18, ry: 0.5, rz: -0.5, rp: 0.7, Lx: 0.5, Ly: 0.02, Lz: -0.1, Rx: -0.36, Ry: -0.26, Rz: 0.14 }, { y: -0.1, p: 0, t: -0.18, sp: 0.18, st: 0.3, ry: 0.28, rz: -0.14 }, { p: 0, t: 0, sp: 0.34, st: 0, np: 0.2, rx: -0.09, ry: 0.06, rz: 0.2, rp: 0.5, rt: -0.35, Lx: 0.44, Ly: -0.1, Lz: 0.02, Rx: -0.44, Ry: -0.16, Rz: 0, jaw: 0.3 }, { y: -0.06, p: 0.04, t: 0.05, sp: 0.38, rx: -0.12, ry: 0.22, rz: 0.36, rp: 0.7, Lx: 0.46, Ly: -0.06, Lz: 0.06, Rx: -0.46, Ry: -0.1, Rz: 0.04 }, { y: -0.03, p: 0.06, sp: 0.32, np: -0.1, lz: -0.02, rx: -0.14, ry: 0.42, rz: 0.2, rp: 0.9, Lx: 0.42, Ly: -0.12, Lz: 0.08, Rx: -0.42, Ry: -0.14, Rz: 0.08 }, { sp: 0.2, lz: -0.3, ly: 0.12, rz: 0.24 }),
  // chest over the ball, long and flat follow-through
  low: strike({ p: 0.05, t: -0.45, sp: 0.08, st: 0.65, rx: -0.2, ry: 0.46, rz: -0.54, rp: 0.9, Lx: 0.5, Ly: 0.04, Lz: -0.14 }, { y: -0.13, p: 0.06, t: -0.2, sp: 0.3, st: 0.3, ry: 0.24, rz: -0.14 }, { y: -0.14, p: 0.05, t: 0.08, sp: 0.52, st: -0.1, np: 0.1, rx: -0.07, ry: 0.05, rz: 0.2, rp: 0.9, Lx: 0.44, Ly: -0.06, Lz: 0.02, Rx: -0.42, Ry: -0.1, Rz: -0.1, jaw: 0.3 }, { y: -0.12, p: 0.02, t: 0.28, sp: 0.6, st: -0.3, np: -0.1, rx: -0.03, ry: 0.13, rz: 0.72, rp: 0.7, Lx: 0.3, Ly: -0.2, Lz: 0.3, Rx: -0.48, Ry: -0.02, Rz: -0.2 }, { y: -0.12, t: 0.38, sp: 0.62, st: -0.35, np: -0.3, rx: 0.02, ry: 0.24, rz: 0.84, rp: 0.5, Rx: -0.5, Ry: 0.02, Rz: -0.24 }, { sp: 0.36, p: 0.08, ly: 0.14, lz: -0.36, lp: 0.8, rz: 0.36 }),
  // short jab under the ball, trunk back, the foot stops
  chip: strike({ y: -0.06, p: -0.12, t: -0.2, sp: -0.02, st: 0.3, rx: -0.15, ry: 0.26, rz: -0.34, rp: 0.5, Lx: 0.44, Ly: -0.12, Lz: 0, Rx: -0.4, Ry: -0.2, Rz: 0.1 }, { p: -0.18, t: -0.1, st: 0.15, ry: 0.12, rz: -0.08, rp: 0.1 }, { y: -0.08, p: -0.26, t: 0, sp: 0.08, st: 0, np: 0.35, rx: -0.09, ry: 0, rz: 0.24, rp: -0.2, Lx: 0.48, Ly: -0.08, Lz: 0.1, Rx: -0.48, Ry: -0.08, Rz: 0.1 }, { p: -0.3, sp: 0.04, np: 0.2, rx: -0.08, ry: 0.2, rz: 0.46, rp: -0.35, Ly: 0, Ry: 0 }, { p: -0.24, sp: 0.02, np: -0.1, lz: 0, rx: -0.08, ry: 0.3, rz: 0.46, rp: -0.3 }, { lz: -0.02, rz: 0.24, Lx: 0.34, Ly: -0.26, Rx: -0.34, Ry: -0.26 }),
  // toes turned in, the leg comes from behind the standing leg and flicks out to its own side
  outside: strike({ p: 0, t: -0.25, r: -0.06, sp: 0.06, st: 0.5, rx: 0.02, ry: 0.52, rz: -0.46, rp: 0.9, rt: 0.3, Lx: 0.5, Ly: 0.1, Lz: -0.02, Rx: -0.3, Ry: -0.3, Rz: 0.2 }, { y: -0.11, t: -0.05, r: -0.1, sp: 0.2, st: 0.2, rx: 0.02, ry: 0.28, rz: -0.12, rt: 0.6 }, { p: -0.04, t: 0.12, r: -0.14, sp: 0.32, st: 0, np: 0.18, rx: -0.02, ry: 0.06, rz: 0.2, rp: 0.8, rt: 0.8, Lx: 0.52, Ly: 0, Lz: 0.12, Rx: -0.34, Ry: -0.3, Rz: 0, jaw: 0.3 }, { y: -0.06, p: -0.1, t: -0.1, r: -0.2, sp: 0.28, st: 0.2, np: 0, rx: -0.38, ry: 0.42, rz: 0.52, rp: 0.7, rt: 0.5, Lx: 0.5, Ly: 0.06, Lz: 0.2, Rx: -0.4, Ry: -0.26, Rz: 0.12 }, { p: -0.08, t: -0.35, r: -0.24, sp: 0.2, st: 0.4, rx: -0.68, ry: 0.56, rz: 0.24, rp: 0.8, rt: 0.2, Lx: 0.5, Ly: 0.12, Lz: 0.16, Rx: -0.42, Ry: -0.16, Rz: 0.2 }, { t: -0.2, rx: -0.3, rz: 0.24, lz: -0.1 }),
  // a hard pass with the inside of the foot: small swing, upright, the foot is pushed towards the corner
  placed: strike({ y: -0.05, p: -0.04, t: -0.35, sp: 0.02, st: 0.35, rx: -0.3, ry: 0.24, rz: -0.36, rp: 0.2, rt: -0.95, Lx: 0.42, Ly: -0.16, Lz: -0.04, Rx: -0.32, Ry: -0.32, Rz: 0.12 }, { y: -0.08, p: -0.06, t: -0.2, st: 0.2, rx: -0.24, ry: 0.13, rz: -0.08, rt: -1.15 }, { p: -0.08, t: -0.05, sp: 0.1, st: 0.05, np: 0.25, rx: -0.1, ry: 0.03, rz: 0.24, rp: -0.08, rt: -1.3, Lx: 0.4, Ly: -0.2, Lz: 0.06, Rx: -0.36, Ry: -0.3, Rz: 0 }, { p: -0.1, t: 0.08, st: -0.08, np: 0.1, rx: -0.07, ry: 0.18, rz: 0.56, rt: -1.2 }, { p: -0.1, t: 0.2, st: -0.15, np: -0.1, lz: -0.02, rx: -0.03, ry: 0.28, rz: 0.62, rp: -0.1, rt: -1.05, Lx: 0.36, Ly: -0.26, Lz: 0.16, Rx: -0.38, Ry: -0.26, Rz: -0.06 }, { lz: -0.06, rz: 0.26, rt: -0.4 }),
};
/** the same posture for the other side of the body */
function mirror(s: Stance): void {
  for (const [a, b] of [['lx', 'rx'], ['lt', 'rt'], ['Lx', 'Rx']] as const) { const t = s[a]; s[a] = -s[b]; s[b] = -t; } for (const [a, b] of [['ly', 'ry'], ['lz', 'rz'], ['lp', 'rp'], ['Ly', 'Ry'], ['Lz', 'Rz']] as const) { const t = s[a]; s[a] = s[b]; s[b] = t; } for (const k of ['x', 't', 'r', 'st', 'sr', 'nt', 'nr'] as const) s[k] = -s[k];
}
/** Where the feet really have to be in a strike, model space, and how strongly that overrules the drawn posture. */
export interface StrikeGoals { /** 1 right foot, −1 left */ foot: number; ball: Vector3; ballWeight: number; plant: Vector3; plantWeight: number }
const LOWER = ['LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToe', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToe'];

/** Chooses and blends movement: motion capture for getting about, solved postures for everything a footballer does with the ball. */
export class AnimationController {
  readonly pose: Pose; private readonly loco: Pose; private readonly tmp: Pose; private readonly act: Pose; private readonly from: Pose; private fade = 0; private fadeT = 1; private readonly solver: Solver; private readonly st = stance({}); private readonly lower: number[];
  private phase = Math.random(); private name: ActionName | 'free' | null = null; private time = 0; private blinkIn = 2 + Math.random() * 3; blink = 0; private lean = 0; private breath = Math.random() * 6; private yaw = 0; private pitch = 0; eyeYaw = 0; eyePitch = 0; private accel = 0; private lastFwd = 0;
  constructor(private readonly rig: Rig, private readonly clips: Record<string, Clip>) { const n = rig.names.length; this.pose = new Pose(n); this.loco = new Pose(n); this.tmp = new Pose(n); this.act = new Pose(n); this.from = new Pose(n); this.solver = new Solver(rig); this.lower = LOWER.map(b => rig.index[b]!); this.solver.solve(this.pose, STAND); }

  /** starts blending from the posture on screen */
  private cut(seconds: number): void { this.from.copy(this.pose); this.fade = this.fadeT = seconds; }
  /** time inside the action comes from the simulation when it has one, otherwise from the frame clock */
  play(a: ActionName | 'free' | null, t?: number, dt = 0): void { if (a !== this.name) { this.cut(a === null ? 0.22 : a === 'slide' || a === 'hit' ? 0.08 : a.startsWith('strike') ? 0.1 : 0.2); this.name = a; this.time = 0; } else this.time += dt; if (t !== undefined) this.time = t; }

  private sampleAction(k: Key[], t: number): Stance { let i = 0; while (i < k.length - 2 && t >= k[i + 1]![0]) i++; const a = k[i]!, b = k[i + 1] ?? a, w = b[0] > a[0] ? smooth((t - a[0]) / (b[0] - a[0])) : 1; return blend(this.st, a[1], b[1], w); }

  update(dt: number, m: Motion, o: { strike?: StrikeGoals | null; hands?: { l: Vector3; r: Vector3 } | null; custom?: ((s: Stance) => { l?: Vector3 | null; r?: Vector3 | null } | void) | null; upper?: number } = {}): void {
    const sp = Math.hypot(m.fwd, m.side); this.breath += dt * (1.4 + sp * 0.25); this.fade = Math.max(0, this.fade - dt); this.accel = lerp(this.accel, clamp((m.fwd - this.lastFwd) / Math.max(dt, 1e-3), -12, 12), Math.min(1, dt * 8)); this.lastFwd = m.fwd;
    // ---- locomotion: stride length grows with speed, so the feet do not slide
    if (this.name === null || (o.upper ?? 1) < 1) {
      const idle = 1 - ramp(sp, 0.05, 0.55), run = ramp(sp, 2.0, 3.8), sw = sp > 0.1 ? ramp(Math.abs(m.side) / sp, 0.45, 0.85) * (1 - run) : 0, W = this.clips.walk!, R = this.clips.run!, L = m.side > 0 ? this.clips.strafeL! : this.clips.strafeR!, len = lerp(lerp(W.length, L.length, sw) * lerp(0.75, 1.25, ramp(sp, 0.5, 2.6)), R.length * lerp(0.72, 1.18, ramp(sp, 3, 7.4)), run);
      this.phase = (this.phase + dt * sp / len * (m.fwd < -0.2 && sw < 0.5 ? -1 : 1) + 1) % 1; W.sample(this.loco, this.phase * W.dur); if (sw > 0) { L.sample(this.tmp, this.phase * L.dur); this.loco.mix(this.tmp, sw); } if (run > 0) { R.sample(this.tmp, (this.phase + 0.02) % 1 * R.dur); this.loco.mix(this.tmp, run); }
      if (idle > 0) { const s = this.sampleAction([[0, STAND]], 0); this.breathe(s, 1); this.solver.solve(this.tmp, s); this.loco.mix(this.tmp, idle); }
      // lean into turns and accelerations around the hips
      this.lean = lerp(this.lean, clamp(-m.spin * sp * 0.045, -0.3, 0.3), Math.min(1, dt * 7)); Q.setFromAxisAngle(ZZ, this.lean); Q2.setFromAxisAngle(XX, clamp(this.accel * 0.018, -0.2, 0.16) + run * 0.06); this.loco.q[0]!.premultiply(Q).premultiply(Q2);
    }
    if (this.name !== null) {
      const s = this.name === 'free' ? this.st : this.sampleAction(this.name.startsWith('strike') ? STRIKES[this.name.slice(7) as TechniqueId] : ACTIONS[this.name as keyof typeof ACTIONS], this.time); if (o.strike) this.strike(s, o.strike); if (this.name === 'wall' || this.name === 'aim' || this.name === 'hips' || this.name === 'ready' || this.name === 'hold') this.breathe(s, this.name === 'aim' ? 1.8 : 1); const f = o.custom?.(s) ?? null;
      this.solver.solve(this.act, s, o.hands, { l: f?.l, r: f?.r }); if ((o.upper ?? 1) < 1) { this.pose.copy(this.loco); this.pose.mix(this.act, 1, this.upperOnly()); this.pose.jaw = this.act.jaw; } else this.pose.copy(this.act);
    } else this.pose.copy(this.loco);
    this.gaze(dt, m.look); if (this.fade > 0) this.pose.mix(this.from, 1 - smooth(1 - this.fade / this.fadeT));
    this.blinkIn -= dt; if (this.blinkIn < 0) this.blinkIn = 1.8 + Math.random() * 4; this.blink = this.blinkIn < 0.12 ? Math.sin(this.blinkIn / 0.12 * Math.PI) : 0;
  }
  /** mirrors the posture for the left foot, holds the standing foot on its spot and leads the other one to the ball */
  private strike(s: Stance, g: StrikeGoals): void {
    const { rest, index } = this.rig, ft = rest[index.LeftFoot!]!; if (g.foot < 0) mirror(s); const [K, P] = g.foot < 0 ? ['l', 'r'] as const : ['r', 'l'] as const;
    for (const [k, to, w] of [[K, g.ball, g.ballWeight], [P, g.plant, g.plantWeight]] as const) if (w > 0) { s[`${k}x`] = lerp(s[`${k}x`], to.x, w); s[`${k}y`] = lerp(s[`${k}y`], to.y - ft.y, w); s[`${k}z`] = lerp(s[`${k}z`], to.z - ft.z, w); }
  }
  private upper?: number[]; private upperOnly(): number[] { return this.upper ??= this.rig.names.map((_, i) => i).filter(i => i > 0 && !this.lower.includes(i)); }
  private breathe(s: Stance, k: number): void { const b = Math.sin(this.breath) * 0.012 * k; s.sp -= b * 1.2; s.y += b * 0.15; s.Ly += b; s.Ry += b; s.x += Math.sin(this.breath * 0.31) * 0.012; s.nt += Math.sin(this.breath * 0.23) * 0.06; }

  /** the head turns first, the eyes cover the rest */
  private gaze(dt: number, to: Vector3 | null): void {
    let y = 0, p = 0; if (to) { const h = this.rig.rest[this.rig.index.Head!]!; y = Math.atan2(to.x, to.z); p = -Math.atan2(to.y - h.y, Math.max(0.6, Math.hypot(to.x, to.z))); if (Math.abs(y) > 2.2) { y = 0; p = 0; } } const w = Math.min(1, dt * 7); this.yaw = lerp(this.yaw, clamp(wrapAngle(y), -1.15, 1.15), w); this.pitch = lerp(this.pitch, clamp(p, -0.6, 0.6), w);
    const i = this.rig.index; Q.setFromAxisAngle(YY, this.yaw * 0.36).multiply(Q2.setFromAxisAngle(XX, this.pitch * 0.34)); this.pose.q[i.Neck!]!.premultiply(Q); this.pose.q[i.Head!]!.premultiply(Q); this.eyeYaw = clamp(y - this.yaw * 0.72, -0.4, 0.4); this.eyePitch = clamp(p - this.pitch * 0.68, -0.25, 0.25);
  }
}
const Q = new Quaternion(), Q2 = new Quaternion(), XX = new Vector3(1, 0, 0), YY = new Vector3(0, 1, 0), ZZ = new Vector3(0, 0, 1);
