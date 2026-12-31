// Ses paketleri: her paket art arda dizilmiş mp3 parçaları; sınırlar JSON'daki o dizisinde
const P = new Map(), U = new Map(); let sira = 0;
export const A = new Audio(); A.preload = 'auto'; A.setAttribute('playsinline', '');
for (const k of ['preservesPitch', 'webkitPreservesPitch', 'mozPreservesPitch']) if (k in A) A[k] = true;
export function paket(ad) {
  if (!P.has(ad)) P.set(ad, fetch(`ses/${ad}.bin`).then(r => { if (!r.ok) throw Error('ses ' + r.status); return r.arrayBuffer() }).catch(e => { P.delete(ad); throw e }));
  return P.get(ad);
}
export async function parca(ad, o, i) { const b = await paket(ad); if (!(o[i + 1] > o[i])) throw Error('boş ses'); return b.slice(o[i], o[i + 1]) }
async function adres(ad, o, i) {
  const k = ad + '/' + i; if (U.has(k)) { const u = U.get(k); U.delete(k); U.set(k, u); return u }
  const u = URL.createObjectURL(new Blob([await parca(ad, o, i)], { type: 'audio/mpeg' })); U.set(k, u);
  if (U.size > 80) { const [e, v] = U.entries().next().value; U.delete(e); URL.revokeObjectURL(v) } return u;
}
// iPhone sesi ancak dokunuşla açar: ilk dokunuşta sessiz bir parça çalınır, öğe açık kalır
const SESSIZ = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';
let acik = false; const ac = () => { if (acik) return; acik = true; if (A.paused && !A.src) { A.src = SESSIZ; A.play().catch(() => { acik = false }) } };
addEventListener('pointerup', ac, true); addEventListener('keydown', ac, true);
let bitir = null;
export function dur() { sira++; A.pause(); if (bitir) { const b = bitir; bitir = null; b(false) } }
// çalar; bitince true, kesilirse false, ses gelmezse null döner
export async function cal(ad, o, i, hiz = 1) {
  dur(); if (i < 0 || i == null) return true; const s = sira; let u;
  try { u = await adres(ad, o, i) } catch { return s === sira ? null : false }
  if (s !== sira) return false;
  return new Promise(son => {
    const bit = v => { A.onended = A.onerror = null; clearTimeout(z); if (bitir === bit) bitir = null; son(v) }; bitir = bit;
    let z = setTimeout(() => bit(null), 45e3);
    A.onended = () => bit(true); A.onerror = () => bit(null);
    A.src = u; A.playbackRate = A.defaultPlaybackRate = hiz; A.play().catch(e => { if (e.name !== 'AbortError') bit(null) });
  });
}
let X; export const baglam = () => { X ||= new (window.AudioContext || window.webkitAudioContext)(); if (X.state !== 'running') X.resume(); try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch { } return X };
export const coz = b => new Promise((r, j) => { const p = baglam().decodeAudioData(b.slice(0), r, j); p?.then?.(r, j) });
// kısa arayüz sesleri
export function tin(iyi) { try { const c = baglam(), t = c.currentTime; (iyi ? [[660, 0], [990, .08]] : [[220, 0]]).forEach(([f, d]) => { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(.06, t + d + .01); g.gain.exponentialRampToValueAtTime(.0005, t + d + .22); o.connect(g).connect(c.destination); o.start(t + d); o.stop(t + d + .25) }) } catch { } }
