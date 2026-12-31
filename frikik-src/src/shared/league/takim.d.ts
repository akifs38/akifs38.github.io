/** Four invented teams with equal strength; only the colours are familiar. */
export const TAKIM: { ad: string; r: [string, string]; kisi: string[] }[];
export const NO: number[];
/** FIKSTUR[week][match] = [home, away] */
export const FIKSTUR: [number, number][][];
export interface Sira { t: number; o: number; p: number; a: number; y: number }
export function puan(skorlar: [number, number][][]): Sira[];
