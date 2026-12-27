/** Mobile gets the same game with cheaper light: levels change pixels and decoration, never the simulation. */
export interface Quality { name: 'low' | 'medium' | 'high'; dpr: number; shadow: number; crowd: number; blades: number; kit: number; softShadow: boolean }
export const QUALITY: Record<Quality['name'], Quality> = {
  low: { name: 'low', dpr: 1.25, shadow: 1024, crowd: 4200, blades: 0, kit: 512, softShadow: false },
  medium: { name: 'medium', dpr: 1.75, shadow: 1536, crowd: 8200, blades: 7000, kit: 512, softShadow: true },
  high: { name: 'high', dpr: 2, shadow: 2048, crowd: 15000, blades: 22000, kit: 1024, softShadow: true },
};
export function guessQuality(): Quality['name'] { const phone = matchMedia('(pointer: coarse)').matches, mem = (navigator as { deviceMemory?: number }).deviceMemory ?? (phone ? 4 : 8), cores = navigator.hardwareConcurrency || 4; return phone ? (mem >= 6 && cores >= 8 || /iPhone|iPad/.test(navigator.userAgent) ? 'medium' : 'low') : cores >= 8 ? 'high' : 'medium'; }
export const VENUES = ['night', 'dusk', 'day'] as const;
export type Venue = typeof VENUES[number];
export const VENUE_NAMES: Record<Venue, string> = { night: 'Gece', dusk: 'Gün batımı', day: 'Öğle' };
