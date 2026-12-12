# Paleo Nexus Audio Library

MP3, OGG ve WAV dosyalarını aşağıdaki klasörlere koy. Uygulama her açıldığında bu klasörleri tarar. Dosya adları sıralama için kullanılır (`01.mp3`, `02.mp3`, `03.mp3`). Aynı klasörde birden fazla dosya varsa çalma listesi oluşur.

## Arayüz efektleri

- `ui/click.mp3` — buton/tıklama
- `ui/success.mp3` — olumlu işlem
- `ui/error.mp3` — hata
- `ui/notification.mp3` — bildirim

Bu dosyalar yoksa uygulama click/success/error/notification efektlerini Web Audio ile kısa özgün tonlar olarak üretir. Gerçek MP3 geldiğinde dosya öncelikli kullanılır.

## Arka plan müziği

Genel müzik için dosyaları doğrudan `background/` içine (`01.mp3`, `02.mp3` veya `background.mp3`) koyabilirsin. İstersen bölüm bazlı klasörler de kullan: `background/main_theme/`, `background/expedition/`, `background/archive/`, `background/comparative/`, `background/laboratory/`, `background/molecular/`, `background/genomeLibrary/`, `background/genetics/`, `background/incubation/`, `background/database/`, `background/zoopedia/`, `background/logs/`.

Örnek: `background/laboratory/01.mp3`, `background/laboratory/02.mp3`. Bölüme özel liste yoksa `main_theme` listesinden çalar. Parça bitince listedeki başka parça otomatik başlar.

## Tür sesleri

Her tür için `creatures/<species-id>/` klasörü bulunur. Örnek: `creatures/tyrannosaurus-rex/01.mp3`. Dosya adı, tür kimliğiyle eşleşen klasörde olduğu sürece otomatik keşfedilir. Aynı tür klasörüne birden fazla varyasyon ekleyebilirsin. Tür profili açıldığında otomatik çalma ayarı açıksa rastgele bir kayıt oynatılır; profil başlığındaki ses düğmesi manuel tekrar çalar.

## Bilimsel doğruluk ve lisans

Nesli tükenmiş dinozorların gerçek ses kayıtları elimizde yoktur. Kükreme/çağrı dosyaları temsili ses tasarımıdır; gerçek fosil kanıtı gibi etiketlenmemelidir. Yalnızca kullanım hakkına sahip olduğun veya uygun lisanslı sesleri ekle.
