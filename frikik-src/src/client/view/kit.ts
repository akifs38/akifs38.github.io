import { CanvasTexture, SRGBColorSpace } from 'three';
import type { Look } from '../../shared/net/protocol.ts';

/** Paints the kit atlas (see tools/build_athlete.py for its layout) from the player's choices. */
export const PATTERNS = ['Düz', 'Çubuklu', 'Parçalı', 'Halkalı', 'Göğüs bandı', 'Çapraz'] as const;
/** colours only, names are invented: no club, crest or sponsor is depicted */
export const KITS: { name: string; look: Pick<Look, 'shirt' | 'trim' | 'shorts' | 'socks' | 'pattern'> }[] = [
  { name: 'Alazspor', look: { shirt: '#b01525', trim: '#f2a81d', shorts: '#b01525', socks: '#f2a81d', pattern: 2 } }, { name: 'Yakamoz', look: { shirt: '#14265c', trim: '#f5d21f', shorts: '#14265c', socks: '#14265c', pattern: 1 } },
  { name: 'Demirkır', look: { shirt: '#f1f0ea', trim: '#17181a', shorts: '#17181a', socks: '#f1f0ea', pattern: 1 } }, { name: 'Dalgakıran', look: { shirt: '#7a1530', trim: '#3f9ed8', shorts: '#f1f0ea', socks: '#7a1530', pattern: 1 } },
  { name: 'Gece', look: { shirt: '#15171c', trim: '#c8f560', shorts: '#15171c', socks: '#15171c', pattern: 5 } }, { name: 'Beyaz', look: { shirt: '#f4f5f2', trim: '#1d4fd8', shorts: '#f4f5f2', socks: '#f4f5f2', pattern: 4 } },
];
/** The kits of the four league teams; `away` turns the colours round. */
export const teamKit = (t: number, away = false): (typeof KITS)[number]['look'] => { const k = KITS[t]!.look; return away ? { ...k, shirt: k.trim, trim: k.shirt, shorts: k.shirt, socks: k.trim } : k; };
const rgb = (h: string): number[] => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), apart = (a: string, b: string): number => { const [p, q] = [rgb(a), rgb(b)]; return Math.hypot((p[0]! - q[0]!) * 0.6, (p[1]! - q[1]!) * 1.1, (p[2]! - q[2]!) * 0.5); };
/** which kit the other team wears: the one that is harder to mistake for mine */
export const awayKit = (me: number, other: number): boolean => { const a = KITS[me]!.look, b = KITS[other]!.look, near = (s: string): number => apart(a.shirt, s) + 0.35 * apart(a.trim, s); return near(b.trim) > near(b.shirt) * 1.15; };
/** one colour for each team on the dark board and the small map: bright enough to see, and not to be mixed up */
export const teamMarks = (a: { shirt: string; trim: string }, b: { shirt: string; trim: string }): [string, string] => { let best: [string, string] = [a.shirt, b.shirt], top = -1; for (const p of [a.shirt, a.trim]) for (const q of [b.shirt, b.trim]) { const v = Math.min(apart(p, '#0a0e14') * 1.4, apart(q, '#0a0e14') * 1.4, apart(p, q)) + (p === a.shirt ? 18 : 0) + (q === b.shirt ? 18 : 0); if (v > top) { top = v; best = [p, q]; } } return best; };
export const DEFAULT_LOOK: Look = { ...KITS[4]!.look, boots: '#e9ecef', skin: 1, hair: 0, tint: '#2b1d14', number: 10 };
export const RIVAL_LOOK: Look = { ...KITS[0]!.look, boots: '#101114', skin: 2, hair: 1, tint: '#17100c', number: 8 };
export const KEEPER_LOOK: Look = { shirt: '#1fae6b', trim: '#0b3f28', shorts: '#137a4a', socks: '#1fae6b', boots: '#101114', pattern: 0, skin: 0, hair: 2, tint: '#3a2718', number: 1 };

