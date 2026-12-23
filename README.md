# SahaPlan · Kartepe Depo

**Alan ölçer** sol menüdeki beşgen simgesidir. **Alan çiz** ile en az üç köşe seçin. İlk köşeye dönün veya **Bitir** ile kaydedin. Alt tuşu kenara yakalamayı kapatır. Kenardaki + ile köşe ekleyin. Seçili köşeyi Del ile, alanı listeden **Sil** ile kaldırın. Ctrl+Z işlemi geri alır. Tamamlanan alanlar tarayıcıda ve JSON’da saklanır. **Gizle** yalnızca ekrandaki çizimleri gizler.

**Alan oluştur** bölümüne istediğiniz net m² değerini girip **Boş yer bul** düğmesine basın. Araç iç sınırda kayıtlı alanlardan ve engellerden arta kalan tek parça bir yer arar. Yeşil öneriyi ortasından taşıyın. **Taşırken boşluğa uyarla** açıkken şekil gerekirse değişir, mevcut net alan korunmaya çalışılır. Uygun olmayan noktada son geçerli şekil kalır. Köşeleri çekmek net hedefi değiştirir. **Alanı kaydet** ile onaylayın. Ölçümler nesne yerleştirmeyi engellemez.

**Brüt** dış konturun alanıdır. **Net** için iç boşluklar, zemin konteynerleri, yollar, direkler, donatılar ve sabit yaya şeritlerinin kontur içinde kalan kısımları bir kez düşülür. Kayıtlı iç boşluklar geometriye dahildir. Çevre uzunluğu iç halkaları da kapsar. Elle ölçüm saha dışına taşabilir. Bu değerler çizim geometrisine dayanır, işletme ve manevra paylarını içermez. PDF’de kayıtlı alanların ölçü tablosu bulunur.

**Sunum** ile mevcut planı veya **JSON seç** ile ayrı bir planı oynatın. Dosya tarayıcıda okunur ve düzenleyicideki yerleşimi değiştirmez. Bölüm düğmeleri genel görünüm, dört etap ve tamamlanan saha arasında geçiş yapar. Oynatmayı boşluk tuşuyla duraklatın. Kaydırıcı zamanı, oklar tek kareyi, hız menüsü istif başına süreyi ayarlar. **MP4 indir** sunumu baştan sona 1280 × 720, 24 kare/sn, sessiz H.264 olarak üretir. H.264 WebCodecs destekli bir tarayıcı gerekir. Dışa aktarım sürerken sekmeyi açık tutun.

**Etiketi sil** seçili nesnenin yazısını kaldırır. Konteyner ve istif için ayrı çalışır. **Grup etiketini sil** birlikte etiketlenen kayıtları kapsar. Eski planlarda grup bilgisi bulunmadığında sahnede aynı yazıyı paylaşan komşu istifler esas alınır. Ctrl+Z ile işlemi geri alabilirsiniz.

**Sunum yönetimi** panelini araç çubuğundaki sıralı liste simgesinden veya Sunum penceresinden açın. **Sahnede göster** ile panel açıkken ilgili noktaya yaklaşın. Genel bakış ile tüm saha içinde konumunu bulun. Etiketleri sürükleyin, oklarla taşıyın veya sıra numarası girin. Gösterim süresi başlangıçta 4 saniyedir ve 0,5 ile 120 saniye arasında ayarlanabilir. Bir saniyelik kamera geçişi bu sürenin dışındadır. Kaydederken sıra ve süreyi sahnede gösterebilirsiniz. Sunum penceresine ayrıca yüklenen JSON için değişiklikler yalnızca o önizleme ve video için geçerlidir.

**Perspektif sunum** aynı etiketi taşıyan, kenarları birbirine en fazla 2,55 m uzaklıktaki komşu istifleri tek grup olarak gösterir. Sıradaki etiket grubun merkezine bağlanır. Kalan etiketsiz istifler daha sonra etaplara göre yerleştirilir. Önizleme ve MP4 aynı sırayı kullanır. Nesnelerde yalnızca özel etiketler görünür. Cetveller ve alanlar sıralama listesine girmez. Önizlemede ve MP4’te kadraja girdikleri sürece görünürler. Video ve düzenleyici aynı saha objesi modellerini kullanır. Cetvelde parça uzunluğu, alanda net metrekare gösterilir. Etiket girerseniz değerinin önüne eklenir. Otomatik en, boy ve sınır ölçüleri sunuma eklenmez. PDF ve düzenleyicide ölçüler korunur. MP4 kareleri I420 biçimine dönüştürülür. Kodlayıcı hatasında destekleniyorsa yazılımsal kodlama tercih edilerek baştan denenir.

