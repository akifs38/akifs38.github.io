/* Kimlik tarama: kart kenarını bulma, perspektif düzeltme, renk, A4 PDF.
   Kütüphane yok, ağ isteği yok. Köşe sırası: sol üst, sağ üst, sağ alt, sol alt. */
const Tara = (() => {
  const EN = 85.6, BOY = 54, ORAN = EN / BOY, YARICAP = 3.18; // ISO/IEC 7810 ID-1, mm
  const CW = 1600, CH = Math.round(CW / ORAN);                 // yaklaşık 475 dpi
  const tuval = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c };
  const uz = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  function kucult(kay, uzun) {
    const s = Math.min(1, uzun / Math.max(kay.width, kay.height)), c = tuval(Math.round(kay.width * s), Math.round(kay.height * s));
    const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(kay, 0, 0, c.width, c.height);
    return { w: c.width, h: c.height, s: c.width / kay.width, d: x.getImageData(0, 0, c.width, c.height).data };
  }
  /* üç renk kanalında yumuşatılmış Sobel; her pikselde en güçlü kanal */
  function turev({ w, h, d }) {
    const gx = new Float32Array(w * h), gy = new Float32Array(w * h), g = new Float32Array(w * h), a = new Float32Array(w * h), b = new Float32Array(w * h);
    for (let k = 0; k < 3; k++) {
      for (let y = 0; y < h; y++) for (let x = 0, i = y * w; x < w; x++, i++) {
        const p = q => d[(y * w + Math.min(w - 1, Math.max(0, q))) * 4 + k];
        a[i] = (p(x - 2) + 4 * p(x - 1) + 6 * p(x) + 4 * p(x + 1) + p(x + 2)) / 16;
      }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const p = q => a[Math.min(h - 1, Math.max(0, q)) * w + x];
        b[y * w + x] = (p(y - 2) + 4 * p(y - 1) + 6 * p(y) + 4 * p(y + 1) + p(y + 2)) / 16;
      }
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const u = (b[i + 1] - b[i - 1]) * 2 + b[i - w + 1] - b[i - w - 1] + b[i + w + 1] - b[i + w - 1];
        const v = (b[i + w] - b[i - w]) * 2 + b[i + w - 1] - b[i - w - 1] + b[i + w + 1] - b[i - w + 1];
        const m = Math.hypot(u, v); if (m > g[i]) { g[i] = m; gx[i] = u; gy[i] = v }
      }
    }
    return { gx, gy, g };
  }
  const kesis = (p, q) => { // cosθ·x + sinθ·y = ρ
    const D = p.c * q.s - p.s * q.c; if (Math.abs(D) < 1e-6) return null;
    return [(p.r * q.s - p.s * q.r) / D, (p.c * q.r - p.r * q.c) / D];
  };
  const aciFark = (a, b) => { const f = Math.abs(a - b) % 180; return Math.min(f, 180 - f) };

  /* saat yönünde sırala, sol üstten başla; uzun kenar üstte kalsın */
  function sirala(k) {
    const mx = (k[0][0] + k[1][0] + k[2][0] + k[3][0]) / 4, my = (k[0][1] + k[1][1] + k[2][1] + k[3][1]) / 4;
    let s = k.slice().sort((a, b) => Math.atan2(a[1] - my, a[0] - mx) - Math.atan2(b[1] - my, b[0] - mx));
    let e = 0; s.forEach((p, i) => { if (p[0] + p[1] < s[e][0] + s[e][1]) e = i });
    return yatir(s.slice(e).concat(s.slice(0, e)));
  }
  const yatir = s => uz(s[0], s[1]) + uz(s[2], s[3]) >= uz(s[1], s[2]) + uz(s[3], s[0]) ? s : [s[3], s[0], s[1], s[2]];
  const alan = k => Math.abs(k.reduce((t, p, i) => { const q = k[(i + 1) % 4]; return t + p[0] * q[1] - q[0] * p[1] }, 0)) / 2;
  function duzgun(k) { // dışbükey mi
    let n = 0; for (let i = 0; i < 4; i++) { const a = k[i], b = k[(i + 1) % 4], c = k[(i + 2) % 4]; const z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); n += Math.sign(z) }
    return Math.abs(n) === 4;
  }

  /* Hough doğruları, sonra dört doğrudan kart oranına ve kenar desteğine göre en iyi dörtgen */
  function bul(kay) {
    const R = kucult(kay, 420), { w, h } = R, { gx, gy, g } = turev(R);
    const sirali = Float32Array.from(g).sort(), esik = Math.max(14, sirali[Math.floor(sirali.length * .80)] * .8);
    const kenar = new Uint8Array(w * h), ac = new Int16Array(w * h);
    const N = 180, RS = 1.5, dia = Math.hypot(w, h), RN = Math.ceil(dia / RS) + 2, oy = new Float32Array(N * RN), cx = w / 2, cy = h / 2;
    const C = [], S = []; for (let t = 0; t < N; t++) { C.push(Math.cos(t * Math.PI / 180)); S.push(Math.sin(t * Math.PI / 180)) }
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
      const i = y * w + x, m = g[i]; if (m < esik) continue;
      const u = gx[i] / m, v = gy[i] / m, dx = Math.round(u), dy = Math.round(v);
      if (g[i + dy * w + dx] > m || g[i - dy * w - dx] > m) continue;
      const t0 = Math.round(Math.atan2(v, u) * 180 / Math.PI + 360) % 180; kenar[i] = Math.atan2(v, u) >= 0 ? 1 : 2; ac[i] = t0; if (t0 === 0) kenar[i] = u > 0 ? 1 : 2;
      const ag = Math.min(1.6, .6 + m / 300);
      for (let q = -7; q <= 7; q++) { const t = (t0 + q + 180) % 180, r = (x - cx) * C[t] + (y - cy) * S[t]; oy[t * RN + Math.round((r + dia / 2) / RS)] += ag }
    }
    const dogru = [], enAz = Math.min(w, h) * .13;
    for (let n = 0; n < 34; n++) {
      let en = 0, yer = -1; for (let i = 0; i < oy.length; i++) if (oy[i] > en) { en = oy[i]; yer = i }
      if (en < enAz) break;
      const t = yer / RN | 0, ri = yer % RN, r = ri * RS - dia / 2; dogru.push({ t, r, c: C[t], s: S[t] });
      for (let q = -5; q <= 5; q++) { let tt = t + q, rr = ri; if (tt < 0 || tt >= N) { tt = (tt + N) % N; rr = Math.round((-r + dia / 2) / RS) } for (let z = -3; z <= 3; z++) if (rr + z >= 0 && rr + z < RN) oy[tt * RN + rr + z] = 0 }
    }
    const cift = [], ara = Math.min(w, h) * .18;
    for (let i = 0; i < dogru.length; i++) for (let j = i + 1; j < dogru.length; j++) {
      const a = dogru[i], b = dogru[j]; if (aciFark(a.t, b.t) > 20) continue;
      const br = Math.abs(a.t - b.t) > 90 ? -b.r : b.r; if (Math.abs(a.r - br) >= ara) cift.push([a, b]);
    }
    /* kartın kenarı boyunca geçiş hep aynı yönde (açık-koyu) olur; kareli örtüde yön değişir */
    const destek = (p, q, b0 = .07, b1 = .93) => {
      const L = uz(p, q), nx = (q[1] - p[1]) / L, ny = -(q[0] - p[0]) / L, t = Math.round(Math.atan2(ny, nx) * 180 / Math.PI + 360) % 180, n = Math.max(12, L / 4 | 0); const v = [0, 0, 0];
      for (let k = 0; k < n; k++) {
        const f = b0 + (b1 - b0) * k / (n - 1), x = p[0] + (q[0] - p[0]) * f, y = p[1] + (q[1] - p[1]) * f;
        for (let o = -2; o <= 2; o++) { const X = Math.round(x + nx * o), Y = Math.round(y + ny * o); if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const i = Y * w + X; if (kenar[i] && aciFark(ac[i], t) < 16) { v[Math.abs(ac[i] - t) > 90 ? 3 - kenar[i] : kenar[i]]++; break } }
      }
      return (Math.max(v[1], v[2]) + .3 * Math.min(v[1], v[2])) / n;
    };
    /* kart kenarı köşede biter; örtü ve masa çizgisi köşeden sonra da sürer */
    const tasma = k => { let t = 0; for (let e = 0; e < 4; e++) { const p = k[e], q = k[(e + 1) % 4]; t += destek(p, q, -.22, -.04) + destek(p, q, 1.04, 1.22) } return t / 8 };
    let iyi = null, puan = 0; const pay = Math.max(w, h) * .015, TA = w * h;
    for (let i = 0; i < cift.length; i++) for (let j = i + 1; j < cift.length; j++) {
      const [a, b] = cift[i], [c, d] = cift[j]; if (aciFark(a.t, c.t) < 62 || aciFark(b.t, d.t) < 62) continue;
      const k = [kesis(a, c), kesis(a, d), kesis(b, d), kesis(b, c)]; if (k.some(p => !p)) continue;
      for (const p of k) { p[0] += cx; p[1] += cy }
      if (k.some(p => p[0] < -pay || p[1] < -pay || p[0] > w + pay || p[1] > h + pay)) continue;
      const A = alan(k) / TA; if (A < .06 || !duzgun(k)) continue;
      const e1 = (uz(k[0], k[1]) + uz(k[2], k[3])) / 2, e2 = (uz(k[1], k[2]) + uz(k[3], k[0])) / 2, o = Math.log(Math.max(e1, e2) / Math.min(e1, e2) / ORAN);
      if (Math.abs(o) > .3) continue;
      const D = [destek(k[0], k[1]), destek(k[1], k[2]), destek(k[2], k[3]), destek(k[3], k[0])], az = Math.min(...D), ort = (D[0] + D[1] + D[2] + D[3]) / 4;
      if (az < .25 || ort < .5) continue;
      const P = (.6 * ort + .4 * az) * Math.exp(-o * o / .045) * (.7 + .3 * Math.sqrt(A)); if (P <= puan) continue; const Q = P * (1 - .5 * tasma(k)); if (Q > puan) { puan = Q; iyi = k }
    }
    if (!iyi || puan < .42) return null;
    return sirala(incelt(kay, iyi.map(p => [p[0] / R.s, p[1] / R.s]), 1 / R.s));
  }
  /* büyük görüntüde her kenarı yeniden otur */
  function incelt(kay, k, birim) {
    const R = kucult(kay, 1500), { w, h, s } = R, { gx, gy } = turev(R), q = k.map(p => [p[0] * s, p[1] * s]), ar = Math.ceil(birim * s * 2.5), dg = [];
    for (let e = 0; e < 4; e++) {
      const a = q[e], b = q[(e + 1) % 4], L = uz(a, b), tx = (b[0] - a[0]) / L, ty = (b[1] - a[1]) / L, nx = ty, ny = -tx; let P = [];
      for (let f = .09; f <= .911; f += .0125) {
        const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f; let en = 0, ye = null;
        for (let o = -ar; o <= ar; o++) { const X = Math.round(x + nx * o), Y = Math.round(y + ny * o); if (X < 1 || Y < 1 || X >= w - 1 || Y >= h - 1) continue; const m = Math.abs(gx[Y * w + X] * nx + gy[Y * w + X] * ny) * (1 - .35 * Math.abs(o) / ar); if (m > en) { en = m; ye = o } }
        if (ye !== null && en > 8) P.push([f * L, ye]);
      }
      let m = 0, c = 0;
      for (let tur = 0; tur < 5 && P.length > 8; tur++) {
        const n = P.length, ox = P.reduce((t, p) => t + p[0], 0) / n, oyy = P.reduce((t, p) => t + p[1], 0) / n; let xx = 0, xy = 0; for (const p of P) { xx += (p[0] - ox) ** 2; xy += (p[0] - ox) * (p[1] - oyy) }
        m = xy / xx; c = oyy - m * ox; const h2 = P.map(p => Math.abs(p[1] - m * p[0] - c)).sort((u, v) => u - v)[n * .7 | 0]; const K = P.filter(p => Math.abs(p[1] - m * p[0] - c) <= Math.max(1.2, h2)); if (K.length === n) break; P = K;
      }
      if (P.length <= 8) { m = 0; c = 0 }
      const p1 = [a[0] + nx * c, a[1] + ny * c], p2 = [b[0] + nx * (c + m * L), b[1] + ny * (c + m * L)], l2 = uz(p1, p2), N = [(p2[1] - p1[1]) / l2, -(p2[0] - p1[0]) / l2];
      dg.push({ c: N[0], s: N[1], r: N[0] * p1[0] + N[1] * p1[1] });
    }
    const y = [0, 1, 2, 3].map(e => kesis(dg[(e + 3) % 4], dg[e]));
    return y.some((p, i) => !p || uz(p, q[i]) > ar * 2.2) ? k : y.map((p, i) => [Math.min(kay.width, Math.max(0, p[0] / s)), Math.min(kay.height, Math.max(0, p[1] / s))]);
  }

  /* birim kareden dörtgene izdüşüm */
  function izdusum(k) {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = k, a = x1 - x2, b = x3 - x2, c = x0 - x1 + x2 - x3, d = y1 - y2, e = y3 - y2, f = y0 - y1 + y2 - y3, D = a * e - b * d;
    const G = (c * e - b * f) / D, H = (a * f - c * d) / D;
    return [x1 - x0 + G * x1, x3 - x0 + H * x3, x0, y1 - y0 + G * y1, y3 - y0 + H * y3, y0, G, H];
  }
  function duzelt(kay, k) {
    const x0 = Math.max(0, Math.floor(Math.min(...k.map(p => p[0]))) - 2), y0 = Math.max(0, Math.floor(Math.min(...k.map(p => p[1]))) - 2);
    const w = Math.min(kay.width, Math.ceil(Math.max(...k.map(p => p[0]))) + 3) - x0, h = Math.min(kay.height, Math.ceil(Math.max(...k.map(p => p[1]))) + 3) - y0;
    const s = kay.getContext('2d').getImageData(x0, y0, w, h).data, M = izdusum(k), c = tuval(CW, CH), X = c.getContext('2d', { willReadFrequently: true }), I = X.createImageData(CW, CH), o = I.data;
    const ic = .003, n = Math.max(1, Math.min(3, Math.round((uz(k[0], k[1]) + uz(k[2], k[3])) / 2 / CW))), nn = n * n; // ic: kenardaki zemin çizgisini dışarıda bırakır
    for (let y = 0, i = 0; y < CH; y++) for (let x = 0; x < CW; x++, i += 4) {
      let r = 0, g = 0, b = 0;
      for (let q = 0; q < nn; q++) {
        const u = ic + (1 - 2 * ic) * (x + ((q % n) + .5) / n) / CW, v = ic + (1 - 2 * ic) * (y + ((q / n | 0) + .5) / n) / CH, z = M[6] * u + M[7] * v + 1;
        const sx = Math.min(w - 1.001, Math.max(0, (M[0] * u + M[1] * v + M[2]) / z - x0 - .5)), sy = Math.min(h - 1.001, Math.max(0, (M[3] * u + M[4] * v + M[5]) / z - y0 - .5));
        const ix = sx | 0, iy = sy | 0, fx = sx - ix, fy = sy - iy, p = (iy * w + ix) * 4, t = p + w * 4, A = (1 - fx) * (1 - fy), B = fx * (1 - fy), C = (1 - fx) * fy, D = fx * fy;
        r += s[p] * A + s[p + 4] * B + s[t] * C + s[t + 4] * D; g += s[p + 1] * A + s[p + 5] * B + s[t + 1] * C + s[t + 5] * D; b += s[p + 2] * A + s[p + 6] * B + s[t + 2] * C + s[t + 6] * D;
      }
      o[i] = r / nn; o[i + 1] = g / nn; o[i + 2] = b / nn; o[i + 3] = 255;
    }
    X.putImageData(I, 0, 0); return c;
  }

  /* renk düzeltme, yuvarlak köşe, üst yazı */
  function bitir(ham, renk, yazi) {
    const c = tuval(CW, CH), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(ham, 0, 0);
    if (renk !== 'ham') {
      const I = x.getImageData(0, 0, CW, CH), d = I.data, H = new Uint32Array(256); let n = 0;
      for (let i = 0; i < d.length; i += 28) { H[(d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8]++; n++ }
      const yuzde = f => { let t = 0; for (let v = 0; v < 256; v++) { t += H[v]; if (t >= n * f) return v } return 255 };
      const sb = renk === 'sb', lo = yuzde(.01) * .85, hi = Math.max(lo + 70, yuzde(sb ? .93 : .985)), T = new Uint8ClampedArray(256);
      for (let v = 0; v < 256; v++) { let t = Math.min(1, Math.max(0, (v - lo) / (hi - lo))); if (sb) t = t * .55 + t * t * (3 - 2 * t) * .45; T[v] = t * 250 }
      for (let i = 0; i < d.length; i += 4) if (sb) d[i] = d[i + 1] = d[i + 2] = T[(d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8]; else { d[i] = T[d[i]]; d[i + 1] = T[d[i + 1]]; d[i + 2] = T[d[i + 2]] }
      x.putImageData(I, 0, 0);
    }
    yazi = (yazi || '').trim();
    if (yazi) {
      x.save(); x.translate(CW / 2, CH / 2); x.rotate(-.27); x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = '600 100px Barlow,Arial,sans-serif'; const p = Math.max(34, Math.min(92, 100 * 1230 / x.measureText(yazi).width)); x.font = `600 ${p}px Barlow,Arial,sans-serif`;
      for (const y of [-300, 0, 300]) { x.lineWidth = p * .07; x.strokeStyle = 'rgba(255,255,255,.38)'; x.strokeText(yazi, 0, y); x.fillStyle = renk === 'sb' ? 'rgba(20,20,20,.46)' : 'rgba(170,20,24,.46)'; x.fillText(yazi, 0, y) }
      x.restore();
    }
    const r = YARICAP / EN * CW; x.globalCompositeOperation = 'destination-in'; x.beginPath(); x.moveTo(r, 0); x.arcTo(CW, 0, CW, CH, r); x.arcTo(CW, CH, 0, CH, r); x.arcTo(0, CH, 0, 0, r); x.arcTo(0, 0, CW, 0, r); x.closePath(); x.fill();
    x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#fff'; x.fillRect(0, 0, CW, CH); return c;
  }

  /* sayfa yerleşimi, mm. Üstte yer kısa, altta "aslı gibidir" ve imza için boşluk kalır. */
  function yerlesim(boy, sayfa) {
    const w = EN * boy, h = BOY * boy, x = (210 - w) / 2, y = 35;
    return sayfa === 2 ? [[{ yuz: 'on', x, y, w, h }], [{ yuz: 'arka', x, y, w, h }]] : [[{ yuz: 'on', x, y, w, h }, { yuz: 'arka', x, y: y + h + 12, w, h }]];
  }

  /* resim: {on:canvas, arka:canvas}; boş yüz atlanır */
  async function pdf(resim, boy, sayfa) {
    const yz = new TextEncoder(), par = [], yer = [], ad = {}; let uzn = 0;
    const ekle = p => { const b = typeof p === 'string' ? yz.encode(p) : p; par.push(b); uzn += b.length }, nesne = (n, ...p) => { yer[n] = uzn; ekle(n + ' 0 obj\n'); p.forEach(ekle); ekle('\nendobj\n') }, pt = v => (v * 72 / 25.4).toFixed(3);
    const S = yerlesim(boy, sayfa).map(s => s.filter(k => resim[k.yuz])).filter(s => s.length); let no = 4;
    ekle('%PDF-1.4\n'); ekle(new Uint8Array([37, 226, 227, 207, 211, 10]));
    for (const y of ['on', 'arka']) if (resim[y]) {
      const B = await new Promise(t => resim[y].toBlob(t, 'image/jpeg', .92)), v = new Uint8Array(await new Response(B).arrayBuffer()); ad[y] = no;
      nesne(no++, `<</Type/XObject/Subtype/Image/Width ${CW}/Height ${CH}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${v.length}>>\nstream\n`, v, '\nendstream');
    }
    const sy = [];
    for (const s of S) {
      const ic = s.map(k => `q ${pt(k.w)} 0 0 ${pt(k.h)} ${pt(k.x)} ${pt(297 - k.y - k.h)} cm /${k.yuz} Do Q`).join('\n');
      nesne(no, `<</Length ${ic.length}>>\nstream\n${ic}\nendstream`); nesne(no + 1, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${pt(210)} ${pt(297)}]/Resources<</XObject<<${s.map(k => `/${k.yuz} ${ad[k.yuz]} 0 R`).join('')}>>>>/Contents ${no} 0 R>>`); sy.push(no + 1); no += 2;
    }
    nesne(1, `<</Type/Catalog/Pages 2 0 R/ViewerPreferences<</PrintScaling/None${sy.length > 1 ? '/Duplex/DuplexFlipLongEdge' : ''}>>>>`);
    nesne(2, `<</Type/Pages/Count ${sy.length}/Kids[${sy.map(n => n + ' 0 R').join(' ')}]>>`); nesne(3, '<</Title(Kimlik)>>');
    const x0 = uzn; ekle(`xref\n0 ${no}\n0000000000 65535 f \n`); for (let i = 1; i < no; i++) ekle(String(yer[i]).padStart(10, '0') + ' 00000 n \n');
    ekle(`trailer\n<</Size ${no}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${x0}\n%%EOF\n`); return new Blob(par, { type: 'application/pdf' });
  }
  return { bul, duzelt, bitir, pdf, yerlesim, yatir, duzgun, tuval, ORAN };
})();
