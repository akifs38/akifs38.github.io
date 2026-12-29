// Notlar. "Küçük Zaferler" günlüğünden uyarlandı: kitap, sayfa çevirme ve bantlama aynı; notlar cihazda değil sunucuda, şifrenin arkasında.
// Tek sayfa: kapalı kitap, açık defter ve aradaki her şey onun halleri.
import { $, clamp, lerp, easeInOutCubic, tween, prefs, wait, ui, phone, touch, dokunma } from "./util.js";
import { book, loadArt, draw, geometry, open, close, onBook, flash, stamp } from "./book.js";
import { serverStorage, gorunumAl, sor } from "./sunucu.js";
import { pages, setWins, placePages, show, latest, spreadCount } from "./pages.js";
import { whenIdle, settled, flip, flipTo, turning, onStep } from "./turn.js";
import { initZoom, openZoom } from "./zoom.js";
import { land } from "./add.js";
import { initLook, applyLook, openLook, closeLook, lookOpen } from "./look.js";
import { hello, greeting } from "./hello.js";

const bookEl = $("book"), hint = $("hint"), bar = $("bar"), haber = $("haber");
const app = { store: serverStorage(), wins: [] };

// ---------------------------------------------------------------- kısa haberler ve kapalı kitabın altındaki düğme
let sayTimer = 0;
function say(text, ms = 5000) {
  clearTimeout(sayTimer);
  haber.textContent = text;
  if (ms && text) sayTimer = setTimeout(() => { haber.textContent = ""; }, ms);
}
function shutButton() {
  const b = document.createElement("button");
  b.type = "button"; b.textContent = "+ yeni not"; b.onclick = () => writeWin();
  hint.replaceChildren(b);
}
function barSync() { bar.hidden = !(phone() && book.state === "open"); }

// ---------------------------------------------------------------- where the shut book rests
// On the page's own desk the book is the whole picture, so it fills much of it.
const cardHeight = () => $("hello").scrollHeight || innerHeight * 0.5;
function restSize() {
  if (phone() && greeting()) return Math.round(clamp(Math.min(innerWidth * 0.86, (innerHeight - cardHeight() - 20) / 0.9), 130, 360));   // above the hello card, in the room it leaves
  const room = greeting() ? innerWidth / 2 - 50 : innerWidth * 0.9;
  return Math.round(clamp(Math.min(room, innerHeight * 0.9), 180, 600));
}
function restingPlace() {
  const S = book.size;
  if (greeting() && phone())                          // the diary and the card under it, centred together
    return { x: (innerWidth - S) / 2, y: Math.max(0, (innerHeight - 0.9 * S - cardHeight()) / 2) - 0.08 * S };
  if (greeting()) return { x: Math.max(10, innerWidth / 2 - S - 30), y: (innerHeight - S) / 2 - 10 };   // the hello card is beside it
  return { x: (innerWidth - S) / 2, y: (innerHeight - S) / 2 - 10 };
}
function settle() {
  if (book.state === "shut") { book.size = restSize(); book.rest = restingPlace(); }
  document.documentElement.style.setProperty("--hello-top", Math.round(book.rest.y + book.size * 0.98) + "px");
  place();
}
function place() {
  draw();
  hint.style.left = book.rest.x + "px";
  hint.style.top = book.rest.y + book.size * 0.985 + "px";
  hint.style.width = book.size + "px";
  barSync();
}
addEventListener("resize", () => { if (book.state !== "moving") settle(); });

let pointerOn = false;
function point(x, y) {
  pointerOn = book.state === "shut" && onBook(x, y);
  bookEl.classList.toggle("hover", pointerOn && !touch());
  bookEl.style.cursor = pointerOn ? "pointer" : "default";
}
addEventListener("mousemove", (e) => point(e.clientX, e.clientY));
document.addEventListener("mouseleave", () => { pointerOn = false; bookEl.classList.remove("hover"); });

