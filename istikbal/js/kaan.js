/* KAAN: geçici olarak Şimşek gövdesiyle açılır, model yapılıyor */
import { simsek } from './ucak.js?v=5';
import { kokpit } from './kokpit.js?v=5';
export const kaan = () => simsek({ ana: '#6f787e', alt: '#7b848a' });
export const kaanKokpit = () => kokpit('jet');
export const KAAN_GOREV = [];
