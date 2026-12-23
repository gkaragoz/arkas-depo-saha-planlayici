# SahaPlan · Kartepe Depo

[Planlayıcıyı aç](https://gkaragoz.github.io/arkas-depo-saha-planlayici/)

Three.js ile hazırlanmış, tarayıcıda çalışan bir yerleşim taslağı. İlk açılıştaki renkli konteynerler örnektir. **Kartepe Depo → Boş plan oluştur** ile temiz bir saha açılır. Veriler tarayıcıda tutulur. JSON dışa ve içe aktarma ile planı başka cihaza taşıyabilirsiniz.

## Kullanım

- Sol tuşla döndürün, sağ tuşla kaydırın, tekerlekle yakınlaşın. Harita simgesi üstten görünümü, küp 3B görünümü, dört köşe çevreyi gösterir.
- Tip, ölçü, yön, renk ve metre cinsinden ara boşluk belirleyin. **Yerleştirmeyi başlat** ile uygun konumları görün. Bir noktaya tıklayıp yerleştirin. Esc ile bitirin.
- Konteynere tıklayıp taşıyın veya üstüne aynı taban ölçülerinde bir kat ekleyin. Altında destek gerektiren üst katlar yerindeyken alttaki tek parça silinemez.
- Shift ile istiflere tıklayın ya da Shift ile dikdörtgen çizin. Araç çubuğundaki çoklu seçim düğmesi de aynı işi yapar. **Grubu taşı** ile yeni yeri seçin.
- Seçimde ok tuşları yerel X/Z düzleminde tüm istifi veya grubu kaydırır. Adım varsayılan olarak 1 mm. R tuşu 90° döndürür. Hassas kaydırma ve döndürme sırasında ara boşluk uygulamadan fiziksel çakışma denetlenir. Yeni yerleşimlerde ve taşıma modunda seçili boşluk uygulanır.
- Ctrl+Z geri alır, Ctrl+Y yineler. Araç trafiği temsili, durdurulabilir ve plan verilerinden bağımsızdır.

## Ölçüm dayanağı

Bir sahne birimi bir metredir. Dış sınır son kapalı ölçüme göre 39.518,60 m² ve 1.057,48 m çevre verecek şekilde dengelenmiştir. İlk cetveldeki 1.057,95 m ile fark 0,47 metredir. Çevre yollarını da içeren geniş kadrajın 2.199,57 m cetveli ayrı bir referanstır.

| Ölçüm | Alan (m²) | Çevre (m) |
|---|---:|---:|
| A · Batı | 6.924,55 | 353,89 |
| B · Merkez | 12.245,01 | 486,09 |
| C · Doğu | 16.531,66 | 554,01 |
| D · Giriş | 3.326,67 | 242,55 |

Bağımsız ölçümler toplamı dış alandan 490,71 m² düşüktür. Katmanlar ayrı ayrı modellenmiştir ve küçük örtüşme veya boşluklar olabilir. Yerleşim, görüntüden çizilen taralı iç sınırla kısıtlıdır. Doluluk zemindeki konteyner tabanlarının brüt saha alanına oranıdır.

Köşe yönleri, aydınlatma direkleri, çevre binalar ve yollar yaklaşık konumludur. Kullanıcının sağladığı harita ölçümleri temel alınmış, konum [OpenStreetMap katkıcıları](https://www.openstreetmap.org/copyright) ve Esri World Imagery ile karşılaştırılmıştır. Görsel referans [CodeXr UI](https://codexrui.com/components/advanced-dashboard-v2). Araç ve bina geometrileri kodla üretilir.

Milimetre adımı sayısal düzenleme hassasiyetidir. Sahaya uygulamadan önce koordinatlı ölçü, engeller, yükler, manevra mesafeleri ve güvenli istif koşulları ayrıca doğrulanmalıdır.

## Geliştirme

Node.js 22.12+ ile `npm ci`, ardından `npm run dev`. Geometri testleri için `npm test`, yerel sunucu 5173 portunda çalışırken Chrome ile tarayıcı testi için `npm run test:browser`.

GitHub Pages, main dalındaki docs klasöründen yayın yapar. Değişikliklerden sonra `npm run build` çalıştırıp derleme çıktısını kaynakla birlikte kaydedin.