// ---------------------------------------------------------------- open and close
// ---------------------------------------------------------------- a phone shows one page at a time
// The open book is wider than the window there, and slides under it from one page to the other.
let panRun = 0, panAim = null;                        // panAim: where a slide in progress is heading
function panTo(v, ms = 420) {
  const from = book.pan, id = ++panRun;
  panAim = v;
  if (!phone() || from === v) { book.pan = v; return Promise.resolve(); }
  return tween(ms, (k) => { if (id === panRun) { book.pan = lerp(from, v, easeInOutCubic(k)); draw(); } });
}
const pageOf = (w) => (Math.max(0, app.wins.indexOf(w)) % 4 < 2 ? 0 : 1);
// The page with the next free place on a spread (or its last win, if it is full).
const pageFor = (spread) => (clamp(app.wins.length - spread * 4, 0, 4) < 2 ? 0 : 1);
// A swipe or an edge tap: to the other page of this spread, or a real turn to the next one.
// Turning back from the very first page shuts the cover.
onStep((dir) => {
  if (book.state !== "open" || ui.modal) return;
  closeLook();
  const at = (panAim ?? book.pan) >= 0.5 ? 1 : 0;      // quick swipes count from where the last one is heading
  if (dir > 0) {
    if (!at) panTo(1);
    else if (pages.spread + 1 < spreadCount()) { flip(1); panTo(0, 620); }
  } else if (at) panTo(0);
  else if (pages.spread > 0) { flip(-1); panTo(1, 620); }
  else closeDiary();
});

async function openDiary() {
  if (book.state !== "shut" || ui.modal) return;
  book.pan = panAim = pageFor(pages.spread);
  const hovered = bookEl.classList.contains("hover");
  bookEl.classList.remove("hover");
  await open({ hovered });
  barSync();
}
async function closeDiary() {
  if (book.state !== "open" || ui.modal) return;
  closeLook();
  await settled();                                    // a page in the air lands first
  bar.hidden = true;
  if (!(await close())) return;
  settle();
}
addEventListener("keydown", (e) => { if (e.key === "Escape" && !ui.modal) closeDiary(); });
bookEl.addEventListener("keydown", (e) => { if (e.key === "Enter" && book.state === "shut") { e.preventDefault(); openDiary(); } });
// A click on the desk closes the book, but only a plain click that both starts and ends clear of it:
// a page dragged past the edge, or a corner clicked a hair outside, does not count.
const clearOfBook = (x, y) => {
  const b = geometry().book, pad = phone() ? 2 : b.w * 0.05;
  return x < b.x - pad || x > b.x + b.w + pad || y < b.y - pad || y > b.y + b.h + pad;
};
let deskDown = null;
addEventListener("pointerdown", (e) => {
  deskDown = book.state === "open" && e.button === 0 && clearOfBook(e.clientX, e.clientY) ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
}, true);
$("desk").addEventListener("click", (e) => {
  const d = deskDown; deskDown = null;
  if (book.state !== "open" || ui.modal || !d || turning()) return;
  if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || performance.now() - d.t > 700) return;
  if (phone()) return;                                // telefonda kapatmak için düğme var, yanlış dokunuş kapatmasın
  if (clearOfBook(e.clientX, e.clientY)) closeDiary();
});

// The ribbon's tail: a click turns to the latest page.
$("tailHit").addEventListener("click", (e) => {
  e.stopPropagation();
  if (book.state !== "open" || ui.modal) return;
  whenIdle(() => { flipTo(latest()); panTo(pageFor(latest()), 620); });
});

// ---------------------------------------------------------------- the shut book: click to open
let down = null;
bookEl.addEventListener("pointerdown", (e) => { if (book.state === "shut" && e.button === 0 && onBook(e.clientX, e.clientY)) down = { x: e.clientX, y: e.clientY }; });
bookEl.addEventListener("pointerup", (e) => { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 12) openDiary(); down = null; });
bookEl.addEventListener("pointercancel", () => { down = null; });

// Telefonda açık defterin altındaki düğmeler
$("bShut").addEventListener("click", () => closeDiary());
$("bNew").addEventListener("click", () => writeWin());
$("bLook").addEventListener("click", async () => { if (lookOpen()) return closeLook(); if (ui.modal || book.state !== "open") return; await panTo(1); openLook(); });

