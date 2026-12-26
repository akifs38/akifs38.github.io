/* Uçak listesi. Yeni uçak: modeli kuran işlev + fizik.js içindeki TIP kaydı + buradaki satır.
   Model (Group) sözleşmesi: burun -Z, sağ +X, yukarı +Y, metre. Alanlar: gozluk (Vector3, pilot gözü), pilot, on, cam[0] (kokpitte gizlenenler),
   kanatUc [sol, sağ] (Vector3, iz için), fuze [] (Object3D, kanat altı), isik (uniforms.uP olan Points), isteğe bağlı oynat(k, t) (yoksa ucak.js oynat). */
import { simsek, kirlangic } from './ucak.js?v=5';
import { kokpit } from './kokpit.js?v=5';
import { kaan, kaanKokpit } from './kaan.js?v=5';
import { tb2, tb2Kokpit } from './tb2.js?v=5';
/* kur, kokpit: model işlevleri. takip, vitrin: takip ve menü kamerasının uzaklığı (m). sinir: kolay kipte hız tavanı (m/sn, gösterge hızı).
   top, fuze: silah var mı, kaç füze. avci: hava önleme görevine girebilir. rekor: kayıt eki (değiştirme, eski rekorlar kaybolur). */
export const FILO = {
  jet: { ad: 'Şimşek', tanim: 'Çevik avcı jeti', kur: simsek, kokpit: () => kokpit('jet'), takip: 14.5, vitrin: 13.5, sinir: 225, top: 1, fuze: 6, avci: 1, rekor: '' },
  pervane: { ad: 'Kırlangıç', tanim: 'Pervaneli eğitim uçağı', kur: kirlangic, kokpit: () => kokpit('pervane'), takip: 12, vitrin: 11.5, sinir: 125, top: 0, fuze: 0, avci: 0, rekor: '-p' },
  kaan: { ad: 'KAAN', tanim: 'Beşinci nesil savaş uçağı', kur: kaan, kokpit: kaanKokpit, takip: 21, vitrin: 19, sinir: 260, top: 1, fuze: 6, avci: 1, rekor: '-k' },
  tb2: { ad: 'TB2', tanim: 'İnsansız hava aracı', kur: tb2, kokpit: tb2Kokpit, takip: 13, vitrin: 12, sinir: 62, top: 0, fuze: 4, avci: 0, rekor: '-t' }
};
