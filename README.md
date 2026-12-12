# Paleo Nexus 16.3.0

Genetik biliminin temel adımlarını uygulayarak öğrendiğin bir **eğitim simülasyonu**: bir fosil numunesinden başlayıp tür tanıma, karşılaştırmalı araştırma, DNA/RNA analizi ve gelişim simülasyonuna kadar ilerlersin. Electron, JavaScript ve Node.js ile geliştirildi.

> Bu proje bir ders çalışmasıdır. Biyoreaktör ve genetik bölümleri eğitim amacıyla basitleştirilmiş simülasyonlardır; gerçek bilimsel ya da tıbbi sonuç vermez.

## Simülasyon akışı

1. **Sefer:** Haritadan bir saha seç, tarama ve kazı görevlerini yap. Sefer sırasında hava, ekip ve buluntu olayları çıkar; kararların masraf, süre ve risk getirir.
2. **Tanı:** Numuneyi tomografiyle tara ve türünü öğren.
3. **Referans:** Türün yaşayan akrabasını araştır.
4. **DNA / RNA:** Dizideki hatalı bazları düzelt, genomu birleştir.
5. **Biyoreaktör:** Üç ayarı seç ve gelişim simülasyonunu çalıştır.

Ana sayfadaki **Devam Et** düğmesi sıradaki işe götürür. İlk açılışta kısa bir öğretici tur çıkar; sağ üstteki "Öğretici" düğmesiyle tekrar açılır.

**Bilimsel Süreç** sayfası, bir canlının yeniden yaratılmasının 6 adımını gerçek bilimle, simülasyondaki karşılığıyla ve bilimsel sınırıyla karşılaştırır (kaynaklar sayfanın altında). Ek bölümler: **Bilgi Etkinlikleri** (öğrenilenleri pekiştiren kısa etkinlikler; bütçe katkısı sağlar), **Sağlık Genetiği** (4 hastalık, 12 soru), PaleoPedia, ZooPedia, Genom Arşivi, Deney Günlüğü.

## Çalıştırma

Gereksinim: güncel bir Node.js LTS sürümü.

```
npm install
npm start
```

Testler:

```
npm test
```

Windows kurulum dosyası için: `npm run build`

## Proje yapısı

| Yer | Görev |
| --- | --- |
| `main.js` | Simülasyon kuralları, kayıt dosyası, ödül ve saha olayı hesapları (ana süreç) |
| `preload.js` | Arayüz ile ana süreç arasındaki güvenli köprü |
| `game-engine.js` | Ortak simülasyon hesapları |
| `js/app.js` | Arayüz ve ekranlar |
| `js/minigames.js`, `js/tour.js`, `js/field-events.js` | Mini oyunlar, öğretici tur, saha olayları |
| `assets/creatures` | Tür profilleri ve görselleri |
| `tests/` | Otomatik testler |

Simülasyon kuralları arayüzde değil `main.js` içinde hesaplanır; böylece kullanıcı arayüzden sonuçları değiştiremez.

## Geliştirme süreci

Projenin tasarımını, simülasyon akışını ve test kararlarını ben yönettim. Kod yazımında yapay zekâ asistanından yardım aldım; çıkan sonuçları denedim, hataları bildirip düzelttirdim.

## Görsel ve ses notları

Tür görselleri ders amacıyla kullanılan yer tutucu sanattır; kaynaklar `assets/references/IMAGE_CREDITS.md` içinde. Ses dosyaları pakete dahil değildir.