// ---------------------------------------------------------------- adding a win: drop, paste, write
let chain = Promise.resolve();
const byDate = (a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0);
const spreadOf = (w) => Math.floor(Math.max(0, app.wins.indexOf(w)) / 4);
// When a picture is from. A date in the file's name wins ("Screenshot 2026-11-23 at 4.58.30 PM.png", or any
// name with 2026-11-23 in it), then the file's own date; one made just now is simply dated now.
function taken(file) {
  const m = /(\d{4})-(\d{2})-(\d{2})(?:\D{1,6}(\d{1,2})\.(\d{2})(?:\.(\d{2}))?\s*([ap]m)?)?/i.exec(file.name || "");
  if (m) {
    let h = m[4] ? +m[4] : 12;
    if (m[7]) h = (h % 12) + (/p/i.test(m[7]) ? 12 : 0);
    const d = new Date(+m[1], +m[2] - 1, +m[3], h, +(m[5] || 0), +(m[6] || 0));
    if (!isNaN(d) && d.getMonth() === +m[2] - 1 && d.getTime() < Date.now() - 60000) return d.toISOString();
    if (!isNaN(d) && d.getMonth() === +m[2] - 1 && d.getTime() <= Date.now()) return undefined;
  }
  return file.lastModified > 0 && file.lastModified < Date.now() - 60000 ? new Date(file.lastModified).toISOString() : undefined;
}
async function keep(entry, how = "show") {
  try {
    const w = await app.store.add(entry);
    app.wins.push(w);
    app.wins.sort(byDate);                            // an older picture goes in on its own day, not at the end
    if (how === "quiet") return true;                 // part of a big batch: it is simply there when the book gets to it
    await (chain = chain.then(() => showAdd(w, how === "quick")).catch((e) => console.error(e)));
    return true;
  } catch (err) {
    flash("shake");
    const neden = "saklanamadı: " + (err.message || err);
    say(neden, 9000);
    return neden;
  }
}
// Several pictures at once all go in, in order. The last few are taped in one after another; a long run before them is not played out.
async function addPictures(files) {
  const now = new Date().toISOString();
  const list = [...files].map((f) => ({ f, at: taken(f) })).sort((a, b) => ((a.at || now) < (b.at || now) ? -1 : (a.at || now) > (b.at || now) ? 1 : 0));
  const shown = 4, from = list.length - shown, before = app.wins.length;
  for (let i = 0; i < list.length; i++) {
    if (from > 0 && i < from) say(`bantlanıyor: ${i + 1} / ${list.length}\u2026`, 0);
    else if (from > 0 && i === from) say("");
    await keep({ kind: "screenshot", text: "", blob: list[i].f, createdAt: list[i].at }, i < from ? "quiet" : i < list.length - 1 ? "quick" : "show");
  }
  const got = app.wins.length - before;
  if (got < list.length) say(`${list.length} resimden ${list.length - got} tanesi saklanamadı`, 8000);
}
function addWin(data) {
  const files = [...(data.files || [])].filter((f) => f.type.startsWith("image/"));
  const text = files.length ? "" : (data.getData("text/plain") || "").trim();
  if (!files.length && !text) { flash("shake"); return; }
  return files.length ? addPictures(files) : keep({ kind: "note", text: text.slice(0, 4000) });
}
$("flat").addEventListener("lwa-press", (e) => {      // the pencilled frame on the next free place
  const t = e.detail.target;
  if (t instanceof Element && !ui.modal && t.closest(".slot.next .plus")) writeWin();
});
function pickPictures() {
  const input = $("pics");
  input.value = "";
  input.onchange = () => { const files = [...(input.files || [])].filter((f) => !f.type || f.type.startsWith("image/")); if (files.length) addPictures(files); };
  input.click();
}
// The add animation, over everything else. One at a time; a second win waits its turn.
async function showAdd(w, quick) {
  while (book.state === "moving" || ui.modal) await wait(60);
  ui.modal++;
  try {
    const wasShut = book.state === "shut";
    closeLook();
    await settled();
    pages.pending = w.id;
    if (wasShut) {                                    // it opens at the page the win goes on
      setWins(app.wins, app.store);
      show(spreadOf(w));
      book.pan = panAim = pageOf(w);
      bookEl.classList.remove("hover");
      await open({ ms: 800 });
      barSync();
    } else {                                          // already open: one real turn to that page, if it is elsewhere
      setWins(app.wins, app.store, { jump: false });
      await Promise.all([flipTo(spreadOf(w)), panTo(pageOf(w), 620)]);
    }
    await land(w, quick ? 140 : 750);
    pages.pending = null;                             // and it stays open: add a note, look around, close it yourself
  } finally { pages.pending = null; ui.modal--; }
}

