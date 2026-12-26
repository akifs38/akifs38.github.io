/* Hedefler ve çevredeki hava araçları. hedef(tur, hiz): dost ateşinin hedefi olan insansız araç (Group, pervane alanı döner).
   modelKur(sahne): dünyaya bir kez yerleştirir. modelOyna(sure, kam): her karede. */
import { iha } from './ucak.js?v=5';
export const hedef = (tur, hiz) => { const m = iha(); m.scale.setScalar(hiz > 120 ? 1.5 : 2.1); return m; };
export function modelKur(sahne) { }
export function modelOyna(sure, kam) { }
