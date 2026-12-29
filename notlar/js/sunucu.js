// Sunucuyla konuşan tek yer. Notlar ve resimler sunucuda, şifrenin arkasında durur; cihazda yalnız bu sayfa açıkken bellekte tutulur.
import { prefs, onPref } from "./util.js";

const SOZ = {
  giris: "oturum kapanmış", yer: "sunucuda yer açılamadı", yazilamadi: "sunucuya yazılamadı", boy: "resim çok büyük", resim: "bu resim okunamadı",
  yazi: "not çok uzun", dolu: "defter dolu", yok: "bu not silinmiş", ag: "internet yok ya da sunucu cevap vermiyor",
};
export class Hata extends Error { constructor(kod, ek) { super(SOZ[kod] || "bir şey ters gitti"); this.kod = kod; Object.assign(this, ek); } }

async function yolla(adres, govde, tur) {
  let r, v;
  try {
    r = await fetch(adres, { method: "POST", headers: { "Content-Type": tur, "X-Not": "1" }, body: govde, credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout?.(60000) });
    v = await r.json();
  } catch { throw new Hata("ag"); }
  if (r.ok) return v;
  if (v?.hata === "giris") dispatchEvent(new Event("not-kilit"));
  throw new Hata(v?.hata || "ag", { sn: v?.sn });
}
export const sor = (is, v = {}) => yolla("api.php", JSON.stringify({ is, ...v }), "application/json");

const kimlik = () => Date.now().toString(36) + "-" + Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => "abcdefghijklmnopqrstuvwxyz012345"[b & 31]).join("");

// Telefonun fotoğrafı 5-10 MB olabilir: uzun kenarı 2000 noktaya iner. Küçük ekran görüntüsü olduğu gibi kalır.
async function hazirla(blob) {
  const bmp = await createImageBitmap(blob).catch(() => { throw new Hata("resim"); });
  const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
  if (k === 1 && blob.size < 900000 && /^image\/(png|jpeg|webp)$/.test(blob.type)) { bmp.close?.(); return blob; }
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  const out = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.86));
  if (!out) throw new Hata("resim");
  return out;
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
        const r = await hazirla(blob);
        await yolla("api.php?resim=" + not.id, r, r.type);
        urls.set(not.id, Promise.resolve(URL.createObjectURL(r)));
      }
      return (await sor("ekle", { not })).not;
    },
    async update(w, patch) { Object.assign(w, (await sor("degis", { id: w.id, ...patch })).not); return w; },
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
