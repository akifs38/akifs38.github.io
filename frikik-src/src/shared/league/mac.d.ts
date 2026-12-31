/** Types of the 6-a-side rules engine (mac.js). Metres and seconds; team 0 attacks towards -z. */
export const W: number, L: number, KG: number, KY: number, CX: number, CZ: number, PEN: number, R: number, DT: number, /** numbers per player in a frame */ ALAN: number, /** numbers in a frame */ BOY: number;
export const KOD: { kos: 0; kay: 1; dus: 2; dal: 3; sevin: 4; tac: 5; el: 6; kafa: 7; uz: 8 };
export const ZOR: { ad: string }[];
export const acFark: (a: number, b: number) => number;
export interface Oyuncu { t: 0 | 1; i: number; /** index in the frame, 0-11 */ n: number; x: number; z: number; vx: number; vz: number; yon: number; kod: number; kt: number; vur: number }
export interface Gol { t: 0 | 1; p: Oyuncu; /** own goal */ kk: boolean; dk: number }
export interface Isaret { p: Oyuncu; m: Oyuncu; uzun: boolean; /** nobody is likely to cut it out */ acik: boolean }
export interface Olay { p: Oyuncu; o: Oyuncu; g: number; h: number; t: 0 | 1; tur: 'santra' | 'tac' | 'korner' | 'aut' | 'serbest' | 'penalti'; tk: 0 | 1; kk: boolean; dk: number; yakin: boolean; pen: boolean }
export class Mac {
  constructor(o: { zor?: number; tohum?: number; /** seconds per half */ sure?: number; oto?: boolean | 2; olay?: (tur: string, v: Olay) => void });
  b: { x: number; y: number; z: number; vx: number; vy: number; vz: number }; o: Oyuncu[]; aktif: Oyuncu; sahip: Oyuncu | null; golcu: Oyuncu; elde: boolean; faz: 'dur' | 'oyun' | 'gol' | 'devre' | 'bitti'; golT: number; t: number; devre: number; skor: [number, number]; goller: Gol[]; ist: { sut: number; isabet: number; top: number; kurtaris: number; faul: number }[]; girdi: { x: number; z: number; pres: boolean }; d: { tur: Olay['tur']; tk: 0 | 1; al: Oyuncu; hazir: number };
  adim(dt?: number): void; yaz(k?: Float32Array): Float32Array; bas(tur: 'sut' | 'pas' | 'uzun', guc?: number): void; hucum(): boolean; degis(): void; isaretle(dt: number, uzun?: boolean): Isaret | null; yardimci(): Oyuncu | null; golSonu(): void; ikinci(): void; dk(): number;
}
