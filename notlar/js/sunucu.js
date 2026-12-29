// Sunucuyla konuşan tek yer. Notlar ve resimler sunucuda, şifrenin arkasında durur; cihazda yalnız bu sayfa açıkken bellekte tutulur.
import { prefs, onPref } from "./util.js";

const SOZ = {
  giris: "oturum kapanmış", yer: "sunucuda yer açılamadı", yazilamadi: "sunucuya yazılamadı", boy: "resim çok büyük", resim: "resim sunucuya bozuk ulaştı", foto: "bu fotoğraf açılamadı",
  yazi: "not çok uzun", dolu: "defter dolu", yok: "bu not silinmiş", ag: "internet yok ya da sunucu cevap vermiyor",
};
export class Hata extends Error { constructor(kod, ek) { super((SOZ[kod] || "bir şey ters gitti (" + kod + ")") + (ek?.not ? ` (${ek.not})` : "")); this.kod = kod; Object.assign(this, ek); } }

async function yolla(adres, govde, tur) {
  let r, v;
  try {
    r = await fetch(adres, { method: "POST", headers: { "Content-Type": tur, "X-Not": "1" }, body: govde, credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout?.(60000) });
    v = await r.json();
  } catch { throw new Hata("ag", r ? { not: "cevap " + r.status } : undefined); }
  if (r.ok) return v;
  if (v?.hata === "giris") dispatchEvent(new Event("not-kilit"));
  throw new Hata(v?.hata || "ag", { sn: v?.sn, not: v?.geldi != null ? v.geldi + " bayt" : undefined });
}
export const sor = (is, v = {}) => yolla("api.php", JSON.stringify({ is, ...v }), "application/json");

const kimlik = () => Date.now().toString(36) + "-" + Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => "abcdefghijklmnopqrstuvwxyz012345"[b & 31]).join("");

// Fotoğrafı aç. Safari bazı fotoğrafları (HEIC, çok büyük olanlar) bu iki yoldan yalnız biriyle açabiliyor.
const sure = (soz, ms) => Promise.race([soz, new Promise((_, r) => setTimeout(() => r(new Error("süre")), ms))]);
async function fotoAc(blob) {
  try { const b = await sure(createImageBitmap(blob), 15000); if (b.width) return { r: b, w: b.width, h: b.height, birak: () => b.close?.() }; } catch { /* öbür yol */ }
  const u = URL.createObjectURL(blob), i = new Image();
  try {
    await sure(new Promise((ok, no) => { i.onload = ok; i.onerror = no; i.src = u; }), 30000);
    if (i.naturalWidth) return { r: i, w: i.naturalWidth, h: i.naturalHeight, birak: () => URL.revokeObjectURL(u) };
  } catch { /* açılmadı */ }
  URL.revokeObjectURL(u);
  throw new Hata("foto", { not: `${blob.type || "türü belirsiz"}, ${(blob.size / 1048576).toFixed(1)} MB` });
}
const bilinen = (b) => (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) || (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e) || (b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45);
// Telefonun fotoğrafı 5-10 MB olabilir: uzun kenarı 2000 noktaya iner. Küçük ekran görüntüsü olduğu gibi kalır.
async function hazirla(blob) {
  const f = await fotoAc(blob);
  try {
    const k = Math.min(1, 2000 / Math.max(f.w, f.h));
    if (k === 1 && blob.size < 900000 && bilinen(new Uint8Array(await blob.slice(0, 12).arrayBuffer()))) return blob;
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(f.w * k)); c.height = Math.max(1, Math.round(f.h * k));
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(f.r, 0, 0, c.width, c.height);
    const out = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.86));
    c.width = c.height = 1;                                // iPhone büyük tuvalleri bellekte tutmasın
    if (!out) throw new Hata("foto");
    return out;
  } finally { f.birak(); }
}
// Resim sunucuya dosya olarak değil düz bayt olarak gider: Safari, servis çalışanı varken dosya gövdesini boş yollayabiliyor
async function resimYolla(id, blob) {
  const r = await hazirla(blob), tur = r.type || "image/jpeg";
  await yolla("api.php?resim=" + id, await r.arrayBuffer(), tur);
  return r;
}

const sirala = (a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0);
export function serverStorage() {
  const urls = new Map();                               // kimlik -> blob: adresi (söz)
  const al = (w) => {
    if (!w.image) return Promise.resolve(null);
    if (!urls.has(w.id)) urls.set(w.id, fetch("api.php?resim=" + w.id, { credentials: "same-origin", cache: "no-store" })
      .then((r) => { if (!r.ok) throw new Hata("ag"); return r.blob(); }).then((b) => URL.createObjectURL(b)).catch((e) => { urls.delete(w.id); throw e; }));
    return urls.get(w.id);
  };
  return {
    async list() {
      const v = await sor("liste");
      return { wins: v.notlar.sort(sirala), look: v.gorunum || {} };
    },
    async add({ kind, text, blob, createdAt }) {
      const not = { id: kimlik(), createdAt: createdAt || new Date().toISOString(), kind, text: text || "" };
      if (blob) {
        const r = await resimYolla(not.id, blob);
        urls.set(not.id, Promise.resolve(URL.createObjectURL(r)));
      }
      return (await sor("ekle", { not })).not;
    },
    async update(w, patch) { Object.assign(w, (await sor("degis", { id: w.id, ...patch })).not); return w; },
    async addPicture(w, blob) {                           // yazılmış nota sonradan resim
      const r = await resimYolla(w.id, blob);
      Object.assign(w, (await sor("degis", { id: w.id, resim: 1 })).not);
      urls.set(w.id, Promise.resolve(URL.createObjectURL(r)));
      return w;
    },
    async remove(w) {
      await sor("sil", { id: w.id });
      urls.get(w.id)?.then((u) => URL.revokeObjectURL(u), () => {}); urls.delete(w.id);
    },
    url: al,
    async blob(w) { const u = await al(w); return u ? (await fetch(u)).blob() : null; },
  };
}

// Defterin adı, kapağı ve sayfası bütün cihazlarda aynı olsun
const ORTAK = ["name", "cover", "rule", "hand"];
let bekleyen = 0;
export const gorunumAl = (v) => { for (const k of [...ORTAK, "welcomed"]) if (v[k] != null) prefs.set(k, v[k], true); };
onPref((k) => {
  if (!ORTAK.includes(k) && k !== "welcomed") return;
  clearTimeout(bekleyen);
  bekleyen = setTimeout(() => sor("gorunum", Object.fromEntries(ORTAK.map((o) => [o, prefs.get(o, null)]).filter(([o, d]) => d != null && !(o === "hand" && d === "LWA Own")))).catch(() => {}), 700);
});
