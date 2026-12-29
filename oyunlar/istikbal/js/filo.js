/* Uçak listesi. Yeni uçak: modeli kuran işlev + fizik.js içindeki TIP kaydı + buradaki satır.
   Model (Group) sözleşmesi: burun -Z, sağ +X, yukarı +Y, metre. Alanlar: gozluk (Vector3, pilot gözü), pilot, on, cam[0] (kokpitte gizlenenler),
   kanatUc [sol, sağ] (Vector3, iz için), fuze [] (Object3D, kanat altı), isik (uniforms.uP olan Points), isteğe bağlı oynat(k, t) (yoksa ucak.js oynat). */
import { simsek, kirlangic } from './ucak.js?v=10';
import { kokpit } from './kokpit.js?v=10';
import { kaan, kaanKokpit } from './kaan.js?v=10';
import { turna, heliKokpit } from './helikopter.js?v=10';
import { kangal } from './tank.js?v=10';
import { Tank } from './palet.js?v=10';
import { Group } from '../lib/three.module.min.js';
/* kur, kokpit: model işlevleri. takip, vitrin: takip ve menü kamerasının uzaklığı (m). sinir: kolay kipte hız tavanı (m/sn, gösterge hızı).
   top, fuze: silah var mı, kaç füze. avci: hava önleme görevine girebilir. fizik: Ucus yerine kullanılan sınıf. kara: uçmaz, yalnız adıyla istendiği göreve girer (g.yalniz). rekor: kayıt eki (değiştirme, eski rekorlar kaybolur). */
export const FILO = {
  jet: { ad: 'Şimşek', tanim: 'Çevik avcı jeti', kur: simsek, kokpit: () => kokpit('jet'), takip: 14.5, vitrin: 13.5, sinir: 225, top: 1, fuze: 6, avci: 1, rekor: '' },
  pervane: { ad: 'Kırlangıç', tanim: 'Pervaneli eğitim uçağı', kur: kirlangic, kokpit: () => kokpit('pervane'), takip: 12, vitrin: 11.5, sinir: 125, top: 0, fuze: 0, avci: 0, rekor: '-p' },
  kaan: { ad: 'KAAN', tanim: 'Beşinci nesil savaş uçağı', kur: kaan, kokpit: kaanKokpit, takip: 21, vitrin: 19, sinir: 260, top: 1, fuze: 6, avci: 1, rekor: '-k' },
  heli: { ad: 'Turna', tanim: 'Kurtarma helikopteri', kur: turna, kokpit: heliKokpit, takip: 15, vitrin: 13, sinir: 95, top: 0, fuze: 0, avci: 0, rekor: '-h' },
  tank: { ad: 'Kangal', tanim: 'Ana muharebe tankı', kur: kangal, kokpit: () => new Group, fizik: Tank, kara: 1, takip: 10, vitrin: 11.5, sinir: 17, top: 1, fuze: 0, avci: 0, rekor: '' }
};
