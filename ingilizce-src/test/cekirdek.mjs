// node test/cekirdek.mjs : FSRS ts-fsrs ile, metin karşılaştırma örneklerle denenir
globalThis.localStorage = { d: {}, getItem(k) { return this.d[k] ?? null }, setItem(k, v) { this.d[k] = v } };
const K = await import('../../ingilizce/js/kayit.js'), M = await import('../../ingilizce/js/metin.js'); import assert from 'node:assert'; import { createRequire } from 'node:module'; import fs from 'node:fs';
let n = 0; const ok = (a, b, m) => { assert.deepEqual(a, b, m); n++ };
if (process.env.TSFSRS) {
  const { fsrs, generatorParameters, FSRSVersion } = createRequire(import.meta.url)(process.env.TSFSRS); console.log(FSRSVersion);
  const W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
  const f = fsrs(generatorParameters({ w: W, enable_fuzz: false, enable_short_term: true, maximum_interval: 3650 })); let enb = 0, say = 0; let r = 12345; const rnd = () => (r = (r * 1103515245 + 12345) % 2147483648) / 2147483648;
  // ts-fsrs'nin algoritma katmanı (next_state) ile karşılaştırılır; onun "öğrenme adımı" durum makinesi burada yok
  for (let i = 0; i < 300; i++) { let t = new Date(2026, 0, 5, 12).getTime(), a = null, b = null, dg = 0; for (let j = 0; j < 12; j++) { const g = 1 + (rnd() * 4 | 0); a = f.next_state(a, dg, g); b = K.fsrs(b, g, t); enb = Math.max(enb, Math.abs(Math.min(3650, Math.max(a.stability, .1)) - b.s) / b.s, Math.abs(a.difficulty - b.d) / a.difficulty); say++; dg = rnd() < .15 ? 0 : 1 + (rnd() * b.s * 1.6 | 0); t += 864e5 * dg; a.stability = b.s } }
  console.log('FSRS en büyük bağıl fark', enb.toExponential(2), say, 'adım'); assert(enb < 2e-3);
}
const k = (a, b, t) => M.karsilastir(a, b, t).dogru;
ok(k("I'm from Turkey.", 'i am from turkey', 'yaz'), true); ok(k("I'm from Turkey.", "I from Turkey", 'yaz'), false); ok(k("I'd like a coffee.", 'I would like a coffee', 'soz'), true);
ok(k('It costs twenty-five dollars.', 'it costs 25 dollars', 'soz'), true); ok(k("I'm going to call you.", "i'm gonna call you", 'soz'), true); ok(k('Pressure is four point two bar.', 'pressure is 4.2 bar', 'soz'), true);
ok(k("I'm not busy.", "I'm busy", 'diz'), false); ok(k('We meet at half past three.', 'we meat at half past three', 'soz'), true); ok(k('Close valve three.', 'open valve tree', 'soz'), false); ok(k('a b c', '', 'soz'), false);
ok(M.taslar("Hi, Tom. Nice to meet you. I'm Deniz."), ['hi', 'Tom', 'nice', 'to', 'meet', 'you', "I'm", 'Deniz']);
// bütün cümleler: taşları doğru sırada dizince doğru sayılmalı; başka cümle ile doğru sayılmamalı
const D = JSON.parse(fs.readFileSync(new URL('../../ingilizce/veri/dizin.json', import.meta.url))); let c = 0; for (const s of D.sahne) { const L = [...s.c, ...s.x, ...s.b]; L.forEach((x, i) => { assert(k(x[0], M.taslar(x[0]).join(' '), 'diz'), x[0]); for (const q of ['yaz', 'soz']) assert(k(x[0], x[0], q), x[0]); c++ }) } console.log(c, 'cümle kendisiyle eşleşti');
// zamanlayıcı: yanlış yarın, doğru daha sonra
const t = Date.now(); K.kartEkle('x:1'); K.notla('x:1', 3, 2, t); assert(K.veri().kart['x:1'].g >= K.gunNo(t) + 3); K.notla('x:1', 1, 2, t); ok(K.veri().kart['x:1'].g, K.gunNo(t) + 1); const e = K.disari(); K.sifirla(); K.iceri(e); ok(Object.keys(K.veri().kart).length, 1); assert.throws(() => K.iceri('{"v":2}')); assert.throws(() => K.iceri('yok'));
console.log('tamam', n);
