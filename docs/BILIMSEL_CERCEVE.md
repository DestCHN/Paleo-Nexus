# Bilimsel çerçeve ve model sınırları

## Üç ayrı bilgi sınıfı

1. **Yayımlanmış bilimsel kavramlar:** Antik DNA’nın bozulması, genom verisi ile yaşayan hücre arasındaki fark, gen düzenlenmesi, genetik sürüklenme ve koruma biyolojisi.
2. **Senaryo anlatımı:** Mamut, Tazmanya kaplanı ve dodo üzerinden farklı araştırma sorularının karşılaştırılması. Tür dosyaları kapsamlı literatür taraması veya güncel bir girişimin başarı raporu değildir.
3. **Sayısal eğitim modeli:** Hazırlık endeksleri, taban puanları, sürgü etkileri, 24 konumlu sentetik diziler ve hücresel etkinlik çubukları. Bunlar ölçülmüş tür verisi değildir.

## DNA modeli

Dokuz sentetik okuma konum bilgileriyle birlikte tanımlıdır. Hizalama sorununun önceden çözülmüş olduğu varsayılır; bu yazılım gerçek DNA hizalayıcısı değildir. Bir konum için seçilen asgari okuma derinliği sağlanır ve en yaygın baz en az %75 paya ulaşırsa konum destekli sayılır. Diğer durumlarda soru işareti kullanılır. Referansla doldurma açıksa soru işareti yerine referans harfi gösterilir, fakat kaynak etiketi daima “tahmin” kalır.

Kirlenme örneğinin etiketi eğitim için önceden verilmiştir. Filtreyi kapatmak, yanlış kaynaktan gelen verinin yeterli derinlikte destek gibi görünmesini sağlar. Gerçek analizlerde hasar örüntüleri, kontroller ve örnek kimliği gibi ek değerlendirmeler gerekir. Buradaki harfler herhangi bir canlıya ait gerçek bir gen değildir.

## Gelişim modeli

Aynı DNA’nın farklı hücre bağlamlarında farklı işlev gruplarını destekleyebileceği görselleştirilir. Hücre resimleri, gen grupları ve etkinlik değerleri kavramsaldır. Embriyo gelişimi, sağlıklı birey ve davranış ayrı eşikler olarak anlatılır. Yapay gelişim ortamı bütün türler için hazır bir çözüm gibi gösterilmez.

## Hazırlık endeksleri

Girdi değerleri 0–100 aralığındadır. Tür tabanları, modelin karşılaştırmalı anlatımı için tasarlanmış farklı başlangıç koşullarıdır.

| Senaryo | Genom tabanı | Hücre tabanı | Gelişim tabanı | Popülasyon tabanı |
|---|---:|---:|---:|---:|
| Mamut | 65 | 44 | 28 | 35 |
| Tazmanya kaplanı | 58 | 39 | 25 | 38 |
| Dodo | 48 | 36 | 22 | 30 |
| Dinozor karşı-örneği | 0 | 0 | 0 | 20 |
| Varsayımsal hücre bankası | 82 | 52 | 42 | 48 |

Bu tablo biyolojik uygulanabilirlik sıralaması değildir. Tür tabanlarının kaynağı bilimsel yayın değil, eğitim modelinin tasarımıdır.

- Genom = min(92, taban + 0,35 × (DNA kanıtı − 50)).
- Hücre = min(88, taban + 0,45 × (gen düzenlenmesi − 50)).
- Gelişim = min(80, taban + 0,40 × (gelişim uyumu − 50) + 0,15 × (refah − 50)).
- Popülasyon = min(90, taban + 0,30 × (habitat − 50) + 0,35 × (çeşitlilik − 50)).

Sonuçlar 0 altına düşmez, tam sayıya yuvarlanır. Eşit en düşük puanda ilk aşama gösterilir. Dinozor karşı-örneğinin ilk üç endeksi sıfırdır. Klonlama seçilip kullanılabilir hücre varsayımı yoksa hücre endeksi sıfırlanır. Refah 40’ın veya habitat 35’in altındaysa durdurucu koşul gösterilir. Eşikler deneysel standart veya etik kurul onayı yerine geçmez. Hiçbir puan “canlı üretildi” sonucu vermez.

Duyarlılık analizi her girdiyi ayrı ayrı en fazla 20 puan artırır; üst sınır 100’dür. En düşük endeksteki değişimi raporlar. Bir girdinin mevcut sınırdaki etkisinin sıfır olması, bilimsel değerinin olmadığı anlamına gelmez.

DNA deneyi, etkinlik görseli, popülasyon grafiği ve hazırlık endeksi modeli ayrı düşünce deneyleridir. DNA ekranındaki 24 konum otomatik olarak türün bütün genomuna veya karar laboratuvarındaki kanıt sürgüsüne dönüştürülmez.

## Popülasyon modeli

Beklenen göreli heterozigotluk:

`Ht / H0 = (1 − 1/(2Ne))^t`

Sabit etkin popülasyon büyüklüğü, rastgele çiftleşme, ideal diploid popülasyon; mutasyon, göç ve seçilim yoktur. Gerçek demografi ve çevresel değişim modele dahil değildir. Ne ile sayılan birey sayısı aynı olmak zorunda değildir. Bir eğri seçilen Ne için, kesikli eğri Ne=100 karşılaştırması için çizilir. Bu formül türe özel hayatta kalma olasılığı üretmez.

## Kaynaklar

- IUCN SSC (2016), *Guiding principles on creating proxies of extinct species for conservation benefit*. Vekil canlı ve koruma amaçlarının değerlendirilmesi: https://portals.iucn.org/library/sites/library/files/documents/Rep-2016-009.pdf
- Kjær ve arkadaşları (2022), *A 2-million-year-old ecosystem in Greenland uncovered by environmental DNA*, Nature 612, 283–291. Eski çevresel DNA’dan ekolojik bilgi çıkarılması: https://doi.org/10.1038/s41586-022-05453-y
- Shapiro (2017), *Pathways to de-extinction: how close can we get to resurrection of an extinct species?*, Functional Ecology. Yaklaşımlar ve sınırları: https://doi.org/10.1111/1365-2435.12705
- Wright (1931), *Evolution in Mendelian Populations*, Genetics 16(2), 97–159. Genetik sürüklenme ve etkin popülasyonun kuramsal çerçevesi: https://doi.org/10.1093/genetics/16.2.97

İki milyon yıllık DNA çalışması çevresel parçalardan geçmiş ekosistem hakkında bilgi sağlar. Tam bir işlevsel hücre veya yeniden üretilebilen bir hayvan bulunduğunu göstermez. Dinozor karşı-örneği bu yayını evrensel bir DNA yaş sınırı olarak kullanmaz; yeterli genom verisinin yokluğunu açıklamak için seçilmiştir.
