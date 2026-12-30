/* Görüntü kademeleri. px: iç çözünürlük bütçesi (piksel), N: arazi yaması bölüntüsü, bina ve agac: görüş uzaklığı (m), bulutOlcek: bulutun küçültme katı,
   ani: eğik bakışta kaplama keskinliği, parlama: ışıma basamaklarının küçültme katları, golgeEsik: uçağın gölgesine giren en küçük parça (m), golge: bina ve ağaç gölgesi (golge.js),
   tuval: ekrana çizilen son görüntünün ve gösterge tuvalinin en çok pikseli; büyük ekranlı tablette yükü bu belirler. */
const TEL = { N: 16, ani: 4, parlama: [4, 8, 16, 32], golgeEsik: .4, golge: 'temas' };
export const KADEME = {
  dusuk: { ...TEL, px: .55e6, tuval: 1.35e6, bina: 2600, agac: 900, bulut: true, bulutOlcek: 5, bulutAdim: 20, msaa: false, buyuk: false },
  orta: { ...TEL, px: 1.0e6, tuval: 2.8e6, bina: 3800, agac: 1400, bulut: true, bulutOlcek: 4, bulutAdim: 30, msaa: true, buyuk: true },
  yuksek: { px: 2.3e6, tuval: 9e6, N: 32, ani: 8, golgeEsik: .12, golge: 'kaskad', bina: 6500, agac: 2400, bulut: true, bulutOlcek: 2.5, bulutAdim: 44, msaa: true, buyuk: true }
};
/* Zayıf cihaz: belleği 4 GB ve altı ya da ekran kartı giriş düzeyi. Kendi seçimi yoksa oyun 'dusuk' ile açılır. iPhone bellek bildirmez, kartı 'Apple GPU' görünür, buraya girmez. */
export function zayif() { if ((navigator.deviceMemory || 8) <= 4) return true; try { const g = document.createElement('canvas').getContext('webgl2'), d = g.getExtension('WEBGL_debug_renderer_info'), a = String(g.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); return zayifKart(a); } catch { return false; } }
export const zayifKart = a => /Adreno \(TM\) ([3-5]\d\d|6[01]\d)\b|Mali-(T\d|G[35]\d\b)|PowerVR/.test(a);
