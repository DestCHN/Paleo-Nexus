# Doğrulama notları

## Otomatik model ve mevcut uygulama testleri

`npm test` — **33 test başarılı, 0 başarısız.**

- Eski katalog, oyun motoru, IPC araştırma akışı, mini oyun ve arayüz bağlantısı kontrolleri.
- Beş yeni senaryoda 0/50/100 uç girdiler ve üç yaklaşım için sınırlı, deterministik endeksler.
- Dinozor karşı-örneğinde sürgülerle kanıt yokluğunun aşılamaması.
- Korunmuş hücre varsayımı olmayan klonlama yaklaşımının engellenmesi.
- En yüksek endekslerde bile gerçek canlı üretildiği iddiası oluşmaması.
- Referansla tahminin doğrudan okuma desteğini artırmaması.
- Uyuşmazlık, kirlenme ve asgari derinlik davranışları.
- Duyarlılık analizinin girdiyi değiştirmemesi ve üst sınıra uyması.
- Düşük refah ve habitat koşullarının görünür olması.
- Popülasyon formülünün elde hesaplanabilen ilk nesil sonucu ve monotonluğu.
- Desteklenmeyen girdilerin normalizasyonu; raporda girdiler, sınırlar ve kaynakların bulunması.

## Gerçek tarayıcı akış kontrolleri

Başsız Chromium ile yerel dosyalar açıldı; JavaScript çalışma hatası görülmedi.

- SUNUM.html doğrudan açılışı ve altı ekranın gezinmesi.
- Referans tahmini seçildiğinde okuma destekli konum sayısının korunması.
- Hücre işlevi seçimi ve popülasyon sürgüsü.
- A senaryosunu kaydetme, tek değişkeni değiştirme ve B karşılaştırması.
- Dinozor ve klonlama engellerinin arayüzde görünmesi.
- Markdown raporunun indirilmesi ve içerik oluşturulması.
- Kullanıcı notunun yeniden yükleme sonrası korunması.
- Sunumda sol okla gezinme ve Esc ile çıkış.
- 390 piksel telefon genişliğinde açılış ekranının yatay taşmaması.
- preview.html içinde yeni stüdyonun açılması, eski modüle geçiş ve geri dönüş.
- Açılış, DNA, karar, telefon ve yazdırma görünümlerinin ekran görüntüsü incelemesi.

## Test edilmemiş veya kapsam dışı

Gerçek Windows Electron penceresi ve NSIS kurulum dosyası bu ortamda çalıştırılmadı/üretilmedi. Masaüstü entegrasyonu tarayıcıdaki mevcut preview API’siyle; eski ana süreç ise IPC test düzeneğiyle kontrol edildi. Tarayıcı kontrolleri bilimsel modelin deneysel doğrulaması değildir. Genel işletim sistemi ve tarayıcı uyumluluğu garantisi verilmez.

Bu kaynak paketinde yeni testler `tests/research-engine.test.js` içindedir. Ekran görüntülerinden ikisi `docs/screenshots/` klasöründedir.