export function shade(hex: string, k: number): string { const n = parseInt(hex.slice(1), 16), f = (v: number): number => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
export function paintKit(look: Look, size = 1024): CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d')!, S = size, H = S / 2; g.fillStyle = look.shirt; g.fillRect(0, 0, S, S);
  const box = (x: number, y: number, w: number, h: number, f: () => void): void => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(); g.restore(); };
  // body: front, then back. The sides of the shirt meet at the panel edges.
  for (const back of [0, 1]) box(back * H, 0, H, H, () => {
    g.fillStyle = look.shirt; g.fillRect(0, 0, H, H); g.fillStyle = look.trim; const u = H / 14;
    if (look.pattern === 1) for (let i = 0; i < 4; i++) g.fillRect(H / 2 + (i * 4 - 7) * u * 0.98, 0, u * 2, H); else if (look.pattern === 2) g.fillRect(back ? 0 : H / 2, 0, H / 2, H); else if (look.pattern === 3) for (let i = 0; i < 6; i++) g.fillRect(0, H * (0.12 + i * 0.165), H, H * 0.082);
    else if (look.pattern === 4) { g.fillRect(0, H * 0.36, H, H * 0.12); } else if (look.pattern === 5) { g.beginPath(); const m = back ? 1 : 0; g.moveTo(m ? H : 0, H * 0.18); g.lineTo(m ? H : 0, H * 0.36); g.lineTo(m ? 0 : H, H * 0.86); g.lineTo(m ? 0 : H, H * 0.68); g.fill(); }
    // seams and the darker inside of the collar
    g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = S / 512; for (const x of [0.13, 0.87]) { g.beginPath(); g.moveTo(H * x, H * 0.2); g.lineTo(H * x, H); g.stroke(); } g.fillStyle = look.trim; g.globalAlpha = 0.95; g.fillRect(H * 0.3, 0, H * 0.4, H * 0.022); g.globalAlpha = 1; g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, H * 0.985, H, H * 0.015);
    const ink = look.pattern === 1 || look.pattern === 2 ? '#ffffff' : contrast(look.shirt), edge = ink === '#ffffff' ? 'rgba(0,0,0,.55)' : 'rgba(255,255,255,.55)'; g.fillStyle = ink; g.strokeStyle = edge; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const num = (x: number, y: number, h: number): void => { g.font = `800 ${h}px "Sofia Sans Extra Condensed", "Arial Narrow", sans-serif`; g.lineWidth = h * 0.07; g.strokeText(String(look.number), x, y); g.fillText(String(look.number), x, y); };
    if (back) num(H / 2, H * 0.45, H * 0.4); else { num(H * 0.375, H * 0.3, H * 0.1); crest(g, H * 0.615, H * 0.27, H * 0.045, look); }
  });
  for (const x of [0, 1]) box(x * S * 0.25, H, S * 0.25, S * 0.25, () => { const w = S * 0.25; g.fillStyle = look.pattern === 2 ? (x ? look.shirt : look.trim) : look.shirt; g.fillRect(0, 0, w, w); if (look.pattern === 3) { g.fillStyle = look.trim; for (let i = 0; i < 3; i++) g.fillRect(0, w * (0.2 + i * 0.32), w, w * 0.16); } g.fillStyle = look.trim; g.fillRect(0, w * 0.9, w, w * 0.12); });
  for (const b of [0, 1]) box(H + b * S * 0.25, H, S * 0.25, S * 0.25, () => { const w = S * 0.25; g.fillStyle = look.shorts; g.fillRect(0, 0, w, w); g.fillStyle = look.trim; for (const x of [0, 0.965]) g.fillRect(w * x, 0, w * 0.035, w); g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0, w * 0.96, w, w * 0.02); if (!b) { g.fillStyle = contrast(look.shorts); g.font = `800 ${w * 0.17}px "Sofia Sans Extra Condensed", "Arial Narrow", sans-serif`; g.textAlign = 'center'; g.fillText(String(look.number), w * 0.4, w * 0.8); } });
  box(0, S * 0.75, S * 0.25, S * 0.25, () => { const w = S * 0.25; g.fillStyle = look.socks; g.fillRect(0, 0, w, w); g.fillStyle = contrast(look.socks) === '#ffffff' ? shade(look.socks, 0.35) : shade(look.socks, -0.4); g.fillRect(0, w * 0.06, w, w * 0.045); g.fillRect(0, w * 0.14, w, w * 0.045); });
  box(S * 0.25, S * 0.75, S * 0.25, S * 0.25, () => { const w = S * 0.25; g.fillStyle = look.boots; g.fillRect(0, 0, w, w); g.fillStyle = look.trim; g.beginPath(); g.moveTo(w * 0.3, w * 0.7); g.lineTo(w * 0.62, w * 0.4); g.lineTo(w * 0.7, w * 0.4); g.lineTo(w * 0.42, w * 0.78); g.fill(); g.fillStyle = shade(look.boots, -0.55); g.fillRect(0, w * 0.86, w, w * 0.14); });
  const t = new CanvasTexture(c); t.flipY = false; t.colorSpace = SRGBColorSpace; t.channel = 1; t.anisotropy = 4; return t;
}
export const contrast = (hex: string): string => { const n = parseInt(hex.slice(1), 16); return (n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 > 150 ? '#14161a' : '#ffffff'; };
/** an invented badge: a ball path over a bar */
function crest(g: CanvasRenderingContext2D, x: number, y: number, r: number, look: Look): void { g.save(); g.translate(x, y); g.fillStyle = contrast(look.shirt); g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, -r); g.lineTo(r, r * 0.3); g.quadraticCurveTo(r * 0.7, r * 1.1, 0, r * 1.4); g.quadraticCurveTo(-r * 0.7, r * 1.1, -r, r * 0.3); g.fill(); g.strokeStyle = look.trim; g.lineWidth = r * 0.24; g.beginPath(); g.moveTo(-r * 0.6, r * 0.65); g.quadraticCurveTo(-r * 0.4, -r * 0.6, r * 0.6, -r * 0.45); g.stroke(); g.restore(); }
