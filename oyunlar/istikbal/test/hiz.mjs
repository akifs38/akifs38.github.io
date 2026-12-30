/* Akıcılık ayarı sınaması:  node oyunlar/istikbal/test/hiz.mjs   Sahte telefonlarda dener. */
const { Hiz } = await import('../js/hiz.js?v=11'); let kotu = 0;
const es = ms => Math.max(16.67, ms); /* ekran 60 Hz */
const TEL = {
  'hızlı telefon': [() => 9, h => h.olcek === 1 && h.ayr === 1],
  '30 FPS ile sınırlı telefon': [() => 33.3, h => h.olcek === 1 && h.ayr === 1],
  'piksele takılan telefon': [h => 4 + 26 * h.olcek ** 2, (h, m) => h.olcek < .85 && h.ayr === 1 && m < 21],
  'ayrıntıya takılan telefon': [h => 6 + 24 * h.ayr, (h, m) => h.ayr < .7 && h.olcek === 1 && m < 21],
  'ikisine de takılan yavaş telefon': [h => 5 + 25 * h.olcek ** 2 + 20 * h.ayr, (h, m) => m < 27],
  'bir dakika ısınıp düzelen telefon': [(h, t) => (t < 6e4 ? 30 : 10) * h.olcek ** 2, h => h.olcek === 1 && h.ayr === 1]
};
for (const [ad, [f, uygun]] of Object.entries(TEL)) { const h = new Hiz; let t = 0, deg = 0, r = 1; while (t < 3e5) { r = (r * 16807) % 2147483647; let ms = es(f(h, t)) * (.97 + .06 * r / 2147483647); if (r % 97 === 0) ms += 60; t += ms; if (h.adim(ms)) deg++; } const m = es(f(h, t)), ok = uygun(h, m) && deg < 24; if (!ok) kotu++; console.log(`${ok ? 'tamam' : 'HATA '}  ${ad}: ölçek ${h.olcek.toFixed(2)} ayrıntı ${h.ayr.toFixed(2)} kare ${m.toFixed(1)} ms, ${deg} değişim`); }
/* giriş düzeyi ekran kartları tanınmalı, güçlüler ve iPhone tanınmamalı */
const { zayifKart } = await import('../js/kalite.js?v=11');
for (const [a, z] of [['ANGLE (Qualcomm, Adreno (TM) 610, OpenGL ES 3.2)', 1], ['Adreno (TM) 506', 1], ['Adreno (TM) 619', 1], ['Mali-G52 MC2', 1], ['Mali-T830', 1], ['PowerVR Rogue GE8320', 1], ['Adreno (TM) 660', 0], ['Adreno (TM) 740', 0], ['Mali-G610 MC4', 0], ['Mali-G78', 0], ['Apple GPU', 0], ['ANGLE (NVIDIA GeForce GTX 1650)', 0]]) { const ok = zayifKart(a) === !!z; if (!ok) kotu++; console.log(`${ok ? 'tamam' : 'HATA '}  ${a}: ${z ? 'zayıf' : 'güçlü'}`); }
console.log(kotu ? `\n${kotu} HATA` : '\nHepsi tamam'); process.exit(kotu ? 1 : 0);
