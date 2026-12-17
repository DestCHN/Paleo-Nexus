# Paleo Nexus (v16.3.0)

Fosil kazısından genetik analize ve gelişim simülasyonuna kadar uzanan süreçleri etkileşimli olarak işleyen, Electron ve Node.js tabanlı bir eğitim simülasyonu.

> **Not:** Bu çalışma bir dönem projesidir. Genetik analiz ve biyoreaktör aşamaları eğitim amacıyla basitleştirilmiştir; gerçek bilimsel veya tıbbi veri niteliği taşımaz.

## Oynanış ve Simülasyon Akışı

Uygulama beş temel aşamadan oluşur:

1. **Saha Seferi:** Haritadan seçilen bölgede tarama ve kazı yapılır. Sefer sırasında hava durumu, ekip ve buluntu kaynaklı rastgele olaylar çıkar; verilen kararlar bütçe, süre ve risk dengesini etkiler.
2. **Tanı:** Çıkarılan fosil numunesi tomografi ile taranarak türü belirlenir.
3. **Referans Araştırması:** Belirlenen türün günümüzde yaşayan akrabaları incelenir.
4. **DNA / RNA Analizi:** Genetik dizideki hatalı bazlar tespit edilip düzeltilir ve genom birleştirilir.
5. **Biyoreaktör:** Gerekli parametreler ayarlanarak gelişim simülasyonu başlatılır.

Ana ekrandaki **Devam Et** butonu kullanıcıyı doğrudan sıradaki aşamaya yönlendirir. İlk açılışta kısa bir tanıtım turu çalışır; ihtiyaç halinde sağ üstteki **Öğretici** butonundan tekrar açılabilir.

## Ek Modüller

* **Bilimsel Süreç:** Yeniden yaratım sürecinin 6 adımını gerçek bilim, simülasyon karşılığı ve bilimsel sınırlar açısından karşılaştırır.
* **Bilgi Etkinlikleri:** Konuları pekiştiren ve oyun içi bütçe sağlayan kısa etkinlikler.
* **Sağlık Genetiği:** 4 farklı hastalık ve 12 sorudan oluşan test bölümü.
* **Arşiv ve Kayıtlar:** PaleoPedia, ZooPedia, Genom Arşivi ve Deney Günlüğü.

## Kurulum ve Çalıştırma

Sistemde güncel bir **Node.js (LTS)** sürümünün kurulu olması gerekir.

```bash
npm install
npm start
```

Testleri çalıştırmak için:

```bash
npm test
```

Windows kurulum paketi (`.exe`) oluşturmak için:

```bash
npm run build
```

## Proje Yapısı

| Dosya / Klasör | Açıklama |
| :--- | :--- |
| `main.js` | Ana süreç; simülasyon kuralları, kayıt yönetimi, ödül ve saha olayı hesaplamaları |
| `preload.js` | Arayüz ile ana süreç arasındaki güvenli iletişim köprüsü |
| `game-engine.js` | Ortak simülasyon hesaplama motoru |
| `js/app.js` | Arayüz yönetimi ve ekran geçişleri |
| `js/minigames.js` | Mini oyun mekanikleri |
| `js/tour.js` | İlk açılış öğretici turu |
| `js/field-events.js` | Saha seferlerinde çıkan rastgele olaylar |
| `assets/creatures/` | Tür profilleri ve görselleri |
| `tests/` | Otomatik test dosyaları |

*Tüm simülasyon hesaplamaları arayüz yerine `main.js` (ana süreç) tarafında yürütülür.*

## Görsel ve Ses Kaynakları

Projede eğitim amaçlı geçici tür görselleri kullanılmıştır. Görsel kaynaklarının listesi `assets/references/IMAGE_CREDITS.md` dosyasında yer alır. Ses dosyaları depo boyutunu korumak amacıyla pakete dahil edilmemiştir.

## Ekip

* [@DestCHN](https://github.com/DestCHN) (Proje Sahibi)
* [@ahmet66ad982](https://github.com/ahmet66ad982)
* [@eyllulce](https://github.com/eyllulce)
* [@sudenurbygl](https://github.com/sudenurbygl)
