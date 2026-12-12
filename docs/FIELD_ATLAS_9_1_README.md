# Paleo Nexus 9.1 — Field Atlas

Electron.js ve Node.js üzerinde çalışan, yerel JSON kayıtları kullanan araştırma tabanlı paleobiyoloji ve sentetik gelişim simülasyonu. Arayüz; Facts Dinosaurs benzeri bilimsel tür dosyaları, Prehistoric Kingdom benzeri görsel örnek alanı ve araştırma modüllerine göre ayrılmış bir renk sistemi kullanır.

## Başlatma

1. Node.js LTS kurulu olsun.
2. Proje klasörünü Visual Studio'da aç.
3. Terminalin `package.json` dosyasının bulunduğu proje kökünde olduğundan emin ol.
4. İlk kurulumda `npm ci`, sonraki açılışlarda `npm start` çalıştır.
5. Otomatik kontroller için `npm test` kullan. Windows NSIS kurulum paketi üretmek için `npm run build` kullanılabilir; bu işlem Electron/electron-builder bileşenlerini indirebilen bir internet bağlantısı ve Windows ortamı gerektirebilir.

## Hızlı başlangıç (kısa özet)

Oyun 5 adımdır: **1) Sefer → 2) Numuneyi tara → 3) Yaşayan akrabayı araştır → 4) DNA'yı düzelt ve genomu birleştir → 5) Biyoreaktör.**
Hangi adımda olduğunu her sayfanın üstündeki **“Sıradaki adım”** çubuğu söyler. Zor kelimeler için sol menüdeki **Başlangıç Rehberi** sayfasına bak. Bütçen biterse **Mini Oyunlar** bölümünden kazanabilirsin.

## Mini oyunlar

Beş oyun vardır: Fosil Hafızası, Baz Eşleştirme, Fosil Kazısı, Tür Bilgi Yarışması, Reaktör Dengesi. En az 40 puan alınca bütçe ödülü verilir; aynı oyun art arda oynanırsa ödül azalır ve bir saat içinde yenilenir. Ödül hesabı `main.js` içindeki `minigame:complete` işleyicisinde yapılır, oyun mantığı `js/minigames.js` dosyasındadır. Yeni oyun eklemek için `MINIGAMES` (main.js) ve `GAMES` + `runners` (js/minigames.js) listelerine aynı kimlikle ekleme yapman yeterlidir.

## Araştırma akışı

1. Keşif sahasını seç. Jeolojik katman, fosil yüzeyi ve korunma koşullarını fareyle tarayıp her aşama için en az 8 farklı ızgara hücresi kaydet.
2. Numuneyi arşive al. Tür kimliği, tomografi tamamlanana kadar gizli kalır. Tarama ve saha notları numuneyle birlikte saklanır.
3. Karşılaştırmalı Biyoloji ve ZooPedia içinde yaşayan referansları araştır. Anatomik, ekolojik ve genom-kaynak kanıtlarını ayrı ayrı aç, güven düzeyini seç ve notlarını arşivle. Bir karta tıklamak araştırmayı bitirmez.
4. DNA laboratuvarında A/C/G/T baz bloklarını tutup örnek okumasının hedef hücresine sürükle. Referans ipliği ve örnek okuması ayrı şeritlerdir; değişiklikler kaydedilir, son hareket geri alınabilir.
5. Tazmanya kaplanı senaryosunda yayımlanmış bir mitokondriyal referans FASTA dosyası olarak içe aktarılabilir. Yayımlanmış referans ile oyun için oluşturulan örnek okuması ayrı tutulur.
6. DNA doğrulandıktan sonra sentetik RNA modelini incele. Araştırılmamış referanslar `???` olarak görünür; oyuncu hipotez değerlerini ayarlayabilir.
7. Genom montajı ve karşılaştırma girdileri hazır olduğunda biyoreaktöre geç. Ayarlar anlaşılır kararlar olarak açıklanır; döngü sonucu, etki eden parametreleri, hata nedenlerini ve sonraki araştırma önerilerini gösterir.

## Görsel tasarım

- Tür atlasında solda sınıflandırma ve biyometri, ortada büyük örnek alanı, sağda şematik bölge ve jeolojik zaman bulunur. Rekonstrüksiyon görselleri kullanıcı tarafından eklenebilir.
- Keşif amber, genetik mavi/turkuaz, karşılaştırmalı araştırma lavanta-mavi, biyoreaktör mor vurgular kullanır. Zeminler grafit/arduvaz aralığında kalır; metin kontrastı yüksek tutulur.
- DNA çalışma yüzeyinde konum cetveli, referans şeridi, örnek şeridi, cihaz sinyali ve nükleotit tepsisi birbirinden ayrıdır.

## Veri ve bilimsel kapsam

Oyuncu ilerlemesi Electron'un kullanıcı veri dizinindeki `player_data.json` dosyasında saklanır. Saha taramaları, bulgu notları, DNA düzenlemeleri, montajlar ve final raporları kaynak kayıtlarıyla ilişkilendirilir. GCI, sentetik diziler, RNA model değerleri ve gelişim çıktıları projeye ait kurgusal oyun değişkenleridir; gerçek bir fosilden DNA çıkarma veya nesli tükenmiş bir hayvan üretme protokolü değildir.

Katalogda 10 tür bulunur: altı Senozoyik memeli ve dört Mezozoik dinozor. Tür görselleri isteğe bağlıdır; kendi kullanım hakkına sahip görselleri `assets/creatures/<id>/portrait.png` yoluna ekleyebilirsin. Protoceratops aktif katalogda bulunmaz; Pachyrhinosaurus onun yerini alır.

## Sürüm 9.1 odağı

- Bilimsel tür atlasının üç bölgeli dosya görünümü ve açılabilir tür profilleri
- Daha okunaklı DNA hizalama masası ve sürükle-bırak baz tepsisi
- İşlem durumunu, kaynağı ve bilinmeyenleri açıkça gösteren laboratuvar arayüzü
- Birbirinden ayrışan araştırma modülü renk vurguları
- Açıklanabilir biyoreaktör ayarları, maliyet ve sonuç özeti
