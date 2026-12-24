/* Kimlik tarama sayfası: fotoğraf alma, köşe düzeltme, önizleme, indirme. Hiçbir şey kaydedilmez. */
(() => {
  const $ = s => document.querySelector(s), AD = { on: 'Ön yüz', arka: 'Arka yüz' }, YUZ = ['on', 'arka'];
  const D = { on: null, arka: null }, A = { renk: 'renkli', boy: 1, sayfa: 1, yazi: '' }; // D[yüz] = {kay, kose, ham, son}
  let ed = null, susZ, dosyaSira = 0;
  const de = (m, sn = 5) => { const s = $('#ses'); s.textContent = m; s.hidden = false; clearTimeout(susZ); susZ = setTimeout(() => s.hidden = true, sn * 1000) };
  const bekle = () => new Promise(t => requestAnimationFrame(() => setTimeout(t)));
  const ikon = p => `<svg class="ik" viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;

  /* ---- yüz kutuları ---- */
  function dugmeler(y) {
    const k = $('#' + y), d = D[y], g = k.querySelector('.dugme'); k.classList.toggle('dolu', !!d); k.querySelector('header span').textContent = d ? 'Hazır' : 'Boş';
    g.className = 'dugme ' + (d ? 'uclu' : 'iki');
    g.innerHTML = d ? '<button type="button" class="but acik" data-is="kose">Köşeler</button><button type="button" class="but acik" data-is="cevir">Ters çevir</button><button type="button" class="but acik" data-is="sil">Sil</button>'
      : `<button type="button" class="but cek" data-is="cek">${ikon('M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7')}Fotoğraf çek</button><button type="button" class="but acik" data-is="sec">Dosyadan seç</button>`;
    g.querySelectorAll('button').forEach(b => { b.setAttribute('aria-label', `${AD[y]}: ${b.textContent}`); b.onclick = () => IS[b.dataset.is](y) });
    const c = k.querySelector('canvas'); c.hidden = !d; if (d) { c.width = 860; c.height = Math.round(860 / Tara.ORAN); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(d.son, 0, 0, c.width, c.height) }
  }
  const sor = (y, kamera) => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; if (kamera) i.setAttribute('capture', 'environment'); i.hidden = true; document.body.append(i); i.onchange = () => { if (i.files[0]) al(y, i.files[0]); i.remove() }; i.oncancel = () => i.remove(); i.click() };
  const IS = {
    cek: y => sor(y, true), sec: y => sor(y, false), kose: y => ac(y, D[y].kay, D[y].kose, true),
    cevir: y => { const d = D[y]; d.kose = [2, 3, 0, 1].map(i => d.kose[i]); d.ham = Tara.duzelt(d.kay, d.kose); d.son = Tara.bitir(d.ham, A.renk, A.yazi); goster(); $(`#${y} [data-is=cevir]`).focus() },
    sil: y => { D[y] = null; goster() }
  };
  async function al(y, dosya) {
    const u = URL.createObjectURL(dosya), im = new Image(), sira = ++dosyaSira; de('Kenarlar aranıyor…', 20);
    try {
      im.src = u; await im.decode(); const s = Math.min(1, 3000 / Math.max(im.naturalWidth, im.naturalHeight)), c = Tara.tuval(Math.round(im.naturalWidth * s), Math.round(im.naturalHeight * s));
      const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
      await bekle(); if (sira !== dosyaSira) return; const k = Tara.bul(c); $('#ses').hidden = true; ac(y, c, k || orta(c), !!k);
    } catch (e) { de('Bu dosya açılamadı. JPG ya da PNG bir fotoğraf seç.', 7) } finally { URL.revokeObjectURL(u) }
  }
  function orta(c) { const w = Math.min(c.width * .82, c.height * .82 * Tara.ORAN), h = w / Tara.ORAN, x = (c.width - w) / 2, y = (c.height - h) / 2; return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] }

  /* ---- köşe düzeltme ---- */
  const kutu = $('#kose'), sahne = $('#sahne'), foto = $('#foto'), T = [...document.querySelectorAll('.tut')], buy = $('#buyutec'), svg = sahne.querySelector('svg');
  function ac(y, kay, kose, bulundu) {
    ed = { y, kay, k: kose.map(p => p.slice()) }; $('#kose-ad').textContent = AD[y];
    $('#kose-not').textContent = bulundu ? 'Sarı çerçeve kartın kenarına oturuyorsa Tamam de. Kayıksa köşeleri sürükle.' : 'Kartın kenarını bulamadım. Dört köşeyi kartın köşelerine sürükle.';
    if (!kutu.open) kutu.showModal(); olc(); $('#tamam').focus({ preventScroll: true });
  }
  function olc() {
    if (!ed) return; const b = 22, W = sahne.clientWidth, H = sahne.clientHeight, { kay } = ed, s = Math.min((W - 2 * b) / kay.width, (H - 2 * b) / kay.height), o = Math.min(2, devicePixelRatio || 1);
    ed.s = s; ed.x = (W - kay.width * s) / 2; ed.yy = (H - kay.height * s) / 2; const w = kay.width * s, h = kay.height * s; foto.width = Math.max(1, w * o); foto.height = Math.max(1, h * o);
    foto.style.cssText = svg.style.cssText = `left:${ed.x}px;top:${ed.yy}px;width:${w}px;height:${h}px`; const x = foto.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(kay, 0, 0, foto.width, foto.height); ciz();
  }
  function ciz() {
    const { k, s, kay } = ed, yol = 'M' + k.map(p => `${p[0] * s} ${p[1] * s}`).join('L') + 'Z', tm = Tara.duzgun(k);
    svg.querySelector('.golge').setAttribute('d', `M0 0H${kay.width * s}V${kay.height * s}H0Z${yol}`); svg.querySelector('.cerceve').setAttribute('d', yol);
    T.forEach((t, i) => { t.style.left = ed.x + k[i][0] * s + 'px'; t.style.top = ed.yy + k[i][1] * s + 'px' });
    if (ed.bozuk === tm) $('#kose-not').textContent = tm ? 'Köşeler tamam.' : 'Köşeler birbirini geçti. Her birini kendi köşesine çek.'; ed.bozuk = !tm; sahne.classList.toggle('capraz', !tm); $('#tamam').disabled = !tm;
  }
  const sinir = (i, x, y) => { ed.k[i] = [Math.min(ed.kay.width, Math.max(0, x)), Math.min(ed.kay.height, Math.max(0, y))]; ciz() };
  function buyut(i) {
    const x = buy.getContext('2d'), B = 264, [px, py] = ed.k[i], g = 66 / ed.s, { k } = ed; x.fillStyle = '#161b1e'; x.fillRect(0, 0, B, B); const z = B / g;
    x.drawImage(ed.kay, (B / 2) - px * z, (B / 2) - py * z, ed.kay.width * z, ed.kay.height * z);
    x.strokeStyle = '#efb40b'; x.lineWidth = 3; x.beginPath(); for (const j of [(i + 3) % 4, i, (i + 1) % 4]) x.lineTo(B / 2 + (k[j][0] - px) * z, B / 2 + (k[j][1] - py) * z); x.stroke();
    const solda = ed.x + px * ed.s < sahne.clientWidth / 2; buy.style.left = solda ? 'auto' : '10px'; buy.style.right = solda ? '10px' : 'auto'; buy.hidden = false;
  }
  T.forEach((t, i) => {
    let b = null; // parmak köşeyi kapatmasın diye köşe, parmağın gittiği kadar kayar
    t.onpointerdown = e => { if (e.button) return; e.preventDefault(); t.setPointerCapture(e.pointerId); b = { x: e.clientX, y: e.clientY, k: ed.k[i].slice() }; t.classList.add('tutulu'); buyut(i) };
    t.onpointermove = e => { if (!b) return; sinir(i, b.k[0] + (e.clientX - b.x) / ed.s, b.k[1] + (e.clientY - b.y) / ed.s); buyut(i) };
    t.onlostpointercapture = t.onpointerup = t.onpointercancel = () => { b = null; t.classList.remove('tutulu'); buy.hidden = true };
    t.onkeydown = e => { const o = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!o) return; e.preventDefault(); const n = (e.shiftKey ? 10 : 1) / ed.s; sinir(i, ed.k[i][0] + o[0] * n, ed.k[i][1] + o[1] * n); buyut(i) };
    t.onblur = () => buy.hidden = true;
  });
  new ResizeObserver(olc).observe(sahne);
  $('#vazgec').onclick = () => kutu.close();
  kutu.onclose = () => { if (ed) { const b = ed.y; ed = null; foto.width = foto.height = 1; buy.getContext('2d').clearRect(0, 0, 264, 264); $(`#${b} .dugme button:not(.cek)`)?.focus({ preventScroll: true }) } };
  $('#tamam').onclick = () => {
    const { y, kay } = ed, k = Tara.yatir(ed.k), ham = Tara.duzelt(kay, k); D[y] = { kay, kose: k, ham, son: Tara.bitir(ham, A.renk, A.yazi) }; goster(); kutu.close();
    const s = YUZ.find(z => !D[z]); (s ? $('#' + s) : $('#onizle')).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: s ? 'start' : 'center' });
  };

  /* ---- önizleme ve ayarlar ---- */
  function goster() {
    YUZ.forEach(dugmeler); const o = $('#onizle'), S = Tara.yerlesim(A.boy, A.sayfa); o.replaceChildren(); o.classList.toggle('cift', S.length > 1);
    for (const s of S) { const a = document.createElement('div'); a.className = 'a4'; for (const k of s) { const d = D[k.yuz], e = document.createElement(d ? 'canvas' : 'i'); if (d) { e.width = 640; e.height = Math.round(640 / Tara.ORAN); const x = e.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(d.son, 0, 0, e.width, e.height) } e.style.cssText = `left:${k.x / 2.1}%;top:${k.y / 2.97}%;width:${k.w / 2.1}%;height:${k.h / 2.97}%`; a.append(e) } o.append(a) }
    const v = YUZ.some(y => D[y]); $('#indir').disabled = $('#paylas').disabled = !v;
    document.querySelectorAll('[data-ayar]').forEach(g => g.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(A[g.dataset.ayar]) === b.dataset.d)));
  }
  const yenile = () => { YUZ.forEach(y => { if (D[y]) D[y].son = Tara.bitir(D[y].ham, A.renk, A.yazi) }); goster() };
  document.querySelectorAll('[data-ayar]').forEach(g => g.onclick = e => { const b = e.target.closest('button'); if (!b) return; const n = g.dataset.ayar; A[n] = n === 'renk' ? b.dataset.d : +b.dataset.d; n === 'renk' ? yenile() : goster() });
  let yz; $('#yazi').oninput = e => { A.yazi = e.target.value; clearTimeout(yz); yz = setTimeout(yenile, 250) };

  /* ---- çıktı ---- */
  async function yap() { clearTimeout(yz); const r = {}; YUZ.forEach(y => { if (D[y]) r[y] = Tara.bitir(D[y].ham, A.renk, A.yazi) }); return new File([await Tara.pdf(r, A.boy, A.sayfa)], 'kimlik.pdf', { type: 'application/pdf' }) }
  const eksik = () => { const b = YUZ.find(y => !D[y]); return b ? ` ${AD[b]} boş, PDF’te yok.` : '' };
  $('#indir').onclick = async () => { try { const f = await yap(), u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); de(`kimlik.pdf hazır.${eksik()} Yazdırırken ölçeği %100 seç.`, 8) } catch (e) { de('PDF oluşturulamadı. Bir daha dene.', 7) } };
  try { if (navigator.canShare && matchMedia('(pointer:coarse)').matches && navigator.canShare({ files: [new File(['a'], 'a.pdf', { type: 'application/pdf' })] })) $('#paylas').hidden = false } catch (e) { }
  $('#paylas').onclick = async () => { try { const f = await yap(); await navigator.share({ files: [f] }); if (eksik()) de(eksik().trim()) } catch (e) { if (e.name !== 'AbortError') de('Paylaşım açılmadı. PDF indir düğmesini kullan.', 7) } };
  /* bilgisayarda sürükle bırak */
  YUZ.forEach(y => { const k = $('#' + y); k.ondragover = e => { e.preventDefault(); k.classList.add('ustunde') }; k.ondragleave = () => k.classList.remove('ustunde'); k.ondrop = e => { e.preventDefault(); k.classList.remove('ustunde'); const f = e.dataTransfer.files[0]; if (f) al(y, f) } });
  addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => e.preventDefault());
  goster();

  /* ---- KVKK: metin okunup açık rıza verilmeden araç açılmaz. Metin değişirse SURUM artır, yeniden sorulur. ---- */
  const SURUM = '1', YER = 'oa-kimlik-kvkk', kv = $('#kvkk'), ok = $('#okudum'), rz = $('#riza');
  let onayli = false; try { onayli = JSON.parse(localStorage.getItem(YER) || '{}').surum === SURUM } catch (e) { }
  const bak = () => { $('#onayla').disabled = !(ok.checked && rz.checked) };
  const kvAc = () => { ok.checked = rz.checked = onayli; bak(); $('#onayla').textContent = onayli ? 'Kapat' : 'Onayla ve başla'; kv.querySelector('a').hidden = onayli; ok.disabled = rz.disabled = onayli; kv.showModal(); $('#metin').scrollTop = 0; $('#metin').focus({ preventScroll: true }) };
  ok.onchange = rz.onchange = bak; kv.oncancel = e => { if (!onayli) e.preventDefault() }; kv.onclose = () => { if (!onayli) kvAc() };
  $('#onayla').onclick = () => { if (!onayli) { onayli = true; try { localStorage.setItem(YER, JSON.stringify({ surum: SURUM, tarih: new Date().toISOString() })) } catch (e) { } } kv.close() };
  $('#kvkk-oku').onclick = kvAc;
  $('#kvkk-geri').onclick = () => { onayli = false; try { localStorage.removeItem(YER) } catch (e) { } YUZ.forEach(y => D[y] = null); $('#yazi').value = A.yazi = ''; goster(); kvAc() };
  if (!onayli) kvAc();
})();
