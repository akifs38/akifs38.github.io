/** Mobile gets the same game with cheaper light: levels change pixels and decoration, never the simulation. */
export interface Quality { name: 'low' | 'medium' | 'high'; dpr: number; /** most pixels drawn per frame: on a big tablet the ratio alone says nothing about the load */ pixels: number; shadow: number; crowd: number; blades: number; kit: number; softShadow: boolean }
export const QUALITY: Record<Quality['name'], Quality> = {
  low: { name: 'low', dpr: 1.25, pixels: 0.95e6, shadow: 1024, crowd: 4200, blades: 0, kit: 512, softShadow: false },
  medium: { name: 'medium', dpr: 1.75, pixels: 2.4e6, shadow: 1536, crowd: 8200, blades: 7000, kit: 512, softShadow: true },
  high: { name: 'high', dpr: 2, pixels: 6e6, shadow: 2048, crowd: 15000, blades: 22000, kit: 1024, softShadow: true },
};
export function guessQuality(): Quality['name'] { const phone = matchMedia('(pointer: coarse)').matches, mem = (navigator as { deviceMemory?: number }).deviceMemory ?? (phone ? 4 : 8), cores = navigator.hardwareConcurrency || 4; return phone ? (mem >= 6 && cores >= 8 || /iPhone|iPad/.test(navigator.userAgent) ? 'medium' : 'low') : cores >= 8 ? 'high' : 'medium'; }
/** sharpest and roughest pixel ratio for a screen of w x h CSS pixels; the governor moves between the two */
export function dprRange(name: Quality['name'], w: number, h: number, device = devicePixelRatio): [number, number] { const q = QUALITY[name], top = Math.min(device, q.dpr, Math.sqrt(q.pixels / Math.max(1, w * h))); return [Math.min(name === 'low' ? 0.7 : 1, top), top]; }
export const VENUES = ['night', 'dusk', 'day'] as const;
export type Venue = typeof VENUES[number];
export const VENUE_NAMES: Record<Venue, string> = { night: 'Gece', dusk: 'Gün batımı', day: 'Öğle' };
