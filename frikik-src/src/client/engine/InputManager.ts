import { clamp } from '../../shared/math.ts';

export const ACTIONS = ['up', 'down', 'left', 'right', 'sprint', 'shoot', 'pass', 'through', 'control', 'swap', 'tackle', 'slide', 'jump', 'pause', 'spinL', 'spinR', 'spinU', 'spinD', 'runL', 'runR', 'techNext', 'techPrev', 'camera', 'replay', 'next'] as const;
export type Action = typeof ACTIONS[number];
export const ACTION_NAMES: Record<Action, string> = { up: 'İleri / yukarı', down: 'Geri / aşağı', left: 'Sol', right: 'Sağ', sprint: 'Depar', shoot: 'Şut', pass: 'Pas', through: 'Ara pas', control: 'Top kontrolü', swap: 'Oyuncu değiştir', tackle: 'Pres / müdahale', slide: 'Kayarak müdahale', jump: 'Zıpla', pause: 'Duraklat', spinL: 'Sola falso', spinR: 'Sağa falso', spinU: 'Üst falso', spinD: 'Alt falso', runL: 'Koşu yönü sol', runR: 'Koşu yönü sağ', techNext: 'Sonraki vuruş', techPrev: 'Önceki vuruş', camera: 'Kamera', replay: 'Tekrar izle', next: 'Devam' };
/** Two actions may share a key only when they are never listened to at the same time (a match and a dead ball). */
export const GROUPS: Record<'move' | 'match' | 'set' | 'any', Action[]> = { move: ['up', 'down', 'left', 'right', 'shoot', 'pause'], match: ['sprint', 'pass', 'through', 'control', 'swap', 'tackle', 'slide', 'jump'], set: ['spinL', 'spinR', 'spinU', 'spinD', 'runL', 'runR', 'techPrev', 'techNext', 'camera'], any: ['replay', 'next'] };
export const DEFAULT_BINDS: Record<Action, string[]> = { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], sprint: ['ShiftLeft', 'ShiftRight'], shoot: ['Space'], pass: ['KeyE'], through: ['KeyQ'], control: ['KeyC'], swap: ['KeyF'], tackle: ['KeyR'], slide: ['KeyX'], jump: ['KeyV'], pause: ['Escape'], spinL: ['KeyQ'], spinR: ['KeyE'], spinU: ['KeyR'], spinD: ['KeyF'], runL: ['KeyZ'], runR: ['KeyX'], techPrev: ['BracketLeft', 'Comma'], techNext: ['BracketRight', 'Tab'], camera: ['KeyC'], replay: ['KeyT'], next: ['Enter'] };
/** standard mapping: 0 A/✕, 1 B/○, 2 X/□, 3 Y/△, 4 LB, 5 RB, 6 LT, 7 RT, 8 view, 9 menu, 12-15 d-pad */
const PAD_MATCH: Partial<Record<number, Action>> = { 0: 'pass', 1: 'shoot', 2: 'tackle', 3: 'through', 4: 'swap', 5: 'control', 6: 'slide', 7: 'sprint', 8: 'camera', 9: 'pause', 12: 'up', 13: 'down', 14: 'left', 15: 'right', 10: 'jump' };
const PAD_SET: Partial<Record<number, Action>> = { 0: 'shoot', 1: 'next', 2: 'replay', 3: 'camera', 4: 'techPrev', 5: 'techNext', 7: 'shoot', 9: 'pause', 14: 'runL', 15: 'runR', 12: 'up', 13: 'down' };
export const keyName = (c: string): string => ({ Space: 'Boşluk', ShiftLeft: 'Sol Shift', ShiftRight: 'Sağ Shift', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'Esc', Enter: 'Enter', Tab: 'Tab', BracketLeft: '[', BracketRight: ']', Comma: ',', Period: '.', ControlLeft: 'Sol Ctrl', AltLeft: 'Sol Alt' } as Record<string, string>)[c] ?? c.replace(/^(Key|Digit|Numpad)/, '');