// Yeni not kartı. Dışına dokunmak da saklar; saklanamazsa kart yazdıklarınla geri gelir. Yarım kalan yazı sayfa yenilense de durur.
const wEl = $("write"), wField = $("wField"), wPic = $("wPic");
let wBlob = null, wUrl = null;
const taslak = (t) => { try { t ? sessionStorage.setItem("not.taslak", t) : sessionStorage.removeItem("not.taslak"); } catch { /* yer yok */ } };
function resimKoy(file) {
  if (wUrl) URL.revokeObjectURL(wUrl);
  wBlob = file; wUrl = file ? URL.createObjectURL(file) : null;
  wPic.hidden = !file;
  if (file) wPic.src = wUrl; else wPic.removeAttribute("src");
  $("wAdd").textContent = file ? "resmi çıkar" : "resim ekle";
}
function writeWin(text = "", blob = null, hata = "") {
  if (ui.modal || book.state === "moving" || !wEl.hidden) return;
  ui.modal++;
  closeLook();
  resimKoy(blob); wField.value = text; taslak(text); $("wHata").textContent = hata;
  wEl.hidden = false;
  dokunma(wEl);
  wField.focus();
}
function endWrite(save) {
  if (wEl.hidden) return;
  const text = wField.value.trim(), blob = wBlob;
  wEl.hidden = true; ui.modal--;
  wField.blur(); resimKoy(null); taslak("");
  if (!save || !(blob || text)) return;
  if (blob) say("saklanıyor…", 0);
  keep(blob ? { kind: "screenshot", text, blob } : { kind: "note", text }).then((ok) => { if (ok !== true) { say(""); writeWin(text, blob, ok); } else if (blob) say(""); });
}
wField.addEventListener("input", () => taslak(wField.value));
wField.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !touch()) { e.preventDefault(); endWrite(true); }
  if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); endWrite(false); }
});
wField.addEventListener("paste", (e) => {
  const file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith("image/"));
  if (!file) return;
  e.preventDefault();
  resimKoy(file);
});
$("wAdd").addEventListener("click", () => {
  if (wBlob) return resimKoy(null);
  const input = $("wPick"); input.value = "";
  input.onchange = () => { const f = input.files?.[0]; if (f) resimKoy(f); };
  input.click();
});
$("wNo").addEventListener("click", () => endWrite(false));
$("wOk").addEventListener("click", () => endWrite(true));
wEl.addEventListener("pointerdown", (e) => { if (e.target === wEl) { e.preventDefault(); endWrite(true); } });

addEventListener("dragover", (e) => { e.preventDefault(); point(e.clientX, e.clientY); });
addEventListener("drop", (e) => {
  e.preventDefault();
  if (ui.modal || (book.state === "shut" && !onBook(e.clientX, e.clientY))) return;
  addWin(e.dataTransfer);
});
addEventListener("paste", (e) => {
  if (e.target.closest?.("input, textarea, [contenteditable]") || ui.modal) return;
  addWin(e.clipboardData);
});

// ---------------------------------------------------------------- storage
const ayni = (a, b) => a.length === b.length && a.every((w, i) => w.id === b[i].id && w.text === b[i].text && w.createdAt === b[i].createdAt);
async function loadWins({ first = false } = {}) {
  const { wins, look } = await app.store.list();
  gorunumAl(look);
  if (!first && ayni(wins, app.wins)) return;
  app.wins = wins;
  whenIdle(() => setWins(app.wins, app.store, { jump: first }));
}
// Öbür cihazda yazdığın, bu sayfaya döndüğünde burada olsun
let gizlendi = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { gizlendi = Date.now(); return; }
  if (Date.now() - gizlendi > 15000 && !ui.modal && !turning()) loadWins().catch(() => {});
});

