/* Paleo Nexus 10 — Açıklanabilir eğitim modeli. Gerçek biyolojik tahmin yapmaz. */
(function (root, factory) {
  const model = factory();
  if (typeof module === 'object' && module.exports) module.exports = model;
  else root.PaleoResearchEngine = model;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const sources = [
    {id:'drift',title:'Wright · Evolution in Mendelian Populations',year:1931,url:'https://doi.org/10.1093/genetics/16.2.97',scope:'Etkin popülasyon, genetik sürüklenme ve çeşitlilik kaybının klasik kuramsal temeli.'},
    {id:'iucn',title:'IUCN SSC · Nesli tükenmiş türlerin vekillerini oluşturma ilkeleri',year:2016,url:'https://portals.iucn.org/library/sites/library/files/documents/Rep-2016-009.pdf',scope:'Vekil canlı, koruma amacı, refah ve ekolojik değerlendirme.'},
    {id:'dna',title:'Kjær ve arkadaşları · Grönland’da iki milyon yıllık çevresel DNA',year:2022,url:'https://www.nature.com/articles/s41586-022-05453-y',scope:'Eski DNA parçaları geçmiş ekosistemleri anlatabilir; bu, canlı bir hücre bulunduğu anlamına gelmez.'},
    {id:'pathways',title:'Shapiro · Pathways to de-extinction',year:2017,url:'https://doi.org/10.1111/1365-2435.12705',scope:'Klonlama, seçilim ve genom düzenleme yolları arasındaki kavramsal farklar.'}
  ];
  // All numeric values below are explicitly authored teaching scenarios, not species measurements.
  const species = {
    mammoth:{name:'Yünlü mamut',latin:'Mammuthus primigenius',tag:'ANTİK DNA',relative:'Asya fili',icon:'◈',question:'Mamut DNA’sı bulmak, mamut doğurmak mıdır?',fact:'Eski DNA parçaları genom hakkında bilgi sağlar. Okunmuş bir dizi, yaşayan hücre veya gelişmeye hazır embriyo değildir.',limit:'Eksik düzenleyici bilgi, hücresel bağlam, gebelik ve sosyal davranış aynı anda çözülmelidir.',bases:[65,44,28,35],defaults:[70,60,40,55,60,40],cell:false,source:['dna','pathways','iucn']},
    thylacine:{name:'Tazmanya kaplanı',latin:'Thylacinus cynocephalus',tag:'MÜZE ÖRNEĞİ',relative:'Yaşayan keseli memeliler',icon:'◇',question:'Bir türün görünüşünü geri getirmek, türü geri getirmek midir?',fact:'Korunmuş materyal ile yaşayan akrabaların verisi farklı kanıt türleridir. Birinden çıkarılan sonuç diğerinin doğrudan gözlemi sayılamaz.',limit:'Keseli gelişimi ve yaşayan akrabayla uyum, DNA dizisinden ayrı araştırma sorularıdır.',bases:[58,39,25,38],defaults:[65,65,40,55,55,45],cell:false,source:['pathways','iucn']},
    dodo:{name:'Dodo',latin:'Raphus cucullatus',tag:'KUŞ GELİŞİMİ',relative:'Yaşayan güvercin akrabaları',icon:'◉',question:'Memelideki bir yaklaşım neden kuşa aynen uygulanamaz?',fact:'Gelişimin gerçekleştiği biyolojik ortam tür grupları arasında değişir. Yakın akraba seçmek bütün gelişim sorunlarını çözmez.',limit:'Üreme biyolojisi, davranış ve ada ekosistemindeki tehditler ayrı ayrı değerlendirilmelidir.',bases:[48,36,22,30],defaults:[60,55,35,55,55,40],cell:false,source:['pathways','iucn']},
    dinosaur:{name:'Kuş olmayan dinozor',latin:'Mezozoik karşı-örnek',tag:'KANIT SINIRI',relative:'Kuşlar: yaşayan dinozor soyları',icon:'△',question:'Bir fosilin biçimi, kayıp genomun yerini tutar mı?',fact:'Bu senaryoda doğrulanmış, yeniden kurmaya yeterli bir DNA veri kümesi yoktur. Kuş DNA’sı, kayıp dinozor genomunun doğrudan kopyası değildir.',limit:'Anatomi için rekonstrüksiyon yapılabilir; genom ve canlı üretimi için veri yoktur. Ayarları yükseltmek bu yokluğu ortadan kaldırmaz.',bases:[0,0,0,20],defaults:[80,80,80,80,80,80],cell:false,source:['dna','pathways']},
    biobank:{name:'Hücre bankası karşı-örneği',latin:'Varsayımsal korunmuş memeli',tag:'KARŞILAŞTIRMA',relative:'Uyumlu yaşayan akraba varsayımı',icon:'◎',question:'Canlı hücre korunmuş olsaydı hangi engel azalırdı?',fact:'Bu gerçek bir tür dosyası değildir. Kullanılabilir hücrenin varlığını varsayarak klonlama ile antik DNA’dan çıkarım arasındaki farkı inceler.',limit:'Hücrenin korunması; gelişim, sağlık, refah veya popülasyon başarısını garanti etmez.',bases:[82,52,42,48],defaults:[65,65,60,60,60,50],cell:true,source:['pathways','iucn']}
  };
  const controls = [
    {key:'coverage',label:'Bağımsız DNA kanıtı',short:'DNA kanıtı',help:'Aynı çıkarımı farklı örneklerle sınamak. Eksik bölgeyi akrabayla doldurmak doğrudan kanıt sayılmaz.'},
    {key:'regulation',label:'Gen düzenlenmesi bilgisi',short:'Gen düzenlenmesi',help:'Genin nerede, ne zaman ve ne kadar çalıştığına ilişkin bilgi.'},
    {key:'compatibility',label:'Gelişim uyumuna ilişkin kanıt',short:'Gelişim uyumu',help:'Hücre, gelişim ortamı ve taşıyıcı arasındaki uyuma dair bilgi.'},
    {key:'welfare',label:'Refah ve izleme planı',short:'Refah',help:'Sağlık izlemi, bağımsız değerlendirme ve durdurma ölçütlerinin kapsamı.'},
    {key:'habitat',label:'Yaşam alanı hazırlığı',short:'Yaşam alanı',help:'Besin, barınma ve yok oluşa neden olan tehditlerin azaltılması.'},
    {key:'diversity',label:'Kurucu çeşitliliği',short:'Çeşitlilik',help:'Popülasyonu tek bir genetik kopyaya dayandırmama. Bu sürgü birey sayısı değildir.'}
  ];
  const stages = [
    {name:'Genomu bilmek',verb:'OKU',why:'Parçalanmış DNA, kirlenme ve referans yanlılığı doğru diziyi belirsiz bırakabilir.',needed:'Bağımsız örnekler ve belirsiz bölgelerin açık raporlanması.'},
    {name:'Hücrede çalıştırmak',verb:'DÜZENLE',why:'Aynı DNA, farklı hücrelerde farklı genlerin etkinleşmesiyle farklı sonuçlar üretir.',needed:'Gen düzenlenmesi, epigenetik durum ve hücresel uyum bilgisi.'},
    {name:'Sağlıklı gelişim',verb:'GELİŞTİR',why:'Embriyo başlangıcı, sağlıklı doğum ve uzun süreli sağlık ayrı eşiklerdir.',needed:'Gelişim uyumuna dair kanıt, refah izlemi ve durdurma ölçütleri.'},
    {name:'Popülasyonu sürdürmek',verb:'YAŞAT',why:'Bir birey; genetik çeşitlilik, öğrenilmiş davranış ve işleyen bir ekosistem sağlamaz.',needed:'Çeşitli kurucular, uygun habitat, tehdit kontrolü ve uzun süreli izleme.'}
  ];
  const clamp = value => Math.max(0, Math.min(100, Number.isFinite(Number(value)) ? Number(value) : 0));
  function normalize(input={}) {
    const id=Object.hasOwn(species,input.species)?input.species:'mammoth';
    const scenario=species[id];
    return {species:id, strategy:['proxy','clone','conserve'].includes(input.strategy)?input.strategy:'proxy',
      values:Object.fromEntries(controls.map((c,i)=>[c.key,clamp(input.values?.[c.key]??scenario.defaults[i])]))};
  }
  function evaluate(input) {
    const s=normalize(input), p=species[s.species], v=s.values;
    // Independent readiness indices. Never multiply them into a birth probability.
    let scores=[Math.min(92,p.bases[0]+(v.coverage-50)*.35),
      Math.min(88,p.bases[1]+(v.regulation-50)*.45),
      Math.min(80,p.bases[2]+(v.compatibility-50)*.4+(v.welfare-50)*.15),
      Math.min(90,p.bases[3]+(v.habitat-50)*.3+(v.diversity-50)*.35)];
    const blockers=[];
    if(s.species==='dinosaur') {scores[0]=scores[1]=scores[2]=0;blockers.push('Yeniden kurmaya yeterli doğrulanmış genom kanıtı yok.');}
    if(s.strategy==='clone'&&!p.cell) {scores[1]=0;blockers.push('Bu senaryoda klonlamaya elverişli korunmuş hücre varsayımı yok.');}
    if(v.welfare<40) blockers.push('Refah ve durdurma planı eğitim eşiğinin altında.');
    if(v.habitat<35) blockers.push('Yaşam alanı hazırlığı eğitim eşiğinin altında.');
    scores=scores.map(x=>Math.round(clamp(x)));
    const bottleneck=scores.indexOf(Math.min(...scores));
    const decision=s.strategy==='conserve'?'Koruma alternatifini değerlendir':blockers.length?'İlerleme gerekçesi yetersiz':'Ek kanıt gerekli';
    return {...s,scores,bottleneck,blockers,decision,minimum:Math.min(...scores),
      summary:s.strategy==='conserve'?'Yaşayan türlerin ve habitatın korunması için karşılaştırmalı bir plan önerildi. Bu model o planın başarısını hesaplamaz.':`${stages[bottleneck].name} aşaması en zayıf halka. Bu sonuç bir doğum olasılığı veya üretim izni değildir.`};
  }
  function sensitivity(input) {
    const base=evaluate(input);
    return controls.map(c=>{
      const candidate=normalize(input);candidate.values[c.key]=clamp(candidate.values[c.key]+20);
      const result=evaluate(candidate);
      return {key:c.key,label:c.short,actualChange:candidate.values[c.key]-base.values[c.key],delta:result.minimum-base.minimum,scores:result.scores};
    }).sort((a,b)=>b.delta-a.delta);
  }
  // Synthetic, fixed reads: not a genome, gene or wet-lab sequence.
  const reference='ACGTACGTACGTACGTACGTACGT';
  const reads=[
    {start:0,seq:'ACGTAC',type:'ancient'}, {start:0,seq:'ACGTAC',type:'ancient'},
    {start:4,seq:'ACGTACGT',type:'ancient'}, {start:4,seq:'ATGTACGT',type:'ancient'},
    {start:10,seq:'GTAC',type:'ancient'}, {start:10,seq:'GTTC',type:'ancient'},
    {start:18,seq:'GTACGT',type:'ancient'}, {start:18,seq:'GTACGT',type:'ancient'},
    {start:12,seq:'GGGGGG',type:'contaminant'}
  ];
  function assemble({filter=true,fill=false,minDepth=2}={}) {
    const threshold=[1,2,3].includes(Number(minDepth))?Number(minDepth):2;
    return [...reference].map((ref,i)=>{
      const bases=reads.filter(r=>!filter||r.type!=='contaminant').filter(r=>i>=r.start&&i<r.start+r.seq.length).map(r=>r.seq[i-r.start]);
      const counts={};bases.forEach(b=>counts[b]=(counts[b]||0)+1);
      const ranked=Object.entries(counts).sort((a,b)=>b[1]-a[1]);
      const clear=ranked.length&&bases.length>=threshold&&ranked[0][1]/bases.length>=.75;
      if(clear) return {base:ranked[0][0],kind:'observed',depth:bases.length,conflict:ranked.length>1};
      return {base:fill?ref:'?',kind:fill?'inferred':'unknown',depth:bases.length,conflict:ranked.length>1};
    });
  }
  function diversity(ne,generations=20) {
    ne=Math.max(2,Math.min(500,Math.round(Number(ne)||2)));
    return Array.from({length:generations+1},(_,g)=>({generation:g,retained:100*Math.pow(1-1/(2*ne),g)}));
  }
  function report(input,note='') {
    const r=evaluate(input), p=species[r.species];
    return ['# Paleo Nexus 10 — Araştırma savunması','',`Senaryo: ${p.name}`,`Yaklaşım: ${ {proxy:'Vekil canlı hipotezi',clone:'Klonlama hipotezi',conserve:'Yaşayan türleri koruma'}[r.strategy] }`,'',
    '## Araştırma sorusu',p.question,'','## Bilimsel sınır',p.fact,p.limit,'',
    '## Model girdileri (0–100, eğitim amaçlı varsayımlar)',...controls.map(c=>`- ${c.label}: ${r.values[c.key]}`),'',
    '## Sonuç',r.decision,r.summary,...r.scores.map((n,i)=>`- ${stages[i].name}: ${n}/100 hazırlık endeksi`),...r.blockers.map(b=>`- Engelleyici koşul: ${b}`),'',
    'Bu sayılar deneysel ölçüm, başarı yüzdesi veya güven aralığı değildir. Katsayılar öğretim için seçilmiştir. Bilimsel başarı iddiası üretmez.','',
    '## Tek değişkenli duyarlılık (+20; üst sınır 100)',...sensitivity(input).map(x=>`- ${x.label}: +${x.actualChange} girdi → en düşük endekste ${x.delta>=0?'+':''}${x.delta} puan`),'',
    '## Araştırmacının gerekçesi',String(note).slice(0,5000)||'Henüz gerekçe yazılmadı.','',
    '## Kaynaklar',...sources.map(x=>`- ${x.title} (${x.year}): ${x.url}`),'',
    '## Açık model', 'Dört aşama ayrı hesaplanır; karar en düşük endeks ve engelleyici koşullarla açıklanır. Eşikler ve katsayılar doğrulanmış biyolojik parametreler değildir.',
    'Genom = min(92, tür tabanı + 0.35 × (DNA kanıtı − 50)).',
    'Hücre = min(88, tür tabanı + 0.45 × (düzenlenme − 50)).',
    'Gelişim = min(80, tür tabanı + 0.40 × (uyum − 50) + 0.15 × (refah − 50)).',
    'Popülasyon = min(90, tür tabanı + 0.30 × (habitat − 50) + 0.35 × (çeşitlilik − 50)).',
    'Alt sınır 0; en yakın tam sayıya yuvarlama. Dinozor genom/hücre/gelişim endeksleri 0. Hücresiz klonlama: hücre endeksi 0. Refah <40 veya habitat <35: engelleyici koşul.'
    ].join('\n');
  }
  return {sources,species,controls,stages,normalize,evaluate,sensitivity,assemble,reads,reference,diversity,report};
});