export interface Pointer { /** 0-1 across the picture */ x: number; y: number; type: 'mouse' | 'touch' }
/**
 * One source of truth for keyboard, mouse, gamepad and touch. Devices only say which action is held; the game never asks which device it was.
 * An action pressed and released between two physics ticks is kept until a tick has seen it.
 */
export class InputManager {
  binds: Record<Action, string[]> = structuredClone(DEFAULT_BINDS); context: 'match' | 'set' | 'off' = 'off'; device: 'touch' | 'mouse' | 'pad' = matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse';
  private src = new Map<string, Set<Action>>(); private held_ = new Map<Action, number>(); private latch = new Set<Action>(); private stickX = 0; private stickY = 0; private padX = 0; private padY = 0; /** right stick */ rx = 0; ry = 0; mouse = { x: 0.5, y: 0.5, seen: -1e9 }; private drag = { x: 0, y: 0 }; private touches = new Map<number, { x: number; y: number }>(); private off: (() => void)[] = []; pad = '';
  onPress: ((a: Action) => void) | null = null; onRelease: ((a: Action) => void) | null = null; onTap: ((p: Pointer) => void) | null = null; onDevice: ((d: InputManager['device']) => void) | null = null; onAny: (() => void) | null = null;

  attach(el: HTMLElement): void {
    const on = <K extends keyof WindowEventMap>(t: EventTarget, k: K, f: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions): void => { t.addEventListener(k, f as EventListener, o); this.off.push(() => t.removeEventListener(k, f as EventListener, o)); };
    on(window, 'keydown', e => { this.onAny?.(); if (this.context === 'off' || typing(e.target)) return; const L = this.lookup(e.code); if (!L.length) return; e.preventDefault(); if (e.repeat) return; this.use('mouse'); for (const a of L) this.set(`k:${e.code}`, a, true); });
    on(window, 'keyup', e => { for (const a of this.src.get(`k:${e.code}`) ?? []) this.drop(a); this.src.delete(`k:${e.code}`); }); on(window, 'blur', () => this.clear()); const vis = (): void => { if (document.hidden) this.clear(); }; document.addEventListener('visibilitychange', vis); this.off.push(() => document.removeEventListener('visibilitychange', vis));
    const at = (e: PointerEvent): { x: number; y: number } => { const r = el.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
    on(el, 'pointerdown', e => { this.onAny?.(); const p = at(e); if (e.pointerType === 'mouse') { this.use('mouse'); this.mouse.x = p.x; this.mouse.y = p.y; if (this.context === 'off') return; if (e.button === 0) { this.onTap?.({ ...p, type: 'mouse' }); this.set('m0', 'shoot', true); } if (e.button === 2 && this.context === 'match') this.set('m2', 'pass', true); } else { this.use('touch'); this.touches.set(e.pointerId, p); this.onTap?.({ ...p, type: 'touch' }); } el.setPointerCapture?.(e.pointerId); });
    on(el, 'pointermove', e => { const p = at(e); if (e.pointerType === 'mouse') { if (e.buttons & 2 && this.context === 'set') { this.rx = clamp(this.rx + (p.x - this.mouse.x) * 5, -1, 1); this.ry = clamp(this.ry + (p.y - this.mouse.y) * 5, -1, 1); this.spinDrag = true; } else this.mouse.seen = performance.now(); this.mouse.x = p.x; this.mouse.y = p.y; return; } const t = this.touches.get(e.pointerId); if (!t) return; this.drag.x += p.x - t.x; this.drag.y += p.y - t.y; t.x = p.x; t.y = p.y; });
    const up = (e: PointerEvent): void => { if (e.pointerType === 'mouse') { if (e.button === 0) this.set('m0', 'shoot', false); if (e.button === 2) { this.set('m2', 'pass', false); this.spinDrag = false; this.rx = this.ry = 0; } } else this.touches.delete(e.pointerId); }; on(el, 'pointerup', up); on(el, 'pointercancel', e => { this.touches.delete(e.pointerId); this.set('m0', 'shoot', false); this.set('m2', 'pass', false); }); on(el, 'contextmenu', e => e.preventDefault());
    on(window, 'gamepadconnected', e => { this.pad = e.gamepad.id; this.use('pad'); }); on(window, 'gamepaddisconnected', () => { this.pad = ''; for (const k of [...this.src.keys()]) if (k.startsWith('g')) { for (const a of this.src.get(k)!) this.drop(a); this.src.delete(k); } });
  }
  detach(): void { this.off.forEach(f => f()); this.off = []; this.clear(); }
  spinDrag = false;
  private use(d: InputManager['device']): void { if (d !== this.device) { this.device = d; this.onDevice?.(d); } }
  private lookup(code: string): Action[] { const set = this.context === 'set', L = [...GROUPS.move, ...(set ? GROUPS.set : GROUPS.match), ...GROUPS.any]; return L.filter(a => this.binds[a].includes(code)); }

  /** a named source (key, button, on-screen control) holds or lets go of an action */
  set(source: string, a: Action, on: boolean): void { let s = this.src.get(source); if (on) { if (s?.has(a)) return; if (!s) this.src.set(source, s = new Set()); s.add(a); const n = this.held_.get(a) ?? 0; this.held_.set(a, n + 1); this.latch.add(a); if (!n) this.onPress?.(a); } else if (s?.delete(a)) this.drop(a); }
  private drop(a: Action): void { const n = (this.held_.get(a) ?? 1) - 1; if (n > 0) this.held_.set(a, n); else { this.held_.delete(a); this.onRelease?.(a); } }
  touch(a: Action, on: boolean): void { this.use('touch'); this.set(`t:${a}`, a, on); }
  stick(x: number, y: number): void { this.stickX = x; this.stickY = y; }
  held(a: Action): boolean { return this.held_.has(a); }
  /** held now, or pressed since the last physics tick */ hit(a: Action): boolean { return this.held_.has(a) || this.latch.has(a); }
  ticked(): void { this.latch.clear(); }
  clear(): void { for (const s of this.src.values()) for (const a of s) this.drop(a); this.src.clear(); this.latch.clear(); this.touches.clear(); this.stickX = this.stickY = this.padX = this.padY = 0; this.rx = this.ry = 0; this.drag.x = this.drag.y = 0; }

  /** direction in screen terms: x to the right, y up */
  move(): { x: number; y: number } { let x = (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0) + this.stickX + this.padX, y = (this.held('up') ? 1 : 0) - (this.held('down') ? 1 : 0) + this.stickY + this.padY; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } return { x, y }; }
  /** finger movement since the last call, as a share of the picture */
  takeDrag(): { x: number; y: number } { const d = { x: this.drag.x, y: this.drag.y }; this.drag.x = this.drag.y = 0; return d; }
  poll(): void {
    if (!this.pad) return; const g = navigator.getGamepads?.().find(p => p?.connected); if (!g) return; const dead = (v: number): number => Math.abs(v) < 0.16 ? 0 : Math.sign(v) * (Math.abs(v) - 0.16) / 0.84; this.padX = dead(g.axes[0] ?? 0); this.padY = -dead(g.axes[1] ?? 0); if (!this.spinDrag) { this.rx = dead(g.axes[2] ?? 0); this.ry = dead(g.axes[3] ?? 0); } if (Math.hypot(this.padX, this.padY) > 0.3) this.use('pad');
    const M = this.context === 'set' ? PAD_SET : PAD_MATCH; g.buttons.forEach((b, i) => { const a = M[i], k = `g${i}`, on = b.pressed || b.value > 0.5; if (!on) { for (const q of this.src.get(k) ?? []) this.drop(q); this.src.delete(k); } else if (a && this.context !== 'off' && !this.src.has(k)) { this.use('pad'); this.onAny?.(); this.set(k, a, true); } });
  }
}
const typing = (t: EventTarget | null): boolean => t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