// ---------------------------------------------------------------- back up and restore
const dataUrl = (blob) => new Promise((ok, bad) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = bad; r.readAsDataURL(blob); });
function fromDataUrl(u) {
  const [head, body] = String(u).split(",", 2), bin = atob(body), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: /^data:([^;]+)/.exec(head)?.[1] || "image/png" });
}
async function backup(note) {
  if (!app.wins.length) return note("henüz yedeklenecek bir şey yok");
  note("notların toplanıyor\u2026");
  try {
    const out = { app: "little-wins-artifact", version: 1, exported: new Date().toISOString(), wins: [] };
    for (const w of app.wins) {
      const b = await app.store.blob(w).catch(() => null);
      out.wins.push({ createdAt: w.createdAt, kind: w.kind, text: w.text, image: b ? await dataUrl(b) : null });
    }
    const data = new Blob([JSON.stringify(out)], { type: "application/json" });
    const filename = `notlar-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    const a = document.createElement("a");              
    a.href = URL.createObjectURL(data); a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    note(`${out.wins.length} not yedeklendi`);
  } catch (e) { note("yedeklenemedi: " + (e.message || e)); }
}
function restore(note) {
  const input = $("pick");
  input.value = "";
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data?.app !== "little-wins-artifact" || !Array.isArray(data.wins)) throw new Error("bu bir not yedeği değil");
      let n = 0, at = 0;
      for (const w of data.wins) {
        note(`getiriliyor: ${++at} / ${data.wins.length}\u2026`);
        if (!w.image && !String(w.text || "").trim()) continue;
        if (app.wins.some((x) => x.createdAt === w.createdAt && x.kind === w.kind && x.text === (w.text || ""))) continue;
        await app.store.add({ kind: w.image ? "screenshot" : "note", text: String(w.text || "").slice(0, 4000),
                              blob: w.image ? fromDataUrl(w.image) : null, createdAt: new Date(w.createdAt).toISOString() });
        n++;
      }
      await loadWins();
      note(n ? `${n} not geldi` : "bu notlar zaten burada");
    } catch (e) { note("geri yüklenemedi: " + (e.message || e)); loadWins().catch(() => {}); }
  };
  input.click();
}

initZoom({
  find: (id) => app.wins.find((w) => w.id === id),
  save: (w, text) => app.store.update(w, { text }),
  async redate(w, createdAt) {                        // the win moves to its new day, and the book turns to it
    try { await app.store.update(w, { createdAt }); } catch (e) { return say("gün değiştirilemedi: " + (e.message || e)); }
    app.wins.sort(byDate);
    whenIdle(() => { setWins(app.wins, app.store, { jump: false }); flipTo(spreadOf(w)); panTo(pageOf(w), 620); });
  },
  say,
  async picture(w, file) {                            // yazılmış nota sonradan resim: aynı yerde, sayfaya bantlanmış
    say("resim saklanıyor\u2026", 0);
    try { await app.store.addPicture(w, file); say(""); }
    catch (e) { return say("resim eklenemedi: " + (e.message || e), 12000); }
    whenIdle(() => setWins(app.wins, app.store, { jump: false }));
  },
  async remove(w) {
    try { await app.store.remove(w); } catch (e) { whenIdle(() => setWins(app.wins, app.store, { jump: false })); return say("silinemedi: " + (e.message || e)); }
    app.wins = app.wins.filter((x) => x !== w);
    whenIdle(() => setWins(app.wins, app.store, { jump: false }));
  },
});
initLook({
  backup, restore, pickPictures,
  count: () => app.wins.length,
  async clearAll() {
    const all = [...app.wins];
    let left = 0;
    for (const w of all) { try { await app.store.remove(w); app.wins = app.wins.filter((x) => x !== w); } catch { left++; } }
    whenIdle(() => setWins(app.wins, app.store));
    return left ? `${left} tanesi silinemedi` : "defter boş";
  },
  where: () => "sunucuda, şifrenin arkasında. arada bir yedek al",
  async lock() { await sor("cik"); location.reload(); },
  async password(eski, yeni) {
    if ([...yeni].length < 8) throw new Error("yeni şifre en az 8 karakter olsun");
    try { await sor("sifre", { eski, yeni }); }
    catch (e) { throw e.kod === "sifre" ? new Error("eski şifre tutmadı") : e.kod === "bekle" ? new Error("çok deneme oldu, biraz sonra yine dene") : e; }
  },
  renamed() { stamp(); whenIdle(() => setWins(app.wins, app.store, { jump: false })); },
  recovered() { place(); },
});

// ---------------------------------------------------------------- start
await loadWins({ first: true });                       // önce notlar ve defterin görünüşü, sonra kapağın resimleri
applyLook();
await loadArt(prefs.get("cover", "black")).catch(() => loadArt("black"));
placePages();
shutButton();
document.fonts?.ready.then(() => { if (book.state === "shut") settle(); });   // the card's height changes with its font
await hello({ open: openDiary, done() { settle(); whenIdle(() => setWins(app.wins, app.store, { jump: false })); } });
settle();
whenIdle(() => setWins(app.wins, app.store));
// Sayfa yazının ortasında kapandıysa kart kaldığı yerden açılır
let kalan = ""; try { kalan = sessionStorage.getItem("not.taslak") || ""; } catch { /* özel pencere */ }
if (kalan && !greeting()) writeWin(kalan);
