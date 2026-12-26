/* Görüntü kademeleri. px: iç çözünürlük bütçesi (piksel), N: arazi yaması bölüntüsü, bina ve agac: görüş uzaklığı (m), bulutOlcek: bulutun küçültme katı,
   ani: eğik bakışta kaplama keskinliği, parlama: ışıma basamaklarının küçültme katları, golgeEsik: uçağın gölgesine giren en küçük parça (m), golge: bina ve ağaç gölgesi (golge.js). */
const TEL = { N: 16, ani: 4, parlama: [4, 8, 16, 32], golgeEsik: .4, golge: 'temas' };
export const KADEME = {
  dusuk: { ...TEL, px: .55e6, bina: 2600, agac: 900, bulut: true, bulutOlcek: 5, bulutAdim: 20, msaa: false, buyuk: false },
  orta: { ...TEL, px: 1.0e6, bina: 3800, agac: 1400, bulut: true, bulutOlcek: 4, bulutAdim: 30, msaa: true, buyuk: true },
  yuksek: { px: 2.3e6, N: 32, ani: 8, golgeEsik: .12, golge: 'kaskad', bina: 6500, agac: 2400, bulut: true, bulutOlcek: 2.5, bulutAdim: 44, msaa: true, buyuk: true }
};