**Çit** ile yüksekliği belirleyin, **Tel çit çiz** düğmesine basın ve köşeleri seçin. Yol üzerinde çizim yapılabilir. Otomatik yakalama saha, etap ve alan kenarları ile çit uçlarında çalışır. Alt ile serbest çizin. Esc ile bitirin. Parçaları ayrı seçip taşıyabilir ve silebilirsiniz.

Sahnede aynı etiketli, kenarları en fazla 2,55 m aralıklı komşu konteynerler tek grup olarak gösterilir. Etiket grubun dıştan dışa orta noktasına yerleşir. Uzak gruplar aynı ismi taşısa da ayrı gösterilir. **Objeler** düğmesiyle nesneleri ve etiketlerini birlikte gizleyebilirsiniz.

**Etiketler** için nesneyi veya kayıtlı alanı seçin. Metni yazıp Kaydet düğmesine basın. Etiketi kaldırmak için boş kaydedin. Konteyner ve istifler için mevcut etiket penceresini kullanın.

**Cetvel** aracını sol menüden açın. Başlangıca ve ardından her köşeye tıklayın. Kenara yakalamayı geçici kapatmak için Alt tuşunu basılı tutun. **Bitir** veya Enter ile zinciri tamamlayın. **Yeni ölçü** ayrı bir zincir başlatır. Zinciri seçip etiket kaydederseniz tüm parçaları adlandırırsınız. Tek bir parçayı seçerek etiketini ayrı da değiştirebilirsiniz. **Devam** son uçtan uzatır. Her parça otomatik kaydedilir. Haritadaki değeri seçip Del ile veya listeden tek parçayı ya da zinciri silebilirsiniz. Ortadan silinen parça zinciri böler. **Gizle** yalnızca ekrandaki ölçüleri gizler. PDF ve JSON kayıtları ölçüleri içerir. Ölçüler zemindeki sabit noktalara aittir, nesneler taşındığında onları takip etmez.

**Uydu** düğmesi projeye sağlanan Google Maps ekran görüntülerinin işaretsiz bölümlerinden boş saha referansını açar. Görüntü sabittir ve yaklaşık hizalıdır. Kaydırıcı görünürlüğü değiştirir. Altındaki **Objeler** düğmesiyle konteynerleri, saha donatılarını, çizilen yolları, ızgarayı ve temsili trafiği gizleyip gösterebilirsiniz. Ölçüler ve sınırlar görünür kalır. Düzenlemeye geçince objeler açılır. **Uydu** açıksa PDF de referans görüntüsünü ve seçilen görünürlüğü kullanır. **Objeler** düğmesi yalnızca ekranı etkiler. PDF her zaman kayıtlı nesneleri içerir.

Bir konteyneri veya grubu seçip **Etiket ekle** ya da **Seçimi etiketle** ile ad verin. Konteyner adı seçilen kata, istif adı aynı tabandaki tüm katlara uygulanır. Düzenlemek için adına tıklayın. Bir etiketi kaldırmak için alanı boşaltıp kaydedin. PDF’nin M paftaları yerleşim genişliğini, derinliğini, örnek net aralıkları ve görünür sınır paylarını gösterir. E cetveli özel adları, K cetveli komşu mesafelerini listeler.

