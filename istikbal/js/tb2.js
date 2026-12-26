/* TB2: geçici olarak Kırlangıç gövdesiyle açılır, model yapılıyor */
import { kirlangic } from './ucak.js?v=5';
import { kokpit } from './kokpit.js?v=5';
export const tb2 = kirlangic;
export const tb2Kokpit = () => kokpit('pervane');
export const TB2_GOREV = [];
