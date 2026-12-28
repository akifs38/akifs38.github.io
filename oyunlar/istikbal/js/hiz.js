/* Akıcılık ayarı. Önce ölçer, sonra karar verir: çözünürlüğü ya da uzak ayrıntıyı düşürmeyi dener, kare süresi belirgin kısalmazsa geri alır.
   Böylece telefon 30 FPS ile sınırlıysa ya da yük başka yerdeyse görüntü boşuna bozulmaz. Yük geçince görüntü geri yükselir. Süreler ms. */
const IYI = 17.6, KOTU = 20.5, PENCERE = 2000, OTUR = 700, EN_AZ = { olcek: .55, ayr: .36 }, KAT = { olcek: .72, ayr: .6 };
const DENEME = [['olcek'], ['ayr'], ['olcek', 'ayr']];
export class Hiz {
  constructor() { this.olcek = 1; this.ayr = 1; this.saat = 0; this.engel = [0, 0, 0]; this.bek = [45e3, 45e3, 45e3]; this.cik = 0; this.cikBek = 30e3; this.d = null; this.bosalt(0); this.kotu = this.iyi = 0; }
  bosalt(otur = OTUR) { this.otur = otur; this.t = this.n = 0; }
  /* true dönerse olcek ya da ayr değişmiştir */
  adim(ham) {
    if (!(ham > 0) || ham > 400) return false; this.saat += ham; if (this.otur > 0) { this.otur -= ham; return false; }
    /* tek tük takılma ortalamayı bozmasın */ this.t += Math.min(ham, 80); if (++this.n < 20 || this.t < PENCERE) return false; const m = this.t / this.n; this.bosalt(0); return this.karar(m);
  }
  karar(m) {
    const d = this.d; if (d) {
      this.d = null; if (d.yon < 0) { if (m < d.m * .9) { this.bek[d.i] = 45e3; return false; } this.olcek = d.olcek; this.ayr = d.ayr; this.engel[d.i] = this.saat + this.bek[d.i]; this.bek[d.i] = Math.min(this.bek[d.i] * 2, 6e5); this.bosalt(); this.kotu = 1; return true; }
      if (m <= KOTU && m < d.m * 1.15) return false; this.olcek = d.olcek; this.ayr = d.ayr; this.cik = this.saat + this.cikBek; this.cikBek = Math.min(this.cikBek * 2, 6e5); this.bosalt(); return true;
    }
    this.kotu = m > KOTU ? this.kotu + 1 : 0; this.iyi = m < IYI ? this.iyi + 1 : 0;
    if (this.kotu > 1) { for (let i = 0; i < DENEME.length; i++) { if (this.saat < this.engel[i] || !DENEME[i].some(k => this[k] > EN_AZ[k] + .01)) continue; this.d = { i, m, yon: -1, olcek: this.olcek, ayr: this.ayr }; for (const k of DENEME[i]) this[k] = Math.max(EN_AZ[k], this[k] * KAT[k]); this.kotu = 0; this.bosalt(); return true; } return false; }
    if (this.iyi > 1 && this.saat >= this.cik && (this.olcek < 1 || this.ayr < 1)) { this.d = { m, yon: 1, olcek: this.olcek, ayr: this.ayr }; if (this.ayr < 1) this.ayr = Math.min(1, this.ayr / KAT.ayr); else this.olcek = Math.min(1, this.olcek * 1.18); if (this.ayr > .95) this.ayr = 1; if (this.olcek > .95) this.olcek = 1; this.iyi = 0; this.bosalt(); return true; }
    return false;
  }
}
