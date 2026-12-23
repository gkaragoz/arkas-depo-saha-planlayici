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

## Toplu dizim, akıllı yerleşim ve simülasyon

**Toplu diz** ile sıra, sütun, kat ve iki eksenin boşluklarını girin. Haritada tıkladığınız nokta bloğun merkezi olur. Blok çakışırsa hiçbir parça kaydedilmez. Örnek planda ara boşluk kontrolü tüm blokları, çoklu seçimde seçili istifleri günceller. Aralıklar ayrı ayrı da düzenlenebilir.

**Akıllı diz** ile dört etaptan birini veya birkaçını seçin. Sayılar toplam talebi belirler. Aynı boş saha, ayarlar ve seed aynı sonucu verir. Algoritma 16 düzen dener, erişilebilen kapasiteyi ve sonra toplam tek yön mesafesini karşılaştırır. Sonuç bir aday plandır. Global optimum garantisi yoktur. “Mevcut planı değiştir” işaretli değilse mevcut istifler korunur.

**Simülasyon** bölümünde Başlat ve Duraklat ile operasyonu yönetin. Numarayla arayarak bir konteynerin girişini veya çıkışını izleyin. Süreyi gün olarak değiştirebilirsiniz. Zaman çubuğu işlemlere göre ilerler. Gerçek zamanlı bir iş programı değildir. Geçici örnek senaryo kayıtlı planı değiştirmez. Harita üzerindeki kamera düğmesi perspektif ve ortografik görünüm arasında geçiş yapar.

Yükleme aracının dört yönde hareket edebildiği varsayılır. Araç ve yükün kapladığı dikdörtgenle 1 m çözünürlükte bir geçiş ağı hesaplanır. Kapı, sabit engeller, yaya yolları, diğer istifler ve yanal aktarım alanı hesaba katılır. Ulaşılamayan istifler simülasyonda sabit tutulur. Yaya yolları ve yükleme alanları temsili olarak ayrılmıştır. Gerçek araçların dönüş yarıçapı, üretici yük diyagramı, rüzgâr, görüş, fren mesafesi, zemin ve dinamik trafik çakışmaları modellenmez. Görselleştirme İSG onayı yerine geçmez.

## Ölçüm dayanağı

Bir sahne birimi bir metredir. Dış sınır son kapalı ölçüme göre 39.518,60 m² ve 1.057,48 m çevre verecek şekilde dengelenmiştir. İlk cetveldeki 1.057,95 m ile fark 0,47 metredir. Çevre yollarını da içeren geniş kadrajın 2.199,57 m cetveli ayrı bir referanstır.

| Ölçüm | Alan (m²) | Çevre (m) |
|---|---:|---:|
| 1. Etap | 9.788,41 | 473,24 |
| 2. Etap | 10.007,10 | 405,60 |
| 3. Etap | 10.381,71 | 433,33 |
| 4. Etap | 5.248,24 | 310,36 |

Son etap fotoğrafındaki değerlerin toplamı 35.425,46 m² olup dış saha ölçümünden 4.093,14 m² düşüktür. Etaplar ayrı ayrı modellenmiştir ve küçük örtüşme veya boşluklar olabilir. Akıllı yerleşimde konteynerin bütün köşeleri seçilen etapta ve taralı alan içinde kalmalıdır. 4. etapta tarama dışı giriş ve bina çevresi korunur. Doluluk zemindeki konteyner tabanlarının brüt saha alanına oranıdır.

Köşe yönleri, aydınlatma direkleri, çevre binalar ve yollar yaklaşık konumludur. Kullanıcının sağladığı harita ölçümleri temel alınmış, konum [OpenStreetMap katkıcıları](https://www.openstreetmap.org/copyright) ve Esri World Imagery ile karşılaştırılmıştır. Görsel referans [CodeXr UI](https://codexrui.com/components/advanced-dashboard-v2). Araç ve bina geometrileri kodla üretilir.

Milimetre adımı sayısal düzenleme hassasiyetidir. Sahaya uygulamadan önce koordinatlı ölçü, engeller, yükler, manevra mesafeleri ve güvenli istif koşulları ayrıca doğrulanmalıdır.

## Geliştirme

Node.js 22.12+ ile `npm ci`, ardından `npm run dev`. Geometri testleri için `npm test`, yerel sunucu 5173 portunda çalışırken Chrome ile tarayıcı testi için `npm run test:browser`.

GitHub Pages, main dalındaki docs klasöründen yayın yapar. Değişikliklerden sonra `npm run build` çalıştırıp derleme çıktısını kaynakla birlikte kaydedin.