[Planlayıcıyı aç](https://gkaragoz.github.io/arkas-depo-saha-planlayici/)

**Sınır** modunda iki köşe arasındaki çizgiye gelin ve yeşil **+ Ekle** işaretine tıklayın. Seçili köşeyi sürükleyebilir, **Sil** veya **Del** ile kaldırabilirsiniz. En az üç köşe kalmalıdır. Ctrl+Z son değişikliği geri alır.

**Sınır** aracında iç alanı veya dört etaptan birini seçip numaralı köşeleri sürükleyin. İç sınır mevcut konteynerleri dışarıda bırakamaz. Etaplar ayrı ölçümlerdir. Konteyner panelindeki **Tüm saha** listesinden bir etap seçerek ızgarayı o etapla sınırlayabilirsiniz. Zemin çizgileri konteyner ölçüsünü, yönü ve ara boşluğu izler.

**Sahada ne var?** sayfasında numaraları sağdaki listeyle eşleştirin. Mesafeler nesnelerin zeminde kapladığı alanlar arasında ve dış saha sınırına en yakın noktadan ölçülür. Bir grup için en küçük değer verilir. 18'den fazla ayrı grup olduğunda özet, konteynerleri konuma ve diğer nesneleri türe göre gruplar. Ayrıntılar diğer sayfalarda korunur.

**PDF indir** güncel planı A3 yatay vektörel paftalara ve metrik cetvellere dönüştürür. Genel plan ölçeği sahaya göre seçilir, detaylar 1:500 çizilir. %100 gerçek boyutta yazdırın ve kontrol çizgisinin 50 mm olduğunu doğrulayın. X ve Z yerel saha koordinatlarıdır. Konteyner yönü uzun eksene göre belirtilir, kapı tarafı kaydedilmez. Harita tabanlı çıktı ön planlama amaçlıdır.

**Yol** aracında genişliği belirleyin, **Yol çiz** seçeneğine basın ve haritada güzergâhı tıklayın. Her bölüm ayrı kaydedilir. Esc ile bitirin. Yol üzerinde pano, ofis, kantar ve direk yerleştirilebilir. Depolama konteynerleri yol dışında kalır. Araç rotaları yollara kilitli değildir.

**Bina** aracında en, derinlik, kat yüksekliği ve kat sayısını girin. Zemin katı toplam sayıya dahil edin. **Bina ekle** ile konumu seçin. Seçili binanın kat sayısını değiştirmek için **Bina değişikliklerini uygula** düğmesine basın. Toplam yükseklik kat sayısı ile kat yüksekliğinin çarpımıdır.

**Yön (°)** alanına açı girin ve **Ölçü ve açıyı uygula** düğmesine basın. Pano, konteyner ofis ve kantarı seçiliyken veya yerleştirirken R ile 90° sağa, Shift+R ile 90° sola döndürebilirsiniz. Seçili nesnede ±90° düğmeleri değişikliği hemen kaydeder. Kantarı elle döndürmek otomatik yol hizalamasını kapatır.

**Kantar** aracı başlangıçta 18 × 3 × 0,35 m örnek ölçüler kullanır. Boyutları ve yönü değiştirebilirsiniz. **Yola hizala** açıkken kantarın merkezinin bulunduğu yolun açısını alır. Simülasyonda kantar geçilebilir kabul edilir, tonaj hesabı yapılmaz.

Seçili konteynerin oklarını çekerek aynı aralıkla kopyalayın. Son oku bırakıp yeniden içeri çekerseniz yalnızca yeni kopyalar kısalır. Ctrl+C ve Ctrl+V tekli ve çoklu seçimde çalışır. Yapıştırmak için konuma tıklayın.

**Panolar** üzerinden küçük veya büyük elektrik panosu seçip üç ölçüyü metre olarak girin. Panolar serbest yerleşir. Boyutlar örnektir.

Plan aynı tarayıcı profili ve site adresinde saklanır. Güncellemeyi takip eden ilk düzenlemede eski planın yerel yedeği alınır. Saha ayarlarından yedeği indirebilirsiniz. Site verilerini temizlemeden veya cihaz değiştirmeden önce JSON dışa aktarın.

**Direkler** panelinden veya haritadan bir aydınlatma direği seçin. **Taşı** ile yeni konuma tıklayın, **Sil** veya **Del** ile kaldırın. Yeni direk için 8 ya da 10 m seçip **Direk ekle** ile sahaya tıklayın. Ctrl+Z değişikliği geri alır. Direkler planla kaydedilir. Eski planlarda varsayılan 21 direk kullanılır. Konteynerleri topluca silmek direkleri korur.

Three.js ile hazırlanmış, tarayıcıda çalışan bir yerleşim taslağı. İlk açılıştaki renkli konteynerler örnektir. **Kartepe Depo → Boş plan oluştur** ile temiz bir saha açılır. Veriler tarayıcıda tutulur. JSON dışa ve içe aktarma ile planı başka cihaza taşıyabilirsiniz.

## Kullanım

- Sol tuşla döndürün, sağ tuşla kaydırın, tekerlekle yakınlaşın. Harita simgesi üstten görünümü, küp 3B görünümü, dört köşe çevreyi gösterir.
- Tip, ölçü, yön, renk ve metre cinsinden ara boşluk belirleyin. **Sahaya yerleştir** ile uygun konumları görün. Tıkladığınızda eklenen tek konteyner seçili kalır. Kopyala ile aynı tipte başka bir parça ekleyebilir veya Seçimi kaldır ile yeni tip seçebilirsiniz.
- Konteyneri sürükleyin veya seçip **Konteyneri taşı** düğmesiyle hedefi tıklayın. Yeşil önizleme geçerli konumu, kırmızı önizleme engeli gösterir. Alt geçici serbest konumlandırma sağlar. Esc iptal eder. Üste ekle ile yeni kat oluşturabilirsiniz. Kat menüsünden alttaki veya ortadaki bir konteyneri de seçebilirsiniz. Del veya Sil yalnızca seçili parçayı kaldırır. Üstündekiler otomatik olarak aşağı iner.
- Shift ile konteynerlere tıklayın ya da Shift ile dikdörtgen çizin. Del veya **Seçilileri sil** ile seçilen konteynerleri silebilirsiniz. Ctrl+A tüm konteynerleri seçer. **Tümünü sil** onay ister ve saha ölçeğini korur. Araç çubuğundaki çoklu seçim düğmesi de aynı işi yapar. Grup taşıma için ilgili istiflerin bütün katlarını seçin ve **Grubu taşı** ile yeni yeri belirleyin.
- Ok tuşları zemindeki tek konteyneri veya açıkça seçtiğiniz grubu kaydırır. Tek konteyneri X ve Z koordinatlarıyla da taşıyabilirsiniz. İstifteki üst parçayı ayırmak için sürükleyin. Adım varsayılan olarak 1 mm. R tuşu 90° döndürür. Hassas kaydırma ve döndürme sırasında ara boşluk uygulamadan fiziksel çakışma denetlenir. Yeni yerleşimlerde ve taşıma modunda seçili boşluk uygulanır.
- Ctrl+Z geri alır, Ctrl+Y yineler. Araç trafiği temsili, durdurulabilir ve plan verilerinden bağımsızdır.

## Operasyon simülasyonu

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

Son etap fotoğrafındaki değerlerin toplamı 35.425,46 m² olup dış saha ölçümünden 4.093,14 m² düşüktür. Etaplar ayrı ayrı modellenmiştir ve küçük örtüşme veya boşluklar olabilir. Etap katmanı görsel referanstır. Konteynerin bütün köşeleri taralı alan içinde kalmalıdır. 4. etapta tarama dışı giriş ve bina çevresi korunur. Doluluk zemindeki konteyner tabanlarının brüt saha alanına oranıdır.

Köşe yönleri, aydınlatma direkleri, çevre binalar ve yollar yaklaşık konumludur. Kullanıcının sağladığı harita ölçümleri temel alınmış, konum [OpenStreetMap katkıcıları](https://www.openstreetmap.org/copyright) ve Esri World Imagery ile karşılaştırılmıştır. Görsel referans [CodeXr UI](https://codexrui.com/components/advanced-dashboard-v2). Araç ve bina geometrileri kodla üretilir.

Milimetre adımı sayısal düzenleme hassasiyetidir. Sahaya uygulamadan önce koordinatlı ölçü, engeller, yükler, manevra mesafeleri ve güvenli istif koşulları ayrıca doğrulanmalıdır.

## Geliştirme

Node.js 22.12+ ile `npm ci`, ardından `npm run dev`. Geometri testleri için `npm test`, yerel sunucu 5173 portunda çalışırken Chrome ile tarayıcı testi için `npm run test:browser`.

GitHub Pages, main dalındaki docs klasöründen yayın yapar. Değişikliklerden sonra `npm run build` çalıştırıp derleme çıktısını kaynakla birlikte kaydedin.
