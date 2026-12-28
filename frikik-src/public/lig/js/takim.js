/* Dört takım. Yalnız renkler tanıdık; adlar, formalar ve oyuncular uydurma. Hepsinin gücü eşit. */
export const TAKIM = [
  { ad: 'Alazspor', r: ['#c41e2a', '#f7ab1b'], desen: 'kusak', kisi: ['Bekçi', 'Marangoz', 'Kasap', 'Saatçi', 'Fırıncı', 'Postacı'] },
  { ad: 'Yakamoz', r: ['#17275f', '#f8d51c'], desen: 'bant', kisi: ['Fenerci', 'Balıkçı', 'Kayıkçı', 'Terzi', 'Simitçi', 'Dalgıç'] },
  { ad: 'Demirkır', r: ['#18191b', '#f3f2ed'], desen: 'halka', kisi: ['Nalbant', 'Demirci', 'Tornacı', 'Hattat', 'Kaynakçı', 'Matbaacı'] },
  { ad: 'Dalgakıran', r: ['#7b1731', '#3d9ad9'], desen: 'dalga', kisi: ['Kaptan', 'Tayfa', 'Halatçı', 'Çaycı', 'Kürekçi', 'Kemençeci'] }];
export const NO = [1, 4, 5, 8, 11, 9];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), uzak = (a, b) => { a = rgb(a); b = rgb(b); return Math.hypot((a[0] - b[0]) * .6, (a[1] - b[1]) * 1.1, (a[2] - b[2]) * .5); };
/* rakip hangi formayı giysin: benimkiyle en az karışanı. 0 asıl, 1 ters renk */
export const formaSec = (ben, o) => uzak(TAKIM[ben].r[0], TAKIM[o].r[0]) > uzak(TAKIM[ben].r[0], TAKIM[o].r[1]) ? 0 : 1;
export const renk = (t, f = 0) => f ? [TAKIM[t].r[1], TAKIM[t].r[0]] : TAKIM[t].r;
/* fikstür: herkes herkesle iki kez, 6 hafta */
export const FIKSTUR = [[[0, 1], [2, 3]], [[2, 0], [3, 1]], [[0, 3], [1, 2]], [[1, 0], [3, 2]], [[0, 2], [1, 3]], [[3, 0], [2, 1]]];
/* skorlar[hafta][maç] = [ev, konuk] */
export function puan(skorlar) { const T = TAKIM.map((_, t) => ({ t, o: 0, p: 0, a: 0, y: 0 })); skorlar.forEach((h, i) => h.forEach((s, j) => { const [e, k] = FIKSTUR[i][j], E = T[e], K = T[k]; E.o++; K.o++; E.a += s[0]; E.y += s[1]; K.a += s[1]; K.y += s[0]; if (s[0] > s[1]) E.p += 3; else if (s[0] < s[1]) K.p += 3; else { E.p++; K.p++; } })); return T.sort((a, b) => b.p - a.p || b.a - b.y - (a.a - a.y) || b.a - a.a || a.t - b.t); }
