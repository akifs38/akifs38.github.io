// Look settings, written on the page: a small "Aa" in the top corner of the right page (or right-click)
// opens a slip of paper with the cover colour, the page ruling, the writing, and backing up.
import { $, prefs, ui, phone } from "./util.js";
import { book, loadArt } from "./book.js";
import { placePages } from "./pages.js";
import { whenIdle } from "./turn.js";

const flat = $("flat"), panel = $("look");
const COVERS = { black: "#17181b", navy: "#16264f", red: "#8c1f1a", green: "#1b4a34", tan: "#a9713c" };
const RULES = ["dots", "lines", "grid", "plain"];
// What the choices are called on the page; the English keys stay, because they are what is saved.
const TR = { black: "siyah", navy: "lacivert", red: "kırmızı", green: "yeşil", tan: "taba",
             dots: "nokta", lines: "çizgi", grid: "kare", plain: "düz", small: "küçük", medium: "orta", large: "büyük" };
const FONTS = ["Mansalva", "Barlow", "Noteworthy", "Bradley Hand", "Marker Felt", "Chalkboard SE", "American Typewriter"];
const OWN = "LWA Own";                 // a font file the person added themselves; it stays on their computer
let api = null, have = null, status = null, own = false;

export const coverHex = () => COVERS[book.color] || COVERS.black;

function installed(name) {              // measured against two fallbacks: a missing font matches both
  if (name === "Mansalva" || name === "Barlow") return true;   // ikisi de sitenin kendisinde
  const g = document.createElement("canvas").getContext("2d"), text = "little wins mmmwwwlli 0123";
  return ["monospace", "serif"].some((base) => {
    g.font = `40px ${base}`; const a = g.measureText(text).width;
    g.font = `40px "${name}", ${base}`; return Math.abs(g.measureText(text).width - a) > 0.5;
  });
}

async function loadOwn() {
  const u = prefs.get("font", null);
  if (!u) return false;
  try {
    const bin = atob(u.split(",")[1]), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const f = new FontFace(OWN, bytes.buffer);
    await f.load();
    document.fonts.add(f);
    return (own = true);
  } catch { return false; }
}
function pickFont(after) {
  const input = document.createElement("input");
  input.type = "file"; input.accept = ".ttf,.otf,.woff,.woff2"; input.hidden = true;
  document.body.append(input);
  input.onchange = async () => {
    const file = input.files?.[0];
    input.remove();
    if (!file) return;
    if (file.size > 1500000) return note("bu yazı tipi dosyası çok büyük (en fazla 1,5 MB)");
    const url = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ok(null); r.readAsDataURL(file); });
    const before = prefs.get("font", null);
    prefs.set("font", url);
    if (!url || prefs.get("font", null) !== url || !(await loadOwn())) { prefs.set("font", before); return note("bu yazı tipi dosyası kullanılamadı"); }
    prefs.set("hand", OWN);
    applyLook(); after?.();
  };
  input.click();
}

export function applyLook() {
  flat.dataset.rule = prefs.get("rule", "dots");
  const hand = prefs.get("hand", "Mansalva");
  document.documentElement.style.setProperty("--hand", `"${hand}", "Mansalva", "Noteworthy", "Bradley Hand", cursive`);
}

async function covers() {               // only colours whose art is published with the page
  if (!have) {
    const ok = await Promise.all(Object.keys(COVERS).map((c) => fetch(`art/out/${c}-open-plain.webp`, { method: "HEAD" }).then((r) => r.ok, () => false)));
    have = Object.keys(COVERS).filter((_, i) => ok[i]);
  }
  return have;
}

function setCover(c) {
  if (c === book.color) return;
  whenIdle(async () => {
    try { await loadArt(c); } catch { return note("bu kapak henüz hazır değil"); }
    prefs.set("cover", c);
    placePages();
    api.recovered();
    mark();
  });
}

const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const note = (t) => { if (status) status.textContent = t; };
// One row of the menu: the label in its own column, everything else lined up in the column beside it.
function row(label, kids, cls = "") {
  const r = make("div", "lrow " + cls), v = make("div", "lvals");
  v.append(...kids); r.append(make("span", "llabel", label), v);
  return r;
}
function mark() { markLook(); }
export function markLook() {
  const panel = document;
  for (const b of panel.querySelectorAll("[data-cover]")) b.classList.toggle("on", b.dataset.cover === book.color);
  for (const b of panel.querySelectorAll("[data-rule]")) b.classList.toggle("on", b.dataset.rule === prefs.get("rule", "dots"));
  for (const b of panel.querySelectorAll("[data-hand]")) b.classList.toggle("on", b.dataset.hand === prefs.get("hand", "Mansalva"));
}

