// Giriş: şifre sorar, doğruysa defteri yükler. İlk kurulumda (bağlantının sonunda #kur=...) şifreyi sahibi seçer.
import { $ } from "./util.js";
import { sor } from "./sunucu.js";

const kart = $("kilit"), form = $("kForm"), baslik = $("kBaslik"), yazi = $("kYazi"), s1 = $("kSifre"), s2 = $("kTekrar"), dugme = $("kAc"), hata = $("kHata");
const kur = /^#kur=([a-f0-9]{40})$/.exec(location.hash)?.[1];
let acik = false;

const sure = (sn) => (sn > 90 ? Math.ceil(sn / 60) + " dakika" : Math.max(1, sn) + " saniye");
const soz = (e) => ({ sifre: "Şifre tutmadı.", bekle: `Çok deneme oldu. ${sure(e.sn)} sonra yeniden dene.`, kisa: "Şifre en az 8 karakter olsun.",
  anahtar: "Bu kurulum bağlantısı artık geçmiyor.", kurulmadi: "Defter daha kurulmamış." }[e.kod] || e.message[0].toUpperCase() + e.message.slice(1) + ".");

function goster(kurulum) {
  kart.dataset.is = kurulum ? "kur" : "gir";
  baslik.textContent = kurulum ? "defterine şifre koy" : "notlar";
  yazi.textContent = kurulum ? "Bu şifreyi yalnız sen bileceksin. En az 8 karakter; başka yerde kullanmadığın bir şey seç." : "Bu defter özel. Açmak için şifreni yaz.";
  s1.autocomplete = kurulum ? "new-password" : "current-password";
  s2.hidden = !kurulum; s2.required = kurulum; s2.disabled = !kurulum;
  dugme.textContent = kurulum ? "defteri kur" : "aç";
  kart.hidden = false;
  if (matchMedia("(pointer: fine)").matches) s1.focus();
}
async function ac() {
  acik = true; kart.hidden = true;
  if (kur) history.replaceState(null, "", location.pathname);       // bağlantı bir kez geçer, adreste kalmasın
  try { localStorage.setItem("oa.not", "1"); } catch { /* özel pencere */ }   // ana sayfada kısayol yalnız bu cihazda görünür
  $("hint").textContent = "defter geliyor…";
  await import("./app.js");
}
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const kurulum = kart.dataset.is === "kur", s = s1.value;
  if (kurulum && [...s].length < 8) return void (hata.textContent = "Şifre en az 8 karakter olsun.");
  if (kurulum && s !== s2.value) return void (hata.textContent = "İki şifre aynı değil.");
  dugme.disabled = true; hata.textContent = "";
  try { await sor(kurulum ? "kur" : "gir", kurulum ? { anahtar: kur, sifre: s } : { sifre: s }); s1.value = s2.value = ""; await ac(); }
  catch (h) { hata.textContent = h.kod ? soz(h) : "Defter yüklenemedi. Sayfayı yenile."; if (h.kod === "sifre") s1.select(); if (!h.kod) kart.hidden = false; }
  dugme.disabled = false;
});
$("kGoz").addEventListener("click", () => {
  const ac = s1.type === "password"; s1.type = s2.type = ac ? "text" : "password"; $("kGoz").textContent = ac ? "gizle" : "göster"; $("kGoz").setAttribute("aria-pressed", ac);
});
addEventListener("not-kilit", () => { if (acik) location.reload(); });   // oturum bitti: şifre kartına dön
addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); });   // geri tuşuyla eski sayfa açılmasın

try {
  const d = await sor("durum");
  if (d.giris && !kur) await ac();
  else if (kur) goster(true);
  else if (d.kurulu) goster(false);
  else { goster(false); form.hidden = true; yazi.textContent = "Burası özel bir defter. Sahibi, kendisine verilen bağlantıyla açar."; }
} catch (h) { goster(false); hata.textContent = h.kod ? soz(h) : "Defter yüklenemedi. Sayfayı yenile."; }
