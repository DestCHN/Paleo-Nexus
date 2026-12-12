# Öğretmene sunum — 5–6 dakika

## Açılış cümlesi

“Paleo Nexus’ta bir canlının genomunu bilmekten, sağlıklı gelişimine ve doğada devam edebilen bir popülasyona kadar uzanan problemi inceliyorum. Amacım bu aşamalardaki eksik bilgiyi ve kararların gerekçesini görünür kılmak.”

## Sunumdan önce

ZIP’i tamamen çıkart. SUNUM.html dosyasını aç. Yünlü mamut dosyasını seç. Sunum modunu etkinleştir. Sonraki adımlar için sağ ok; geri dönmek için sol ok; sunumdan çıkmak için Esc kullan. Sürgü seçiliyse oklar sürgüyü değiştirir; sayfanın boş bir yerine tıklayınca sunum kısayolları tekrar çalışır.

Aşağıdaki konuşma taslağını kendi dilinle anlat. Teknik sorularda `BILIMSEL_CERCEVE.md` ve `PROJECT_REPORT.md` yardımcı olur.

## 0:00–0:45 · Büyük soru

**Göster:** Açılış ekranındaki dört aşama.

**Söyle:** “Bir fosilin biçimini biliyor olabiliriz. DNA parçalarını okuyabiliriz. Ama bunlar tek başına hücrenin çalışacağını, embriyonun sağlıklı gelişeceğini ya da türün doğada devam edeceğini göstermez.”

**Mesaj:** Yazılımın konusu canlı üretimini basit bir başarı düğmesine indirgemeden, birbirinden farklı kanıt ihtiyaçlarını modellemektir.

## 0:45–1:45 · DNA kanıtı

**Göster:** DNA kanıtı ekranında asgari okumayı 2 yap; kirlenme filtresini açık tut. “Boşlukları akraba referansından tahmin et” seçeneğini açıp kapat.

**Söyle:** “Turuncu harfler başka bir referanstan geliyor. Dizi tamamlanmış görünüyor ama okuma desteği olan konum sayısı değişmiyor. Yazılım doğrudan kanıtı, çıkarımı ve bilinmeyeni ayrı tutuyor.”

**Beklenen gösterim:** Varsayılan temiz örnekte 24 konumun 19’u destekli. Tahmin kapalıyken 5 bilinmeyen; açıkken 5 tahmin. Bunlar gerçek genom verisi değildir.

**Ek gösterim:** Asgari okumayı 1 yapıp kirlenme filtresini kapat. Bazı konumlar desteklenmiş görünebilir; veri yanlış kaynaktan geldiğinde uzlaşma algoritması tek başına yeterli değildir. Sonra filtreyi tekrar aç.

## 1:45–2:30 · Hücre ve gelişim

**Göster:** Sinir ve kas hücresi düğmeleri.

**Söyle:** “Genom aynı olsa bile farklı hücrelerde farklı işlev grupları etkinleşir. Kayıp hayvanın DNA harflerini tahmin etmek, bu harflerin gelişim sırasında nasıl kullanılacağını çözmez.”

**Mesaj:** Buradaki çizimler ve etkinlik değerleri kavramsaldır; laboratuvar verisi veya gerçek gen düzenleme tasarımı değildir.

## 2:30–3:15 · Popülasyon

**Göster:** Etkin popülasyon büyüklüğünü önce 4, sonra 100 yap.

**Söyle:** “Bir bireyin doğması türün kurtulduğu anlamına gelmez. Bu ideal model, küçük genetik havuzlarda çeşitlilik kaybının daha hızlı olabileceğini gösteriyor. Etkin popülasyon büyüklüğü sayılan hayvan sayısıyla aynı kavram değildir.”

**Mesaj:** Grafik yok olma olasılığı değil, beklenen göreli heterozigotluk değişimidir. Formülün varsayımları ekranda açılır.

## 3:15–4:30 · Karar laboratuvarı

**Göster:** Yünlü mamut dosyasında “Senaryo değerlerine dön”, ardından “Bu durumu A olarak kaydet”. Gelişim uyumu girdisini 40’tan 80’e çıkar.

**Beklenen:** Sağlıklı gelişim endeksi 25’ten 41’e çıkar; en zayıf halka popülasyona geçer. Bu sayılar öğretim için seçilmiş katsayılardan gelir.

**Söyle:** “Bir problemi azaltınca başka bir problem sınırlayıcı hâle gelebilir. Ayrıca burada çıkan endeks bir hayvanın doğma ihtimali değildir. Formüller açık ve test edilebilir.”

**Karşı-örnek:** Dosyayı “Kuş olmayan dinozor” yap. Sürgüleri yükseltmek genom kanıtı oluşturmaz. Alternatif olarak mamutta “Klonlama”yı seç; korunmuş hücre olmadığı için hücre aşaması engellenir.

## 4:30–5:30 · Savunma ve kaynaklar

**Göster:** Kendi gerekçeni yaz ve “Araştırma raporunu indir” düğmesine bas.

**Söyle:** “Rapor yalnızca sonucu değil, seçtiğim girdileri, eksik kanıtı, değişkenlerin etkisini ve kaynakları içeriyor. Modelin bilimsel veriden hangi noktalarda ayrıldığını da açıkça belirtiyorum.”

## Muhtemel sorular

**Bu bir stok veya kayıt programından nasıl ayrılıyor?**
Kayıt tutmaya ek olarak parçalı veriden uzlaşma çıkarıyor, kanıtın kaynağını koruyor, varsayımların sonuç üzerindeki etkisini hesaplıyor ve açıklanabilir karşılaştırmalar oluşturuyor.

**Neden gerçek başarı yüzdesi yok?**
Model doğrulanmış deney verisine kalibre edilmedi. Gerçek başarı yüzdesi vermek yanlış bir kesinlik oluştururdu. Endeksler yalnızca düşünce deneyi içindeki karşılaştırmaya hizmet ediyor.

**Klonlama ile vekil canlı aynı mı?**
Hayır. Klonlama yaklaşımı kullanılabilir hücresel/nükleer materyal gerektirir. Vekil canlı yaklaşımı yaşayan bir akrabada bazı özellikleri yeniden oluşturmayı hedefler; kayıp türün tamamını geri getirdiği varsayılamaz.

**Program her zaman “ek kanıt” diyorsa ne işe yarıyor?**
Modelin amacı bir canlı üretildiğini ilan etmek değil, hangi aşamanın sınırladığını ve hangi varsayımın sonucu değiştirdiğini göstermek. Eksik kanıtı doğru biçimde saptamak araştırmanın anlamlı çıktısıdır.

**Neyi geliştirebilirsin?**
Doğrulanmış veri kümeleriyle okuma hizalama; kalibre edilmiş belirsizlik modelleri; literatürden alınmış, kaynağı kayıtlı tür bilgileri; ayrı araştırma dosyaları ve daha ayrıntılı ekolojik senaryolar. Mevcut sürüm bunları tamamlanmış gibi göstermez.
