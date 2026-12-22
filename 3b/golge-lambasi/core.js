/* Gölge lambası çekirdeği: görüntü işleme, köprüleme, ağ (mesh) ve STL.
   Tarayıcıda window.GL, Node'da module.exports olarak çalışır. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./earcut.js').default);
  } else {
    root.GL = factory(root.earcut.default);
  }
})(typeof self !== 'undefined' ? self : this, function (earcut) {
  'use strict';

  /* ---------- görüntü işleme ---------- */

  // Kutu bulanıklığı (2 geçiş), r piksel
  function boxBlur(src, w, h, r) {
    if (r < 1) return src;
    let a = Float32Array.from(src), b = new Float32Array(w * h);
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < h; y++) {
        let s = 0, o = y * w;
        for (let x = -r; x <= r; x++) s += a[o + Math.min(w - 1, Math.max(0, x))];
        for (let x = 0; x < w; x++) {
          b[o + x] = s / (2 * r + 1);
          s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)];
        }
      }
      for (let x = 0; x < w; x++) {
        let s = 0;
        for (let y = -r; y <= r; y++) s += b[Math.min(h - 1, Math.max(0, y)) * w + x];
        for (let y = 0; y < h; y++) {
          a[y * w + x] = s / (2 * r + 1);
          s += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x];
        }
      }
    }
    return a;
  }

  function otsu(g) {
    const hist = new Float64Array(256);
    for (let i = 0; i < g.length; i++) hist[Math.max(0, Math.min(255, (g[i] * 255) | 0))]++;
    const n = g.length;
    let sum = 0;
    for (let i = 0; i < 256; i++) sum += i * hist[i];
    let sB = 0, wB = 0, best = 0, t = 128;
    for (let i = 0; i < 256; i++) {
      wB += hist[i]; if (!wB) continue;
      const wF = n - wB; if (!wF) break;
      sB += i * hist[i];
      const mB = sB / wB, mF = (sum - sB) / wF;
      const v = wB * wF * (mB - mF) * (mB - mF);
      if (v > best) { best = v; t = i; }
    }
    return (t + 0.5) / 255;
  }

  // Kare pencereli min/maks filtresi (aşındırma / genişletme), m: 0/1
  function morph(m, w, h, r, dilate) {
    if (r < 1) return m;
    const tmp = new Uint8Array(w * h), out = new Uint8Array(w * h);
    const want = dilate ? 1 : 0;
    for (let y = 0; y < h; y++) {
      const o = y * w; let last = -1e9;
      // en yakın "want" değerine uzaklık ile basit yaklaşım
      for (let x = 0; x < w; x++) { if (m[o + x] === want) last = x; tmp[o + x] = (x - last <= r) ? want : 1 - want; }
      last = 1e9;
      for (let x = w - 1; x >= 0; x--) { if (m[o + x] === want) last = x; if (last - x <= r) tmp[o + x] = want; }
    }
    for (let x = 0; x < w; x++) {
      let last = -1e9;
      for (let y = 0; y < h; y++) { if (tmp[y * w + x] === want) last = y; out[y * w + x] = (y - last <= r) ? want : 1 - want; }
      last = 1e9;
      for (let y = h - 1; y >= 0; y--) { if (tmp[y * w + x] === want) last = y; if (last - y <= r) out[y * w + x] = want; }
    }
    return out;
  }

  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

  // Bağlı bileşen etiketleme: değeri val olan hücreler, nb komşuluğu
  function label(m, w, h, val, nb) {
    const lab = new Int32Array(w * h).fill(-1), sizes = [];
    const stack = new Int32Array(w * h);
    let n = 0;
    for (let i = 0; i < w * h; i++) {
      if (m[i] !== val || lab[i] >= 0) continue;
      let sp = 0, cnt = 0; stack[sp++] = i; lab[i] = n;
      while (sp) {
        const c = stack[--sp]; cnt++;
        const cx = c % w, cy = (c / w) | 0;
        for (const [dx, dy] of nb) {
          const x = cx + dx, y = cy + dy;
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          const k = y * w + x;
          if (m[k] === val && lab[k] < 0) { lab[k] = n; stack[sp++] = k; }
        }
      }
      sizes.push(cnt); n++;
    }
    return { lab, sizes, n };
  }

  function stampDisk(m, w, h, cx, cy, r, mark, markVal) {
    const r2 = (r + 0.35) * (r + 0.35);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r2) continue;
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const k = y * w + x;
      if (!m[k]) { m[k] = 1; if (mark) mark[k] = markVal; }
    }
  }

  // m yerinde temizlenir. root: kök (taşıyıcı) bileşene ait bir hücre
  function cleanMask(m, w, h, o, root) {
    // küçük delikleri doldur (ışık geçen çok küçük noktalar)
    let L = label(m, w, h, 0, N4);
    for (let i = 0; i < m.length; i++) if (!m[i] && L.sizes[L.lab[i]] < o.minArea) m[i] = 1;

    // küçük opak kırıntıları sil (çerçeveye bağlı olmayanlar)
    L = label(m, w, h, 1, N8);
    const frameId = L.lab[root];
    for (let i = 0; i < m.length; i++) if (m[i] && L.lab[i] !== frameId && L.sizes[L.lab[i]] < o.minArea) m[i] = 0;

    const bridgeMask = new Uint8Array(w * h);
    let islands = 0, bridges = 0, removed = 0;
    for (let iter = 0; iter < 40; iter++) {
      L = label(m, w, h, 1, N8);
      const fid = L.lab[root];
      if (L.n <= 1) break;
      if (iter === 0) islands = L.n - 1;
      if (o.islands === 'remove') {
        for (let i = 0; i < m.length; i++) if (m[i] && L.lab[i] !== fid) { m[i] = 0; }
        removed = L.n - 1;
        break;
      }
      // çerçeveye bağlı gövdeden, saydam hücreler üzerinden BFS
      const N = w * h;
      const parent = new Int32Array(N).fill(-2);
      const queue = new Int32Array(N);
      let qh = 0, qt = 0;
      for (let i = 0; i < N; i++) if (m[i] && L.lab[i] === fid) { parent[i] = -1; queue[qt++] = i; }
      const contact = new Map(); // ada -> [saydam hücre, ada hücresi]
      while (qh < qt) {
        const c = queue[qh++];
        const cx = c % w, cy = (c / w) | 0;
        for (const [dx, dy] of N8) {
          const x = cx + dx, y = cy + dy;
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          const k = y * w + x;
          if (m[k]) {
            const id = L.lab[k];
            if (id !== fid && !contact.has(id) && !m[c]) contact.set(id, c);
            continue;
          }
          if (parent[k] !== -2) continue;
          parent[k] = c; queue[qt++] = k;
        }
      }
      if (!contact.size) break;
      for (const [, c0] of contact) {
        const path = [];
        for (let c = c0; c >= 0 && parent[c] !== -1; c = parent[c]) path.push(c);
        for (const c of path) stampDisk(m, w, h, c % w, (c / w) | 0, o.bridge, bridgeMask, 1);
        bridges++;
      }
    }
    // köprü sonrası oluşan minik delikleri doldur
    L = label(m, w, h, 0, N4);
    for (let i = 0; i < m.length; i++) if (!m[i] && L.sizes[L.lab[i]] < o.minArea) m[i] = 1;

    let open = 0;
    for (let i = 0; i < m.length; i++) if (!m[i]) open++;
    return { bridgeMask, islands, bridges, removed, openRatio: open / (w * h) };
  }

  /* ---------- sınır çıkarma (marching squares, opak köşegenler bağlı) ---------- */

  // Döndürür: [{pts: Float64Array [x0,y0,x1,y1...] (ızgara birimi, hücre merkezleri tamsayı+0.5)}]
  function contours(mask, w, h) {
    const W = w + 2, H = h + 2;
    const P = new Uint8Array(W * H);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) P[(y + 1) * W + x + 1] = mask[y * w + x];
    // nokta anahtarı: 2x koordinat
    const KX = 2 * W + 1;
    const key = (x2, y2) => y2 * KX + x2;
    const next = new Map();
    const add = (ax, ay, bx, by, rx, ry, refOpaque) => {
      // ax.. 2x koordinatlar; r: referans nokta (2x), refOpaque: referans opak mı
      const s = (bx - ax) * (ry - ay) - (by - ay) * (rx - ax);
      if ((s > 0) !== refOpaque) { const tx = ax, ty = ay; ax = bx; ay = by; bx = tx; by = ty; }
      next.set(key(ax, ay), key(bx, by));
    };
    for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
      const tl = P[j * W + i], tr = P[j * W + i + 1], br = P[(j + 1) * W + i + 1], bl = P[(j + 1) * W + i];
      const s = tl + tr + br + bl;
      if (s === 0 || s === 4) continue;
      // köşeler (2x): TL(2i,2j) TR(2i+2,2j) BR(2i+2,2j+2) BL(2i,2j+2)
      const X = 2 * i, Y = 2 * j;
      const mT = [X + 1, Y], mR = [X + 2, Y + 1], mB = [X + 1, Y + 2], mL = [X, Y + 1];
      const C = [[X, Y, tl], [X + 2, Y, tr], [X + 2, Y + 2, br], [X, Y + 2, bl]];
      if (s === 2 && tl === br) {
        // eyer: opak köşegen bağlı kalır, saydam köşeler kesilir
        if (!tl) {
          add(mL[0], mL[1], mT[0], mT[1], X, Y, false);       // TL saydam
          add(mR[0], mR[1], mB[0], mB[1], X + 2, Y + 2, false); // BR saydam
        } else {
          add(mT[0], mT[1], mR[0], mR[1], X + 2, Y, false);   // TR saydam
          add(mB[0], mB[1], mL[0], mL[1], X, Y + 2, false);   // BL saydam
        }
        continue;
      }
      const cr = [];
      if (tl !== tr) cr.push(mT);
      if (tr !== br) cr.push(mR);
      if (br !== bl) cr.push(mB);
      if (bl !== tl) cr.push(mL);
      let ref = C[0];
      for (const c of C) if (c[2]) { ref = c; break; }
      add(cr[0][0], cr[0][1], cr[1][0], cr[1][1], ref[0], ref[1], true);
    }
    const loops = [];
    const seen = new Set();
    for (const [k0] of next) {
      if (seen.has(k0)) continue;
      const pts = [];
      let k = k0, guard = 0;
      do {
        seen.add(k);
        pts.push((k % KX) / 2, Math.floor(k / KX) / 2);
        k = next.get(k);
        if (k === undefined || ++guard > 1e7) throw new Error('Kontur kapanmadı');
      } while (k !== k0);
      loops.push(simplify(pts));
    }
    return loops;
  }

  // eşdoğrusal noktaları at
  function simplify(p) {
    let cur = p;
    for (;;) { const nx = simplify1(cur); if (nx.length === cur.length) return nx; cur = nx; }
  }
  function simplify1(p) {
    const n = p.length / 2, out = [];
    for (let i = 0; i < n; i++) {
      const a = (i + n - 1) % n, c = (i + 1) % n;
      const ax = p[2 * a], ay = p[2 * a + 1], bx = p[2 * i], by = p[2 * i + 1], cx = p[2 * c], cy = p[2 * c + 1];
      if ((bx - ax) * (cy - by) - (by - ay) * (cx - bx) !== 0) out.push(bx, by);
    }
    return out;
  }

  function area(p) {
    let s = 0;
    const n = p.length / 2;
    for (let i = 0, j = n - 1; i < n; j = i++) s += p[2 * j] * p[2 * i + 1] - p[2 * i] * p[2 * j + 1];
    return s / 2;
  }
  function reverse(p) {
    const o = [];
    for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]);
    return o;
  }
  function inside(px, py, p) {
    let c = false;
    const n = p.length / 2;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = p[2 * i], yi = p[2 * i + 1], xj = p[2 * j], yj = p[2 * j + 1];
      if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }

  /* ---------- ağ kurucu ---------- */

  function MeshBuilder() { this.t = []; }
  MeshBuilder.prototype.tri = function (a, b, c) { this.t.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); };
  // yatay yüz: outer (CCW) + holes (CCW), z yüksekliğinde; up: normal +z
  MeshBuilder.prototype.face = function (outer, holes, z, up, lat) {
    const data = outer.slice(), hi = [];
    for (const h of holes) { hi.push(data.length / 2); for (const v of h) data.push(v); }
    const idx = earcut(data, hi.length ? hi : null);
    // earcut doğrusal noktaları atabilir: bir kenarın üstünde kalan sınır noktasında üçgeni böl (T-birleşimi kalmasın)
    if (lat) {
      const ox = data[0], oy = data[1], K = (x, y) => Math.round((x - ox) / lat) * 1048576 + Math.round((y - oy) / lat);
      const at = new Map();
      for (let v = 0; v < data.length / 2; v++) at.set(K(data[2 * v], data[2 * v + 1]), v);
      const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
      const work = []; for (let i = 0; i < idx.length; i += 3) work.push([idx[i], idx[i + 1], idx[i + 2]]);
      const out = [];
      while (work.length) {
        const t = work.pop(); let split = false;
        { // sıfır alanlı (doğrusal) üçgeni at
          const ux = Math.round((data[2 * t[1]] - data[2 * t[0]]) / lat), uy = Math.round((data[2 * t[1] + 1] - data[2 * t[0] + 1]) / lat);
          const vx = Math.round((data[2 * t[2]] - data[2 * t[0]]) / lat), vy = Math.round((data[2 * t[2] + 1] - data[2 * t[0] + 1]) / lat);
          if (ux * vy - uy * vx === 0) continue;
        }
        for (let e = 0; e < 3 && !split; e++) {
          const a = t[e], b = t[(e + 1) % 3], c = t[(e + 2) % 3];
          const dx = Math.round((data[2 * b] - data[2 * a]) / lat), dy = Math.round((data[2 * b + 1] - data[2 * a + 1]) / lat);
          const g = gcd(Math.abs(dx), Math.abs(dy));
          for (let j = 1; j < g; j++) {
            const v = at.get(K(data[2 * a], data[2 * a + 1]) + (dx / g * j) * 1048576 + dy / g * j);
            if (v !== undefined && v !== a && v !== b && v !== c) { work.push([a, v, c], [v, b, c]); split = true; break; }
          }
        }
        if (!split) out.push(t[0], t[1], t[2]);
      }
      idx.length = 0; for (const v of out) idx.push(v);
    }
    // earcut tüm üçgenleri aynı yönde verir: yönü toplam alandan bir kez belirle
    let tot = 0;
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i], b = idx[i + 1], c = idx[i + 2];
      tot += (data[2 * b] - data[2 * a]) * (data[2 * c + 1] - data[2 * a + 1]) - (data[2 * b + 1] - data[2 * a + 1]) * (data[2 * c] - data[2 * a]);
    }
    const keep = (tot > 0) === up;
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i], b = idx[i + 1], c = idx[i + 2];
      const A = [data[2 * a], data[2 * a + 1], z], B = [data[2 * b], data[2 * b + 1], z], C = [data[2 * c], data[2 * c + 1], z];
      if (keep) this.tri(A, B, C); else this.tri(A, C, B);
    }
  };
  // dikey duvar: poly CCW, outward true = normal poligonun dışına
  MeshBuilder.prototype.wall = function (poly, z0, z1, outward) {
    const n = poly.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const p0 = [poly[2 * i], poly[2 * i + 1], z0], q0 = [poly[2 * j], poly[2 * j + 1], z0];
      const q1 = [poly[2 * j], poly[2 * j + 1], z1], p1 = [poly[2 * i], poly[2 * i + 1], z1];
      if (outward) { this.tri(p0, q0, q1); this.tri(p0, q1, p1); }
      else { this.tri(p0, q1, q0); this.tri(p0, p1, q1); }
    }
  };
  MeshBuilder.prototype.quad = function (a, b, c, d, ccw) {
    if (ccw) { this.tri(a, b, c); this.tri(a, c, d); } else { this.tri(a, c, b); this.tri(a, d, c); }
  };
  MeshBuilder.prototype.array = function () { return Float32Array.from(this.t); };

  /*
    Plaka ağı. mask: w*h, cell: mm/piksel, thick: mm.
    Görüntü X'te aynalanır: baskı tablası tarafı LED'e bakınca duvarda düz görünür.
  */
  function plateMesh(mask, w, h, cell, thick, mirror) {
    const loops = contours(mask, w, h);
    // mm koordinata çevir (ızgara noktası i -> (i-0.5)*cell; y yukarı)
    const H = h * cell, Wmm = w * cell;
    const polys = loops.map(l => {
      const o = new Array(l.length);
      for (let i = 0; i < l.length; i += 2) {
        let x = (l[i] - 0.5) * cell;
        if (mirror) x = Wmm - x;
        o[i] = x; o[i + 1] = H - (l[i + 1] - 0.5) * cell;
      }
      return o;
    }).filter(p => p.length >= 6);
    // dış/delik ayrımı: opaklık her konturun aynı tarafında. En büyük |alan| dış sınırdır.
    let big = 0;
    for (let i = 1; i < polys.length; i++) if (Math.abs(area(polys[i])) > Math.abs(area(polys[big]))) big = i;
    const outerSign = Math.sign(area(polys[big]));
    const outers = [], holes = [];
    for (const p of polys) {
      const a = area(p);
      const ccw = a > 0 ? p : reverse(p);
      (Math.sign(a) === outerSign ? outers : holes).push({ p: ccw, a: Math.abs(a), holes: [] });
    }
    for (const h of holes) {
      let best = null;
      if (outers.length === 1) best = outers[0];
      else for (const o of outers) if (inside(h.p[0], h.p[1], o.p) && (!best || o.a < best.a)) best = o;
      (best || outers[0]).holes.push(h.p);
    }
    const mb = new MeshBuilder();
    for (const o of outers) {
      mb.face(o.p, o.holes, thick, true, cell / 2);
      mb.face(o.p, o.holes, 0, false, cell / 2);
      mb.wall(o.p, 0, thick, true);
      for (const hp of o.holes) mb.wall(hp, 0, thick, false);
    }
    return { tris: mb.array(), holes: holes.length, parts: outers.length };
  }

  function rect(cx, cy, w, h) { return [cx - w / 2, cy - h / 2, cx + w / 2, cy - h / 2, cx + w / 2, cy + h / 2, cx - w / 2, cy + h / 2]; }
  function circle(cx, cy, r, n) { const o = []; for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; o.push(cx + r * Math.cos(a), cy + r * Math.sin(a)); } return o; }


  /* ---------- kenar gölgeli kutu ----------
    Koordinatlar: duvar düzlemi z=0, oda +z. Kutunun merkezi (0,0). Görüntüde x sağa, y yukarı.
    p: { W, H (iç çerçevenin dış ölçüsü), t (yan duvar kalınlığı), tb (arka plaka), hr (iç çerçeve yüksekliği),
         rt (iç çerçeve kalınlığı), Zmax (yan duvar en çok yüksekliği), L (LED'in duvardan uzaklığı), res (mm) }
  */
  function boxInfo(p) {
    const Ao = p.W / 2 + p.t, Bo = p.H / 2 + p.t, ap = p.W / 2 + p.t / 2, bp = p.H / 2 + p.t / 2;
    // dış çerçeve bandı: yan duvarın dış yüzünden clr boşluk, sonra fw genişliğinde çerçeve.
    // Plaka bu bandı da kapsar (Ap, Bp), böylece dış çerçeve tamamen plakanın üstüne oturur.
    const clr = 0.15, fw = p.fw || 0;
    const Ap = Ao + clr + fw, Bp = Bo + clr + fw;
    const sides = {
      right: { len: 2 * Bo, c: j => -Bo + (j + 0.5) * p.res, wall: (c, k) => [ap / k, c / k] },
      left: { len: 2 * Bo, c: j => Bo - (j + 0.5) * p.res, wall: (c, k) => [-ap / k, c / k] },
      top: { len: p.W, c: j => p.W / 2 - (j + 0.5) * p.res, wall: (c, k) => [c / k, bp / k] },
      bottom: { len: p.W, c: j => -p.W / 2 + (j + 0.5) * p.res, wall: (c, k) => [c / k, -bp / k] }
    };
    return { Ao, Bo, ap, bp, Ap, Bp, clr, sides };
  }

  // [j0, j1) sütunlarında üst kenardan tabana 3x3 dolu hücrelerden giden yol var mı
  function linked(m, w, h, j0, j1) {
    const ok = (r, j) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (!m[(r + a) * w + Math.min(j1 - 1, Math.max(j0, j + b))]) return false; return true; };
    const seen = new Uint8Array(w * h), st = [];
    for (let j = j0; j < j1; j++) if (ok(1, j)) { seen[w + j] = 1; st.push(1, j); }
    while (st.length) {
      const j = st.pop(), r = st.pop();
      if (r >= h - 2) return true;
      for (const [a, b] of N4) { const R = r + a, J = j + b; if (R > 0 && R < h - 1 && J >= j0 && J < j1 && !seen[R * w + J]) { seen[R * w + J] = 1; if (ok(R, J)) st.push(R, J); } }
    }
    return false;
  }

  // dark(X, Y): o duvar noktasında gölge isteniyor mu (true/false)
  function computeWalls(p, dark, o) {
    const B = boxInfo(p), out = {};
    const h = Math.max(4, Math.round(p.Zmax / p.res));
    for (const name of ['right', 'left', 'top', 'bottom']) {
      const S = B.sides[name], w = Math.max(4, Math.round(S.len / p.res));
      let m = new Uint8Array(w * h);
      for (let r = 0; r < h; r++) {
        const zl = p.Zmax - (r + 0.5) * p.res, k = 1 - (p.tb + zl) / p.L;
        for (let j = 0; j < w; j++) {
          if (k <= 0.02) continue;
          const [X, Y] = S.wall(S.c(j), k);
          m[r * w + j] = dark(X, Y) ? 1 : 0;
        }
      }
      if (o.detail > 0) {
        m = morph(morph(m, w, h, o.detail, false), w, h, o.detail, true);
        m = morph(morph(m, w, h, o.detail, true), w, h, o.detail, false);
      }
      // düz üst kenar: en üstte boydan boya şerit, iki uçta onu tabana bağlayan ince dikme
      if (p.rim) {
        const rr = Math.ceil(p.rim / p.res), cc = Math.round(1.6 / p.res);
        m.fill(1, 0, rr * w);
        // o yarıda şeridi tabana bağlayan en az 3 hücre kalınlığında bir yol yoksa dikme koy
        for (const [j0, j1, p0] of [[0, w >> 1, 0], [w >> 1, w, w - cc]])
          if (!linked(m, w, h, j0, j1)) for (let r = 0; r < h; r++) m.fill(1, r * w + p0, r * w + p0 + cc);
      }
      // iç çerçeveye yapışan taban şeridi her zaman dolu
      const base = Math.ceil((p.hr + 1) / p.res);
      for (let r = h - base; r < h; r++) for (let j = 0; j < w; j++) m[r * w + j] = 1;
      const c = cleanMask(m, w, h, o, (h - 1) * w);
      out[name] = { mask: m, w, h, bridgeMask: c.bridgeMask, bridges: c.bridges };
    }
    return out;
  }

  /* Parçayı tanıtan 1-4 kısa yarığı yan duvarın taban şeridine oyar (1 sağ, 2 sol, 3 üst, 4 alt).
     Yarıklar yalnızca iç çerçevenin (0..hr) ve dış çerçevenin (0..fh) birlikte örttüğü yükseklikte
     durur: kurulduktan sonra görünmez ve ışık sızdırmaz. Dikdörtgen oldukları için kapalı göz
     oluşturmaz; taban şeridinin altını ve üstünü dolu bıraktıkları için parçayı da ikiye bölmezler. */
  function markWall(m, w, h, n, p) {
    const z0 = 0.8, z1 = Math.min(p.fh, p.hr) - 0.6;
    if (!n || z1 - z0 < 1) return m;
    const r0 = Math.round((p.Zmax - z1) / p.res), r1 = Math.round((p.Zmax - z0) / p.res);
    const sw = Math.max(2, Math.round(1.2 / p.res)), gap = Math.max(2, Math.round(1.2 / p.res));
    const span = n * sw + (n - 1) * gap;
    if (r1 - r0 < 2 || r1 >= h || r0 < 0 || span > w - 8) return m;
    const c0 = Math.round((w - span) / 2);
    for (let k = 0; k < n; k++) for (let i = 0; i < sw; i++) {
      const col = c0 + k * (sw + gap) + i;
      if (col < 0 || col >= w) continue;
      for (let r = r0; r <= r1; r++) m[r * w + col] = 0;
    }
    return m;
  }

  // Duvar noktası için: -1 kutunun önü, 1 gölge, 0 ışık
  function shadowAt(X, Y, walls, p) {
    const B = boxInfo(p), ax = Math.abs(X), ay = Math.abs(Y);
    if (ax <= B.Ap && ay <= B.Bp) return -1;   // plaka + dış çerçeve kutunun önünü kaplar
    const kr = 1 - (p.tb + p.fh) / p.L;
    if (ax * kr <= B.Ap && ay * kr <= B.Bp) return 1;   // derin tabanın dış kenarının gölgesi
    let k, c, name;
    if (ax / B.ap >= ay / B.bp) { k = B.ap / ax; c = Y * k; name = X > 0 ? 'right' : 'left'; }
    else { k = B.bp / ay; c = X * k; name = Y > 0 ? 'top' : 'bottom'; }
    const zl = p.L * (1 - k) - p.tb;
    if (zl < 0) return 1;
    if (zl >= p.Zmax) return 0;
    const W = walls[name];
    const r = Math.min(W.h - 1, Math.floor((p.Zmax - zl) / p.res));
    let j = name === 'right' ? (c + B.Bo) / p.res : name === 'left' ? (B.Bo - c) / p.res : name === 'top' ? (p.W / 2 - c) / p.res : (c + p.W / 2) / p.res;
    j = Math.max(0, Math.min(W.w - 1, Math.floor(j)));
    return W.mask[r * W.w + j] ? 1 : 0;
  }

  function keyhole(cx, cy, R, r, up) {
    const yj = Math.sqrt(R * R - r * r), o = [];
    o.push(cx + r, cy + yj, cx + r, cy + up);
    for (let i = 1; i < 12; i++) { const a = Math.PI * i / 12; o.push(cx + r * Math.cos(a), cy + up + r * Math.sin(a)); }
    o.push(cx - r, cy + up, cx - r, cy + yj);
    const a0 = Math.atan2(yj, -r), a1 = Math.atan2(yj, r) + 2 * Math.PI;
    for (let i = 1; i < 32; i++) { const a = a0 + (a1 - a0) * i / 32; o.push(cx + R * Math.cos(a), cy + R * Math.sin(a)); }
    return o;
  }

  /* Yan duvarların taban tırnakları. Her duvarın iki tırnağı var; aralıkları duvardan duvara ve
     ters çevrilince değiştiği için bir duvar yalnızca kendi yuvasına, yalnızca doğru yönde girer.
     u: duvar boyunca, parçanın kendi eksenindeki konum (mm). */
  const TAB = { right: [0.2, 0.7], left: [0.2, 0.6], bottom: [0.15, 0.65], top: [0.15, 0.55] };
  function wallFit(name, w, p) {
    const len = boxInfo(p).sides[name].len;
    const target = name === 'top' || name === 'bottom' ? len - 0.2 : len;   // üst ve alt, yanların arasına rahat girsin
    const n = Math.round(8 / p.res), sc = target / (w * p.res), off = (len - target) / 2;
    const tabs = TAB[name].map(q => { const c = Math.round(q * w - n / 2); return { c, n, u0: off + c * p.res * sc, u1: off + (c + n) * p.res * sc }; });
    return { tabs, sc, off, rows: Math.round(2.4 / p.res) };
  }
  // Baskıya hazır yan duvar: işaret yarıkları + tırnaklar. v = 0 taban çizgisi, tırnaklar v < 0.
  function wallPart(mask, w, h, name, n, p) {
    const F = wallFit(name, w, p), m = new Uint8Array(w * (h + F.rows));
    m.set(mask); markWall(m, w, h, n, p);
    for (const t of F.tabs) for (let r = h; r < h + F.rows; r++) for (let i = 0; i < t.n; i++) m[r * w + t.c + i] = 1;
    const tris = plateMesh(m, w, h + F.rows, p.res, p.t, false).tris;
    for (let i = 0; i < tris.length; i += 3) { tris[i] = F.off + tris[i] * F.sc; tris[i + 1] -= F.rows * p.res; }
    return { tris };
  }

  /* ---------- taban, kapak, LED direği ---------- */
  const LAT = 0.01, LIP = 2, SHELL = 2, FLOOR = 3, SLOT = 3, CAP_GAP = 0.25;
  const s2 = v => Math.round(v * 100) / 100;
  const box4 = (x, y) => rect(0, 0, 2 * x, 2 * y).map(s2);
  const circ = (r, n) => circle(0, 0, r, n).map(s2);

  // Tabanın oluk zemini: pil yuvası ve düğme altına sığacak kadar yüksek
  function baseHeight(p) { return Math.ceil(2 * Math.max(FLOOR + p.batH + 2, FLOOR + 0.8 + p.swH + 1.7 + p.t + p.fw + p.rt + 0.15)) / 2; }

  function baseDims(p) {
    const B = boxInfo(p), Ix = p.W / 2 - p.rt, Iy = p.H / 2 - p.rt;
    return { B, Ax: s2(B.Ap), Ay: s2(B.Bp), Ox: s2(B.Ao + B.clr), Oy: s2(B.Bo + B.clr), Gx: s2(p.W / 2 - B.clr), Gy: s2(p.H / 2 - B.clr),
      Ix: s2(Ix), Iy: s2(Iy), Jx: s2(Ix - LIP), Jy: s2(Iy - LIP), Sx: s2(B.Ap - SHELL), Sy: s2(B.Bp - SHELL), ky: p.H / 2 - p.rt - 20 };
  }
  /* Pil yuvasının yeri: düğmenin üstünde, vida deliklerinin altında; önce yatay, sığmazsa dikey.
     Kapak ağzından girebilmeli. Sığmıyorsa null. */
  function batteryPlace(p) {
    if (p.power !== 'pil') return null;
    const D = baseDims(p), y0 = Math.max(-D.Sy + 20, -D.Jy + 2.4), y1 = D.ky - 8;
    for (const [w, h] of [[Math.max(p.batW, p.batL), Math.min(p.batW, p.batL)], [Math.min(p.batW, p.batL), Math.max(p.batW, p.batL)]])
      if (w / 2 + 2.4 <= D.Jx && h + 4.8 <= y1 - y0) return { w, h, x: 0, y: y0 + 2.4 + h / 2, z: FLOOR };
    return null;
  }
  // Düğme ve kablo deliklerinin alt duvardaki yeri: [x0, x1, z0, z1]
  function sideHoles(p) {
    const hw = Math.min(p.swW, p.W - 30) / 2, z0 = FLOOR + 0.8, o = [[-hw, hw, z0, z0 + p.swH]];
    if (p.power === 'usb') o.push([hw + 6, hw + 10.5, z0, z0 + 4.5]);
    return o.map(h => h.map(s2));
  }

  /* Taban: arkası kapalı derin kutu, tek parça ve desteksiz basılır.
       z 0..3          arka plaka, iki anahtar deliği, pil yuvasını tutan dört köşe
       z 3..tb         2 mm kabuk; üstte 45° ile içeri genişleyip oluğu ve kapağın basamağını taşır
       z tb            oluk zemini; yan duvarların tırnakları için 3 mm derin kör yuvalar
       tb..tb+fh, hr   dış ve iç çerçeve; aralarına yan duvarlar, iç çerçevenin içine kapak girer */
  function baseMesh(p) {
    const D = baseDims(p), { B, Ax, Ay, Ox, Oy, Gx, Gy, Ix, Iy, Jx, Jy, Sx, Sy } = D;
    const z = p.tb, zf = s2(z + p.fh), zr = s2(z + p.hr), zl = s2(z - 1), zs = s2(zl - (Sx - Jx));
    const mb = new MeshBuilder(), up = (o, h, q) => mb.face(o, h, q, true, LAT), down = (o, h, q) => mb.face(o, h, q, false, LAT);

    const slots = [], gx = [s2(Gx + 0.05), s2(Ox - 0.05)], gy = [s2(Gy + 0.05), s2(Oy - 0.05)];
    for (const name of ['right', 'left', 'top', 'bottom']) {
      const w = Math.max(4, Math.round(B.sides[name].len / p.res));
      for (const t of wallFit(name, w, p).tabs) {
        const u0 = t.u0 - 0.2, u1 = t.u1 + 0.2;
        const [xa, xb, ya, yb] = name === 'right' ? [gx[0], gx[1], -B.Bo + u0, -B.Bo + u1] : name === 'left' ? [-gx[1], -gx[0], B.Bo - u1, B.Bo - u0]
          : name === 'top' ? [p.W / 2 - u1, p.W / 2 - u0, gy[0], gy[1]] : [-p.W / 2 + u0, -p.W / 2 + u1, -gy[1], -gy[0]];
        slots.push([xa, ya, xb, ya, xb, yb, xa, yb].map(s2));
      }
    }
    const keys = [-1, 1].map(d => keyhole(d * p.W / 4, D.ky, 4.5, 2.3, 9).map(s2));
    const posts = [], bat = batteryPlace(p);
    if (bat) for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
      const X = bat.x + sx * (bat.w / 2 + 0.4), Y = bat.y + sy * (bat.h / 2 + 0.4), t = 1.8, a = 8;
      let o = [X, Y, X, Y - sy * a, X + sx * t, Y - sy * a, X + sx * t, Y + sy * t, X - sx * a, Y + sy * t, X - sx * a, Y].map(s2);
      if (area(o) < 0) o = reverse(o);
      posts.push(o);
    }

    down(box4(Ax, Ay), keys, 0);
    for (const k of keys) mb.wall(k, 0, FLOOR, false);
    up(box4(Sx, Sy), [...keys, ...posts], FLOOR);
    for (const o of posts) { mb.wall(o, FLOOR, FLOOR + 6, true); up(o, [], FLOOR + 6); }

    // düşey yüzler; alt duvarda düğme ve kablo delikleri
    const holes = sideHoles(p);
    const side = (x, y, z0, z1, outward) => {
      const c = [[-x, -y], [x, -y], [x, y], [-x, y]];
      for (let i = 1; i < 4; i++) mb.quad([...c[i], z0], [...c[(i + 1) % 4], z0], [...c[(i + 1) % 4], z1], [...c[i], z1], outward);
      const t = new MeshBuilder();
      t.face([-x, z0, x, z0, x, z1, -x, z1], holes.map(h => [h[0], h[2], h[1], h[2], h[1], h[3], h[0], h[3]]), 0, outward, LAT);
      for (let i = 0; i < t.t.length; i += 3) mb.t.push(t.t[i], -y, t.t[i + 1]);
    };
    side(Ax, Ay, 0, zf, true); side(Sx, Sy, FLOOR, zs, false);
    for (const [a, b, c, d] of holes) {
      const q = [[a, c], [b, c], [b, d], [a, d]];
      for (let i = 0; i < 4; i++) { const m = q[i], n = q[(i + 1) % 4]; mb.quad([m[0], -Ay, m[1]], [n[0], -Ay, n[1]], [n[0], -Sy, n[1]], [m[0], -Sy, m[1]], true); }
    }
    // 45° destek ve basamak
    const cs = [[-Sx, -Sy], [Sx, -Sy], [Sx, Sy], [-Sx, Sy]], cj = [[-Jx, -Jy], [Jx, -Jy], [Jx, Jy], [-Jx, Jy]];
    for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; mb.quad([...cs[i], zs], [...cs[n], zs], [...cj[n], zl], [...cj[i], zl], false); }
    mb.wall(box4(Jx, Jy), zl, z, false); up(box4(Ix, Iy), [box4(Jx, Jy)], z);
    mb.wall(box4(Ix, Iy), z, zr, false); up(box4(Gx, Gy), [box4(Ix, Iy)], zr); mb.wall(box4(Gx, Gy), z, zr, true);
    // oluk ve tırnak yuvaları
    up(box4(Ox, Oy), [box4(Gx, Gy), ...slots], z);
    for (const o of slots) { mb.wall(o, z - SLOT, z, false); up(o, [], z - SLOT); }
    mb.wall(box4(Ox, Oy), z, zf, false); up(box4(Ax, Ay), [box4(Ox, Oy)], zf);
    return { tris: mb.array() };
  }

  // Üst üste halkalar: her basamak [z0, z1, dış yarıçap, iç yarıçap (0: dolu)]
  function stack(mb, st, n) {
    const C = r => circ(r, n), top = st.length - 1;
    const F = (a, b, z, u) => { if (a > b) mb.face(C(a), b ? [C(b)] : [], z, u, LAT); };
    F(st[0][2], st[0][3], st[0][0], false);
    st.forEach(([z0, z1, R, r], i) => {
      mb.wall(C(R), z0, z1, true); if (r) mb.wall(C(r), z0, z1, false);
      if (i === top) return F(R, r, z1, true);
      const [, , R2, r2] = st[i + 1];
      F(R, R2, z1, true); F(R2, R, z1, false); F(r2, r, z1, true); F(r, r2, z1, false);
    });
  }

  /* LED direğinin ölçüleri. LED kubbesi duvara bakar; ışık şeffaf ara parçadan geçer, opak direk
     LED'in 14 mm altında başladığı için gölgesi kutunun kendi üstünde kalır.
     Ara parçanın üstü L + 1: LED'in ışık noktası yakasının yaklaşık 1 mm altındadır. */
  const LED = { pole: 5, collar: 7, bore: 2.5, mouth: 3.35, pin: 3.2, pinH: 5, spR: 4.5, spH: 15, seat: 2.65, seatH: 6, wire: 2, slotX: 3.4, slotY: 0.6, capR: 5.7, capIn: 4.65, capCav: 3.6 };
  function poleTop(p) { return s2(p.L + 1 - LED.spH - p.tb); }      // kapağın altından ölçülür

  // Kapak ve direk tek parça: plaka 2 mm, kenarlarında iç çerçeveye sıkışan sekiz küçük çıkıntı
  function lidMesh(p) {
    const { Ix, Iy } = baseDims(p), x = s2(Ix - CAP_GAP), y = s2(Iy - CAP_GAP), e = 0.4, T = 2, H = poleTop(p), o = [];
    const edge = (x0, y0, dx, dy, len) => {                       // köşeden köşeye, iki çıkıntılı kenar
      o.push(x0, y0);
      for (const q of [0.2, 0.8]) for (const [a, b] of [[-3, 0], [-2.4, e], [2.4, e], [3, 0]]) { const d = q * len + a; o.push(x0 + dx * d + dy * b, y0 + dy * d - dx * b); }
    };
    edge(-x, -y, 1, 0, 2 * x); edge(x, -y, 0, 1, 2 * y); edge(x, y, -1, 0, 2 * x); edge(-x, y, 0, -1, 2 * y);
    const out = o.map(s2), n = 64, mb = new MeshBuilder(), { collar, pole, bore, mouth, pinH } = LED;
    mb.face(out, [circ(bore, n)], 0, false, LAT); mb.wall(out, 0, T, true); mb.wall(circ(bore, n), 0, T, false);
    mb.face(out, [circ(collar, n)], T, true, LAT);
    const st = new MeshBuilder();
    stack(st, [[T, T + 4, collar, bore], [T + 4, H - pinH, pole, bore], [H - pinH, H, pole, mouth]], n);
    // yığının alt yüzü kapağın içinde kalır: at
    for (let i = 0; i < st.t.length; i += 9) if (!(st.t[i + 2] === T && st.t[i + 5] === T && st.t[i + 8] === T)) for (let k = 0; k < 9; k++) mb.t.push(st.t[i + k]);
    return { tris: mb.array() };
  }

  /* Şeffaf ara parça, kurulu yönde: pim aşağıda (direğin ağzına), LED yuvası yukarıda.
     İki yandaki oluklardan LED bacakları aşağı iner. */
  function spacerMesh() {
    const { pin, pinH, spR, spH, seat, seatH, wire, slotX: X, slotY: h } = LED, n = 64, mb = new MeshBuilder();
    const z1 = pinH, zf = pinH + 1.5, z3 = pinH + spH, z2 = z3 - seatH, xs = r => s2(Math.sqrt(r * r - h * h)), a = xs(wire), b = xs(seat);
    const top = r => { const q = Math.asin(h / r), o = [xs(r), h]; for (let i = 1; i < 24; i++) { const t = q + (Math.PI - 2 * q) * i / 24; o.push(s2(r * Math.cos(t)), s2(r * Math.sin(t))); } o.push(-xs(r), h); return o; };  // üst yay, sağdan sola
    const neg = o => o.map(v => -v), nose = [-0.5, 0, 0.5].flatMap(t => { const v = Math.asin(h / wire) * t; return [s2(wire * Math.cos(v)), s2(wire * Math.sin(v))]; });
    const half = r => [...top(r), ...(r === wire ? [-b, h] : []), -X, h, -X, -h, ...(r === wire ? [-b, -h] : [])];
    const U = r => [...half(r), ...neg(half(r))];                                    // delik + iki oluk
    const bore = [...top(wire), ...neg(nose), ...neg(top(wire)), ...nose], O = circ(spR, n), P = circ(pin, n);
    const f = (o, hs, z, u) => mb.face(o, hs, z, u, LAT);
    f(P, [bore], 0, false); mb.wall(P, 0, z1, true); mb.wall(bore, 0, zf, false);
    f(O, [P], z1, false); mb.wall(O, z1, z3, true);
    const pad = [a, -h, b, -h, X, -h, X, h, b, h, a, h, ...reverse(nose)], moon = [...top(seat), ...reverse(top(wire))];
    f(pad, [], zf, true); f(neg(pad), [], zf, true); mb.wall(U(wire), zf, z2, false);
    f(moon, [], z2, true); f(neg(moon), [], z2, true); mb.wall(U(seat), z2, z3, false);
    f(O, [U(seat)], z3, true);
    return { tris: mb.array() };
  }
  // Opak başlık, baskı yönünde (kapalı yüzü tablada): LED'in odaya bakan arkasını kapatır, ara parçaya 1,2 mm geçer
  function capMesh() {
    const { capR, capIn, capCav } = LED, mb = new MeshBuilder();
    stack(mb, [[0, 1.2, capR, 0], [1.2, 4.5, capR, capCav], [4.5, 5.7, capR, capIn]], 64);
    return { tris: mb.array() };
  }

  /* ---------- ZIP (sıkıştırmasız) ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(d) { let c = 0xffffffff; for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function zip(files) {
    const parts = [], cen = []; let off = 0;
    for (const f of files) {
      const name = new TextEncoder().encode(f.name), d = f.data instanceof Uint8Array ? f.data : new Uint8Array(f.data);
      const crc = crc32(d), h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, 0, true); h.setUint16(12, 0x5a21, true); h.setUint32(14, crc, true); h.setUint32(18, d.length, true);
      h.setUint32(22, d.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), name, d);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint16(10, 0, true); c.setUint16(12, 0, true); c.setUint16(14, 0x5a21, true); c.setUint32(16, crc, true);
      c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, name.length, true);
      c.setUint32(42, off, true);
      cen.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + d.length;
    }
    let clen = 0; for (const c of cen) clen += c.length;
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, clen, true); e.setUint32(16, off, true);
    const all = [...parts, ...cen, new Uint8Array(e.buffer)];
    let n = 0; for (const a of all) n += a.length;
    const out = new Uint8Array(n); let o = 0; for (const a of all) { out.set(a, o); o += a.length; }
    return out;
  }

  // PNG'ye gerçek baskı ölçüsünü yazar (pHYs): "%100 ölçek" seçilince poster doğru boyda çıkar
  function pngDpi(d, dpi) {
    const c = new Uint8Array(21), v = new DataView(c.buffer), ppm = Math.round(dpi / 0.0254);
    v.setUint32(0, 9); c.set([112, 72, 89, 115], 4); v.setUint32(8, ppm); v.setUint32(12, ppm); c[16] = 1;
    v.setUint32(17, crc32(c.subarray(4, 17)));
    const o = new Uint8Array(d.length + 21);
    o.set(d.subarray(0, 33)); o.set(c, 33); o.set(d.subarray(33), 54);
    return o;
  }

  function volume(t) {
    let v = 0;
    for (let k = 0; k < t.length; k += 9) v += t[k] * (t[k + 4] * t[k + 8] - t[k + 5] * t[k + 7]) - t[k + 1] * (t[k + 3] * t[k + 8] - t[k + 5] * t[k + 6]) + t[k + 2] * (t[k + 3] * t[k + 7] - t[k + 4] * t[k + 6]);
    return v / 6;
  }

  /* ---------- STL ---------- */

  function stl(tris, name) {
    const n = tris.length / 9;
    const buf = new ArrayBuffer(84 + n * 50);
    const dv = new DataView(buf);
    const head = ('golge-lambasi ' + (name || '')).slice(0, 79);
    for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i) & 127);
    dv.setUint32(80, n, true);
    let o = 84;
    for (let t = 0; t < n; t++) {
      const k = t * 9;
      const ux = tris[k + 3] - tris[k], uy = tris[k + 4] - tris[k + 1], uz = tris[k + 5] - tris[k + 2];
      const vx = tris[k + 6] - tris[k], vy = tris[k + 7] - tris[k + 1], vz = tris[k + 8] - tris[k + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      dv.setFloat32(o, nx / l, true); dv.setFloat32(o + 4, ny / l, true); dv.setFloat32(o + 8, nz / l, true);
      for (let j = 0; j < 9; j++) dv.setFloat32(o + 12 + j * 4, tris[k + j], true);
      dv.setUint16(o + 48, 0, true);
      o += 50;
    }
    return buf;
  }

  return { cleanMask, contours, plateMesh, boxInfo, computeWalls, wallFit, wallPart, shadowAt, baseHeight, batteryPlace, sideHoles, baseMesh, lidMesh, spacerMesh, capMesh, poleTop, LED, volume, pngDpi, zip, stl, otsu, boxBlur };
});
