/* Görüntü kademeleri. px: iç çözünürlük bütçesi (piksel), N: arazi yaması bölüntüsü, bina ve agac: görüş uzaklığı (m), bulutOlcek: bulutun küçültme katı. */
export const KADEME = {
  dusuk: { px: .55e6, N: 16, bina: 2600, agac: 900, bulut: true, bulutOlcek: 5, bulutAdim: 20, msaa: false, buyuk: false },
  orta: { px: 1.0e6, N: 22, bina: 3800, agac: 1400, bulut: true, bulutOlcek: 4, bulutAdim: 30, msaa: true, buyuk: true },
  yuksek: { px: 2.3e6, N: 32, bina: 6500, agac: 2400, bulut: true, bulutOlcek: 2.5, bulutAdim: 44, msaa: true, buyuk: true }
};