export async function coverButtons() {
  return (await covers()).map((c) => { const b = make("button", "swatch"); b.dataset.cover = c; b.title = TR[c]; b.setAttribute("aria-label", TR[c]); b.style.background = COVERS[c]; b.onclick = () => setCover(c); return b; });
}
export function fontButtons(rebuild) {
  const list = FONTS.filter(installed).map((f) => [f, f === "Mansalva" ? "el yazısı" : f === "Barlow" ? "düz yazı" : f.toLowerCase()]);
  if (own) list.unshift([OWN, "benimki"]);
  const out = list.map(([f, label]) => { const b = make("button", "lopt", label); b.dataset.hand = f; b.style.fontFamily = `"${f}"`;
    b.onclick = () => { prefs.set("hand", f); applyLook(); mark(); }; return b; });
  const add = make("button", "lopt ladd", own ? "yazı tipimi değiştir\u2026" : "kendi yazı tipimi ekle\u2026");
  add.onclick = () => pickFont(rebuild);
  return [...out, add];
}

async function build() {
  const cs = await coverButtons();
  const rs = RULES.map((r) => { const b = make("button", "lopt", TR[r]); b.dataset.rule = r; b.onclick = () => { prefs.set("rule", r); applyLook(); mark(); }; return b; });
  const fs = fontButtons(build);
  const nm = make("input", "lname"); nm.maxLength = 28; nm.placeholder = "notlarım"; nm.value = prefs.get("name", "");
  nm.onchange = () => { prefs.set("name", nm.value.trim()); api.renamed(); };
  const keep = [make("button", "lopt", "resim ekle\u2026"), make("button", "lopt", "yedek al"), make("button", "lopt", "geri yükle")];
  keep[0].onclick = () => api.pickPictures();
  keep[1].onclick = () => api.backup(note);
  keep[2].onclick = () => api.restore(note);
  const clear = make("button", "lopt", "tümünü sil\u2026"); keep.push(clear);
  clear.onclick = () => {                               // asked on the page itself, and only done on a plain yes
    const n = api.count();
    if (!n) return note("silinecek bir şey yok");
    const yes = make("button", "lopt lyes", "evet, sil"), no = make("button", "lopt lyes", "hayır");
    status.replaceChildren(make("span", "lask", `${n === 1 ? "1 not" : n + " notun hepsi"} silinsin mi? bu geri alınamaz, saklamak istiyorsan önce yedek al. `), yes, no);
    no.onclick = () => note(api.where());
    yes.onclick = async () => { note("siliniyor\u2026"); note(await api.clearAll()); };
  };
  const lock = [make("button", "lopt", "kilitle"), make("button", "lopt", "şifreyi değiştir")];
  lock[0].onclick = () => { note("kilitleniyor…"); api.lock().catch((e) => note(e.message)); };
  lock[1].onclick = () => {
    const f = make("form", "lpass"), a = make("input", "lname"), b = make("input", "lname"), ok = make("button", "lopt lyes", "değiştir");
    a.type = b.type = "password"; a.placeholder = "eski şifre"; b.placeholder = "yeni şifre, en az 8"; a.maxLength = b.maxLength = 100;
    a.autocomplete = "current-password"; b.autocomplete = "new-password"; ok.type = "submit";
    f.append(a, b, ok); status.replaceChildren(f); a.focus();
    f.onsubmit = (e) => { e.preventDefault(); ok.disabled = true;
      api.password(a.value, b.value).then(() => note("şifre değişti, öbür cihazlarda yeniden sorulacak"), (h) => { note(h.message); }); };
  };
  status = make("div", "lstatus", api.where());
  panel.replaceChildren(row("adı", [nm]), row("kapak", cs, "mid"), row("sayfa", rs), row("yazı", fs, "fonts"),
                        row("notlar", keep, "sect first"), row("kilit", lock, "sect"), status);
  mark();
}

export async function openLook() {
  if (ui.modal || book.state !== "open" || !panel.hidden) return;
  await build();
  const R = book.meta.open.rightPage;                   // sits on the right page, under the Aa
  panel.style.right = ((1 - R.x - R.w) * 100 + (phone() ? 3 : 1.6)).toFixed(2) + "%";
  panel.style.top = (R.y * 100 + 7).toFixed(2) + "%";
  panel.hidden = false;
}
export function closeLook() { panel.hidden = true; }
export const lookOpen = () => !panel.hidden;

export function initLook(a) {
  api = a;
  applyLook();
  loadOwn();
  flat.addEventListener("lwa-press", (e) => {
    const t = e.detail.target;
    if (t instanceof Element && t.closest(".aa")) openLook(); else closeLook();
  });
  flat.addEventListener("contextmenu", (e) => {
    if (e.target.closest?.("textarea, input")) return;
    e.preventDefault();
    if (panel.hidden) openLook(); else closeLook();
  });
  addEventListener("pointerdown", (e) => { if (!panel.hidden && !e.target.closest?.("#flat")) closeLook(); }, true);
}
