// Ses tanıma (tarayıcı veriyorsa) ve kendi sesini kaydetme
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const tanimaVar = !!SR; let etkin = null;
export const tanimaDur = () => { try { etkin?.abort() } catch { } etkin = null };
// hedef verilirse eşleşince hemen biter. Döner: {metinler:[...]} ya da {hata}
export function dinle({ ara = () => { }, basladi = () => { }, yeter = () => false, sure = 9000 } = {}) {
  tanimaDur();
  return new Promise(son => {
    let r; try { r = new SR() } catch { return son({ hata: 'yok' }) }
    etkin = r; r.lang = 'en-US'; r.interimResults = true; r.maxAlternatives = 5; r.continuous = false;
    let M = [], bitti = false, hata = null; const bit = o => { if (bitti) return; bitti = true; clearTimeout(z); if (etkin === r) etkin = null; try { r.stop() } catch { } son(o) };
    const z = setTimeout(() => M.length ? bit({ metinler: M }) : (hata = 'sure', r.abort(), bit({ hata: 'sure' })), sure);
    r.onstart = basladi;
    r.onresult = e => { const p = []; for (const x of e.results) p.push(Array.from(x, y => y.transcript)); const bas = p.slice(0, -1).map(x => x[0]).join(' '), n = p[p.length - 1].map(x => (bas + ' ' + x).trim()); M = [...new Set([...n, ...M])].slice(0, 12); ara(n[0]); if (n.some(yeter)) bit({ metinler: M }); else if (e.results[e.results.length - 1].isFinal) bit({ metinler: M }) };
    r.onerror = e => { hata = e.error }; r.onend = () => bit(M.length ? { metinler: M } : { hata: hata || 'sessiz' });
    try { r.start() } catch { bit({ hata: 'yok' }) }
  });
}
export const kayitVar = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
let akim = null; export const mikrofonBirak = () => { akim?.getTracks().forEach(t => t.stop()); akim = null };
// kaydeder; dönen nesnenin dur() işlevi ses blobunu verir. Kayıt cihazdan çıkmaz
export async function kaydet(olcu = () => { }) {
  akim = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const m = new MediaRecorder(akim), P = []; m.ondataavailable = e => e.data.size && P.push(e.data); m.start();
  let c, z; try { c = new (window.AudioContext || window.webkitAudioContext)(); const a = c.createAnalyser(), b = new Uint8Array(256); a.fftSize = 512; c.createMediaStreamSource(akim).connect(a); z = setInterval(() => { a.getByteTimeDomainData(b); olcu(Math.min(1, b.reduce((t, x) => Math.max(t, Math.abs(x - 128)), 0) / 70)) }, 60) } catch { }
  return { dur: () => new Promise(r => { const son = () => { clearInterval(z); c?.close(); mikrofonBirak(); r(new Blob(P, { type: m.mimeType || 'audio/mp4' })) }; if (m.state === 'inactive') return son(); m.onstop = son; m.stop() }) };
}
