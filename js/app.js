"use strict";

const api = window.paleoNexus;
const audioEngine = window.PaleoNexusAudioEngine ? new window.PaleoNexusAudioEngine() : null;
if (audioEngine) void audioEngine.init(() => api.getAudioLibrary());
const viewRoot = document.getElementById("view-root");
const overlayRoot = document.getElementById("overlay-root");
const toastRegion = document.getElementById("toast-region");
const pageCaption = document.getElementById("page-caption");
const navItems = [...document.querySelectorAll("[data-view]")];

const state = {
    catalog: [],
    sites: [],
    player: null,
    view: "home",
    activeMinigame: null,
    selectedSpecimenId: null,
    molecularSpecimenId: null,
    molecularPending: false,
    selectedDnaId: null,
    selectedAssemblyId: null,
    scanTimer: null,
    expeditionTimer: null,
    extractionTimer: null,
    toastTimers: new Set(),
    actionPending: false,
    overlayEpoch: 0,
    incubationTimer: null,
    incubationCompleting: false,
    incubationRetryAt: 0,
    incubationLastErrorAt: 0,
    expeditionGuide: null,
    fieldObservationPending: false,
    selectedBaseIndex: null,
    sequenceWindowStart: 0,
    relativeStudy: null,
    fieldScanActive: false,
    fieldScan: null,
    fieldSiteIndex: 0,
    expeditionMapZoom: 1,
    expeditionMapFilter: "all",
    expeditionFiltersOpen: false,
    profileAvatarDraft: "cyan",
    profileImageDraft: null,
    baseDrag: null,
    dnaUndo: null,
    ignoreNextBaseClick: false,
    visitedPaleoPedia: false,
    visitedZooPedia: false,
    visitedGenetics: false,
    incubationDraft: null,
    geneticsStage: "alignment",
    geneticsSampleId: null,
    healthGeneticsCondition: "cystic-fibrosis",
    healthGeneticsQuiz: null,
    rnaSignalStep: 0,
    rnaRequestSerial: 0,
    navigationToken: 0,
    overlayCloseToken: 0,
    viewAnimationTimer: null
};

const PRESERVATION_UI_CORRECT = Object.freeze({ "preservation-a": "document", "preservation-b": "stabilize", "preservation-c": "support" });
const PRESERVATION_UI_ORDER = Object.freeze(["document", "stabilize", "transport"]);
const PRESERVATION_DECISIONS = Object.freeze({
    "preservation-a": { title: "Mikro çatlak", question: "Yüzeyde ince bir mikro çatlak görülüyor. İlk güvenli karar hangisi?", options: [{ id: "document", label: "Ölçekli fotoğrafla konumunu belgelemek" }, { id: "scrub", label: "Sert fırçayla çatlağı hemen açmak" }, { id: "press", label: "Çatlağı bastırarak kapatmak" }] },
    "preservation-b": { title: "Nemli tortu", question: "Numune çevresindeki tortu nemli. Nasıl ilerlenmeli?", options: [{ id: "heat-dry", label: "Hızlıca ısıtarak kurutmak" }, { id: "stabilize", label: "Koşulu kaydedip ani değişimden kaçınarak stabilize etmek" }, { id: "add-water", label: "Daha fazla su eklemek" }] },
    "preservation-c": { title: "Gevşek tabaka", question: "Kemik parçası gevşek bir tortu bloğunda duruyor. Doğru karar hangisi?", options: [{ id: "pull", label: "Parçayı doğrudan çekip çıkarmak" }, { id: "separate", label: "Parçaları hemen birbirinden ayırmak" }, { id: "support", label: "Blok ve parçaları destekleyerek taşıma planı yapmak" }] }
});
const PRESERVATION_ORDER_LABELS = Object.freeze({ document: "Bulguyu belgele", stabilize: "Numuneyi stabilize et", transport: "Destekleyerek taşı" });
function preservationAnswersComplete(answers) {
    return Object.entries(PRESERVATION_UI_CORRECT).every(([key, expected]) => answers?.[key] === expected);
}
function preservationOrderComplete(order) {
    return Array.isArray(order) && order.length === PRESERVATION_UI_ORDER.length && PRESERVATION_UI_ORDER.every((value, index) => order[index] === value);
}

const viewLabels = {
    process: "BİLİMSEL SÜREÇ",
    home: "ANA SAYFA",
    minigames: "BİLGİ ETKİNLİKLERİ",
    expedition: "SAHA OPERASYONLARI",
    archive: "NUMUNE ARŞİVİ",
    comparative: "REFERANS ARAŞTIRMASI",
    laboratory: "ARAŞTIRMA LABORATUVARI",
    molecular: "MOLEKÜLER ANALİZ",
    genomeLibrary: "GENOM KÜTÜPHANESİ",
    zoopedia: "ZOOPEDIA · YAŞAYAN REFERANSLAR",
    genetics: "GENETİK LABORATUVARI",
    healthGenetics: "SAĞLIK GENETİĞİ",
    incubation: "BİYOREAKTÖR VE GELİŞİM",
    database: "PALEOPEDIA · FOSİL DOSYALARI",
    logs: "ARAŞTIRMA GÜNLÜĞÜ"
};


const speciesTaxonomy = {
    thylacine: ["Mammalia", "Metatheria", "Dasyuromorphia", "Thylacinidae"],
    megaloceros: ["Mammalia", "Artiodactyla", "Cervidae", "Megaloceros"],
    "woolly-rhino": ["Mammalia", "Perissodactyla", "Rhinocerotidae", "Coelodonta"],
    smilodon: ["Mammalia", "Carnivora", "Felidae", "Machairodontinae"],
    megatherium: ["Mammalia", "Pilosa", "Megatheriidae", "Megatherium"],
    "woolly-mammoth": ["Mammalia", "Proboscidea", "Elephantidae", "Mammuthus"],
    kulindadromeus: ["Dinosauria", "Ornithischia", "Neornithischia", "Kulindadromeus"],
    "yi-qi": ["Dinosauria", "Theropoda", "Scansoriopterygidae", "Yi qi"],
    pachyrhinosaurus: ["Dinosauria", "Ceratopsia", "Ceratopsidae", "Pachyrhinosaurus"],
    carcharodontosaurus: ["Dinosauria", "Theropoda", "Carcharodontosauridae", "Carcharodontosaurus"],
    "allosaurus-europaeus": ["Dinosauria", "Theropoda", "Allosauridae", "Allosaurus"],
    "camarasaurus-lentus": ["Dinosauria", "Sauropoda", "Camarasauridae", "Camarasaurus"],
    "charonosaurus-jiayinensis": ["Dinosauria", "Ornithopoda", "Hadrosauridae", "Charonosaurus"],
    microraptor: ["Dinosauria", "Theropoda", "Dromaeosauridae", "Microraptor"],
    "pachyrhinosaurus-lakustai": ["Dinosauria", "Ceratopsia", "Ceratopsidae", "Pachyrhinosaurus"],
    "parasaurolophus-cyrtocristatus": ["Dinosauria", "Ornithopoda", "Hadrosauridae", "Parasaurolophus"],
    "plateosaurus-gracilis": ["Dinosauria", "Sauropodomorpha", "Plateosauridae", "Plateosaurus"],
    "spinosaurus-aegyptiacus": ["Dinosauria", "Theropoda", "Spinosauridae", "Spinosaurus"],
    "ugrunaaluk-kuukpikensis": ["Dinosauria", "Ornithopoda", "Hadrosauridae", "Ugrunaaluk"],
    "velociraptor-mongoliensis": ["Dinosauria", "Theropoda", "Dromaeosauridae", "Velociraptor"],
    elasmotherium: ["Mammalia", "Perissodactyla", "Rhinocerotidae", "Elasmotherium"],
    juxia: ["Mammalia", "Perissodactyla", "Hyracodontidae", "Juxia"],
    "panthera-atrox": ["Mammalia", "Carnivora", "Felidae", "Panthera"],
    paraceratherium: ["Mammalia", "Perissodactyla", "Paraceratheriidae", "Paraceratherium"],
    peltephilus: ["Mammalia", "Cingulata", "Peltephilidae", "Peltephilus"],
    sinotherium: ["Mammalia", "Perissodactyla", "Rhinocerotidae", "Sinotherium"],
    "ursus-spelaeus": ["Mammalia", "Carnivora", "Ursidae", "Ursus"]
};

function hashString(value) {
    let hash = 2166136261;
    for (const character of String(value ?? "")) {
        hash ^= character.charCodeAt(0);
        hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
}

function seededRandom(seed) {
    let value = (Number(seed) >>> 0) || 1;
    return () => {
        value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
        return value / 4294967296;
    };
}

function seededShuffle(items, seed) {
    const output = [...items];
    const random = seededRandom(seed);
    for (let index = output.length - 1; index > 0; index -= 1) {
        const swap = Math.floor(random() * (index + 1));
        [output[index], output[swap]] = [output[swap], output[index]];
    }
    return output;
}

const rnaLabels = {
    signalBalance: { title: "Sinyal dengesi", description: "Model sinyalinin simülasyon boyunca dağılımı." },
    expression: { title: "İfade profili", description: "Varsayımsal özelliğin model içindeki etkinlik seviyesi." },
    stability: { title: "Dizi kararlılığı", description: "Modelin ardışık hesaplama adımlarındaki tutarlılığı." }
};

function complementaryBase(base) {
    return ({ A: "T", T: "A", G: "C", C: "G" })[base] || "";
}

function rnaComplementaryBase(templateBase) {
    return ({ A: "U", T: "A", C: "G", G: "C" })[templateBase] || "?";
}

function isComplementaryPair(referenceBase, observedBase) {
    return complementaryBase(referenceBase) === observedBase;
}

function esc(value) {
    return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function fmt(value) {
    return new Intl.NumberFormat("tr-TR").format(Number(value) || 0);
}

function pct(value) {
    return `${Math.round(Number(value) || 0)}%`;
}

function dateText(value) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function speciesById(id) {
    return state.catalog.find((species) => species.id === id) || null;
}

function isSpeciesUnlocked(species) {
    return Boolean(species && identifiedSpecimens().some((specimen) => specimen.speciesId === species.id));
}

function studiedRelatives(speciesId) {
    return (state.player?.researchedRelatives || []).filter((item) => item.speciesId === speciesId);
}

function isRelativeStudied(speciesId, relativeId) {
    return studiedRelatives(speciesId).some((item) => item.relativeId === relativeId);
}

function identifiedSpecimens() {
    return (state.player?.specimens || []).filter((specimen) => specimen.scanStatus === "identified");
}

function selectedSpecimen() {
    const specimens = state.player?.specimens || [];
    return specimens.find((item) => item.id === state.selectedSpecimenId) || specimens[0] || null;
}

function selectedDnaSample() {
    const samples = state.player?.dnaSamples || [];
    return samples.find((item) => item.id === state.selectedDnaId) || samples[0] || null;
}

function selectedAssembly() {
    const assemblies = state.player?.genomeAssemblies || [];
    return assemblies.find((item) => item.id === state.selectedAssemblyId) || assemblies.find((item) => item.status === "ready-for-incubation") || assemblies[0] || null;
}

const speciesImageReferences = {
    "smilodon": { file: "Smilodon reconstructed.jpg", page: "https://commons.wikimedia.org/wiki/File:Smilodon_reconstructed.jpg", credit: "Mauricio Antón · CC BY 4.0", alt: "Smilodon kafatası ve baş yapısı için paleontolojik rekonstrüksiyon" },
    "thylacine": { file: "Thylacinus.jpg", page: "https://commons.wikimedia.org/wiki/File:Thylacinus.jpg", credit: "Baker / E. J. Keller · Wikimedia Commons", alt: "Tazmanya kaplanının tarihî fotoğrafı" },
    "megaloceros": { file: "MNP - Megaceros.jpg", page: "https://commons.wikimedia.org/wiki/File:MNP_-_Megaceros.jpg", credit: "Wolfgang Sauber · CC BY-SA 4.0", alt: "Megaloceros giganteus müze rekonstrüksiyonu" },
    "woolly-rhino": { file: "Coelodonta antiquitatis .jpg", page: "https://commons.wikimedia.org/wiki/File:Coelodonta_antiquitatis_.jpg", credit: "Didier Descouens · CC BY-SA 4.0", alt: "Coelodonta antiquitatis iskelet müze örneği" },

    "megatherium": { file: "Megatherium americanum Marcus Burkhardt.jpg", page: "https://commons.wikimedia.org/wiki/File:Megatherium_americanum_Marcus_Burkhardt.jpg", credit: "Marcus Burkhardt · CC BY 3.0", alt: "Megatherium americanum rekonstrüksiyonu" },
    "woolly-mammoth": { file: "20260307 Wollhaarmammut (Mammuthus primigenius) 1 Nationalmuseum Prag anagoria.jpg", page: "https://commons.wikimedia.org/wiki/File:20260307_Wollhaarmammut_(Mammuthus_primigenius)_1_Nationalmuseum_Prag_anagoria.jpg", credit: "Anagoria · CC BY 3.0", alt: "Mammuthus primigenius tam boyutlu müze rekonstrüksiyonu" },
    "carcharodontosaurus": { file: "Carcharodontosaurus.png", page: "https://commons.wikimedia.org/wiki/File:Carcharodontosaurus.png", credit: "Fred Wierum · CC BY-SA 4.0", alt: "Carcharodontosaurus saharicus yaşam rekonstrüksiyonu" },
    "pachyrhinosaurus": { file: "Pachyrhinosaurus canadensis.png", page: "https://commons.wikimedia.org/wiki/File:Pachyrhinosaurus_canadensis.png", credit: "Connor Ashbridge · CC BY 4.0", alt: "Pachyrhinosaurus canadensis yaşam rekonstrüksiyonu" }
};


const fieldSiteImageReferences = {
    holocene_archive: { file: "Excavación paleontológica.jpg", page: "https://commons.wikimedia.org/wiki/File:Excavaci%C3%B3n_paleontol%C3%B3gica.jpg", credit: "Nicolás D. Farroni · CC BY-SA 4.0", alt: "Paleontolojik saha kazısı" },
    eurasian_steppe: { file: "Red deer cervus elaphus.jpg", page: "https://commons.wikimedia.org/wiki/File:Red_deer_cervus_elaphus.jpg", credit: "Wikimedia Commons · dosya sayfasında lisans bilgisi", alt: "Avrasya otlaklarında karşılaştırmalı geyikgili referansı" },
    south_america: { file: "Excavation of fossils of Megatherium (3525674419).jpg", page: "https://commons.wikimedia.org/wiki/File:Excavation_of_fossils_of_Megatherium_(3525674419).jpg", credit: "Field Museum Library / Elmer S. Riggs expedition · Wikimedia Commons; lisans dosya sayfasında", alt: "Arjantin'de Megatherium fosillerinin tarihî saha kazısı" },
    north_america: { file: "Smilodon reconstructed.jpg", page: "https://commons.wikimedia.org/wiki/File:Smilodon_reconstructed.jpg", credit: "Mauricio Antón · CC BY 4.0", alt: "Kuzey Amerika Pleistosen sahasının ikonik kedigil türü Smilodon rekonstrüksiyonu" },
    siberian_permafrost: { file: "20260307 Wollhaarmammut (Mammuthus primigenius) 1 Nationalmuseum Prag anagoria.jpg", page: "https://commons.wikimedia.org/wiki/File:20260307_Wollhaarmammut_(Mammuthus_primigenius)_1_Nationalmuseum_Prag_anagoria.jpg", credit: "Anagoria · CC BY 3.0", alt: "Sibirya permafrost araştırması için mamut referans görseli" },
    mesozoic_formation: { file: "Morrison Formation (Upper Jurassic; Carnegie Quarry, Dinosaur National Monument, Utah, USA) 5 (48690249773).jpg", page: "https://commons.wikimedia.org/wiki/File:Morrison_Formation_(Upper_Jurassic;_Carnegie_Quarry,_Dinosaur_National_Monument,_Utah,_USA)_5_(48690249773).jpg", credit: "James St. John · Wikimedia Commons; lisans dosya sayfasında", alt: "Jura dönemi kaya oluşumu ve paleontolojik saha" }
};

const relativeImageReferences = {
    "tasmanian-devil": { file: "Lascar Tasmanian Devil (Unique to Tasmania) (4552545348).jpg", page: "https://commons.wikimedia.org/wiki/File:Lascar_Tasmanian_Devil_(Unique_to_Tasmania)_(4552545348).jpg", alt: "Tazmanya canavarı" },
    numbat: { file: "Numbat.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=numbat%20Myrmecobius%20fasciatus", alt: "Numbat" },
    "eastern-quoll": { file: "Eastern quoll.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=eastern%20quoll", alt: "Doğu quollu" },
    "spotted-tailed-quoll": { file: "Spotted-tailed quoll.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=spotted-tailed%20quoll", alt: "Benekli kuyruklu quoll" },
    "fat-tailed-dunnart": { file: "Fat-tailed dunnart.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=fat-tailed%20dunnart", alt: "Yağ kuyruklu keseli fare" },
    koala: { file: "Koala climbing tree.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=koala%20climbing%20tree", alt: "Koala" },
    "fallow-deer": { file: "Dama dama deer.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Dama%20dama%20deer", alt: "Alageyik" },
    "sumatran-rhino": { file: "Sumatran Rhino 001.jpg", page: "https://commons.wikimedia.org/wiki/File:Sumatran_Rhino_001.jpg", alt: "Sumatra gergedanı (Dicerorhinus sumatrensis)" },
    "indian-rhino": { file: "Rhinocéros indien (Rhinoceros unicornis).jpg", page: "https://commons.wikimedia.org/wiki/File:Rhinoc%C3%A9ros_indien_(Rhinoceros_unicornis).jpg", alt: "Hint gergedanı (Rhinoceros unicornis)" },
    "white-rhino": { file: "White rhinoceros (Ceratotherium simum) Kruger.jpg", page: "https://commons.wikimedia.org/wiki/File:White_rhinoceros_(Ceratotherium_simum)_Kruger.jpg", alt: "Beyaz gergedan (Ceratotherium simum)" },
    "black-rhino": { file: "Black rhino.jpg", page: "https://commons.wikimedia.org/wiki/File:Black_rhino.jpg", alt: "Siyah gergedan (Diceros bicornis)" },
    "red-deer": { file: "Red deer cervus elaphus.jpg", page: "https://commons.wikimedia.org/wiki/File:Red_deer_cervus_elaphus.jpg", alt: "Kızıl geyik" },
    moose: { file: "Moose bull.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=moose%20bull", alt: "Sığın" },
    reindeer: { file: "Rangifer tarandus in Norway.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Rangifer%20tarandus", alt: "Ren geyiği" },
    "roe-deer": { file: "Roe deer.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=roe%20deer", alt: "Karaca" },
    "water-deer": { file: "Water deer.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=water%20deer", alt: "Su geyiği" },
    "nine-banded-armadillo": { file: "Nine-banded armadillo.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=nine-banded%20armadillo", alt: "Dokuz kuşaklı armadillo" },
    "giant-anteater": { file: "Giant anteater Myrmecophaga tridactyla.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=giant%20anteater", alt: "Dev karıncayiyen" },
    "three-toed-sloth": { file: "Three-toed sloth.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=three-toed%20sloth", alt: "Üç parmaklı tembel hayvan" },
    "two-toed-sloth": { file: "Linnaeus's two-toed sloth.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=two-toed%20sloth", alt: "İki parmaklı tembel hayvan" },
    "two-toed-sloth-extra": { file: "Linnaeus's two-toed sloth.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=two-toed%20sloth", alt: "Hoffmann'ın iki parmaklı tembel hayvanı" },
    "southern-tamandua": { file: "Southern tamandua.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=southern%20tamandua", alt: "Güney tamanduası" },
    "lion": { file: "Lion (Panthera leo) female.jpg", page: "https://commons.wikimedia.org/wiki/File:Lion_(Panthera_leo)_female.jpg", alt: "Aslan" },
    "clouded-leopard": { file: "Neofelis nebulosa.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Neofelis%20nebulosa", alt: "Bulutlu pars" },
    tiger: { file: "Tiger close up.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Panthera%20tigris", alt: "Kaplan" },
    jaguar: { file: "Jaguar (Panthera onca) in the wild.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Panthera%20onca", alt: "Jaguar" },
    puma: { file: "Puma concolor.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Puma%20concolor", alt: "Puma" },
    leopard: { file: "Panthera pardus.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Panthera%20pardus", alt: "Leopar" },
    "asian-elephant": { file: "Asian Elephant (Elephas maximus).jpg", page: "https://commons.wikimedia.org/wiki/File:Asian_Elephant_(Elephas_maximus).jpg", alt: "Asya fili" },
    "african-elephant": { file: "African bush elephant.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=African%20bush%20elephant", alt: "Afrika fili" },
    "african-forest-elephant": { file: "African forest elephant Loxodonta cyclotis.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Loxodonta%20cyclotis", alt: "Afrika orman fili" },
    "african-savanna-elephant": { file: "African bush elephant.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Loxodonta%20africana", alt: "Afrika savan fili" },
    "sumatran-elephant": { file: "Sumatran elephant.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Sumatran%20elephant", alt: "Sumatra fili" },
    "african-elephant-calf": { file: "African elephant calf.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=African%20elephant%20calf", alt: "Afrika fili yavrusu" },
    chicken: { file: "Gallus gallus domesticus.jpg", page: "https://commons.wikimedia.org/wiki/File:Gallus_gallus_domesticus.jpg", alt: "Evcil tavuk" },
    crocodile: { file: "Crocodylus niloticus.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Crocodylus%20niloticus", alt: "Nil timsahı" },
    emu: { file: "Emu in Australia.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=emu%20Australia", alt: "Emu" },
    ostrich: { file: "Struthio camelus.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Struthio%20camelus", alt: "Deve kuşu" },
    cassowary: { file: "Southern cassowary.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=southern%20cassowary", alt: "Kasuar" },
    pigeon: { file: "Columba livia.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Columba%20livia", alt: "Kaya güvercini" },
    bat: { file: "Eptesicus fuscus.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Eptesicus%20fuscus", alt: "Büyük kahverengi yarasa" },
    "brown-bear": { file: "Brown bear (Ursus arctos) standing.jpg", page: "https://commons.wikimedia.org/wiki/Special:MediaSearch?type=image&search=Ursus%20arctos%20brown%20bear", alt: "Boz ayı (Ursus arctos)" }
};

function makeSourcePhoto(reference, className, fallbackTitle = "GÖRSEL YÜKLENEMEDİ") {
    const caption = `<div class="source-photo-caption"><strong>${esc(fallbackTitle)}</strong><span>YAŞAYAN TÜR REFERANSI</span></div>`;
    if (!reference) return `<div class="${className} source-photo-frame image-fallback-only"><div class="photo-fallback-mark">PN</div><span>${esc(fallbackTitle)}</span>${caption}</div>`;
    const imageUrl = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(reference.file)}?width=960`;
    const mark = String(fallbackTitle || "PN").split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toLocaleUpperCase("tr-TR").slice(0, 3) || "PN";
    return `<div class="${className} source-photo-frame"><div class="art-placeholder" aria-hidden="true"><span class="art-placeholder-symbol">${esc(mark)}</span><small data-fallback-label="${esc(fallbackTitle)}">GÖRSEL YÜKLENİYOR</small></div><img data-reference-image src="${imageUrl}" alt="${esc(reference.alt || fallbackTitle)}" loading="lazy" referrerpolicy="no-referrer" hidden>${caption}<button type="button" class="photo-credit-link" data-action="open-image-credit" data-url="${esc(reference.page || "https://commons.wikimedia.org")}">GÖRSEL KAYNAĞI ↗</button></div>`;
}

function makeRelativeImage(relative, className = "relative-card-art") {
    const reference = relativeImageReferences[relative?.id];
    return makeSourcePhoto(reference, className, relative?.name || "YAŞAYAN REFERANS");
}

function makeImage(species, className = "") {
    const wrapperClass = className || "species-art";
    if (!species) return `<div class="art-placeholder" aria-hidden="true"><span class="art-placeholder-symbol">⌘</span><small>GÖRSEL BULUNMUYOR</small></div>`;
    const gallery = Array.isArray(species.gallery) ? species.gallery.filter((path) => typeof path === "string" && path.startsWith(`assets/creatures/${species.folderName || species.id}/`) && !path.includes("..")) : [];
    const selectedCover = state.player?.speciesCoverImages?.[species.id];
    const localPath = gallery.includes(selectedCover) ? selectedCover : gallery[0];
    if (localPath) {
        const mainMarker = wrapperClass.includes("atlas-modal-creature-art") ? " data-species-gallery-main" : "";
        return `<div class="${wrapperClass} species-local-art"><div class="art-placeholder" aria-hidden="true"><span class="art-placeholder-symbol">⌘</span><small data-fallback-label="${esc(species.name)}">GÖRSEL YÜKLENİYOR</small></div><img data-species-image${mainMarker} src="${esc(localPath)}" alt="${esc(species.name)} görseli" loading="lazy" hidden><div class="species-image-caption"><strong>${esc(species.name)}</strong><span>FOSİL TÜR DOSYASI</span></div></div>`;
    }
    const reference = speciesImageReferences[species.id];
    if (reference) {
        const imageUrl = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(reference.file)}?width=560`;
        return `<div class="${wrapperClass} reference-photo-art species-remote-art"><div class="art-placeholder" aria-hidden="true"><span class="art-placeholder-symbol">⌘</span><small data-fallback-label="${esc(species.name)}">GÖRSEL YÜKLENİYOR</small></div><img data-reference-image data-species-image src="${imageUrl}" alt="${esc(reference.alt)}" loading="lazy" referrerpolicy="no-referrer" hidden><div class="species-image-caption"><strong>${esc(species.name)}</strong><span>FOSİL TÜR DOSYASI</span></div><span class="reference-photo-source"><span>${esc(reference.credit)}</span> · <button type="button" data-action="open-image-credit" data-url="${reference.page}">KAYNAK ↗</button></span></div>`;
    }
    const path = `assets/creatures/${encodeURIComponent(species.folderName || species.id)}/${encodeURIComponent(species.image || "portrait.png")}`;
    return `<div class="${wrapperClass} species-local-art"><div class="art-placeholder" aria-hidden="true"><span class="art-placeholder-symbol">⌘</span><small data-fallback-label="${esc(species.name)}">GÖRSEL YÜKLENİYOR</small></div><img data-species-image src="${esc(path)}" alt="${esc(species.name)} rekonstrüksiyon görseli" loading="lazy" hidden><div class="species-image-caption"><strong>${esc(species.name)}</strong><span>FOSİL TÜR DOSYASI</span></div></div>`;
}

function emptyState(icon, title, description, action, label) {
    return `<div class="empty-state"><div class="empty-icon">${icon}</div><h3>${esc(title)}</h3><p>${esc(description)}</p>${action ? `<button class="button primary" data-action="${esc(action)}">${esc(label || "Devam et")}</button>` : ""}</div>`;
}

function notice(content) {
    return `<div class="notice">${content}</div>`;
}

function pageHeading(kicker, title, description, aside = "") {
    return `<div class="page-heading"><div><div class="eyebrow">${esc(kicker)}</div><h1>${title}</h1><p>${esc(description)}</p></div>${aside ? `<div class="heading-aside">${aside}</div>` : ""}</div>`;
}

function getCurrentResearchGoal(player = state.player || {}) {
    const specimens = Array.isArray(player.specimens) ? player.specimens : [];
    const identified = specimens.filter((item) => item?.scanStatus === "identified" && item.speciesId);
    const unscanned = specimens.find((item) => item?.scanStatus !== "identified");
    if (!(player.completed_expeditions || 0) || !specimens.length) {
        return { title: "İlk keşif", description: "Bir saha seç, bulguları araştır ve ilk numuneyi arşive al." };
    }
    if (unscanned) return { title: "Numuneyi tanımla", description: "Numune Arşivi'nde tomografi başlat ve fosilin olası türünü belirle." };
    const current = identified.find((item) => item.id === state.selectedSpecimenId) || identified[0];
    if (current) {
        const species = speciesById(current.speciesId);
        if (!state.visitedPaleoPedia) return { title: "PaleoPedia dosyasını incele", description: "Keşfedilen türün profilini aç; kanıtları ve bilinmeyenleri gözden geçir." };
        if (!(player.researchedRelatives || []).some((item) => item.speciesId === species?.id)) return { title: "Yaşayan akrabayı araştır", description: "Bir referans türün kanıtlarını incele ve araştırma notunu kaydet." };
        if (!(player.referenceSamples || []).some((item) => item.speciesId === species?.id)) return { title: "Referans örneği topla", description: "Araştırdığın yaşayan tür için saha veya biyobanka örneği kaydet." };
        if (!(player.dnaSamples || []).some((item) => item.speciesId === species?.id)) return { title: "DNA laboratuvarına geç", description: "Kaydedilmiş numuneyi işle ve sentetik dizi çalışmasını başlat." };
        const dna = (player.dnaSamples || []).find((item) => item.speciesId === species?.id);
        if (dna && !dna.sequenceVerified) return { title: "DNA dizisini doğrula", description: "Baz eşleşmelerini kontrol et ve dizi kalite görevini tamamla." };
        if (!(player.genomeAssemblies || []).some((item) => item.speciesId === species?.id)) return { title: "Genom montajını tamamla", description: "Doğrulanmış diziyle simülasyon içi montaj görevini tamamla." };
        if (!(player.incubationHistory || []).some((item) => item.speciesId === species?.id)) return { title: "Gelişim simülasyonunu hazırla", description: "Biyoreaktör parametrelerini ayarla ve simülasyon sonucunu kaydet." };
    }
    return { title: "Yeni keşfe hazır", description: "Deney günlüğünü incele veya farklı bir sahada yeni numune ara." };
}

function renderResources() {
    const player = state.player;
    if (!player) return;
    document.getElementById("player-budget").textContent = `$${fmt(player.budget)}`;
    document.getElementById("player-fossils").textContent = fmt(player.inventory?.fossil_fragments);
    document.getElementById("player-dna").textContent = fmt(player.dnaSamples?.length || player.inventory?.raw_dna);
    document.getElementById("player-organisms").textContent = fmt(player.createdOrganisms?.length);
    document.getElementById("lab-level").textContent = String(player.lab_level || 1).padStart(2, "0");
    document.getElementById("player-username").textContent = player.director_id || "Emirhan";
    const roleNode = document.getElementById("profile-role");
    if (roleNode) roleNode.textContent = player.profileRole || "Baş araştırmacı";
    const initialsNode = document.getElementById("player-initials");
    if (initialsNode) initialsNode.textContent = String(player.director_id || "Emirhan").split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toLocaleUpperCase("tr-TR") || "PN";
    const avatarNode = document.getElementById("researcher-avatar");
    if (avatarNode) {
        avatarNode.dataset.avatar = ["cyan", "orange", "violet", "mint"].includes(player.profileAvatar) ? player.profileAvatar : "cyan";
        const avatarImage = avatarNode.querySelector("img");
        if (avatarImage) {
            avatarImage.src = player.profileImageUrl || "assets/ui/researcher-avatar.svg";
            avatarImage.alt = player.profileImageUrl ? "Araştırmacı profil fotoğrafı" : "Varsayılan araştırmacı avatarı";
            avatarImage.onerror = () => { avatarImage.onerror = null; avatarImage.src = "assets/ui/researcher-avatar.svg"; };
        }
    }
    const instituteNode = document.getElementById("profile-institute");
    if (instituteNode) instituteNode.textContent = player.profileInstitute || "Paleo Nexus Araştırma Enstitüsü";
    const xp = (player.completed_expeditions || 0) * 120 + (player.specimens || []).filter((item) => item.scanStatus === "identified").length * 80 + (player.researchedRelatives || []).length * 65 + (player.referenceSamples || []).length * 90 + (player.dnaSamples || []).length * 130 + (player.genomeAssemblies || []).length * 170 + (player.createdOrganisms || []).length * 300;
    const xpNode = document.getElementById("profile-xp"); if (xpNode) xpNode.textContent = fmt(xp);
    const xpBar = document.getElementById("profile-xp-bar"); if (xpBar) xpBar.style.width = `${xp % 1000 / 10}%`;
    const expeditionNode = document.getElementById("profile-expeditions"); if (expeditionNode) expeditionNode.textContent = fmt(player.completed_expeditions || 0);
    const discoveryNode = document.getElementById("profile-discoveries"); if (discoveryNode) discoveryNode.textContent = fmt(new Set((player.specimens || []).filter((item) => item.scanStatus === "identified").map((item) => item.speciesId)).size);
    const synthesisNode = document.getElementById("profile-syntheses"); if (synthesisNode) synthesisNode.textContent = fmt((player.createdOrganisms || []).length);
    const rankNode = document.getElementById("profile-rank"); if (rankNode) rankNode.textContent = (player.lab_level || 1) >= 8 ? "Kıdemli paleobiyolog" : (player.lab_level || 1) >= 4 ? "Uzman araştırmacı" : "Aday araştırmacı";
    const objective = getCurrentResearchGoal(player);
    const objectiveTitle = document.getElementById("objective-title");
    const objectiveDescription = document.getElementById("objective-description");
    if (objectiveTitle) objectiveTitle.textContent = objective.title;
    if (objectiveDescription) objectiveDescription.textContent = objective.description;
}

function renderNav() {
    navItems.forEach((item) => {
        const active = item.dataset.view === state.view || (state.view === "molecular" && item.dataset.view === "laboratory");
        item.classList.toggle("active", active);
        if (active) item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
    });
    pageCaption.textContent = viewLabels[state.view] || "ARAŞTIRMA MERKEZİ";
}

function renderView(options = {}) {
    renderResources();
    renderNav();
    viewRoot.dataset.currentView = state.view;
    document.body.dataset.currentView = state.view;
    if (state.view !== "minigames") window.PaleoMinigames?.unmount();
    const renderers = {
        home: renderHome,
        process: renderProcess,
        minigames: renderMinigames,
        expedition: renderExpedition,
        archive: renderArchive,
        comparative: renderComparative,
        laboratory: renderLaboratory,
        molecular: renderMolecularAnalysis,
        genomeLibrary: renderGenomeLibrary,
        zoopedia: renderZoopedia,
        genetics: renderGenetics,
        healthGenetics: renderHealthGenetics,
        incubation: renderIncubation,
        database: renderDatabase,
        logs: renderLogs
    };
    try {
        const renderer = renderers[state.view] || renderHome;
        const html = (state.view === "home" ? "" : renderGuideBar()) + renderer();
        if (typeof html !== "string" || !html.trim()) throw new Error("Ekran içeriği oluşturulamadı.");
        viewRoot.innerHTML = html;
        if (state.view === "minigames") mountActiveMinigame();
    } catch (error) {
        console.error(`Paleo Nexus view render failed (${state.view})`, error);
        viewRoot.innerHTML = `<div class="page-shell module-render-error"><div class="content-panel"><div class="panel-body"><div class="panel-label">MODULE ERROR · ${esc(viewLabels[state.view] || state.view)}</div><h2>Bu ekran yüklenemedi</h2><p>Önceki ekranın yanlışlıkla burada görünmesini önlemek için içerik temizlendi. Uygulamayı yeniden açmadan önce bu modülün kayıtlarını kontrol edebilirsin.</p><div class="dialog-actions"><button class="button secondary" data-action="open-expedition">Keşif seferlerine dön</button><button class="button primary" data-action="open-archive">Numune arşivini yeniden aç</button></div><small>${esc(error?.message || "Bilinmeyen ekran hatası")}</small></div></div></div>`;
    }
    hydrateImages();
    if (options.soft) {
        viewRoot.classList.remove("view-soft-enter");
        if (state.viewAnimationTimer) clearTimeout(state.viewAnimationTimer);
        void viewRoot.offsetWidth;
        viewRoot.classList.add("view-soft-enter");
        state.viewAnimationTimer = setTimeout(() => {
            viewRoot.classList.remove("view-soft-enter");
            state.viewAnimationTimer = null;
        }, 520);
    }
    viewRoot.focus({ preventScroll: true });
}

function navigate(view) {
    if (!viewLabels[view]) return;
    audioEngine?.setScene(view);
    if (view === "zoopedia") state.visitedZooPedia = true;
    if (view === "genetics") state.visitedGenetics = true;
    const token = ++state.navigationToken;
    if (view === state.view) {
        viewRoot.classList.add("view-soft-leave");
        setTimeout(() => {
            if (token !== state.navigationToken) return;
            viewRoot.classList.remove("view-soft-leave");
            renderView({ soft: true });
        }, 105);
        return;
    }
    state.view = view;
    viewRoot.classList.remove("view-soft-leave");
    viewRoot.classList.add("view-soft-leave");
    setTimeout(() => {
        if (token !== state.navigationToken) return;
        viewRoot.classList.remove("view-soft-leave");
        renderView({ soft: true });
    }, 125);
}

function toast(message, type = "success", duration = 4200) {
    const duplicate = [...toastRegion.querySelectorAll(".toast")].find((item) => item.dataset.message === String(message));
    if (duplicate) duplicate.remove();
    while (toastRegion.children.length >= 3) toastRegion.firstElementChild?.remove();
    const node = document.createElement("div");
    node.className = `toast ${type === "error" ? "error" : type === "warning" ? "warning" : ""}`.trim();
    node.dataset.message = String(message);
    node.innerHTML = `<i></i><span>${esc(message)}</span>`;
    toastRegion.appendChild(node);
    const timer = setTimeout(() => {
        node.remove();
        state.toastTimers.delete(timer);
    }, duration);
    state.toastTimers.add(timer);
}

function setPlayer(player) {
    if (player) state.player = player;
    renderView();
}

async function reloadPlayer() {
    state.player = await api.getPlayerData();
}

function loadingButtonText(button, text) {
    if (!button) return () => {};
    const original = button.textContent;
    button.disabled = true;
    button.textContent = text;
    return () => {
        button.disabled = false;
        button.textContent = original;
    };
}

const expeditionMapCoordinates = {
    holocene_archive: { x: 78.5, y: 31.2, code: "SM" },
    eurasian_steppe: { x: 64.5, y: 28.0, code: "ES" },
    south_america: { x: 33.33, y: 71.88, code: "PA" },
    north_america: { x: 17.13, y: 28.72, code: "LB" },
    siberian_permafrost: { x: 86.11, y: 8.13, code: "SI" },
    mesozoic_formation: { x: 19.03, y: 18.44, code: "AB" },
    kulinda_jurassic: { x: 82.64, y: 17.50, code: "KU" },
    tiaojishan_formation: { x: 83.19, y: 24.69, code: "TJ" },
    kem_kem_group: { x: 48.64, y: 30.75, code: "KK" },
    lourinha_formation: { x: 48.3, y: 24.8, code: "LO" },
    morrison_formation: { x: 17.6, y: 32.4, code: "MO" },
    jiufotang_formation: { x: 84.8, y: 29.2, code: "JF" },
    wapiti_formation: { x: 16.3, y: 22.4, code: "WA" },
    fruitland_formation: { x: 18.8, y: 36.2, code: "FR" },
    trossingen_formation: { x: 51.8, y: 28.7, code: "TR" },
    bahariya_formation: { x: 55.2, y: 37.8, code: "BA" },
    yuliangze_formation: { x: 87.0, y: 23.0, code: "YU" },
    prince_creek_formation: { x: 11.5, y: 14.8, code: "PC" },
    djadochta_formation: { x: 78.0, y: 36.0, code: "DJ" },
    bugti_hills: { x: 68.0, y: 41.5, code: "BH" },
    linxia_basin: { x: 77.0, y: 39.5, code: "LX" },
    european_cave_archive: { x: 54.8, y: 30.0, code: "EC" }
};

const expeditionSiteLore = {
    holocene_archive: {
        period: "Holosen · tarihsel dönem kayıtları",
        timeRange: "Yakın Holosen – 20. yüzyıl",
        habitat: "Kuru okaliptüs ormanları, sulak alanlar ve çayırlardan oluşan mozaik habitatlar",
        history: "Tazmanya kaplanı Avustralya ana karasında da yaşamıştı; son döneminde ada Tazmanyası'nda kaldı. Son bilinen birey 7 Eylül 1936'da Hobart Hayvanat Bahçesi'nde öldü. Bu saha, fosil tabakalarıyla tarihsel müze kayıtlarını birlikte inceleyen bir arşiv senaryosudur.",
        regionalFauna: ["Tazmanya kaplanı", "Tazmanya canavarı", "Doğu quollu", "Benekli kuyruklu quoll"],
        faunaNote: "Ada faunası örnekleridir; aynı mikrohabitatta veya aynı tarihte yaşadıkları varsayılmaz.",
        sourceLabel: "Parks and Wildlife Service Tasmania",
        sourceUrl: "https://parks.tas.gov.au/discovery-and-learning/wildlife/tasmanian-tiger"
    },
    eurasian_steppe: {
        period: "Senozoyik · Geç Pleistosen",
        timeRange: "Pleistosen Buzul evreleri · tarih aralığı bölgeye göre değişir",
        habitat: "Soğuk step ve tundra-step; otlar, sazlar ve alçak çalıların bulunduğu geniş açık alanlar",
        history: "Buzul dönemlerinde Avrasya'nın geniş kesimlerinde soğuk ve açık step ortamları uzanıyordu. Büyük otçullar bu bitki örtüsünden yararlanıyor; yünlü gergedan, mamut ve dev geyik gibi türler farklı bölgelerde bu ekosistemlerin parçası oluyordu.",
        regionalFauna: ["Yünlü gergedan", "Yünlü mamut", "Dev geyik", "Bozkır bizonu", "Yaban atı", "Saiga"],
        faunaNote: "Bölgesel soğuk-step faunasıdır; dağılım ve birlikte bulunma durumu yerel tabakaya göre değişir.",
        sourceLabel: "Naturhistorisches Museum Mainz · Pleistocene",
        sourceUrl: "https://internet.mainz.de/en/microsite/naturhistorisches-museum/entdecken/ausstellung/pleistozaen"
    },
    south_america: {
        period: "Senozoyik · Geç Pleistosen",
        timeRange: "Örnek Pampas topluluğu · yaklaşık 13.5–12.5 bin yıl önce",
        habitat: "Sığ gölet ve akarsu etkili taşkın düzlükleri; kumlu-killi tortullar ve organikçe zengin çökel",
        history: "Güney Pampas'ta tarihlenmiş bir fosil topluluğunda dev yer tembel hayvanı Megatherium americanum, kılıç dişli Smilodon populator, yerli at Hippidion principale ve zırhlı memeli Doedicurus clavicaudatus birlikte raporlandı. Bu kayıt, bölgede yaşayan megafaunanın çeşitliliğini gösterir.",
        regionalFauna: ["Megatherium americanum", "Smilodon populator", "Hippidion principale", "Doedicurus clavicaudatus"],
        faunaNote: "Bu adlar yayımlanmış tek bir bölgesel fosil topluluğuna dayanır. Doedicurus bu tarihsel fauna notunda geçer; aktif PaleoPedia hedef kataloğunda yer almaz.",
        sourceLabel: "Pampas Geç Pleistosen megafauna çalışması",
        sourceUrl: "https://digital.cic.gba.gob.ar/items/7e0cf365-1239-4a63-b19b-4182cb2a5f74"
    },
    north_america: {
        period: "Senozoyik · Geç Pleistosen",
        timeRange: "Son Buzul Çağı · asfalt yatakları farklı zaman dilimlerini kapsar",
        habitat: "Güney Kaliforniya havzası; doğal asfalt sızıntıları ve çevresindeki mozaik habitatlar",
        history: "Rancho La Brea asfalt yatakları, son Buzul Çağı Kuzey Amerika memelilerine ait olağanüstü zengin bir arşiv oluşturur. Kılıç dişli Smilodon fatalis ve korkunç kurt gibi etçiller çok sayıda korunmuştur; antik bizon gibi otçullar da bu ekosistemin önemli üyeleridir.",
        regionalFauna: ["Smilodon fatalis", "Korkunç kurt", "Antik bizon", "Koyot", "Atgiller"],
        faunaNote: "La Brea koleksiyonu farklı asfalt birikintileri ve zaman aralıklarından örnekler içerir; listelenen türlerin hepsi aynı anda yaşamış kabul edilmemelidir.",
        sourceLabel: "La Brea Tar Pits · Mammal Collections",
        sourceUrl: "https://tarpits.org/research-collections/tar-pits-collections/mammal-collections"
    },
    siberian_permafrost: {
        period: "Senozoyik · Geç Pleistosen",
        timeRange: "Son Buzul evreleri · bölgesel kayıtlar değişken",
        habitat: "Mamut stepi: soğuk, açık, ot ağırlıklı düzlükler ve permafrostla ilişkili tortullar",
        history: "Kuzeydoğu Sibirya'da Geç Pleistosen soğuk evrelerinde mamut stepi; yünlü mamut, at ve bozkır bizonu gibi büyük otçulları destekliyordu. Yünlü gergedan, saiga, misk öküzü ve ren geyiği de bölgesel kayıtlarda yer alır. Permafrost bazı kalıntıların yumuşak dokularını koruyabilir; her numunede bu beklenmez.",
        regionalFauna: ["Yünlü mamut", "Yünlü gergedan", "Bozkır bizonu", "Yaban atı", "Saiga", "Misk öküzü", "Ren geyiği"],
        faunaNote: "Kuzey Yakutistan ve Kolyma çevresinden yayımlanmış Geç Pleistosen fauna kayıtlarının özetidir.",
        sourceLabel: "Late Pleistocene mammoth-steppe fauna study",
        sourceUrl: "https://pmc.ncbi.nlm.nih.gov/articles/PMC8217226/"
    },
    mesozoic_formation: {
        period: "Mezozoik · Geç Kretase (Kampaniyen)",
        timeRange: "Yaklaşık 75 milyon yıl önce",
        habitat: "Sığ iç denizin kenarında sıcak, alçak kıyı ovası; nehir kanalları ve çamur düzlükleri",
        history: "Bugünkü Alberta'nın bu kesimi yaklaşık 75 milyon yıl önce subtropikal bir kıyı ovasıydı. Balıklar, amfibiler, sürüngenler, kuşlar, erken memeliler ve çok sayıda dinozor aynı bölgesel ekosistemde bulunuyordu. Nehir ve çamur düzlüğü çökelleri kemiklerin gömülüp fosilleşmesini sağladı.",
        regionalFauna: ["Pachyrhinosaurus", "Hadrosaurid dinozorlar", "Tyrannosaurid dinozorlar", "Balıklar", "Kaplumbağalar", "Timsah biçimliler"],
        faunaNote: "Pachyrhinosaurus Kanada ve Alaska'dan bilinir; burada seçilen saha Alberta'nın Dinosaur Provincial Park bölgesidir.",
        sourceLabel: "Parks Canada · Dinosaur Provincial Park",
        sourceUrl: "https://www.parks.canada.ca/culture/spm-whs/sites-canada/sec02c"
    },
    kulinda_jurassic: {
        period: "Mezozoik · Orta Jura (Bathoniyen)",
        timeRange: "Yaklaşık 168.3–166.1 milyon yıl önce",
        habitat: "Volkaniklastik çökellerle ilişkili karasal ortam; ılıman ve görece nemli bitki toplulukları",
        history: "Kulinda yöresindeki Ukurey Formasyonu'nun alt kesiminden Kulindadromeus fosilleri çıkarılmıştır. Radyometrik tarihleme ve polen verileri bu fosil seviyeleri için Bathoniyen yaşını destekler; eski çalışmaların daha genç yaş önerileriyle bu nedenle farklılık vardır.",
        regionalFauna: ["Bitki makrofosilleri", "Spor ve polen toplulukları", "Bölgesel omurgasız fosilleri"],
        faunaNote: "Bu saha için tarihlendirme ve fauna bağlantısı Kulinda kesitine ait yayımlanmış çalışmalarla sınırlandırılmıştır.",
        sourceLabel: "The rise of feathered dinosaurs · Kulindadromeus study",
        sourceUrl: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6361000/"
    },
    tiaojishan_formation: {
        period: "Mezozoik · Orta–Geç Jura",
        timeRange: "Yaklaşık 166–157 milyon yıl önce; Yi qi yaklaşık 159 milyon yıl",
        habitat: "Kozalaklı ormanlar, göller ve volkanik etkinliğin etkilediği kuzeydoğu Çin peyzajı",
        history: "Hebei ve Liaoning çevresindeki Tiaojishan Formasyonu, Yanliao biyotasının önemli fosil alanlarındandır. Yi qi'nin örneği, uzun bilek elemanı ve zar benzeri kanat desteğiyle sıra dışı bir süzülme anatomisini korumuştur.",
        regionalFauna: ["Yi qi", "Diğer küçük tüylü dinozorlar", "Pterozorlar", "Erken memeli akrabaları", "Göl ve orman canlıları"],
        faunaNote: "Bu kart, Tiaojishan/Yanliao fosil topluluğunun genel çevresini anlatır; bütün türler aynı tek tabakadan gelmez.",
        sourceLabel: "Chinese Academy of Sciences · Yi qi discovery",
        sourceUrl: "https://english.ivpp.cas.cn/rh/rp/202509/t20250902_1052235.html"
    },
    kem_kem_group: {
        period: "Mezozoik · Geç Kretase başlangıcı (Cenomanien)",
        timeRange: "Yaklaşık 100–94 milyon yıl önce",
        habitat: "Doğu Fas'ta deltaik akarsu sistemi; kumtaşı, çakıl ve kıyı-delta çökelleri",
        history: "Kem Kem Grubu, balıklar, kaplumbağalar, timsah biçimliler, pterozorlar ve dinozorların kalıntılarını içeren Cenomanien yaşlı deltaik tortullardır. Büyük theropodlar arasında Carcharodontosaurus ve Spinosaurus da belgelenmiştir.",
        regionalFauna: ["Carcharodontosaurus saharicus", "Spinosaurus aegyptiacus", "Deltadromeus", "Pterozorlar", "Büyük timsah biçimliler", "Balıklar"],
        faunaNote: "Kem Kem fosil topluluğu ağırlıkla ayrı ayrı bulunmuş örneklerden oluşur; liste tek bir av grubu veya aynı anda yaşamış küçük bir topluluk anlamına gelmez.",
        sourceLabel: "Ibrahim et al. 2020 · ZooKeys / Kem Kem Group",
        sourceUrl: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7188693/"
    },
    lourinha_formation: {
        period: "Mezozoik · Geç Jura", timeRange: "Yaklaşık 150–145 milyon yıl önce",
        habitat: "Portekiz Atlantik kıyısındaki lagün, taşkın ovası ve akarsu sistemleri",
        history: "Lourinhã Formasyonu, Geç Jura dinozorları ve diğer omurgalılarıyla bilinir. Allosaurus europaeus bu bölgenin theropod kayıtlarıyla ilişkilendirilir.",
        regionalFauna: ["Allosaurus europaeus", "Sauropodlar", "Stegosauria", "Erken memeliler"],
        faunaNote: "Liste formasyonun bölgesel fosil topluluğunu özetler; tüm taksonların aynı noktada veya aynı anda bulunduğu varsayılmaz.",
        sourceLabel: "Allosaurus europaeus revisited · Diversity (2025)", sourceUrl: "https://www.mdpi.com/1424-2818/17/1/29"
    },
    morrison_formation: {
        period: "Mezozoik · Geç Jura", timeRange: "Yaklaşık 155–148 milyon yıl önce",
        habitat: "Yarı kurak taşkın ovaları, mevsimsel akarsular ve göl kenarları",
        history: "Morrison Formasyonu, Kuzey Amerika'nın sauropod ve theropod fosilleri açısından zengin Geç Jura birimidir. Camarasaurus lentus bu formasyondan bilinen türlerden biridir.",
        regionalFauna: ["Camarasaurus lentus", "Apatosaurus", "Allosaurus", "Stegosaurus"],
        faunaNote: "Bölgesel fosil birlikteliğidir; tek bir kazı noktasında tüm taksonların birlikte bulunması anlamına gelmez.",
        sourceLabel: "U.S. National Park Service · Camarasaurus lentus", sourceUrl: "https://www.nps.gov/dino/learn/nature/camarasaurus-lentus.htm"
    },
    jiufotang_formation: {
        period: "Mezozoik · Erken Kretase", timeRange: "Yaklaşık 120–110 milyon yıl önce",
        habitat: "Göller, volkanik kül girdileri ve ormanlık kıyı düzlükleri",
        history: "Jiufotang Formasyonu, Jehol biyotasının önemli bir parçasıdır. Microraptor gibi tüylü dromaeosauridlerin fosilleri erken kuşların ve küçük theropodların çeşitliliğini anlamaya katkı sağlar.",
        regionalFauna: ["Microraptor", "Tüylü theropodlar", "Erken kuşlar", "Balıklar"],
        faunaNote: "Jehol biyotası farklı formasyon ve yaşları kapsar; listedeki tüm canlılar tek bir yataktan gelmez.",
        sourceLabel: "Microraptor and the Jehol Biota", sourceUrl: "https://www.sciencedirect.com/science/article/pii/S1871174X1200025X"
    },
    wapiti_formation: {
        period: "Mezozoik · Geç Kretase", timeRange: "Geç Kampaniyen · yaklaşık 72 milyon yıl önce",
        habitat: "Batı İç Deniz Yolu kıyısına yakın nehir ve taşkın ovası",
        history: "Wapiti Formasyonu, Alberta'nın Geç Kretase omurgalı fosillerini barındırır. Pachyrhinosaurus lakustai örnekleri bu birimle ilişkilendirilmiştir.",
        regionalFauna: ["Pachyrhinosaurus lakustai", "Hadrosauridler", "Tyrannosauridler", "Kaplumbağalar"],
        faunaNote: "Formasyon içindeki farklı katmanlar ve lokaliteler ayrı değerlendirilmelidir.",
        sourceLabel: "Pachyrhinosaurus lakustai · Wapiti Formation study", sourceUrl: "https://cris.unibo.it/handle/11585/450169"
    },
    fruitland_formation: {
        period: "Mezozoik · Geç Kretase", timeRange: "Kampaniyen · yaklaşık 76–73 milyon yıl önce",
        habitat: "Kıyı ovası, bataklık, nehir ve delta sistemleri",
        history: "Fruitland Formasyonu, San Juan Havzası'nın Geç Kretase kıyı ovası topluluklarını kaydeder. Parasaurolophus cyrtocristatus'un stratigrafik ve taksonomik değerlendirmesi Fruitland/Kirtland birimleriyle birlikte ele alınır.",
        regionalFauna: ["Parasaurolophus cyrtocristatus", "Hadrosauridler", "Ceratopsidler", "Theropodlar"],
        faunaNote: "Parasaurolophus kayıtlarının formasyon içindeki konumu kaynak ve örnek bazında kontrol edilmelidir.",
        sourceLabel: "Parasaurolophus cyrtocristatus rediagnosis", sourceUrl: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7842145/"
    },
    trossingen_formation: {
        period: "Mezozoik · Geç Triyas", timeRange: "Noriyen · yaklaşık 220–210 milyon yıl önce",
        habitat: "Mevsimsel akarsu sistemleri ve kırmızı yatak taşkın ovaları",
        history: "Trossingen yatakları, Plateosaurus fosilleriyle tanınan Geç Triyas karasal çökelleridir. Plateosaurus gracilis'in taksonomik yorumu ayrı kaynaklarla değerlendirilmelidir.",
        regionalFauna: ["Plateosaurus gracilis", "Diğer sauropodomorflar", "Triyas sürüngenleri"],
        faunaNote: "Plateosaurus materyallerinin tür düzeyinde ayrımı literatürde değişkenlik gösterebilir.",
        sourceLabel: "Plateosaurus gracilis taxonomy · Palaeontology", sourceUrl: "https://palass.org/publications/palaeontology-journal/archive/46/2/article_pp317-337"
    },
    bahariya_formation: {
        period: "Mezozoik · Geç Kretase başlangıcı (Senomaniyen)", timeRange: "Yaklaşık 100–94 milyon yıl önce",
        habitat: "Kuzey Afrika'da kıyı-delta, gelgit kanalı ve sığ deniz bağlantılı ortamlar",
        history: "Bahariya Formasyonu, Mısır'daki Senomaniyen omurgalı fosilleriyle bilinir. Spinosaurus aegyptiacus'un tip materyali bu bölgeyle ilişkilendirilir.",
        regionalFauna: ["Spinosaurus aegyptiacus", "Büyük theropodlar", "Timsah biçimliler", "Balıklar"],
        faunaNote: "Bölgesel fauna listesi, her türün aynı tabakadan veya aynı mikrohabitatta geldiğini göstermez.",
        sourceLabel: "Spinosaurus aegyptiacus · Bahariya Formation review", sourceUrl: "https://www.pure.ed.ac.uk/ws/portalfiles/portal/77059090/77058245._PFV._Brusatte.pdf"
    },
    yuliangze_formation: {
        period: "Mezozoik · Geç Kretase", timeRange: "Geç Maastrihtiyen · yaklaşık 66–70 milyon yıl önce",
        habitat: "Kuzeydoğu Çin'de akarsu ve taşkın ovası çökelleri",
        history: "Yuliangze Formasyonu, Charonosaurus jiayinensis'in tip bölgesiyle ilişkilendirilen hadrosaurid fosillerini içerir.",
        regionalFauna: ["Charonosaurus jiayinensis", "Hadrosauridler", "Diğer Geç Kretase omurgalıları"],
        faunaNote: "Katalogda Charonosaurus adının yazımı jiayinensis olarak düzeltilmiştir.",
        sourceLabel: "Charonosaurus jiayinensis · Yuliangze Formation", sourceUrl: "https://www.sciencedirect.com/science/article/pii/S1251805000002147"
    },
    prince_creek_formation: {
        period: "Mezozoik · Geç Kretase", timeRange: "Maastrihtiyen · yaklaşık 72–66 milyon yıl önce",
        habitat: "Yüksek enlemde kıyı ovası, nehir ve taşkın düzlükleri; mevsimsel karanlık ve soğuk",
        history: "Prince Creek Formasyonu, Alaska'nın Geç Kretase Arktik dinozor topluluklarını kaydeder. Ugrunaaluk kuukpikensis adı bu fosil bağlamıyla ilişkilendirilmiştir, ancak türün taksonomik geçerliliği tartışmalıdır.",
        regionalFauna: ["Ugrunaaluk kuukpikensis (tartışmalı)", "Hadrosauridler", "Theropodlar", "Kuzey enlemi omurgalıları"],
        faunaNote: "Ugrunaaluk kaydı tartışmalı olduğundan bulgular alternatif sınıflandırmalarla birlikte yorumlanmalıdır.",
        sourceLabel: "Ugrunaaluk taxonomic status discussion", sourceUrl: "https://pmc.ncbi.nlm.nih.gov/articles/PMC5383305/"
    },
    djadochta_formation: {
        period: "Mezozoik · Geç Kretase", timeRange: "Kampaniyen · yaklaşık 80–75 milyon yıl önce",
        habitat: "Kurak kumul alanları, geçici su yolları ve paleotopraklar",
        history: "Djadochta Formasyonu, Gobi Çölü'nün dromaeosaurid ve diğer Geç Kretase omurgalı fosilleriyle bilinen birimidir. Velociraptor mongoliensis'in önemli örnekleri bu çevreden gelir.",
        regionalFauna: ["Velociraptor mongoliensis", "Ceratopsia", "Oviraptorosauria", "Küçük memeliler"],
        faunaNote: "Fosil topluluğu bölgesel ve stratigrafik bağlama göre farklılık gösterir.",
        sourceLabel: "Australian Museum · Velociraptor mongoliensis", sourceUrl: "https://australian.museum/learn/dinosaurs/fact-sheets/velociraptor-mongoliensis/"
    },
    bugti_hills: {
        period: "Senozoyik · Geç Oligosen", timeRange: "Yaklaşık 27–23 milyon yıl önce",
        habitat: "Güney Asya karasal taşkın ovası ve açık ormanlık ortamlar",
        history: "Bugti Tepeleri, dev rhinocerotoid Paraceratherium bugtiense'nin tanımlanmasında önemli fosil alanlarındandır.",
        regionalFauna: ["Paraceratherium bugtiense", "Diğer Oligosen memelileri"],
        faunaNote: "Paraceratherium boyutları örnek ve rekonstrüksiyon yöntemine göre değişen tahminlerdir.",
        sourceLabel: "Paraceratherium bugtiense from Bugti Hills", sourceUrl: "https://www.sciencedirect.com/science/article/pii/S1367912003002086"
    },
    linxia_basin: {
        period: "Senozoyik · Geç Miyosen", timeRange: "Yaklaşık 11–7 milyon yıl önce",
        habitat: "İç Asya'da karasal havza, nehir ve göl kenarı çökelleri",
        history: "Linxia Havzası, Sinotherium lagrelii dahil Geç Miyosen memeli fosilleriyle bilinir.",
        regionalFauna: ["Sinotherium lagrelii", "Diğer Geç Miyosen gergedanları", "Karasal memeliler"],
        faunaNote: "Havza içindeki farklı tabakaların yaşları ve fauna birliktelikleri ayrıştırılmalıdır.",
        sourceLabel: "Sinotherium lagrelii · Linxia Basin", sourceUrl: "https://doi.org/10.1007/s11434-012-5574-4"
    },
    european_cave_archive: {
        period: "Senozoyik · Geç Pleistosen", timeRange: "Pleistosen buzul ve buzul arası evreleri",
        habitat: "Avrupa karst sistemleri; mağara içi kil, breş ve karbonat çökelimleri",
        history: "Ursus spelaeus, Avrupa ve çevresinin Geç Pleistosen mağara kayıtlarında görülen soyu tükenmiş ayı türüdür. Diş aşınması, kafatası ve mağara stratigrafisi beslenme ve kronoloji çalışmalarında kullanılır.",
        regionalFauna: ["Ursus spelaeus", "Diğer Geç Pleistosen memelileri"],
        faunaNote: "Mağara buluntuları farklı zamanları temsil edebilir; tek bir topluluk veya tek bir ölüm olayı gibi sunulmamalıdır.",
        sourceLabel: "Late Pleistocene cave bear research", sourceUrl: "https://pmc.ncbi.nlm.nih.gov/articles/PMC5059403/"
    }
};

function renderExpedition() {
    const player = state.player;
    const eligibleSites = state.sites || [];
    const completed = player.expeditionHistory || [];
    const index = eligibleSites.length ? Math.max(0, Math.min(eligibleSites.length - 1, Number(state.fieldSiteIndex) || 0)) : 0;
    state.fieldSiteIndex = index;
    const site = eligibleSites[index];
    const zoom = Math.max(1, Math.min(1.8, Number(state.expeditionMapZoom) || 1));
    const filter = state.expeditionMapFilter || "all";
    const filterLabel = filter === "mesozoic" ? "MEZOZOİK" : filter === "cenozoic" ? "SENOZOYİK" : "TÜM DÖNEMLER";
    const isVisibleInFilter = (item) => filter === "all" || (filter === "mesozoic" ? item.eraGroup === "mesozoic" : item.eraGroup !== "mesozoic");
    const visibleSites = eligibleSites.filter(isVisibleInFilter);
    const markers = eligibleSites.map((item, dotIndex) => {
        const point = expeditionMapCoordinates[item.id] || { x: 50, y: 50, code: String(dotIndex + 1).padStart(2, "0") };
        const selected = dotIndex === index;
        const visible = isVisibleInFilter(item);
        const locked = Boolean(item.locked);
        return `<button type="button" class="expedition-map-marker ${selected ? "active" : ""} ${locked ? "locked" : ""}" style="--marker-x:${point.x}%;--marker-y:${point.y}%" data-action="field-site-go" data-index="${dotIndex}" aria-label="${esc(item.name)}" aria-pressed="${selected}" ${!visible ? "hidden" : ""} ${locked ? "disabled" : ""}><span class="expedition-marker-pulse"></span><span class="expedition-marker-core">${String(dotIndex + 1).padStart(2, "0")}</span><span class="expedition-marker-tooltip">${esc(item.name)}</span></button>`;
    }).join("");
    const filterPanel = state.expeditionFiltersOpen ? `<div class="expedition-map-filter-menu" role="group" aria-label="Dönem filtresi"><button type="button" data-action="set-expedition-filter" data-filter="all" class="${filter === "all" ? "active" : ""}">Tüm dönemler <b>${eligibleSites.length}</b></button><button type="button" data-action="set-expedition-filter" data-filter="cenozoic" class="${filter === "cenozoic" ? "active" : ""}">Senozoyik <b>${eligibleSites.filter((item) => item.eraGroup !== "mesozoic").length}</b></button><button type="button" data-action="set-expedition-filter" data-filter="mesozoic" class="${filter === "mesozoic" ? "active" : ""}">Mezozoik <b>${eligibleSites.filter((item) => item.eraGroup === "mesozoic").length}</b></button></div>` : "";
    const lore = site ? (expeditionSiteLore[site.id] || {}) : {};
    const speciesCards = site ? (site.speciesIds || []).map((id) => state.catalog.find((creature) => creature.id === id)).filter(Boolean).map((species) => {
        const cover = Array.isArray(species.gallery) ? species.gallery.find((path) => typeof path === "string" && path.startsWith(`assets/creatures/${species.folderName || species.id}/`) && !path.includes("..")) : null;
        const art = cover ? `<img class="expedition-target-species-image" src="${esc(cover)}" alt="" loading="lazy">` : `<span class="expedition-target-species-placeholder" aria-hidden="true">⌘</span>`;
        return `<button type="button" class="expedition-target-species" data-action="inspect-species" data-id="${esc(species.id)}">${art}<span class="expedition-target-species-tag">KATALOG HEDEFİ</span><strong>${esc(species.name)}</strong><em>${esc(species.scientificName)}</em><span class="expedition-target-species-meta">${esc(species.period || species.era || "Dönem bilgisi") } · ${esc(species.diet || "Diyet kaydı")}</span><span class="expedition-target-species-open">Tür dosyasını aç ↗</span></button>`;
    }).join("") : "";
    const regionalFauna = (lore.regionalFauna || []).map((name) => `<span class="expedition-fauna-chip">${esc(name)}</span>`).join("");
    const riskClass = !site ? "medium" : /düşük/i.test(site.risk) ? "low" : /çok yüksek|yüksek/i.test(site.risk) ? "high" : "medium";
    const sitePanel = site ? `<section class="expedition-region-panel" aria-live="polite">
        <div class="expedition-region-hero">
            <div class="expedition-region-heading"><span class="panel-label">SEÇİLİ SAHA · ${String(index + 1).padStart(2, "0")} / ${eligibleSites.length}</span><span class="expedition-site-risk ${riskClass}">${esc(site.risk)} RİSK</span><div class="expedition-site-region">${esc(site.region)}</div><h2>${esc(site.name)}</h2><div class="expedition-region-period"><i></i>${esc(lore.period || site.eraGroup || "Jeolojik dönem") } <b>·</b> ${esc(lore.timeRange || site.durationLabel || "Zaman aralığı belirtilmedi")}</div></div>
            <div class="expedition-region-history"><span class="panel-label">O DÖNEMDE BURASI NASILDI?</span><p>${esc(lore.history || expeditionSiteDescription(site))}</p><div class="expedition-region-habitat"><span>PALEOÇEVRE</span><strong>${esc(lore.habitat || site.substrate || "Saha çevresi araştırma sırasında kaydedilir.")}</strong></div></div>
            <div class="expedition-region-fauna"><span class="panel-label">BÖLGESEL FOSİL / TARİHSEL KAYITLAR</span><div class="expedition-fauna-list">${regionalFauna || `<span class="expedition-fauna-chip">Kayıt araştırma sırasında belirlenecek</span>`}</div><p>${esc(lore.faunaNote || "Bölgesel kayıtlar, her türün aynı tabakada veya aynı anda yaşadığını tek başına kanıtlamaz.")}</p><button type="button" class="expedition-source-link" data-action="open-source-url" data-url="${esc(lore.sourceUrl || "https://www.nhm.ac.uk/")}">Kaynak: ${esc(lore.sourceLabel || "Paleontoloji kaynağı")} ↗</button></div>
        </div>
        <div class="expedition-region-bottom">
            <div class="expedition-region-species"><div class="expedition-region-section-head"><div><span class="panel-label">PALEOPEDIA BAĞLANTISI</span><h3>Bu sahada araştırılabilen türler</h3></div><span>${(site.speciesIds || []).length} katalog hedefi</span></div><div class="expedition-target-species-grid">${speciesCards || `<div class="expedition-empty-species">Bu saha için henüz katalog hedefi tanımlanmadı.</div>`}</div></div>
            <aside class="expedition-region-operation"><span class="panel-label">SEFER PLANI</span><div class="expedition-operation-metrics"><div><small>TAHMİNİ MALİYET</small><strong>$${fmt(site.cost)}</strong></div><div><small>SAHA SÜRESİ</small><strong>${esc(site.durationLabel || "Değişken")}</strong></div></div><p>${esc(site.fieldNote || "Saha bulguları keşif sırasında kaydedilir.")}</p><button type="button" class="button primary expedition-launch-button" data-action="run-expedition" data-site-id="${esc(site.id)}" ${site.locked || player.budget < site.cost ? "disabled" : ""}>${site.locked ? "SAHA KİLİTLİ" : player.budget < site.cost ? "BÜTÇE YETERSİZ" : "BU SAHADA SEFERİ BAŞLAT  ↗"}</button></aside>
        </div>
    </section>` : `<section class="expedition-region-panel"><h2>Saha bulunamadı</h2><p>Keşif noktalarını yüklemek için saha kataloğunu kontrol et.</p></section>`;
    return `<div class="page-shell expedition-map-page">
        ${pageHeading("SAHA OPERASYONLARI", "Küresel keşif haritası", "Dünya haritasından bir kazı alanı seç. Seçtiğin bölgenin jeolojik geçmişini, çevresini ve katalog türlerini incele.", `<span>AKTİF SAHALAR</span><strong>${String(eligibleSites.length).padStart(2, "0")} BÖLGE</strong>`)}
        <section class="expedition-map-console" id="field-sites" aria-label="Küresel keşif haritası">
            <div class="expedition-map-console-head"><div><span class="expedition-map-eyebrow"><i></i> PALEO NEXUS · GLOBAL FIELD ATLAS</span><strong>KEŞİF HARİTASI</strong><small>Gerçek dünya kıyı çizgileri · Jeolojik dönemlere göre saha seçimi</small></div><div class="expedition-map-head-stats"><span><b>${fmt(player.completed_expeditions || 0)}</b> TAMAMLANAN SEFER</span><span><b>${visibleSites.length}</b> GÖRÜNEN SAHA</span><span><b>$${fmt(player.budget)}</b> KALAN BÜTÇE</span></div></div>
            <div class="expedition-world-panel">
                <div class="expedition-world-toolbar"><div><span class="panel-label">DÜNYA ATLASI</span><strong>Keşif bölgeleri · ${filterLabel}</strong></div><div class="expedition-world-toolbar-actions"><button type="button" class="expedition-filter-button ${state.expeditionFiltersOpen ? "active" : ""}" data-action="toggle-expedition-filters" aria-expanded="${Boolean(state.expeditionFiltersOpen)}"><span>☷</span> Dönem filtresi</button>${filterPanel}</div></div>
                <div class="expedition-world-viewport"><div class="expedition-world-zoom-layer" style="--map-zoom:${zoom}"><img class="expedition-world-image" src="assets/ui/expedition-world-atlas.png" alt="Gerçek kıta ve ülke sınırlarıyla dünya haritası" draggable="false"><div class="expedition-map-markers">${markers}</div><div class="expedition-map-selected-caption"><span class="expedition-caption-dot"></span><span>${esc(site?.name || "Bir keşif noktası seç")}</span></div></div>
                    <div class="expedition-map-zoom-controls"><button type="button" data-action="expedition-map-zoom" data-mode="out" aria-label="Haritayı uzaklaştır">−</button><button type="button" data-action="expedition-map-zoom" data-mode="reset" aria-label="Harita yakınlaştırmasını sıfırla">⟲</button><button type="button" data-action="expedition-map-zoom" data-mode="in" aria-label="Haritayı yakınlaştır">+</button><span>${Math.round(zoom * 100)}%</span></div>
                    <div class="expedition-map-scale"><span>−180°</span><i></i><span>180°</span></div>
                    <div class="expedition-map-north">N ↑</div>
                </div>
                <div class="expedition-map-legend"><span><i class="legend-active"></i> Seçili saha</span><span><i class="legend-site"></i> Keşif noktası</span><span class="expedition-map-legend-note">İşaretler paleontolojik bölgeyi temsil eder; hassas kazı koordinatı değildir.</span></div>
            </div>
            ${sitePanel}
        </section>
        <div class="process-note"><span class="process-note-symbol">i</span><div><strong>Keşif akışı</strong><br>Önce coğrafi ve jeolojik bağlamı incele. Ardından seferi başlat; jeolojik tarama, fosil kazısı ve numune koruma kayıtları tamamlandığında numune arşive aktarılır. Bölgesel fauna listesi ile aktif katalog hedefleri ayrı gösterilir.</div></div>
        ${completed.length ? `<div class="section-row"><div><h2>Son saha hareketi</h2><p>Kayıtlar yerel araştırma veritabanında saklanır.</p></div><button class="button ghost small" data-action="open-logs">Tüm kayıtlar →</button></div><div class="log-list">${completed.slice(0, 2).map((record) => `<div class="log-item"><div class="log-symbol">EX</div><div><h3>${esc(record.missionName)}</h3><p>${esc(record.result || "Numune saha arşivine kaydedildi.")}</p></div><time>${dateText(record.completedAt)}</time></div>`).join("")}</div>` : ""}
    </div>`;
}

function renderFieldSurveyRecord(sample) {
    if (!sample) return "";
    const survey = sample.fieldSurvey;
    if (!survey || typeof survey !== "object") {
        return `<section class="archive-survey-panel archive-survey-missing"><div class="archive-section-heading"><span class="panel-label">SAHA KAYDI</span><span class="pill muted">AYRINTI YOK</span></div><p>Bu numune için ayrıntılı saha gözlemi kaydı bulunmuyor. Eski kayıtlar veya ayrıntılı saha protokolü öncesinde toplanan numuneler bu şekilde görünebilir.</p></section>`;
    }
    const counts = survey.coverageCounts || {};
    const discoveries = survey.discoveryCounts || {};
    const excavation = survey.excavation || {};
    const toolUse = excavation.toolsUsed || {};
    const answers = survey.preservationAnswers || {};
    const order = Array.isArray(survey.preservationOrder) ? survey.preservationOrder : [];
    const answerLabels = {
        document: "Ölçekli fotoğrafla belgelemek",
        stabilize: "Koşulları kaydedip stabilize etmek",
        support: "Blok ve parçaları destekleyerek taşımak"
    };
    const orderLabels = { document: "Bulguyu belgele", stabilize: "Numuneyi stabilize et", transport: "Destekleyerek taşı" };
    const observationLabels = { strata: "Jeolojik katman", surface: "Fosil kazısı", preservation: "Numune koruma" };
    const observationRows = Object.entries(survey.observations || {}).map(([key, value]) => {
        const label = observationLabels[key] || key;
        return `<div class="archive-observation-row"><span>${esc(label)}</span><p>${esc(value)}</p></div>`;
    }).join("");
    const collectedAt = dateText(survey.completedAt || sample.collectedAt);
    const damageIndex = Number.isFinite(Number(excavation.damageIndex)) ? Math.max(0, Math.min(100, Number(excavation.damageIndex))) : null;
    return `<section class="archive-survey-panel">
        <div class="archive-section-heading"><div><span class="panel-label">FIELD PROVENANCE · SURVEY RECORD</span><h3>Saha ve numune geçmişi</h3></div><span class="pill success">KAYITLI</span></div>
        <div class="archive-survey-metrics">
            <div><span>JELOJİK KATMAN</span><strong>${fmt(counts.strata ?? survey.coverage?.strata?.length ?? 0)}/24</strong><small>${fmt(discoveries.strata ?? survey.discoveries?.strata?.length ?? 0)} bulgu</small></div>
            <div><span>KAZI / YÜZEY</span><strong>${fmt(counts.surface ?? survey.coverage?.surface?.length ?? 0)}/24</strong><small>${fmt(excavation.exposedFragments ?? 0)} parça açığa çıkarıldı</small></div>
            <div><span>KORUNMA ALANI</span><strong>${fmt(counts.preservation ?? survey.coverage?.preservation?.length ?? 0)}/24</strong><small>${fmt(discoveries.preservation ?? survey.discoveries?.preservation?.length ?? 0)} bulgu</small></div>
        </div>
        <div class="archive-damage-block">
            <div class="archive-damage-head"><span>FİZİKSEL KAZI HASARI</span><strong>${damageIndex === null ? "KAYIT YOK" : `${damageIndex}/100`}</strong></div>
            ${damageIndex === null ? `<p>Bu saha kaydında ölçülmüş bir hasar indeksi bulunmuyor.</p>` : `<div class="archive-damage-track"><span style="width:${damageIndex}%"></span></div><p>${damageIndex === 0 ? "Kayıtlı alet kaynaklı hasar yok." : damageIndex < 25 ? "Düşük düzeyde alet kaynaklı hasar kaydedildi." : damageIndex < 60 ? "Orta düzeyde hasar kaydedildi; koruma ve taşıma sırasında dikkat gerektirir." : "Yüksek hasar kaydedildi; numune bütünlüğü sınırlı olabilir."} Hasar geri alınmış sayılmaz; sonraki analizlerde korunur.</p>`}
            <div class="archive-tool-usage"><span>Fırça <b>${fmt(toolUse.brush ?? 0)}</b></span><span>Mala <b>${fmt(toolUse.trowel ?? 0)}</b></span><span>Kazma <b>${fmt(toolUse.pick ?? 0)}</b></span><span>Hamle <b>${fmt(excavation.strokesUsed ?? 0)}</b></span></div>
        </div>
        <div class="archive-preservation-block"><div><span class="panel-label">KORUMA KARARLARI</span><div class="archive-decision-list">${Object.entries({ "preservation-a": "Mikro çatlak", "preservation-b": "Nemli tortu", "preservation-c": "Gevşek tabaka" }).map(([key, label]) => `<div><span>${esc(label)}</span><strong>${esc(answerLabels[answers[key]] || "Kayıt yok")}</strong></div>`).join("")}</div></div><div><span class="panel-label">UYGULAMA SIRASI</span><div class="archive-order-list">${order.length ? order.map((id, index) => `<span><b>${String(index + 1).padStart(2, "0")}</b>${esc(orderLabels[id] || id)}</span>`).join("") : `<span class="text-muted">Koruma sırası kaydedilmemiş.</span>`}</div></div></div>
        ${observationRows ? `<div class="archive-observation-block"><span class="panel-label">ARAŞTIRMACI GÖZLEMLERİ</span>${observationRows}</div>` : ""}
        <div class="archive-survey-footer"><span>SEFER TAMAMLANDI</span><strong>${esc(collectedAt)}</strong><span>NUMUNE KODU · ${esc(sample.fieldCode || "—")}</span></div>
    </section>`;
}

function applyArchiveFilters() {
    const search = viewRoot.querySelector("[data-archive-search]");
    const filter = viewRoot.querySelector("[data-archive-filter]");
    const query = (search?.value || "").trim().toLocaleLowerCase("tr-TR");
    const status = filter?.value || "all";
    let visible = 0;
    viewRoot.querySelectorAll("[data-archive-specimen]").forEach((card) => {
        const matchesText = !query || (card.dataset.searchText || "").includes(query);
        const matchesStatus = status === "all" || card.dataset.status === status;
        card.hidden = !(matchesText && matchesStatus);
        if (!card.hidden) visible += 1;
    });
    const empty = viewRoot.querySelector("[data-archive-no-results]");
    if (empty) empty.hidden = visible > 0;
}

function renderArchive() {
    const specimens = Array.isArray(state.player.specimens) ? state.player.specimens : [];
    const sample = specimens.find((item) => item.id === state.selectedSpecimenId) || specimens[0] || null;
    const scannedCount = specimens.filter((item) => item.scanStatus === "identified").length;
    const pendingCount = specimens.length - scannedCount;
    const extractedCount = specimens.filter((item) => item.dnaSampleId).length;
    const surveyArchivePanel = renderFieldSurveyRecord(sample);
    const list = specimens.length ? `<div class="specimen-list archive-specimen-list">${specimens.map((item) => {
        const current = item.id === sample?.id;
        const species = item.scanStatus === "identified" ? speciesById(item.speciesId) : null;
        const name = item.scanStatus === "identified" ? (species?.name || item.speciesName || "Tanımlanmış tür") : "Tanımlanmamış numune";
        const status = item.dnaSampleId ? ["DNA kaydı oluşturuldu", "success"] : item.scanStatus === "identified" ? ["Tarandı · DNA bekliyor", "warning"] : ["Tomografi bekliyor", "muted"];
        const art = species ? makeImage(species, "specimen-list-art") : `<div class="specimen-list-art specimen-list-art-unknown"><span>⌘</span><small>HAM NUMUNE</small></div>`;
        const searchText = `${name} ${item.fieldCode || ""} ${item.siteName || ""} ${item.region || ""}`.toLocaleLowerCase("tr-TR");
        return `<article class="specimen-row archive-specimen-row ${current ? "selected" : ""}" data-archive-specimen data-status="${item.dnaSampleId ? "dna" : item.scanStatus === "identified" ? "identified" : "pending"}" data-search-text="${esc(searchText)}">${art}<div class="specimen-copy"><div class="archive-specimen-title-line"><h3>${esc(name)}</h3><span class="archive-specimen-quality">${fmt(item.quality ?? 0)}/100</span></div><p>${esc(item.fieldCode || "PN-SMP")} · ${esc(item.siteName || item.region || "Saha bilgisi yok")}</p><div class="specimen-meta"><span>${esc(item.condition || "Korunma durumu kaydedilmedi")}</span><span>${dateText(item.collectedAt)}</span></div><div class="archive-specimen-status"><span class="pill ${status[1]}">${status[0]}</span>${item.fieldSurvey?.excavation?.damageIndex != null ? `<span class="archive-damage-chip">Hasar ${fmt(item.fieldSurvey.excavation.damageIndex)}/100</span>` : ""}</div></div><div class="specimen-actions"><button class="button ${current ? "primary" : "secondary"} small" data-action="select-specimen" data-id="${esc(item.id)}">${current ? "Seçili" : "Dosyayı aç"}</button></div></article>`;
    }).join("")}</div>` : emptyState("⌘", "Arşiv henüz boş", "Keşif Seferleri bölümünde bir saha çalışmasını tamamla. Toplanan numune burada saha geçmişi ve korunma bilgileriyle saklanır.", "open-expedition", "Keşif seferlerine git");
    let detail;
    if (!sample) {
        detail = `<section class="content-panel archive-detail-panel"><div class="panel-header"><div><div class="panel-label">NUMUNE ÇALIŞMA MASASI</div><h2>Numune ayrıntıları</h2></div></div><div class="panel-body">${emptyState("⌘", "İncelenecek numune yok", "İlk saha örneğini topladığında numune dosyası burada açılacak.", "open-expedition", "Saha seferine git")}</div></section>`;
    } else if (sample.scanStatus !== "identified") {
        detail = `<section class="content-panel archive-detail-panel"><div class="panel-header"><div><div class="panel-label">TOMOGRAPHY CHAMBER · ${esc(sample.fieldCode || "PN-SMP")}</div><h2>Tanımlama bekleniyor</h2><p>Numunenin tür kimliği tarama tamamlanana kadar gizlidir.</p></div><span class="pill warning">HAM NUMUNE</span></div><div class="panel-body"><div class="archive-raw-specimen"><div class="archive-raw-art"><span>⌘</span><small>NUMUNE ÖN İNCELEMESİ</small></div><div class="archive-raw-meta"><div><span>TOPLAMA SAHASI</span><strong>${esc(sample.siteName || "—")}</strong></div><div><span>BÖLGE</span><strong>${esc(sample.region || "—")}</strong></div><div><span>NUMUNE KALİTESİ</span><strong>${fmt(sample.quality ?? 0)}/100</strong></div><div><span>KORUNMA DURUMU</span><strong>${esc(sample.condition || "Kayıt yok")}</strong></div></div></div><div class="scan-stage archive-tomography-stage"><div class="scan-stage-top"><span>PN / TOMOGRAPHY BAY 01</span><span class="pill muted">${esc(sample.fieldCode || "PN-SMP")}</span></div><div class="scan-readouts"><div class="scan-readout"><span>MATERYAL</span><strong>UNCLASSIFIED</strong></div><div class="scan-readout"><span>KALİTE</span><strong>${fmt(sample.quality ?? 0)}/100</strong></div><div class="scan-readout"><span>VERİ DURUMU</span><strong>HAM KAYIT</strong></div></div><div class="scan-specimen"><span>⌘</span></div><div class="scan-laser"></div><div class="scan-stage-bottom"><span>${esc(sample.region || "Saha bölgesi bilinmiyor")}</span><strong>$18.000 / TARAMA</strong></div></div><button class="button primary full" data-action="scan-specimen" data-id="${esc(sample.id)}">Tomografiyi başlat ↗</button><button class="button secondary full" data-action="open-molecular" data-id="${esc(sample.id)}">Moleküler ön taramayı aç ↗</button><p class="feedback">Optik ve anatomik izler karşılaştırılır. Bu işlem simülasyon içi sınıflandırma simülasyonudur; tür eşleşmesi sonuç alınana kadar gösterilmez.</p>${surveyArchivePanel}</div></section>`;
    } else {
        const species = speciesById(sample.speciesId);
        const relativeStudy = studiedRelatives(sample.speciesId).length;
        const referenceSample = (state.player.referenceSamples || []).find((item) => item.speciesId === sample.speciesId);
        const dna = sample.dnaSampleId ? (state.player.dnaSamples || []).find((item) => item.id === sample.dnaSampleId) : null;
        detail = `<section class="content-panel archive-detail-panel"><div class="panel-header"><div><div class="panel-label">SPECIMEN REPORT · ${esc(sample.fieldCode || "PN-SMP")}</div><h2>${esc(species?.name || sample.speciesName || "Tür eşleşmesi")}</h2><p><em>${esc(species?.scientificName || "Bilimsel ad kayıtlı değil")}</em></p></div><span class="pill success">${pct(sample.scanConfidence)} EŞLEŞME</span></div><div class="panel-body">${species ? makeImage(species, "species-art") : `<div class="archive-raw-art"><span>⌘</span><small>TÜR GÖRSELİ YOK</small></div>`}<div class="species-detail-grid"><div class="species-detail"><span>NUMUNE KALİTESİ</span><strong>${fmt(sample.quality ?? 0)}/100</strong></div><div class="species-detail"><span>KAZI HASARI</span><strong>${sample.fieldSurvey?.excavation?.damageIndex == null ? "—" : `${fmt(sample.fieldSurvey.excavation.damageIndex)}/100`}</strong></div><div class="species-detail"><span>DNA DURUMU</span><strong>${dna ? "KAYITLI" : "BEKLENİYOR"}</strong></div></div><div class="archive-findings-block"><span class="panel-label">TARAMA BULGULARI</span><div class="scan-findings">${(sample.scanFindings || []).map((finding) => `<div class="finding-item"><span class="finding-mark">✓</span><div><p>${esc(finding)}</p></div></div>`).join("") || `<p class="text-muted">Tarama bulgusu kaydı bulunmuyor.</p>`}</div></div><div class="dialog-actions">${dna ? `<button class="button secondary" data-action="open-genetics" data-dna-id="${esc(dna.id)}">DNA kaydını aç</button>` : referenceSample ? `<button class="button primary" data-action="extract-dna" data-id="${esc(sample.id)}">Sentetik DNA kaydı oluştur</button>` : `<button class="button primary" data-action="open-comparative" data-id="${esc(sample.id)}">${relativeStudy ? "Referans örneğini topla" : "Yaşayan akrabaları araştır"}</button>`}<button class="button secondary" data-action="open-molecular" data-id="${esc(sample.id)}">Moleküler ön tarama ↗</button></div><p class="feedback">${dna ? `Korunan DNA kaydı: ${esc(dna.id)}` : referenceSample ? "Araştırılmış yaşayan referans örneği arşivlendi. Sentetik DNA kayıt aşamasına geçebilirsin." : relativeStudy ? "Referans araştırması mevcut. DNA analizi için fiziksel referans örneği gerekir." : "DNA işlemi öncesinde yaşayan referans araştırmasını ve örnek kaydını tamamla."}</p>${surveyArchivePanel}</div></section>`;
    }
    return `<div class="page-shell archive-page" data-archive-page>${pageHeading("NUMUNE ARŞİVİ", "Numune koleksiyonu", "Keşif seferlerinden gelen tüm bulgular burada saklanır. Saha geçmişini, fiziksel hasarı, korunma durumunu ve laboratuvar işlemlerini tek tek incele.", `<span>ARŞİVDEKİ NUMUNE</span><strong>${fmt(specimens.length)} kayıt</strong>`)}<div class="archive-metric-grid"><div class="metric-tile"><span>TOPLAM NUMUNE</span><strong>${fmt(specimens.length)}</strong><small>Kalıcı saha kayıtları</small></div><div class="metric-tile"><span>TANIMLANMIŞ</span><strong>${fmt(scannedCount)}</strong><small>Tomografi raporu hazır</small></div><div class="metric-tile"><span>TARAMA BEKLİYOR</span><strong>${fmt(pendingCount)}</strong><small>Tür kimliği gizli</small></div><div class="metric-tile"><span>DNA KAYDI</span><strong>${fmt(extractedCount)}</strong><small>Laboratuvara aktarılanlar</small></div></div><div class="archive-toolbar"><label class="archive-search"><span>⌕</span><input type="search" placeholder="Kod, tür veya saha ara…" data-archive-search></label><label class="archive-filter-label">DURUM<select data-archive-filter><option value="all">Tüm numuneler</option><option value="pending">Tarama bekliyor</option><option value="identified">Tanımlanmış</option><option value="dna">DNA kaydı var</option></select></label><span class="archive-toolbar-count">${fmt(specimens.length)} KAYIT</span></div><div class="archive-workspace"><section class="content-panel archive-collection-panel"><div class="panel-header"><div><div class="panel-label">SAHA KOLEKSİYONLARI</div><h2>Numune kayıtları</h2><p>Bir kaydı seçerek ayrıntılarını aç.</p></div><span class="pill">${fmt(specimens.length)} KAYIT</span></div><div class="panel-body">${list}<div class="archive-no-filter-results" data-archive-no-results hidden>Bu filtreyle eşleşen numune bulunamadı.</div></div></section>${detail}</div>${notice("<strong>Veri bütünlüğü:</strong> Numune kartları saha kaydıyla ilişkilidir. Kazı sırasında oluşan hasar silinmez; kalite ve sonraki işlemler değerlendirilirken korunur. DNA kayıtları ve genom sonuçları bu yazılım içindeki sentetik simülasyon verileridir.")}</div>`;
}

function renderComparative() {
    const candidates = identifiedSpecimens();
    const current = candidates.find((item) => item.id === state.selectedSpecimenId) || candidates[0] || null;
    if (!current) {
        return `<div class="page-shell">${pageHeading("REFERANS ARAŞTIRMASI · YAŞAYAN AKRABALAR", "Önce kalıntının kimliğini belirle.", "Yaşayan türlerle karşılaştırma, fosil numunesi taranıp olası hedef tür belirlendikten sonra başlar.")}<div class="content-panel"><div class="panel-body">${emptyState("⌕", "Araştırma hedefi yok", "Bir keşif numunesi topla ve Numune Arşivi'nde tomografi raporunu tamamla. Bu ekranda yalnızca tanımlanmış numuneler karşılaştırılabilir.", "open-archive", "Numune arşivine git")}</div></div></div>`;
    }
    const species = speciesById(current.speciesId);
    if (!species) return `<div class="page-shell">${emptyState("!", "Tür profili bulunamadı", "Tür JSON kaydını kontrol et.", "open-database", "Fosil kataloğuna git")}</div>`;
    const relatives = species.relatives || [];
    const researched = studiedRelatives(species.id);
    const profile = state.player.comparativeProfiles?.[species.id];
    const dnaReady = Boolean(current.dnaSampleId);
    const requiredResearchCount = Math.min(Number(species.referenceTargetCount) || 2, relatives.length || 2);
    const completeProfile = Boolean(profile) && researched.length >= requiredResearchCount;
    const referenceSlots = Object.entries(rnaLabels).map(([key, meta], index) => {
        const visible = completeProfile || index === 0 && researched.length > 0;
        const value = profile?.[key];
        return `<div class="profile-slot ${visible ? "known" : "unknown"}"><span>${esc(meta.title.toUpperCase())}</span><strong>${visible ? esc(value === "low" ? "Düşük" : value === "high" ? "Yüksek" : "Orta") : "???"}</strong><small>${visible ? "Araştırma bulgusu" : "Ek referans gerekli"}</small></div>`;
    }).join("");
    const relativeCards = relatives.map((relative) => {
        const studied = isRelativeStudied(species.id, relative.id);
        const referenceSample = (state.player.referenceSamples || []).find((item) => item.speciesId === species.id && item.relativeId === relative.id);
        const status = referenceSample ? "ÖRNEK HAZIR" : studied ? "KANIT DOSYASI HAZIR" : "ARAŞTIRMA BEKLİYOR";
        const statusClass = referenceSample ? "success" : studied ? "warning" : "muted";
        let actionMarkup = "";
        if (!studied) {
            actionMarkup = `<button class="button primary small" data-action="study-relative" data-specimen-id="${esc(current.id)}" data-relative-id="${esc(relative.id)}">Kanıtları incele ↗</button>`;
        } else if (!referenceSample) {
            actionMarkup = `<div class="reference-collection-actions"><button class="button primary small" data-action="collect-reference-sample" data-specimen-id="${esc(current.id)}" data-relative-id="${esc(relative.id)}" data-source="field">Sahadan örnek al</button><button class="button secondary small" data-action="collect-reference-sample" data-specimen-id="${esc(current.id)}" data-relative-id="${esc(relative.id)}" data-source="biobank">Biyobankadan al</button></div>`;
        } else {
            actionMarkup = `<button class="button secondary small" data-action="open-zoopedia">ZooPedia dosyasını aç ↗</button>`;
        }
        return `<article class="relative-card ${referenceSample ? "researched" : studied ? "evidence-ready" : ""}">${makeRelativeImage(relative)}<div class="relative-card-top"><span class="pill ${statusClass}">${status}</span><span class="reference-number">${referenceSample ? esc(referenceSample.sampleCode) : "???"}</span></div><div class="relative-species-mark">${studied ? esc(relative.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()) : "?"}</div><h3>${esc(relative.name)}</h3><p class="latin">${esc(relative.scientificName)}</p><p class="relative-description">${studied ? esc(relative.note) : "Bu referans hakkında kanıt toplanmadan ayrıntılar doğrulanmış sayılmaz."}</p><div class="relative-relation"><span>${studied ? esc(relative.relationship) : "Karşılaştırma adayı"}</span><span>${referenceSample ? `Kalite ${referenceSample.quality}/100` : studied ? "Örnek bekleniyor" : "3 kanıt başlığı incelenecek"}</span></div><div class="relative-card-footer">${actionMarkup}</div></article>`;
    }).join("");
    const referenceLabel = `${researched.length}/${relatives.length} referans incelendi`;
    return `<div class="page-shell">
        ${pageHeading("REFERANS ARAŞTIRMASI · YAŞAYAN AKRABALAR", "Yaşayan türleri incele.", "Önce kanıt dosyasını tamamla, sonra sahadan veya biyobankadan fiziksel referans kaydı oluştur. Ancak örnek kataloglandığında ZooPedia dosyası açılır.", `<span>AKTİF ARAŞTIRMA HEDEFİ</span><strong>${esc(species.name)}</strong>`)}
        <div class="research-route-strip"><div class="research-route-step completed"><span>01</span><div><strong>Fosil taraması</strong><small>${esc(current.fieldCode)} · tamamlandı</small></div></div><i>→</i><div class="research-route-step active"><span>02</span><div><strong>Yaşayan referans</strong><small>${referenceLabel}</small></div></div><i>→</i><div class="research-route-step ${completeProfile ? "completed" : "locked"}"><span>03</span><div><strong>Parametre profili</strong><small>${completeProfile ? "Tamamlandı" : "Kısmi / belirsiz"}</small></div></div></div>
        <div class="compare-layout">
            <div class="compare-main-column">
                <section class="content-panel target-dossier"><div class="panel-header"><div><div class="panel-label">FOSSIL TARGET / RESEARCH DOSSIER</div><h2>${esc(species.name)}</h2><p><em>${esc(species.scientificName)}</em> · ${esc(species.region)}</p></div><span class="pill success">${pct(current.scanConfidence)} tarama güveni</span></div><div class="panel-body"><div class="target-dossier-body">${makeImage(species, "species-art target-species-art")}<div class="target-dossier-copy"><p>${esc(species.summary)}</p><div class="species-detail-grid"><div class="species-detail"><span>GCI · OYUN İNDEKSİ</span><strong>${Number(species.gci).toFixed(1)}</strong></div><div class="species-detail"><span>REFERANS ARAŞTIRMASI</span><strong>${referenceLabel}</strong></div><div class="species-detail"><span>DNA KAYDI</span><strong>${dnaReady ? "MEVCUT" : "BEKLENİYOR"}</strong></div></div></div></div></div></section>
                <div class="section-row compare-section-heading"><div><h2>Referans adayları</h2><p>Bir adayı araştır, kanıt notlarını arşivle ve ardından örnek kaynağını seç.</p></div><span class="section-count">${relatives.length} ADAY</span></div>
                <div class="relative-grid compare-relative-grid">${relativeCards}</div>
            </div>
            <aside class="compare-side-column">
                <section class="content-panel"><div class="panel-header"><div><div class="panel-label">EVIDENCE / RESEARCH STATUS</div><h2>Kanıt ve belirsizlik</h2><p>Yeni referanslar tamamlandıkça profil daha anlamlı hâle gelir.</p></div><span class="pill ${completeProfile ? "success" : "warning"}">${completeProfile ? "TAM PROFİL" : "KISMİ VERİ"}</span></div><div class="panel-body"><div class="evidence-progress-head"><span>ARAŞTIRMA DERİNLİĞİ</span><strong>${researched.length}/${Math.max(1, relatives.length)}</strong></div><div class="evidence-progress"><span style="width:${relatives.length ? researched.length / relatives.length * 100 : 0}%"></span></div><div class="profile-reference"><h3>${completeProfile ? "Karşılaştırma profili tamamlandı" : profile ? "Ön profil açıldı" : "Referans profili kilitli"}</h3><p>${completeProfile ? "Gerekli iki referans araştırıldı. İstersen ek adayları inceleyerek araştırma raporunu derinleştirebilirsin; laboratuvar için en az bir fiziksel referans örneği toplamalısın." : profile ? "Araştırma kaydı açıldı. Referans örneği toplanana kadar ZooPedia ve DNA aşaması kilitli kalır." : "Önce bir yaşayan referansın kanıtlarını incele; ardından örneğini ayrı olarak topla."}</p><div class="profile-slots">${referenceSlots}</div></div><div class="compare-next-step"><span class="step-indicator ${completeProfile ? "done" : ""}">${completeProfile ? "✓" : "02"}</span><div><strong>${completeProfile ? "Referans araştırması tamamlandı" : "Sonraki araştırma"}</strong><p>${completeProfile ? dnaReady ? "DNA kaydın laboratuvara hazır." : "Numune Arşivi'nden sentetik analiz kaydı oluşturabilirsin." : "İki referans araştırması temel profili açar. Ek adaylar isteğe bağlıdır; araştırılmamış özellikler ??? olarak kalır."}</p></div></div><div class="compare-next-actions"><button class="button secondary full" data-action="open-zoopedia">ZooPedia'yı aç</button><button class="button ${dnaReady ? "primary" : "secondary"} full" data-action="${dnaReady ? "open-genetics" : "open-archive"}" ${dnaReady ? `data-dna-id="${esc(current.dnaSampleId)}"` : ""}>${dnaReady ? "DNA laboratuvarına geç" : "Numune dosyasına dön"} <span aria-hidden="true">↗</span></button></div></div></section>
            </aside>
        </div>
        ${notice("<strong>Bilimsel sınır:</strong> Yaşayan türler karşılaştırmalı referanstır. Görünen RNA profilleri ve parametre tahminleri sentetik simülasyon verileridir; gerçek genetik eşdeğerlik veya diriltme protokolü değildir.")}
    </div>`;
}

function renderZoopediaLivingLibrary() {
    const livingById = new Map();
    (state.catalog || []).filter((item) => item.catalogVisible !== false).forEach((fossil) => {
        (fossil.relatives || []).forEach((relative) => {
            if (!relative?.id || !relative.name) return;
            const entry = livingById.get(relative.id) || { ...relative, linkedFossils: [] };
            if (!entry.linkedFossils.includes(fossil.name)) entry.linkedFossils.push(fossil.name);
            livingById.set(relative.id, entry);
        });
    });
    const living = [...livingById.values()].sort((a, b) => a.name.localeCompare(b.name, "tr"));
    const birdIds = new Set(["chicken", "emu", "ostrich", "cassowary", "pigeon"]);
    const reptileIds = new Set(["crocodile"]);
    const cards = living.map((relative) => {
        const group = birdIds.has(relative.id) ? "Kuş" : reptileIds.has(relative.id) ? "Sürüngen" : "Memeli";
        const searchText = `${relative.name} ${relative.scientificName || ""} ${group} ${relative.relationship || ""}`.toLocaleLowerCase("tr-TR");
        return `<article class="zoopedia-card zoopedia-known zoopedia-library-card" data-zoopedia-card data-search-text="${esc(searchText)}">${makeRelativeImage(relative, "zoopedia-card-art")}<div class="zoopedia-card-content"><div class="zoopedia-card-top"><span class="pill info">YAŞAYAN REFERANS</span><span class="zoopedia-sample-chip">${group.toLocaleUpperCase("tr-TR")}</span></div><h3>${esc(relative.name)}</h3><p class="latin">${esc(relative.scientificName || "Bilimsel ad bekleniyor")}</p><p class="zoopedia-description">${esc(relative.relationship || "Karşılaştırmalı yaşam referansı")}</p><div class="zoopedia-meta"><span>${relative.linkedFossils.length} fosil dosyasına bağlı</span><span>Kaynaklı görsel</span></div><p class="zoopedia-targets">${esc(relative.note || "Bu canlı, tür bazlı karşılaştırma için aday referanstır; doğrudan ata veya genetik eşdeğer değildir.")}</p></div></article>`;
    }).join("");
    return `<div class="page-shell zoopedia-page zoopedia-library-page">${pageHeading("ZOOPEDIA · YAŞAYAN TÜRLER", "Yaşayan canlı kütüphanesi", "Fosil türlerden bağımsız olarak yaşayan karşılaştırma adaylarını incele. Bir canlı burada yer alıyor diye her fosil türün en yakın akrabası sayılmaz.", `<span>YAŞAYAN REFERANS</span><strong>${living.length} kayıt</strong>`)}<section class="zoopedia-library-intro"><div><span class="panel-label">KARŞILAŞTIRMALI YAŞAM ARŞİVİ</span><h2>Günümüzde yaşayan türler</h2><p>Memeliler, kuşlar ve sürüngenlerden görsel referanslar. Fosil hedefi seçtiğinde yalnızca o türe bağlanan adaylar ayrıca gösterilir.</p></div><label class="zoopedia-search"><span>⌕</span><input type="search" id="zoopedia-search-input" data-zoopedia-search-input placeholder="Tür adı, bilimsel ad veya grup ara…" autocomplete="off"></label></section><div class="zoopedia-library-grid">${cards || `<div class="empty-state"><strong>Yaşayan referans bulunamadı</strong><p>Tür profillerindeki yaşayan adaylar eklendikçe burada listelenecek.</p></div>`}</div><div class="notice zoopedia-disclaimer"><strong>Bilimsel sınır:</strong> Bu görseller günümüzde yaşayan karşılaştırma adaylarını gösterir. Yakınlık derecesi fosil türüne göre değişir; yaşayan referans, doğrudan ata veya birebir genetik kopya değildir. Görsel kaynakları ilgili fotoğraf bağlantısından açılabilir.</div></div>`;
}

function renderZoopedia() {
    const candidates = identifiedSpecimens();
    const current = candidates.find((item) => item.id === state.selectedSpecimenId) || candidates[0] || null;
    const species = current ? speciesById(current.speciesId) : null;
    if (!species) return renderZoopediaLivingLibrary();
    const relatives = species.relatives || [];
    const cards = relatives.map((relative) => {
        const sample = (state.player.referenceSamples || []).find((item) => item.speciesId === species.id && item.relativeId === relative.id);
        if (!sample) {
            const slot = relatives.indexOf(relative) + 1;
            return `<article class="zoopedia-card zoopedia-unknown zoopedia-locked-card" data-zoopedia-card data-search-text="aday araştırma gerekli referans ${slot}" aria-label="Kimliği henüz açılmamış yaşayan referans"><div class="zoopedia-locked-art"><span>0${slot}</span><i></i><b></b></div><div class="zoopedia-locked-copy"><span class="pill warning">KANIT GEREKLİ</span><h3>Yaşayan aday ${String(slot).padStart(2, "0")}</h3><p>Bu dosyanın tür adı ve ayrıntıları, karşılaştırmalı kanıt görevi ile referans örneği tamamlanınca açılır.</p><small>HEDEF · ${esc(species.name)}</small><button type="button" class="button secondary small" data-action="open-comparative" data-id="${esc(current.id)}">Adayı araştır ↗</button></div></article>`;
        }
        const record = (state.player.researchedRelatives || []).find((item) => item.speciesId === species.id && item.relativeId === relative.id);
        return `<article class="zoopedia-card zoopedia-known" data-zoopedia-card data-search-text="${esc(`${relative.name} ${relative.scientificName} ${relative.relationship}`.toLocaleLowerCase("tr-TR"))}">${makeRelativeImage(relative, "zoopedia-card-art")}<div class="zoopedia-card-content"><div class="zoopedia-card-top"><span class="pill success">DOSYA AÇIK</span><span class="zoopedia-sample-chip">${esc(sample.sampleCode)}</span></div><h3>${esc(relative.name)}</h3><p class="latin">${esc(relative.scientificName)}</p><p class="zoopedia-description">${esc(relative.note)}</p><div class="zoopedia-meta"><span>${esc(relative.relationship)}</span><span>Örnek kalite: ${sample.quality}/100</span></div><p class="zoopedia-targets"><strong>Kaynak:</strong> ${sample.source === "biobank" ? "Biyobanka" : "Saha"}</p><div class="zoopedia-card-footer"><span class="text-muted">${record ? `Araştırma arşivde · ${dateText(record.completedAt)}` : "Örnek kaydedildi"}</span><button class="button primary small" data-action="open-archive">DNA kaydına geç ↗</button></div></div></article>`;
    }).join("");
    const revealed = (state.player.referenceSamples || []).filter((item) => item.speciesId === species.id).length;
    const candidateCount = relatives.length;
    return `<div class="page-shell zoopedia-page">${pageHeading("ZOOPEDIA · YAŞAYAN REFERANSLAR", "Karşılaştırmalı yaşam arşivi", "Her aday ayrı bir araştırma kaydıdır. Kimliği görmek için kanıt görevini tamamla; sonra örnek kaynağını kaydederek dosyayı aç.", `<span>AKTİF TÜR</span><strong>${esc(species.assetId || species.id.toUpperCase())}</strong>`)}<div class="zoopedia-target-context"><div class="zoopedia-target-art">${makeImage(species, "zoopedia-target-thumb")}</div><div><small>FOSİL KARŞILAŞTIRMA HEDEFİ</small><h2>${esc(species.name)}</h2><p><em>${esc(species.scientificName)}</em> · ${esc(species.region)}</p><span>Yaşayan adaylar doğrudan ata veya birebir genetik kopya olarak kabul edilmez.</span></div><button class="button secondary" data-action="open-comparative" data-id="${esc(current.id)}">Akrabalık kanıtlarını incele ↗</button></div><div class="zoopedia-toolbar"><div class="zoopedia-active-target"><span class="active-target-mark">ZP</span><div><small>AKTİF FOSİL HEDEFİ</small><strong>${esc(species.name)}</strong><p>${candidateCount} yaşayan aday · ${revealed} dosya açıldı</p></div></div><label class="zoopedia-search"><span>⌕</span><input type="search" id="zoopedia-search-input" data-zoopedia-search-input placeholder="Yalnızca açılmış dosyalarda ara..." autocomplete="off"></label></div><div class="zoopedia-candidate-summary"><div><strong>${candidateCount}</strong><span>aday referans</span></div><div><strong>${candidateCount - revealed}</strong><span>gizli dosya</span></div><div><strong>${revealed}</strong><span>açılan dosya</span></div><p>Dosya açma sırası: önce karşılaştırmalı kanıt, sonra referans örneği. Tarama kapsaması bu iki görevin yerine geçmez.</p></div><div class="zoopedia-grid">${cards}</div><div class="notice zoopedia-disclaimer"><strong>Bilimsel sınır:</strong> Yaşayan türler karşılaştırma referansıdır; tarih öncesi türlerin doğrudan atası veya birebir genetik kopyası olarak gösterilmez.</div></div>`;
}

function levelToValue(level, fallback = 50) {
    if (level === "low") return 25;
    if (level === "medium") return 50;
    if (level === "high") return 75;
    return fallback;
}

function valueToLevel(value) {
    const number = Number(value);
    return number < 34 ? "low" : number < 67 ? "medium" : "high";
}

const RNA_UNKNOWN_HYPOTHESIS_TARGETS = Object.freeze({ signalBalance: 40, expression: 75, stability: 25 });

function getRnaModelTargets(species, profile, researchedCount) {
    const totalReferences = Number(species?.referenceTargetCount) || species?.relatives?.length || 0;
    const fullyKnown = totalReferences > 0 && researchedCount >= totalReferences;
    return Object.fromEntries(Object.keys(rnaLabels).map((key) => {
        const referenceKnown = fullyKnown || key === "signalBalance" && researchedCount > 0;
        return [key, referenceKnown ? levelToValue(profile?.[key]) : RNA_UNKNOWN_HYPOTHESIS_TARGETS[key]];
    }));
}

function isRnaModelMatched(player, sample) {
    if (!sample?.sequenceVerified) return false;
    const species = state.catalog.find((item) => item.id === sample.speciesId);
    const profile = player?.comparativeProfiles?.[sample.speciesId];
    if (!species || !profile) return false;
    const settings = sample.rnaSettings || {};
    const valid = Object.keys(rnaLabels).every((key) => ["low", "medium", "high"].includes(settings[key]));
    if (!valid) return false;
    const researchedCount = (player.researchedRelatives || []).filter((item) => item.speciesId === species.id).length;
    const targets = getRnaModelTargets(species, profile, researchedCount);
    return Object.keys(rnaLabels).every((key) => settings[key] === valueToLevel(targets[key]));
}

function levelText(level) {
    return level === "low" ? "Düşük" : level === "high" ? "Yüksek" : "Orta";
}

function renderDnaHelix(reference, bases, start, activeIndex = -1) {
    const count = Math.min(12, bases.length - start);
    const width = 960;
    const height = 260;
    const top = 22;
    const bottom = height - 24;
    const step = count > 1 ? (bottom - top) / (count - 1) : 0;
    const upper = [];
    const lower = [];
    const rungs = [];
    const axis = [];
    for (let offset = 0; offset < count; offset += 1) {
        const index = start + offset;
        const y = top + offset * step;
        const phase = offset * 0.88;
        const x1 = 480 + Math.sin(phase) * 150;
        const x2 = 480 + Math.sin(phase + Math.PI) * 150;
        const depth1 = (Math.cos(phase) + 1) / 2;
        const depth2 = (Math.cos(phase + Math.PI) + 1) / 2;
        upper.push(`${offset ? "L" : "M"}${x1.toFixed(1)} ${y.toFixed(1)}`);
        lower.push(`${offset ? "L" : "M"}${x2.toFixed(1)} ${y.toFixed(1)}`);
        const mismatch = !isComplementaryPair(reference[index], bases[index]);
        const selected = index === activeIndex;
        const frontX = depth1 >= depth2 ? x1 : x2;
        const backX = depth1 >= depth2 ? x2 : x1;
        rungs.push(`<g class="helix-rung-group ${mismatch ? "mismatch" : "match"} ${selected ? "selected" : ""}" data-helix-index="${index}"><line class="helix-rung-depth" x1="${backX.toFixed(1)}" y1="${y.toFixed(1)}" x2="${frontX.toFixed(1)}" y2="${y.toFixed(1)}"/><circle class="helix-node back" cx="${backX.toFixed(1)}" cy="${y.toFixed(1)}" r="${(5 + Math.max(depth1, depth2) * 2).toFixed(1)}"/><circle class="helix-node front" cx="${frontX.toFixed(1)}" cy="${y.toFixed(1)}" r="${(6 + Math.max(depth1, depth2) * 2).toFixed(1)}"/><text class="helix-index" x="${Math.min(x1,x2)-18}" y="${(y+4).toFixed(1)}" text-anchor="end">${String(index+1).padStart(2,"0")}</text><text class="helix-base upper-base" x="${x1.toFixed(1)}" y="${(y-10).toFixed(1)}" text-anchor="middle">${esc(reference[index])}</text><text class="helix-base lower-base" x="${x2.toFixed(1)}" y="${(y+19).toFixed(1)}" text-anchor="middle">${esc(bases[index])}</text></g>`);
    }
    return `<section class="dna-helix-module"><div class="dna-helix-module-head"><div><span class="panel-label">DNA SARMALI · CANLI GÖRÜNÜM</span><h3>Seçili konumun yapısal görünümü</h3><p>Tamamlayıcı iplikte A–T ve G–C eşleşmeleri beklenir; amber halkalar uyuşmazlığı gösterir.</p></div><span class="helix-window-badge">${start + 1}–${start + count} / ${bases.length} bp</span></div><svg class="dna-helix-svg dna-helix-3d" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="DNA çift sarmalının seçili nükleotitler ile üç boyut hissi veren görseli"><defs><linearGradient id="helixUpper" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#2b7fa8"/><stop offset="50%" stop-color="#8ce7d4"/><stop offset="100%" stop-color="#318ba9"/></linearGradient><linearGradient id="helixLower" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#278d88"/><stop offset="50%" stop-color="#adf4df"/><stop offset="100%" stop-color="#3aa4bd"/></linearGradient><filter id="helixGlow"><feGaussianBlur stdDeviation="4" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><line class="helix-axis" x1="480" y1="10" x2="480" y2="250"/> <path class="helix-backbone upper" d="${upper.join(" ")}"/><path class="helix-backbone lower" d="${lower.join(" ")}"/>${rungs.join("")}</svg><div class="dna-helix-legend"><span><i class="helix-key reference"></i> Referans ipliği</span><span><i class="helix-key sample"></i> Örnek okuması</span><span><i class="helix-key mismatch"></i> Uyuşmazlık</span></div></section>`;
}

function renderDnaSequence(sample) {
    const reference = [...sample.referenceSequence];
    const bases = [...sample.currentSequence];
    const mismatches = bases.reduce((indices, base, index) => (!isComplementaryPair(reference[index], base) ? [...indices, index] : indices), []);
    const hasMismatches = mismatches.length > 0;
    let activeIndex = null;
    if (hasMismatches) {
        const selected = Number.isInteger(state.selectedBaseIndex) ? state.selectedBaseIndex : -1;
        activeIndex = selected >= 0 && selected < bases.length && !isComplementaryPair(reference[selected], bases[selected])
            ? selected
            : mismatches[0];
        state.selectedBaseIndex = activeIndex;
        state.sequenceWindowStart = Math.floor(activeIndex / 12) * 12;
    } else {
        state.selectedBaseIndex = null;
        const maxStart = Math.max(0, Math.floor((bases.length - 1) / 12) * 12);
        state.sequenceWindowStart = Math.max(0, Math.min(maxStart, Number(state.sequenceWindowStart) || 0));
    }
    const windowStart = state.sequenceWindowStart;
    const paired = bases.length - mismatches.length;
    const currentBase = activeIndex == null ? null : bases[activeIndex];
    const referenceBase = activeIndex == null ? null : reference[activeIndex];
    const undoMarkup = state.dnaUndo?.sampleId === sample.id && !sample.sequenceVerified
        ? `<button type="button" class="button secondary" data-action="undo-base-edit">Son baz değişikliğini geri al</button>`
        : "";
    const palette = ["A", "C", "G", "T"].map((base) => `<button type="button" class="base-tool base-${base.toLowerCase()}" draggable="${sample.sequenceVerified ? "false" : "true"}" data-action="choose-base" data-base="${base}" data-sample-id="${esc(sample.id)}" data-drag-base="${base}" ${sample.sequenceVerified ? "disabled" : ""} aria-label="${base} nükleotidini seç veya sürükle"><strong>${base}</strong><small>${base === "A" ? "Adenin" : base === "C" ? "Sitozin" : base === "G" ? "Guanin" : "Timin"}</small></button>`).join("");
    const sourceCopy = sample.referenceSourceAccession ? `${sample.referenceSourceAccession} · yayımlanmış referansın ${fmt(reference.length)} bp eğitim penceresi` : "Sentetik eğitim referansı · gerçek bir soyu tükenmiş tür genomu değildir.";
    const sequenceProgress = Math.round((paired / Math.max(1, bases.length)) * 100);
    const challenge = hasMismatches ? `Konum ${String(activeIndex + 1).padStart(2, "0")} için doğru bazı bul. Doğru cevaptan sonra sıradaki uyuşmazlık otomatik açılır.` : "Gösterilen kısa DNA parçasındaki tüm tamamlayıcı baz çiftleri eşleşti.";
    const activeCard = hasMismatches
        ? `<section class="dna-single-base-card mismatch">
            <div class="dna-single-base-copy"><span class="panel-label">AKTİF NÜKLEOTİT · ${String(activeIndex + 1).padStart(2, "0")}/${bases.length}</span><h3>Hangi tamamlayıcı baz gelmeli?</h3><p>${esc(challenge)}</p></div>
            <div class="dna-single-base-pair"><div><small>REFERANS İPLİĞİ</small><strong>${esc(referenceBase)}</strong></div><span class="dna-pair-arrow">↔</span><button type="button" class="dna-single-drop-target mismatch" data-drop-base-index="${activeIndex}" data-drop-sample-id="${esc(sample.id)}" data-action="select-base" data-index="${activeIndex}" data-sample-id="${esc(sample.id)}" aria-label="Konum ${activeIndex + 1} için örnek bazı ${currentBase}; buraya doğru baz bırak" ${sample.sequenceVerified ? "disabled" : ""}>${esc(currentBase)}</button></div>
            <div class="base-tool-tray dna-choice-tray">${palette}</div>
            <p id="dna-feedback" class="dna-feedback-line">DNA baz eşleşmesi: A–T ve G–C. Doğru bazı hedefe sürükle veya karta tıkla.</p>
            <div class="dna-challenge-footer">${undoMarkup}<span class="dna-challenge-hint">Turuncu = uyuşmazlık · Neon mavi = seçili konum</span></div>
        </section>`
        : `<section class="dna-sequence-complete" role="status" aria-live="polite"><div class="dna-complete-icon">✓</div><div><span class="panel-label">DNA EŞLEŞTİRME TAMAMLANDI</span><h3>${paired}/${bases.length} baz çifti doğru eşleşti</h3><p>Referans ipliği ile örnek ipliği A–T ve C–G tamamlayıcılık kurallarına göre uyuşuyor. Bu sonuç yalnızca ekranda görünen kısa segment içindir.</p></div><span class="pill success">${sequenceProgress}% EŞLEŞME</span></section>`;
    return `<div class="dna-sequence-box dna-alignment-game dna-single-challenge">
        <div class="genetics-stage-top"><div><span class="panel-label">DNA LABORATUVARI · GÖREV 01/05</span><h2>DNA eşleşme görevi</h2><p>${esc(sample.speciesName)} · ${esc(sourceCopy)}</p></div><div class="dna-stage-head-actions"><span class="pill ${hasMismatches ? "warning" : "success"}">${hasMismatches ? `${mismatches.length} uyuşmazlık` : "Dizi eşleşti"}</span><button type="button" class="button secondary small dna-help-trigger" data-action="open-dna-rna-help" aria-label="DNA ve RNA hakkında bilgi ve ipucu">ⓘ DNA / RNA bilgisi</button></div></div>
        <section class="dna-challenge-progress"><div><span>SEGMENT EŞLEŞME İLERLEMESİ</span><strong>${paired}/${bases.length} baz çifti eşleşti</strong></div><div class="dna-challenge-progress-track"><span style="width:${sequenceProgress}%"></span></div></section>
        <section class="dna-evidence-qc" aria-label="DNA parçası kalite ve kanıt sınırları"><div><small>NUMUNE KALİTESİ</small><strong>${Number.isFinite(Number(sample.quality)) ? `${Math.round(Number(sample.quality) * 10) / 10}/100` : "Belirtilmedi"}</strong><span>Ön değerlendirme skoru</span></div><div><small>İNCELEME PENCERESİ</small><strong>${bases.length} bp</strong><span>Kısa dizi parçası</span></div><div><small>TÜM GENOM KAPSAMASI</small><strong>ÖLÇÜLMEDİ</strong><span>Bu ekrandan çıkarılamaz</span></div><div><small>REFERANS KÖKENİ</small><strong>${sample.referenceSourceAccession ? "KAYITLI REFERANS" : "SENTETİK SENARYO"}</strong><span>${esc(sample.referenceSourceAccession || "Eğitim için üretilen dizi")}</span></div></section>
        <div class="dna-evidence-limit"><strong>Bilimsel sınır</strong><p>Buradaki eşleşme yalnızca gösterilen ${bases.length} bazlık eğitim penceresini karşılaştırır. Tam genomun yeniden oluşturulduğunu, tarih öncesi DNA'nın eksiksiz korunduğunu veya canlı üretiminin doğrulandığını göstermez. Eksik bölgeler, hasar ve kirlenme bu kısa pencereyle tek başına değerlendirilemez.</p></div>
        ${renderDnaHelix(reference, bases, windowStart, activeIndex ?? -1)}
        ${activeCard}
        <div class="genetics-stage-actions"><p>${hasMismatches ? `${mismatches.length} uyuşmazlığı tek tek çöz. Her doğru seçimden sonra sıradaki uyuşmazlığa geçilir.` : "Segmentteki bütün baz çiftleri tamamlayıcı. Şimdi kalite ve kaynak sınırlarını incele."}</p><button class="button primary" data-action="go-dna-validation" ${hasMismatches ? "disabled" : ""}>${hasMismatches ? "Önce bazları eşleştir" : "Dizi kalite kontrolüne geç →"}</button></div>
    </div>`;
}

function buildRnaBars(settings, targets = { signalBalance: 50, expression: 50, stability: 50 }, seed = 1) {
    const keys = ["signalBalance", "expression", "stability"];
    const values = Object.fromEntries(keys.map((key) => [key, Number(settings[key] ?? 50)]));
    const targetValues = Object.fromEntries(keys.map((key) => [key, Number(targets[key] ?? 50)]));
    const matches = Object.fromEntries(keys.map((key) => [key, valueToLevel(values[key]) === valueToLevel(targetValues[key])]));
    const allMatch = keys.every((key) => matches[key]);
    const random = seededRandom(seed);
    const phases = keys.map(() => random() * Math.PI * 2);
    const noiseField = Array.from({ length: 32 }, () => random());
    return Array.from({ length: 32 }, (_, index) => {
        const key = keys[index % keys.length];
        const match = matches[key];
        const wave = Math.abs(Math.sin(index * (0.28 + phases[0] * .05) + phases[1] + values.signalBalance * 0.011));
        const envelope = Math.abs(Math.cos(index * (0.13 + phases[2] * .03) + values.expression * 0.009 + phases[0]));
        const noise = noiseField[index];
        const height = Math.max(9, Math.min(96, 11 + wave * values.signalBalance * 0.42 + envelope * values.expression * 0.22 + noise * (100 - values.stability) * 0.17));
        const className = allMatch ? "signal-good" : match ? "signal-good" : (Math.abs(values[key] - targetValues[key]) > 18 ? "signal-bad" : "signal-warn");
        return `<span data-rna-bar class="${className}" data-signal-key="${key}" data-signal-match="${match ? "true" : "false"}" style="height:${height.toFixed(1)}%" title="${rnaLabels[key].title}: ${match ? "hedef aralığında" : "ayarlanmalı"}"></span>`;
    }).join("");
}

function buildRnaTranscript(sample) {
    // The reference strand is displayed as the coding strand (5′→3′).
    // Its paired observed strand is the template strand (3′→5′) for this teaching model.
    const codingStrand = [...sample.referenceSequence];
    const templateStrand = [...sample.currentSequence];
    const rna = templateStrand.map((base) => rnaComplementaryBase(base));
    const codingAsRna = codingStrand.map((base) => base === "T" ? "U" : base);
    const consistentPositions = rna.reduce((count, base, index) => count + Number(base === codingAsRna[index]), 0);
    const consistency = `${consistentPositions}/${rna.length}`;
    const makeTrack = (bases, kind, label, direction, unit) => {
        const groups = [];
        for (let start = 0; start < bases.length; start += 3) {
            const triplet = bases.slice(start, start + 3).map((base, offset) => `<span class="transcript-base ${kind}" title="Konum ${start + offset + 1}">${esc(base)}</span>`).join("");
            groups.push(`<div class="transcript-group">${triplet}<small>${String(start + 1).padStart(2, "0")}–${String(Math.min(start + 3, bases.length)).padStart(2, "0")}</small></div>`);
        }
        return `<div class="transcript-lane"><div class="transcript-lane-label"><strong>${label}</strong><small>${direction} · ${bases.length} ${unit}</small></div><div class="transcript-groups">${groups.join("")}</div></div>`;
    };
    const consistencyClass = consistentPositions === rna.length ? "success" : "warning";
    const consistencyCopy = consistentPositions === rna.length
        ? "mRNA dizisi, kodlayan DNA ipliğiyle T yerine U kullanımı dışında tutarlı."
        : "Kalıp iplikten üretilen mRNA ile kodlayan iplik arasında fark var; bu bir model içi tutarsızlık olarak gösteriliyor.";
    return `<section class="transcript-module"><div class="transcript-module-head"><div><span class="panel-label">SENTETİK TRANSKRİPSİYON</span><h3>DNA çift ipliğinden RNA transkriptine</h3><p>Bu eğitim görünümünde referans iplik kodlayan DNA, eşleşen örnek iplik ise kalıp DNA olarak gösterilir.</p></div><div class="dna-stage-head-actions"><span class="pill success">DNA SEGMENTİ DOĞRULANDI</span><button type="button" class="button secondary small dna-help-trigger" data-action="open-dna-rna-help" aria-label="DNA ve RNA hakkında bilgi ve ipucu">ⓘ DNA / RNA bilgisi</button></div></div>${makeTrack(codingStrand, "dna-coding", "DNA KODLAYAN İPLİK", "5′ → 3′", "bp")}${makeTrack(templateStrand, "dna-template", "DNA KALIP İPLİĞİ", "3′ → 5′", "bp")}<div class="transcript-connector"><span></span><strong>RNA POLİMERAZI · KALIPTAN OKUMA</strong><span></span></div>${makeTrack(rna, "rna", "mRNA TRANSKRİPTİ", "5′ → 3′", "nt")}<div class="transcript-consistency ${consistencyClass}"><strong>Kodlayan iplik tutarlılığı · ${consistency}</strong><p>${consistencyCopy}</p><small>DNA kalıbı A→RNA U, T→A, C→G, G→C. mRNA, kodlayan DNA dizisiyle T/U farkı dışında aynı sırayı izler.</small></div><div class="transcript-footnote"><span>i</span><p>DNA iplikleri birbirine zıt yönde ilerler (antiparalel). RNA polimeraz kalıp ipliği 3′→5′ yönünde okur ve RNA'yı 5′→3′ yönünde sentezler. Bu ekran yalnızca sentetik ${rna.length} nükleotitlik simülasyon parçasını gösterir; gerçek fosil RNA'sı veya gen ifadesi ölçümü değildir.</p></div></section>`;
}

function visibleReferenceForRnaKey(key, researchedCount, totalReferences) {
    return (researchedCount >= totalReferences && totalReferences > 0) || (key === "signalBalance" && researchedCount > 0);
}

function renderRnaEditor(sample, species, profile, researchedCount, totalReferences) {
    const keys = Object.keys(rnaLabels);
    const targets = getRnaModelTargets(species, profile, researchedCount);
    const numericSettings = Object.fromEntries(keys.map((key) => [key, sample.rnaSettings?.[key] ? levelToValue(sample.rnaSettings[key]) : 50]));
    const targetMatchCount = keys.filter((key) => valueToLevel(numericSettings[key]) === valueToLevel(targets[key])).length;
    const step = Math.max(0, Math.min(2, Number(state.rnaSignalStep) || 0));
    const key = keys[step];
    const meta = rnaLabels[key];
    const value = numericSettings[key];
    const known = (researchedCount >= totalReferences && totalReferences > 0) || (key === "signalBalance" && researchedCount > 0);
    const targetLevel = valueToLevel(targets[key]);
    const currentMatches = targetLevel === valueToLevel(value);
    const seed = hashString(`${sample.id}|${species?.id || sample.speciesId}|${sample.quality}|rna-signal-v13`);
    const stageProgress = keys.map((item, index) => `<span class="${index < step ? "done" : index === step ? "active" : ""}">${index < step ? "✓" : `0${index + 1}`} ${rnaLabels[item].title}</span>`).join("");
    const targetData = `data-rna-target-signal="${targets.signalBalance}" data-rna-target-expression="${targets.expression}" data-rna-target-stability="${targets.stability}" data-rna-seed="${seed}" data-rna-known-keys="${known ? key : ""}"`;
    return `<section class="genetics-stage-card rna-stage-card" id="rna-panel"><div class="genetics-stage-top"><div><span class="panel-label">DNA LABORATUVARI · GÖREV 04/05</span><h2>RNA model sinyalini dengele</h2><p>${esc(sample.speciesName)} · Bu sentetik simülasyon modelinde her seferinde tek parametre ayarlanır.</p></div><span class="pill ${targetMatchCount === 3 ? "success" : "warning"}">${step + 1}/3 PARAMETRE</span></div><div class="evidence-step-progress">${stageProgress}</div><div class="rna-lab-overview"><div class="rna-lab-overview-copy"><span class="panel-label">CANLI SİNYAL OKUMASI</span><h3>${esc(meta.title)}</h3><p>${esc(meta.description)} Kaydırıcıyı değiştir; bu parametre hedef aralığına gelince bir sonraki ayar kendiliğinden açılır.</p><strong id="rna-signal-status" class="rna-signal-status ${currentMatches ? "complete" : "adjusting"}">${currentMatches ? "✓ BU PARAMETRE HEDEFTE" : `AYAR GEREKLİ · ${step + 1}/3`}</strong></div><div class="rna-signal-readout"><span>MODEL KARARLILIĞI</span><strong id="rna-stability-readout">${numericSettings.stability}</strong><small>/ 100</small></div></div><div class="rna-signal-plot ${targetMatchCount === 3 ? "all-green" : "has-mismatch"}" id="rna-signal-plot" ${targetData}>${buildRnaBars(numericSettings, targets, seed)}</div><div class="rna-plot-axis"><span>Başlangıç</span><span>Simülasyon sinyal penceresi</span><span>Bitiş</span></div><div class="rna-step-control"><span class="panel-label">PARAMETRE ${String(step + 1).padStart(2,"0")} / 03</span><h3>${esc(meta.title)}</h3><p>${esc(meta.description)}</p><div class="rna-range-line"><input type="range" min="0" max="100" step="1" value="${value}" data-rna-key="${key}" aria-label="${esc(meta.title)} simülasyon değeri"><output data-rna-output="${key}">${value}/100 · ${levelText(valueToLevel(value))}</output></div><div class="rna-range-scale"><span>Düşük · 0</span><span>Orta · 50</span><span>Yüksek · 100</span></div><div class="rna-target-hint"><strong>${known ? `Araştırma referansı: ${levelText(targetLevel)}` : "Referans bilgisi eksik · simülasyon hipotezi"}</strong><p>${known ? "Araştırma notunda görülen sınıfla eşleştir. Ölçüm değeri gerçek biyolojik ölçüm değildir." : "Sütunların rengi geri bildirim verir. Değerleri değiştirerek modelin hedef aralığını bul."}</p></div></div><div class="rna-stage-result"><strong>${targetMatchCount}/3 parametre hedefte</strong><p>${targetMatchCount === 3 ? "Tüm parametreler eşleşti. Model sonucu doğrulanabilir." : "Yeşil sütunlar hedefle eşleşen parametreleri gösterir; bu adımda yalnızca bir kaydırıcı açıktır."}</p></div><div class="genetics-stage-actions"><p>${currentMatches ? "Bu parametre hedef aralığında. Sonraki parametre açılacak." : "Her değişiklik grafik görünümünü ve model uyumunu etkiler."}</p><span class="pill ${currentMatches ? "success" : "warning"}">${currentMatches ? "HEDEFTE" : "AYARLA"}</span></div><p class="feedback" id="rna-save-feedback">Bu grafik örnek ve senaryo kimliğine göre üretilen sentetik sinyaldir; aynı deneme içinde sabit kalır.</p></section>`;
}

function getRnaMiniQuestion(sample) {
    const bank = [
        { prompt: "DNA şablon zincirindeki A bazı için RNA'da hangi tamamlayıcı baz bulunur?", correct: "U", options: ["T", "U", "G", "C"], explanation: "RNA'da adenin (A), urasil (U) ile eşleşir; DNA'daki timin (T) RNA dizisinde kullanılmaz." },
        { prompt: "DNA şablon zincirindeki T bazı için RNA karşılığı hangisidir?", correct: "A", options: ["A", "U", "C", "G"], explanation: "Bu eğitim modelinde DNA şablonundaki T, RNA'da A ile eşleştirilir." },
        { prompt: "DNA şablonundaki C bazına karşılık RNA'da hangi baz gelir?", correct: "G", options: ["U", "A", "G", "T"], explanation: "Sitozin (C), transkripsiyon eşleşmesinde guanin (G) ile eşleşir." },
        { prompt: "DNA şablonundaki G bazının RNA eşleşmesi hangisidir?", correct: "C", options: ["C", "G", "A", "U"], explanation: "Guanin (G), tamamlayıcı eşleşmede sitozin (C) ile eşleşir." },
        { prompt: "RNA'da DNA'daki T bazının yerini hangi baz alır?", correct: "U", options: ["T", "U", "A", "G"], explanation: "RNA, DNA'daki timin yerine urasil (U) kullanır. Bu, RNA'yı ayırt eden temel farklardan biridir." },
        { prompt: "DNA şablon dizisi A-C-G-T ise basit tamamlayıcı RNA dizisi hangisidir?", correct: "U-G-C-A", options: ["U-G-C-A", "A-C-G-U", "T-G-C-A", "U-C-G-A"], explanation: "Bu kısa şablon örneğinde tamamlayıcı RNA dizisi U-G-C-A olur. Bu yalnızca dört bazlık eğitim örneğidir." },
        { prompt: "DNA'nın kodlayan zinciri A-C-G-T olarak verilirse aynı yönelime göre basit mRNA gösterimi hangisidir?", correct: "A-C-G-U", options: ["U-G-C-A", "A-C-G-U", "A-C-G-T", "T-G-C-A"], explanation: "Kodlayan zincirin mRNA karşılığı aynı harf sırasını izler; RNA'da T yerine U gösterilir. Gerçek dizilerde yönelim ve anotasyon mutlaka belirtilmelidir." },
        { prompt: "Bu sentetik RNA çiziminde C bazının eşleşme partneri hangisidir?", correct: "G", options: ["A", "U", "G", "T"], explanation: "RNA baz eşleşmesinde C-G çifti korunur. Buradaki soru bir eşleşme kuralını sınar, genomu doğrulamaz." },
        { prompt: "DNA ile RNA'yı ayırt eden temel baz farkı hangisidir?", correct: "RNA'da U, DNA'da T", options: ["RNA'da U, DNA'da T", "RNA'da T, DNA'da U", "İkisinde de yalnızca T", "İkisinde de yalnızca U"], explanation: "RNA tipik olarak urasil (U), DNA ise timin (T) kullanır. Bu fark tek başına molekülün işlevini bütünüyle açıklamaz." },
        { prompt: "RNA'nın DNA'dan farklı olarak çoğu hücresel örnekte üstlendiği temel rol hangisidir?", correct: "Gen bilgisinin kullanımı ve düzenlenmesinde görev almak", options: ["Eksik fosil genomunu tamamlamak", "Gen bilgisinin kullanımı ve düzenlenmesinde görev almak", "Tüm genleri tek başına saklamak", "Türün doğrudan atasını belirlemek"], explanation: "RNA'nın farklı türleri gen ifadesi ve düzenlenmesinde görev alır. RNA varlığı, eski bir genomun eksiksiz geri kazanıldığı anlamına gelmez." }
    ];
    const index = hashString(`${sample?.id || "sample"}|${sample?.speciesId || "species"}|rna-quiz-v13`) % bank.length;
    return bank[index];
}

function getLabStationStatus(id) {
    const player = state.player || {};
    const specimens = player.specimens || [];
    const molecularReports = player.molecularReports || [];
    const dnaSamples = player.dnaSamples || [];
    const assemblies = player.genomeAssemblies || [];
    const relatives = player.researchedRelatives || [];
    const incubation = player.activeIncubation;
    const statuses = {
        specimen: `${specimens.length} numune kaydı`,
        molecular: `${molecularReports.length}/${specimens.length || 0} ön tarama`,
        dna: `${dnaSamples.length} DNA/RNA kaydı`,
        genome: `${assemblies.length} montaj kaydı`,
        comparative: `${relatives.length} karşılaştırma`,
        development: incubation ? "Gelişim döngüsü aktif" : `${(player.incubationHistory || []).length} gelişim raporu`
    };
    return statuses[id] || "Durum bekleniyor";
}

function renderLaboratory() {
    const player = state.player || {};
    const specimens = player.specimens || [];
    const molecularReports = player.molecularReports || [];
    const dnaSamples = player.dnaSamples || [];
    const assemblies = player.genomeAssemblies || [];
    const relatives = player.researchedRelatives || [];
    const stations = [
        { id: "specimen", number: "01", title: "Numune hazırlama", subtitle: "Numune kabulü ve kayıt kontrolü", text: "Saha kodunu, korunma koşullarını, fiziksel hasarı ve numune kimliğini denetle.", icon: "⌘", view: "archive", metric: `${specimens.length} kayıt`, state: specimens.length ? "KAYIT VAR" : "NUMUNE BEKLİYOR", color: specimens.length ? "ready" : "idle" },
        { id: "molecular", number: "02", title: "Moleküler analiz", subtitle: "Kalite, parçalanma ve risk taraması", text: "Numune geçmişinden türetilen simülasyon içi ön tarama raporunu üret; eksik kanıtı görünür tut.", icon: "◉", view: "molecular", metric: `${molecularReports.length} rapor`, state: specimens.length ? "ANALİZE AÇIK" : "NUMUNE GEREKLİ", color: specimens.length ? "ready" : "idle" },
        { id: "dna", number: "03", title: "DNA / RNA laboratuvarı", subtitle: "Dizi eşleştirme ve transkripsiyon", text: "Baz çiftlerini, kısa dizileri, kalite kontrolünü ve RNA modelini adım adım incele.", icon: "⌁", view: "genetics", metric: `${dnaSamples.length} kayıt`, state: dnaSamples.length ? "KAYIT VAR" : "KİLİTLİ", color: dnaSamples.length ? "ready" : "idle" },
        { id: "genome", number: "04", title: "Genom kütüphanesi", subtitle: "Montajlar, parçalar ve veri kapsamı", text: "Sentetik eğitim segmentlerini, montaj kayıtlarını ve bilinmeyen bölgeleri aynı katalogda görüntüle.", icon: "▦", view: "genomeLibrary", metric: `${assemblies.length} montaj`, state: dnaSamples.length ? "KAYITLARI GÖR" : "VERİ BEKLİYOR", color: dnaSamples.length ? "ready" : "idle" },
        { id: "comparative", number: "05", title: "Karşılaştırmalı genetik", subtitle: "Filogenetik ve yaşayan referanslar", text: "Yaşayan referansların hangi özellikleri karşılaştırabildiğini ve hangi iddiaları desteklemediğini değerlendir.", icon: "⑂", view: "comparative", metric: `${relatives.length} araştırma`, state: relatives.length ? "ARAŞTIRMA VAR" : "KANIT GEREKLİ", color: relatives.length ? "ready" : "idle" },
        { id: "development", number: "06", title: "Gelişim simülasyonu", subtitle: "Biyoreaktör ve sanal model", text: "Araştırma kapsamı ve numune geçmişiyle sınırlı, açık varsayımlı simülasyon modelini incele.", icon: "◈", view: "incubation", metric: `${(player.incubationHistory || []).length} rapor`, state: player.activeIncubation ? "DÖNGÜ AKTİF" : "HAZIRLIK GEREKLİ", color: player.activeIncubation ? "ready" : "idle" }
    ];
    const cards = stations.map((station) => `<button type="button" class="lab-station-card ${station.color}" data-action="open-lab-station" data-view="${station.view}"><span class="lab-station-card-top"><span class="lab-station-number">${station.number}</span><span class="lab-station-icon">${station.icon}</span><span class="lab-station-state ${station.color}">${station.state}</span></span><span class="lab-station-title">${station.title}</span><span class="lab-station-subtitle">${station.subtitle}</span><span class="lab-station-description">${station.text}</span><span class="lab-station-footer"><strong>${station.metric}</strong><b>İSTASYONU AÇ ↗</b></span></button>`).join("");
    const lastLog = (player.researchLog || []).filter((item) => ["molecular-screen", "scan", "dna", "genome", "comparative", "incubation"].includes(item.category)).slice(0, 4);
    const recent = lastLog.length ? `<div class="lab-recent-list">${lastLog.map((item) => `<article><span class="lab-recent-dot"></span><div><strong>${esc(item.title)}</strong><small>${esc(item.description || "Araştırma günlüğüne kaydedildi.")}</small></div><time>${dateText(item.createdAt || item.at)}</time></article>`).join("")}</div>` : `<div class="lab-recent-empty">Henüz laboratuvar işlemi yok. İlk saha numunesi arşive eklendiğinde araştırma akışı burada görünmeye başlayacak.</div>`;
    return `<div class="page-shell laboratory-page">
        ${pageHeading("PALEO NEXUS · ARAŞTIRMA KOMPLEKSİ", "Araştırma laboratuvarı", "Altı istasyon, tek araştırma zinciri. Bir modülde kaydedilen kanıt ve belirsizlik sonraki istasyonlarda korunur.", `<span>AKTİF İSTASYON</span><strong>06 MODÜL</strong>`)}
        <section class="lab-command-strip"><div><span class="lab-live-indicator"></span><div><strong>ARAŞTIRMA OPERASYON MERKEZİ</strong><small>Yerel araştırma veritabanına bağlı · Simülasyon modu</small></div></div><div class="lab-command-stats"><span><b>${specimens.length}</b> NUMUNE</span><span><b>${molecularReports.length}</b> MOLEKÜLER RAPOR</span><span><b>${dnaSamples.length}</b> DNA KAYDI</span><span><b>${assemblies.length}</b> MONTAJ</span></div></section>
        <section class="lab-workflow-panel"><div class="lab-section-heading"><div><span class="panel-label">ARAŞTIRMA ZİNCİRİ</span><h2>Numuneden gelişim modeline</h2></div><span class="lab-pipeline-note">Tamamlanmamış aşamalar başarı gibi gösterilmez.</span></div><div class="lab-pipeline-track">${[
            ["01", "Numune", specimens.length > 0], ["02", "Moleküler", molecularReports.length > 0], ["03", "DNA / RNA", dnaSamples.length > 0], ["04", "Genom", assemblies.length > 0], ["05", "Referans", relatives.length > 0], ["06", "Gelişim", Boolean(player.activeIncubation || (player.incubationHistory || []).length)]
        ].map(([number, label, done]) => `<div class="lab-pipeline-step ${done ? "done" : "pending"}"><span>${done ? "✓" : number}</span><strong>${label}</strong></div>`).join("")}</div></section>
        <div class="lab-station-grid">${cards}</div>
        <section class="lab-lower-grid"><article class="content-panel lab-recent-panel"><div class="panel-header"><div><span class="panel-label">AUDIT TRAIL</span><h2>Son laboratuvar işlemleri</h2></div><button class="button secondary small" data-action="open-logs">Tüm günlüğü aç</button></div><div class="panel-body">${recent}</div></article><article class="content-panel lab-integrity-panel"><div class="panel-header"><div><span class="panel-label">EVIDENCE INTEGRITY</span><h2>Veri güvenliği ilkesi</h2></div><span class="pill success">AKTİF</span></div><div class="panel-body"><div class="lab-integrity-rule"><b>01</b><span>Doğrudan fosil bulgusu, yaşayan referans ve simülasyon varsayımı ayrı kaydedilir.</span></div><div class="lab-integrity-rule"><b>02</b><span>Eksik veri otomatik tamamlanmış veya doğrulanmış sayılmaz.</span></div><div class="lab-integrity-rule"><b>03</b><span>DNA segmenti veya model uyumu, tam genom ya da gerçek canlı üretimi değildir.</span></div></div></article></section>
    </div>`;
}

function renderMolecularAnalysis() {
    const specimens = Array.isArray(state.player?.specimens) ? state.player.specimens : [];
    const reports = Array.isArray(state.player?.molecularReports) ? state.player.molecularReports : [];
    if (!specimens.length) return `<div class="page-shell molecular-page">${pageHeading("LAB STATION 02 · MOLECULAR ANALYSIS", "Moleküler analiz istasyonu", "Numune kalitesi, korunma geçmişi ve veri eksiklerini ön incele.")}${emptyState("◉", "Analiz edilecek numune yok", "Önce küresel saha atlasından bir sefer tamamla. Numune arşive eklendiğinde ön tarama açılır.", "open-expedition", "Keşif atlasına git")}</div>`;
    const selected = specimens.find((item) => item.id === state.molecularSpecimenId) || specimens.find((item) => item.id === state.selectedSpecimenId) || specimens[0];
    state.molecularSpecimenId = selected.id;
    const report = reports.find((item) => item.specimenId === selected.id) || null;
    const species = selected.speciesId ? speciesById(selected.speciesId) : null;
    const risk = report?.contaminationRisk || "unknown";
    const riskLabels = { low: "DÜŞÜK MODEL SİNYALİ", medium: "ORTA MODEL SİNYALİ", high: "YÜKSEK MODEL SİNYALİ", unknown: "ANALİZ BEKLİYOR" };
    const riskClass = risk === "low" ? "success" : risk === "medium" ? "warning" : risk === "high" ? "danger" : "muted";
    const metric = (label, value, note, stateClass = "") => `<article class="molecular-metric ${stateClass}"><span>${label}</span><strong>${value}</strong><small>${note}</small></article>`;
    const reportPanel = report ? `<section class="content-panel molecular-report-panel"><div class="panel-header"><div><span class="panel-label">ARCHIVED SCREENING REPORT · ${esc(report.id)}</span><h2>Ön tarama raporu</h2><p>${dateText(report.assessedAt)} · ${esc(report.specimenCode)}</p></div><span class="pill ${riskClass}">${riskLabels[risk]}</span></div><div class="panel-body"><div class="molecular-metric-grid">${metric("MODEL BÜTÜNLÜĞÜ", `${report.integrityScore}/100`, "Kalite + saha hasarı girdisi", "positive")}${metric("PARÇALANMA ENDEKSİ", `${report.fragmentationIndex}/100`, "Yüksek değer daha fazla model parçalanmasıdır", "caution")}${metric("KİRLENME RİSK SİNYALİ", riskLabels[risk], "Gerçek laboratuvar sonucu değildir", riskClass)}${metric("MODEL GÜVEN ENDEKSİ", `${report.screeningConfidence}/92`, "Simülasyon içi veri göstergesi; gerçek güven skoru değildir", "neutral")}</div><div class="molecular-interpretation"><strong>MODEL YORUMU</strong><p>${esc(report.interpretation)}</p><small>Kaydedilen saha hasarı: ${report.damageEvidenceAvailable ? `${report.excavationDamage}/100` : "BİLİNMİYOR"} · Numune kalitesi: ${report.sampleQuality}/100</small></div><div class="molecular-limitations">${(report.limitations || []).map((item) => `<p><span>i</span>${esc(item)}</p>`).join("")}</div></div></section>` : `<section class="content-panel molecular-run-panel"><div class="panel-header"><div><span class="panel-label">PRE-ANALYTICAL SCREEN</span><h2>Ön tarama başlatılmadı</h2><p>Bu işlem, kayıtlı numune kalite ve saha geçmişinden simülasyon içi bir değerlendirme üretir.</p></div><span class="pill warning">BEKLİYOR</span></div><div class="panel-body"><div class="molecular-pending-grid">${metric("NUMUNE KALİTESİ", `${fmt(selected.quality || 0)}/100`, "Saha kaydındaki simülasyon kalite puanı")}${metric("SAHA HASARI", selected.fieldSurvey?.excavation?.damageIndex == null ? "BİLİNMİYOR" : `${fmt(selected.fieldSurvey.excavation.damageIndex)}/100`, "Hasar indeksi mevcutsa kullanılır")}${metric("DNA DURUMU", selected.dnaSampleId ? "SENTETİK KAYIT VAR" : "KAYIT YOK", "DNA analizi ayrıca açılır")}</div><div class="molecular-start-box"><div><strong>Simülasyon ön taraması</strong><p>Sonuç, yalnızca simülasyonun numune kalitesi ve saha hasarı değişkenlerini işler. Kontaminasyon tespiti veya antik DNA doğrulaması değildir.</p></div><button class="button primary" data-action="run-molecular-analysis" data-id="${esc(selected.id)}" ${state.molecularPending ? "disabled" : ""}>${state.molecularPending ? "Analiz ediliyor…" : "Ön taramayı çalıştır · $12.500"}</button></div></div></section>`;
    return `<div class="page-shell molecular-page">${pageHeading("LAB STATION 02 · MOLECULAR ANALYSIS", "Moleküler analiz istasyonu", "Numune geçmişini ve korunma verisini değerlendir. Bu istasyon gerçek laboratuvar prosedürü değil, eğitim amaçlı karar simülasyonudur.", `<span>ARŞİVLİ RAPOR</span><strong>${reports.length}</strong>`)}
        <section class="molecular-specimen-bar"><div><span class="panel-label">İNCELEMEYE ALINAN NUMUNE</span><strong>${esc(selected.fieldCode || selected.id)}</strong><small>${esc(species?.name || selected.speciesName || "Tür henüz tanımlanmadı")} · ${esc(selected.siteName || selected.region || "Saha kaydı")}</small></div><label>NUMUNE SEÇ<select data-molecular-specimen>${specimens.map((item) => `<option value="${esc(item.id)}" ${item.id === selected.id ? "selected" : ""}>${esc(item.fieldCode || item.id)} · ${esc(item.scanStatus === "identified" ? item.speciesName || item.speciesId : "Tanımlanmamış numune")}</option>`).join("")}</select></label></section>
        <div class="molecular-workspace"><section class="content-panel molecular-sample-panel"><div class="panel-header"><div><span class="panel-label">SAMPLE CHAIN OF CUSTODY</span><h2>Numune kimliği ve geçmişi</h2></div><span class="pill ${selected.scanStatus === "identified" ? "success" : "warning"}">${selected.scanStatus === "identified" ? "TANIMLANMIŞ" : "HAM NUMUNE"}</span></div><div class="panel-body"><div class="molecular-sample-visual"><div class="molecular-sample-icon">⌘</div><div><strong>${esc(selected.fieldCode || "PN-SMP")}</strong><small>${esc(selected.siteName || "Saha adı yok")}</small></div></div><div class="molecular-meta-grid"><div><span>TOPLAMA TARİHİ</span><strong>${dateText(selected.collectedAt)}</strong></div><div><span>NUMUNE KALİTESİ</span><strong>${fmt(selected.quality || 0)}/100</strong></div><div><span>KORUNMA DURUMU</span><strong>${esc(selected.condition || "Kayıt yok")}</strong></div><div><span>TÜR KİMLİĞİ</span><strong>${esc(species?.name || "Belirlenmedi")}</strong></div></div><p class="molecular-provenance-note">Kaynak zinciri numune arşivinden alınır. Eksik kaynak veya hasar verisi boş bırakılır; tahminle doldurulmaz.</p></div></section>${reportPanel}</div>
        <div class="notice molecular-disclaimer"><strong>Bilimsel sınır:</strong> Buradaki bütünlük, parçalanma ve kontaminasyon ifadeleri simülasyona ait temsili göstergelerdir. Gerçek antik DNA analizi, laboratuvar saflığı veya gerçek moleküler kontaminasyon ölçümü değildir.</div>
    </div>`;
}

function renderGenomeLibrary() {
    const player = state.player || {};
    const samples = player.dnaSamples || [];
    const assemblies = player.genomeAssemblies || [];
    const activeCatalog = (state.catalog || []).filter((species) => species.catalogVisible !== false);
    const cards = activeCatalog.map((species) => {
        const sample = samples.find((item) => item.speciesId === species.id) || null;
        const assembly = assemblies.find((item) => item.speciesId === species.id) || null;
        const relativeCount = (player.researchedRelatives || []).filter((item) => item.speciesId === species.id).length;
        const status = assembly ? ["MONTAJ KAYDI", "success"] : sample?.sequenceVerified ? ["SEGMENT DOĞRULANDI", "info"] : sample ? ["DİZİ İNCELEMESİ", "warning"] : relativeCount ? ["REFERANS VERİSİ VAR", "muted"] : ["GENOM KAYDI YOK", "muted"];
        const sequenceMeta = sample ? `${sample.currentSequence.length} bp eğitim segmenti · kalite ${sample.quality}/100` : "Henüz DNA segment kaydı yok";
        const assemblyMeta = assembly ? `Araştırma kapsamı ${assembly.assessment?.researchCoverage ?? 0}% · ${esc(assembly.status || "Montaj kaydı")}` : "Tam genom verisi mevcut değil";
        return `<article class="genome-library-card"><div class="genome-library-art">${makeImage(species, "genome-library-image")}</div><div class="genome-library-card-copy"><div class="genome-library-card-top"><span class="pill ${status[1]}">${status[0]}</span><span class="genome-library-era">${esc(species.period || species.era || "Dönem bilinmiyor")}</span></div><h3>${esc(species.name)}</h3><p class="latin">${esc(species.scientificName)}</p><div class="genome-library-record-line"><span>DNA SEGMENTİ</span><strong>${esc(sequenceMeta)}</strong></div><div class="genome-library-record-line"><span>MONTAJ / KAPSAM</span><strong>${esc(assemblyMeta)}</strong></div><div class="genome-library-card-actions">${sample ? `<button class="button secondary small" data-action="open-genetics" data-dna-id="${esc(sample.id)}">Dizi kaydını aç ↗</button>` : `<span class="text-muted">${relativeCount ? `${relativeCount} referans araştırması` : "Veri bekleniyor"}</span>`}</div></div></article>`;
    }).join("");
    const partial = samples.filter((sample) => !sample.assemblyId).length;
    return `<div class="page-shell genome-library-page">${pageHeading("GENOME LIBRARY · RECORD CATALOG", "Genom kütüphanesi", "Türlere bağlı DNA eğitim segmentlerini, doğrulama durumlarını ve montaj kayıtlarını tek yerde izle. Segment kapsamı tam genom anlamına gelmez.", `<span>MONTAJ KAYDI</span><strong>${assemblies.length}</strong>`)}
        <div class="genome-library-summary"><div><span>DNA KAYDI</span><strong>${samples.length}</strong><small>Sentetik / içe aktarılan segment</small></div><div><span>DOĞRULANMIŞ SEGMENT</span><strong>${samples.filter((item) => item.sequenceVerified).length}</strong><small>Kısa dizi karşılaştırması</small></div><div><span>MONTAJ DOSYASI</span><strong>${assemblies.length}</strong><small>Simülasyon modeli kaydı</small></div><div><span>İŞLEM BEKLEYEN</span><strong>${partial}</strong><small>Montaj tamamlanmamış kayıt</small></div></div>
        <div class="genome-library-toolbar"><div><span class="panel-label">SPECIES GENOME INDEX</span><strong>${activeCatalog.length} katalog türü · ${samples.length} genom kaydı</strong></div><button class="button secondary small" data-action="open-laboratory">Laboratuvar merkezine dön</button></div>
        <div class="genome-library-grid">${cards}</div>
        <div class="notice"><strong>Veri kapsamı:</strong> Burada listelenen DNA segmentleri ve montajlar gerçek tam genom olarak sunulmaz. Referans genom, kısa eğitim dizisi, sentetik model ve bilinmeyen bölgeler ayrı tutulur.</div>
    </div>`;
}

async function runMolecularAnalysis(specimenId) {
    if (state.molecularPending) return;
    state.molecularPending = true;
    const button = viewRoot.querySelector(`[data-action="run-molecular-analysis"][data-id="${CSS.escape(specimenId)}"]`);
    if (button) { button.disabled = true; button.textContent = "Analiz ediliyor…"; }
    try {
        const result = await api.runMolecularAnalysis(specimenId);
        if (result?.playerData) state.player = result.playerData;
        if (!result?.success) {
            toast(result?.message || "Moleküler ön tarama tamamlanamadı.", "error", 5000);
            return;
        }
        state.molecularSpecimenId = specimenId;
        renderView();
        toast(result.message || "Moleküler ön tarama raporu arşivlendi.", "success", 3200);
    } catch (error) {
        toast("Moleküler analiz kaydedilemedi. Yerel kayıt bağlantısını kontrol et.", "error", 5000);
    } finally {
        state.molecularPending = false;
        const pendingButton = viewRoot.querySelector(`[data-action="run-molecular-analysis"][data-id="${CSS.escape(specimenId)}"]`);
        if (pendingButton) { pendingButton.disabled = false; pendingButton.textContent = "Ön taramayı çalıştır · $12.500"; }
    }
}


const healthGeneticsCases = Object.freeze({
    "cystic-fibrosis": {
        name: "Kistik fibrozis",
        gene: "CFTR",
        inheritance: "Otozomal resesif",
        mechanism: "CFTR genindeki hastalıkla ilişkili varyantlar, hücre zarındaki klorür kanalının işlevini etkileyebilir. Bu durum özellikle solunum ve sindirim sistemlerinde belirti oluşturabilir.",
        investigation: "Klinik değerlendirme; ter klorür testi ve uygun genetik analiz birlikte ele alınabilir. Tek bir varyant sonucu tek başına klinik tanı yerine geçmez.",
        care: "Genotipe uygun CFTR modülatörleri, solunum yolu temizliği, beslenme desteği ve düzenli uzman izlemi hastalık yönetiminin parçalarıdır.",
        geneCare: "Gen temelli tedaviler araştırma alanıdır; uygulanabilirlik genotipe, yaşa, ülkeye ve güncel klinik ölçütlere bağlıdır.",
        lesson: "Resesif kalıtımda hastalık genellikle ilgili genin iki kopyasında da hastalıkla ilişkili değişiklik bulunduğunda ortaya çıkar."
    },
    "sickle-cell": {
        name: "Orak hücre hastalığı",
        gene: "HBB",
        inheritance: "Otozomal resesif",
        mechanism: "HBB genindeki belirli varyant hemoglobinin yapısını değiştirir. Kırmızı kan hücreleri bazı koşullarda orak biçimini alabilir; ağrı ve damar tıkanıklığı gibi komplikasyonlar gelişebilir.",
        investigation: "Hemoglobin analizi ve uygun moleküler testler; klinik bulgular ve aile öyküsüyle birlikte değerlendirilir.",
        care: "Kapsamlı hastalık izlemi, komplikasyonların önlenmesi ve uygun hastalarda hastalık değiştirici tedaviler ya da kök hücre temelli yaklaşımlar gündeme gelebilir.",
        geneCare: "Bazı ülkelerde seçilmiş hastalar için gen temelli tedavi seçenekleri bulunur. Erişim ve uygunluk yerel kılavuzlara ve uzman değerlendirmesine bağlıdır.",
        lesson: "Genetik sonuç, hastalık şiddetini tek başına bütünüyle belirlemez; çevresel ve klinik etkenler de önemlidir."
    },
    "familial-hypercholesterolemia": {
        name: "Ailesel hiperkolesterolemi",
        gene: "LDLR · APOB · PCSK9",
        inheritance: "Çoğunlukla otozomal dominant",
        mechanism: "LDL kolesterolün kandan uzaklaştırılmasıyla ilişkili genlerdeki varyantlar, yaşam boyu yüksek LDL kolesterol düzeyine ve erken kalp-damar hastalığı riskine yol açabilir.",
        investigation: "Lipid profili, aile öyküsü ve uygun durumlarda genetik test birlikte kullanılır. Genetik doğrulama aile taramasını kolaylaştırabilir.",
        care: "Erken tanı, yaşam tarzı desteği, LDL düşürücü tedaviler ve aile bireylerinin kademeli taranması önemlidir.",
        geneCare: "Bu örnek, genetik bilginin doğrudan gen düzenlemesi olmadan da önleme ve kişiye uygun klinik yönetim sağlayabileceğini gösterir.",
        lesson: "Dominant kalıtımda tek bir gen kopyasındaki değişiklik hastalık riskini artırabilir; ailede herkeste aynı seyir görülmeyebilir."
    },
    "huntington": {
        name: "Huntington hastalığı",
        gene: "HTT",
        inheritance: "Otozomal dominant",
        mechanism: "HTT genindeki CAG tekrar sayısının hastalık aralığında artması, sinir sistemini etkileyen ilerleyici bir hastalıkla ilişkilidir.",
        investigation: "Genetik test, özellikle öngörücü test, kişinin bilgilendirilmiş kararı ve genetik danışmanlıkla ele alınmalıdır.",
        care: "Şu an hastalığı kesin olarak ortadan kaldıran standart bir tedavi yoktur. Belirti yönetimi, multidisipliner destek ve klinik araştırmalar önem taşır.",
        geneCare: "Gen susturma ve diğer gen temelli yaklaşımlar araştırılmaktadır; araştırma sonucu rutin tedaviyle aynı şey değildir.",
        lesson: "Öngörücü genetik test yalnızca teknik bir işlem değildir; psikolojik, ailevi ve mahremiyet boyutları da vardır."
    }
});

const healthGeneticsQuizzes = Object.freeze({
    "cystic-fibrosis": [
        { q: "Kistik fibrozis için kalıtım örüntüsü hangisidir?", options: [["ar", "Otozomal resesif"], ["ad", "Otozomal dominant"], ["mt", "Yalnızca anneden geçen mitokondriyal"]], correct: "ar", why: "Hastalık genellikle CFTR geninin iki kopyasında da hastalıkla ilişkili değişiklik olunca ortaya çıkar." },
        { q: "CFTR geni hangi işlevle ilişkilidir?", options: [["cl", "Hücre zarındaki klorür kanalı"], ["hb", "Hemoglobinin yapısı"], ["ldl", "LDL kolesterolün temizlenmesi"]], correct: "cl", why: "CFTR, hücre zarındaki klorür kanalının işleviyle ilişkilidir." },
        { q: "Tek bir genetik varyant sonucu için doğru yaklaşım hangisidir?", options: [["alone", "Tek başına kesin tanıdır"], ["ctx", "Klinik bulgular ve ter testiyle birlikte değerlendirilir"], ["drug", "Tedavi seçimini tek başına belirler"]], correct: "ctx", why: "Genetik sonuç klinik değerlendirmenin yerine geçmez; birlikte yorumlanır." }
    ],
    "sickle-cell": [
        { q: "Orak hücre hastalığı için kalıtım örüntüsü hangisidir?", options: [["ar", "Otozomal resesif"], ["ad", "Otozomal dominant"], ["xl", "Yalnızca X'e bağlı"]], correct: "ar", why: "Belirgin hastalık için genellikle HBB geninin iki kopyasında da ilgili değişiklik gerekir." },
        { q: "HBB geni neyle ilgilidir?", options: [["beta", "Hemoglobinin beta zinciri"], ["cl", "Klorür kanalı"], ["htt", "Huntingtin proteini"]], correct: "beta", why: "HBB, hemoglobinin beta zincirini kodlar." },
        { q: "Genetik sonuç hastalık şiddetini tek başına belirler mi?", options: [["yes", "Evet, her zaman"], ["no", "Hayır; çevresel ve klinik etkenler de önemlidir"], ["age", "Yalnızca yaşa bağlıdır"]], correct: "no", why: "Aynı genetik değişiklik farklı kişilerde farklı seyredebilir." }
    ],
    "familial-hypercholesterolemia": [
        { q: "Ailesel hiperkolesterolemide en sık anlatılan kalıtım örüntüsü hangisidir?", options: [["ar", "Otozomal resesif"], ["ad", "Otozomal dominant"], ["mt", "Mitokondriyal"]], correct: "ad", why: "Tek gen kopyasındaki değişiklik bile LDL düzeyini yükseltebilir." },
        { q: "Bu hastalıkta öne çıkan laboratuvar bulgusu hangisidir?", options: [["ldl", "Yüksek LDL kolesterol"], ["glu", "Yüksek kan şekeri"], ["hb", "Düşük hemoglobin"]], correct: "ldl", why: "LDL kolesterolün kandan temizlenmesiyle ilişkili genler etkilenir." },
        { q: "Bir ailede genetik doğrulamanın faydası nedir?", options: [["scr", "Aile bireylerinin taranmasını kolaylaştırabilir"], ["none", "Tedaviyi gereksiz kılar"], ["same", "Herkeste aynı seyri garanti eder"]], correct: "scr", why: "Doğrulanmış varyant, risk altındaki yakınların hedefli taranmasına yardımcı olur." }
    ],
    "huntington": [
        { q: "Huntington hastalığının temel kalıtım örüntüsü hangisidir?", options: [["ar", "Otozomal resesif"], ["ad", "Otozomal dominant"], ["xl", "X'e bağlı resesif"]], correct: "ad", why: "HTT geninin tek kopyasındaki hastalık aralığındaki değişiklik yeterlidir." },
        { q: "HTT genindeki hangi değişiklik hastalıkla ilişkilidir?", options: [["cag", "CAG tekrar sayısının hastalık aralığına artması"], ["del", "Genin tamamen silinmesi"], ["mt", "Mitokondriyal kopya kaybı"]], correct: "cag", why: "Hastalık, HTT içindeki CAG tekrarının uzamasıyla ilişkilidir." },
        { q: "Öngörücü genetik test neden danışmanlıkla yapılmalıdır?", options: [["psy", "Psikolojik, ailevi ve mahremiyet boyutları vardır"], ["date", "Sonuç kesin bir başlangıç tarihi verir"], ["cure", "Test tedaviyi hemen başlatır"]], correct: "psy", why: "Sonuç kişinin ve ailesinin hayatını etkileyebilir; bilgilendirilmiş karar önemlidir." }
    ]
});

function renderHealthGenetics() {
    const selectedId = healthGeneticsCases[state.healthGeneticsCondition] ? state.healthGeneticsCondition : "cystic-fibrosis";
    const item = healthGeneticsCases[selectedId];
    const quiz = state.healthGeneticsQuiz;
    const quizList = healthGeneticsQuizzes[selectedId] || [];
    const quizAnswers = (quiz && quiz.answers) || {};
    const quizScore = quizList.filter((item, index) => quizAnswers[index] === item.correct).length;
    const quizDone = quizList.length > 0 && Object.keys(quizAnswers).length === quizList.length;
    return `<div class="page-shell health-genetics-page">
      ${pageHeading("SAĞLIK GENETİĞİ", "Genetik bilgiden sağlık araştırmasına", "Paleo Nexus'un genetik öğrenme alanı, insan sağlığındaki kalıtsal hastalıkları ve tedavi yaklaşımlarını da inceler.")}
      <section class="health-genetics-intro">
        <div class="health-genetics-intro-copy"><span class="panel-label">GENETİK · KLİNİK BAĞLANTI</span><h2>Bir varyant, bir araştırma sorusu</h2><p>Bu modül genetik hastalıkların mekanizmasını, tanısal yaklaşımını ve tedavi sınıflarını eğitim amaçlı açıklar. Klinik tanı veya kişisel tedavi önerisi vermez.</p></div>
        <div class="health-genetics-stat"><strong>04</strong><span>ÖRNEK HASTALIK<br>VAKA DOSYASI</span></div>
      </section>
      <div class="health-genetics-layout">
        <aside class="health-case-selector">
          <div class="panel-label">VAKA KÜTÜPHANESİ</div>
          ${Object.entries(healthGeneticsCases).map(([id, data], index) => `<button type="button" class="health-case-button ${id === selectedId ? "active" : ""}" data-action="select-health-condition" data-condition="${id}" aria-pressed="${id === selectedId ? "true" : "false"}"><span class="health-case-index">0${index+1}</span><span><strong>${esc(data.name)}</strong><small>${esc(data.gene)}</small></span><b>›</b></button>`).join("")}
          <div class="health-case-note">Vaka kartları öğretim amaçlı özetlerdir. Klinik sınıflandırma ve tedavi standartları güncel kılavuzlara göre değişebilir.</div>
        </aside>
        <article class="health-case-detail">
          <div class="health-case-heading"><div><span class="panel-label">GENETİK VAKA PROFİLİ</span><h2>${esc(item.name)}</h2></div><span class="health-gene-tag">${esc(item.gene)}</span></div>
          <div class="health-case-meta"><div><span>KALITIM</span><strong>${esc(item.inheritance)}</strong></div><div><span>ARAŞTIRMA ODAĞI</span><strong>VARYANT → FENOTİP</strong></div></div>
          <div class="health-case-section"><span>01 / GENETİK MEKANİZMA</span><p>${esc(item.mechanism)}</p></div>
          <div class="health-case-section"><span>02 / TANI VE DEĞERLENDİRME</span><p>${esc(item.investigation)}</p></div>
          <div class="health-case-section"><span>03 / TEDAVİ VE YÖNETİM</span><p>${esc(item.care)}</p></div>
          <div class="health-case-section health-gene-therapy"><span>04 / GEN TERAPİSİ VE YENİ YAKLAŞIMLAR</span><p>${esc(item.geneCare)}</p></div>
          <div class="health-case-learning"><strong>ARAŞTIRMA NOTU</strong><p>${esc(item.lesson)}</p></div>
        </article>
      </div>
      <section class="health-genetics-workflow">
        <div class="health-workflow-head"><div><span class="panel-label">UYGULAMA AKIŞI</span><h2>Genetik araştırma nasıl sağlık uygulamasına bağlanır?</h2></div><span class="pill">EĞİTİM MODELİ</span></div>
        <div class="health-workflow-steps"><div><b>01</b><strong>Genetik tarama</strong><small>Varyant ve aile öyküsü</small></div><i>→</i><div><b>02</b><strong>Yorumlama</strong><small>Kanıt ve klinik bağlam</small></div><i>→</i><div><b>03</b><strong>Kişiye uygun bakım</strong><small>Uzman kararı ve izlem</small></div><i>→</i><div><b>04</b><strong>Yeni tedaviler</strong><small>Gen terapisi / araştırma</small></div></div>
        <div class="health-genetics-guardrail"><strong>Bilimsel sınır:</strong> Genetik test tek başına tanı, hastalık şiddeti veya tedavi başarısı garantisi değildir. Gen terapisi her hastalık için uygun ya da erişilebilir değildir; bu modüldeki içerik klinik karar yerine geçmez.</div>
      </section>
      <section class="health-genetics-quiz">
        <div><span class="panel-label">KISA KONTROL · ${quizList.length} SORU</span><h2>Bu vakayı ne kadar anladın?</h2><p>Soruları cevapla; her cevaptan sonra açıklamayı görürsün.</p></div>
        <div class="health-quiz-list">${quizList.map((item, index) => {
            const given = quizAnswers[index];
            return `<div class="health-quiz-item ${given ? (given === item.correct ? "right" : "wrong") : ""}"><strong>${index + 1}. ${esc(item.q)}</strong><div class="health-quiz-actions">${item.options.map(([id, label]) => `<button type="button" class="button secondary ${given === id ? (id === item.correct ? "picked-right" : "picked-wrong") : ""} ${given && id === item.correct ? "picked-right" : ""}" data-action="answer-health-quiz" data-q="${index}" data-answer="${esc(id)}" ${given ? "disabled" : ""}>${esc(label)}</button>`).join("")}</div>${given ? `<div class="health-quiz-feedback ${given === item.correct ? "success" : "warning"}">${given === item.correct ? "Doğru. " : "Tekrar düşün. "}${esc(item.why)}</div>` : ""}</div>`;
        }).join("")}</div>
        ${quizDone ? `<div class="health-quiz-total">Sonuç: ${quizScore} / ${quizList.length}${quizScore === quizList.length ? " · Harika!" : " · Vaka kartını bir daha oku ve tekrar dene."}</div><button type="button" class="button ghost small" data-action="select-health-condition" data-condition="${selectedId}">Soruları sıfırla</button>` : ""}
      </section>
    </div>`;
}

function renderGenetics() {
    const samples = state.player.dnaSamples || [];
    const sample = selectedDnaSample();
    const species = sample ? speciesById(sample.speciesId) : null;
    const profile = sample ? state.player.comparativeProfiles?.[sample.speciesId] : null;
    const researchedCount = sample ? studiedRelatives(sample.speciesId).length : 0;
    const totalReferences = species?.relatives?.length || 0;
    if (!sample) {
        state.geneticsSampleId = null;
        return `<div class="page-shell genetics-stage-page">${pageHeading("GENETİK LABORATUVARI", "Birer adımda DNA ve RNA", "Her ekran tek bir ana görev içerir. Sıralama tamamlandıkça yeni aşama açılır.")}<div class="genetics-stage-card">${emptyState("⌁", "Genetik istasyonu hazır değil", "Önce fosil numunesini tanımla, yaşayan referansı araştır ve numune örneğini arşivle.", "open-archive", "Numune arşivine git")}</div></div>`;
    }
    if (state.geneticsSampleId !== sample.id) {
        state.geneticsSampleId = sample.id;
        state.geneticsStage = sample.assemblyId ? "assembled" : sample.sequenceVerified ? "transcript" : "alignment";
        state.rnaSignalStep = 0;
    }
    const mismatchCount = [...sample.currentSequence].reduce((sum, base, index) => sum + Number(!isComplementaryPair(sample.referenceSequence[index], base)), 0);
    if (sample.assemblyId) state.geneticsStage = "assembled";
    else if (sample.sequenceVerified && ["alignment", "validate"].includes(state.geneticsStage)) state.geneticsStage = "transcript";
    else if (!sample.sequenceVerified && mismatchCount === 0 && state.geneticsStage === "alignment") state.geneticsStage = "validate";
    else if (!sample.sequenceVerified && mismatchCount > 0 && state.geneticsStage === "validate") state.geneticsStage = "alignment";
    const stages = [
        ["alignment", "DNA eşleştirme"], ["validate", "Doğrulama"], ["transcript", "RNA şablonu"], ["signal", "Sinyal ayarı"], ["rna-complete", "Montaj hazırlığı"]
    ];
    const stageIndex = Math.max(0, stages.findIndex(([id]) => id === state.geneticsStage));
    const stageRail = `<div class="genetics-stage-progress">${stages.map(([id, title], index) => `<span class="${index < stageIndex ? "done" : index === stageIndex ? "active" : ""}">${index < stageIndex ? "✓" : String(index+1).padStart(2,"0")} ${title}</span>`).join("")}</div>`;
    let contents = "";
    if (state.geneticsStage === "alignment") {
        contents = renderDnaSequence(sample);
    } else if (state.geneticsStage === "validate") {
        contents = `<section class="genetics-stage-card"><div class="genetics-stage-top"><div><span class="panel-label">DNA İSTASYONU · GÖREV 02/05</span><h2>Dizi parçası kalite kontrolü</h2><p>Yalnızca bu eğitim kaydındaki kısa segmenti doğruluyorsun; tüm genomu değil.</p></div><div class="dna-stage-head-actions"><span class="pill ${mismatchCount === 0 ? "success" : "warning"}">SEGMENTTE ${mismatchCount} BAZ ÇİFTİ UYUŞMAZLIĞI</span><button type="button" class="button secondary small dna-help-trigger" data-action="open-dna-rna-help">ⓘ DNA / RNA bilgisi</button></div></div>${renderDnaHelix([...sample.referenceSequence],[...sample.currentSequence],Math.floor((state.sequenceWindowStart||0)/12)*12,state.selectedBaseIndex ?? 0)}<div class="dna-mini-stats"><div><span>İNCELENEN SEGMENT</span><strong>${sample.currentSequence.length} bp</strong></div><div><span>REFERANS EŞLEŞMESİ</span><strong>${sample.currentSequence.length - mismatchCount}/${sample.currentSequence.length}</strong></div><div><span>TÜM GENOM KAPSAMI</span><strong>DOĞRULANMADI</strong></div></div><div class="dna-qc-grid"><article><span>NUMUNE KALİTESİ</span><strong>${Number(sample.quality) || 0}/100</strong><p>Simülasyona ait numune kalite puanı; biyolojik DNA saflık ölçümü değildir.</p></article><article><span>HASAR / KİRLENME</span><strong>VERİ EKSİK</strong><p>Bu senaryoda hasar profili ve kirlenme taraması ayrı kanıt gerektirir.</p></article><article><span>REFERANS KAPSAMI</span><strong>KISA SEGMENT</strong><p>Bir referansla eşleşen segment, eksik genom bölgelerini doldurmaz veya canlı üretimini doğrulamaz.</p></article></div><div class="genetics-stage-instruction"><strong>Bilimsel sınır:</strong> Bu, sentetik simülasyon dizisindeki ${sample.currentSequence.length} bazın karşılaştırmasıdır. Gerçek fosilden tam genom çıkarımı, genom montajı veya nesli tükenmiş canlının üretimi değildir.</div><div class="genetics-stage-actions"><p>Kontrol başarılı olursa RNA'nın da yalnızca sentetik model olarak gösterileceği sonraki aşama açılır.</p><button class="button primary" data-action="validate-sequence" data-id="${esc(sample.id)}">Segment kontrolünü kaydet →</button></div></section>`;
    } else if (state.geneticsStage === "transcript") {
        const feedback = state.rnaQuizFeedback ? `<div class="feedback ${state.rnaQuizFeedback.startsWith("Doğru") ? "success" : "error"}">${esc(state.rnaQuizFeedback)}</div>` : "";
        const rnaQuestion = getRnaMiniQuestion(sample);
        contents = `<section class="genetics-stage-card"><div class="genetics-stage-top"><div><span class="panel-label">DNA LABORATUVARI · GÖREV 03/05</span><h2>RNA şablonunu incele</h2><p>DNA doğrulandı. RNA modelini ayrı olarak incele ve kısa kontrol görevini tamamla.</p></div><div class="dna-stage-head-actions"><span class="pill success">DNA DOĞRULANDI</span><button type="button" class="button secondary small dna-help-trigger" data-action="open-dna-rna-help">ⓘ DNA / RNA bilgisi</button></div></div>${buildRnaTranscript(sample)}<section class="evidence-mini-game"><div class="evidence-mini-game-head"><span>LABORATUVAR GÖREVİ · SORU ${hashString(`${sample.id}|${sample.speciesId}|rna-quiz-v13`) % 10 + 1}/10</span><strong>RNA MODELİ</strong></div><h4>Şablon kontrolü</h4><p>${esc(rnaQuestion.prompt)}</p><div class="evidence-mini-choices four-choice">${rnaQuestion.options.map((answer) => `<button class="evidence-mini-choice" data-action="answer-rna-mini" data-answer="${esc(answer)}">${esc(answer)}</button>`).join("")}</div>${feedback}</section><div class="genetics-stage-instruction">Bu soru, seçilen sentetik eğitim kaydı için sabitlenmiştir; farklı numunede farklı doğrulanabilir soru açılır. Gerçek gen düzenleme veya biyolojik üretim protokolü temsil edilmez.</div></section>`;
    } else if (state.geneticsStage === "signal") {
        contents = renderRnaEditor(sample, species, profile, researchedCount, totalReferences);
    } else if (state.geneticsStage === "rna-complete") {
        const targets = getRnaModelTargets(species, profile, researchedCount);
        const settings = Object.fromEntries(Object.keys(rnaLabels).map((key) => [key, levelToValue(sample.rnaSettings?.[key] || "medium")]));
        const seed = hashString(`${sample.id}|${species?.id || sample.speciesId}|${sample.quality}|rna-signal-v13`);
        contents = `<section class="genetics-stage-card"><div class="genetics-stage-top"><div><span class="panel-label">DNA LABORATUVARI · GÖREV 05/05</span><h2>RNA modeli hazır</h2><p>Üç sinyal parametresi de modelin hedef aralığına ulaştı. Montaj raporunu oluşturmadan önce sonucu gözden geçir.</p></div><span class="pill success">3/3 HEDEF</span></div><div class="rna-signal-plot all-green" id="rna-signal-plot" data-rna-target-signal="${targets.signalBalance}" data-rna-target-expression="${targets.expression}" data-rna-target-stability="${targets.stability}" data-rna-seed="${seed}">${buildRnaBars(settings,targets,seed)}</div><div class="rna-stage-result"><strong>✓ Üç parametre doğrulandı</strong><p>Bu sonuç, simülasyonun sentetik RNA hedefleriyle eşleşmeyi gösterir. Gerçek biyolojik olasılık değildir.</p></div><div class="genetics-stage-actions"><button class="button secondary" data-action="back-to-rna-signal">Ayarları gözden geçir</button><button class="button primary" data-action="assemble-genome" data-id="${esc(sample.id)}">Montaj dosyasını oluştur →</button></div></section>`;
    } else if (state.geneticsStage === "assembled") {
        const assembly = state.player.genomeAssemblies.find((item) => item.id === sample.assemblyId) || state.player.genomeAssemblies[0];
        contents = `<section class="genetics-stage-card"><div class="genetics-stage-top"><div><span class="panel-label">MONTAJ DOSYASI</span><h2>${esc(sample.speciesName)} · sentetik montaj</h2><p>DNA kaydı, referans ilişkileri ve RNA ayarları bu dosyaya bağlandı.</p></div><span class="pill success">KAYITLI</span></div><div class="dna-mini-stats"><div><span>GCI · OYUN İNDEKSİ</span><strong>${Number(assembly?.assessment?.gci ?? species?.gci ?? 0).toFixed(1)}</strong></div><div><span>BAŞARI TAHMİNİ</span><strong>${pct(assembly?.assessment?.successChance)}</strong></div><div><span>VARYASYON RİSKİ</span><strong>${pct(assembly?.assessment?.mutationRisk)}</strong></div></div><div class="genetics-stage-instruction">Montaj bir simülasyon girdisidir; eksik tarih öncesi genomun gerçek olarak yeniden oluşturulduğunu göstermez.</div><div class="genetics-stage-actions"><p>Bir sonraki araştırma alanı biyoreaktör gelişim simülasyonudur.</p><button class="button primary" data-action="open-incubation" data-assembly-id="${esc(assembly?.id || sample.assemblyId)}">Biyoreaktöre geç →</button></div></section>`;
    } else {
        contents = renderDnaSequence(sample);
    }
    return `<div class="page-shell genetics-stage-page">${pageHeading("GENETİK LABORATUVARI", "Bir ekranda tek görev.", "Önce DNA eşleştirme, sonra doğrulama, RNA şablonu, sinyal ayarı ve montaj. Her aşama tamamlanınca sonraki ekran açılır.", `<span>SEÇİLİ NUMUNE</span><strong>${esc(sample.specimenCode || sample.id)}</strong>`)}${notice("<strong>Bilimsel kapsam:</strong> DNA/RNA dizileri ve sonuçlar sentetik simülasyon verileridir; gerçek fosilden genom çıkarma veya canlı üretme yöntemi sunulmaz.")}${selectorForGenetics(samples, sample)}${stageRail}${contents}</div>`;
}

function selectorForGenetics(samples, sample) {
    if (samples.length < 2) return "";
    return `<div class="form-field dna-record-selector"><label for="dna-record-select">İncelenecek kayıt</label><select class="field-select" id="dna-record-select" data-action="select-dna">${samples.map((item) => `<option value="${esc(item.id)}" ${item.id === sample.id ? "selected" : ""}>${esc(item.id)} · ${esc(item.speciesName)} · Kalite ${item.quality}/100</option>`).join("")}</select></div>`;
}

function renderBiologicalProductionGuide() {
    const stages = [
        { title: "1 · Hangi materyal gerçekten var?", body: "İlk soru üretimden önce kanıtın niteliğidir. Canlının ait olduğu örnek, kemik, diş, korunmuş yumuşak doku veya tarihsel örnek olabilir. Her türde hücre çekirdeği ve kullanılabilir DNA bulunmaz. Fosilleşme çoğunlukla hücreleri ve DNA'yı uzun zaman içinde bozar; numuneye modern insan, toprak veya mikroorganizma DNA'sı karışabilir. Bir fosil fotoğrafı, kemik morfolojisi veya bir referans dizisi tek başına çalıştırılabilir genom anlamına gelmez." },
        { title: "2 · Antik DNA kanıtı ve kalite kontrolü", body: "Araştırmacılar korunma durumunu, parçaların uzunluk dağılımını, kimyasal hasar örüntülerini ve olası kontaminasyonu değerlendirir; kontroller ve bağımsız tekrarlar bulguların gerçekten eski örnekten gelip gelmediğini sınamaya yardım eder. Çok kısa veya hasarlı parçalar belirsizliği artırır. Bu simülasyondaki 0–100 kalite ve uyuşmazlık sayaçları simülasyon girdisidir; laboratuvar saflık ölçümü veya tarihsel genomun doğruluğu değildir." },
        { title: "3 · Dizileme, referans ve eksik bölgeler", body: "Elde edilen diziler bir veya daha fazla referansla karşılaştırılır. Eşleşen bölgeler, uyumsuzluklar, tekrar dizileri, boşluklar ve güvenilemeyen parçalar ayrı tutulur. Yaşayan en yakın akrabaya ait genom, karşılaştırma için yardımcı olur; kayıp bazları kesin biçimde geri getirmez. Referans türün genomu ile soyu tükenmiş türün genomu özdeş varsayılamaz. Kapsam yüzdesi sadece ölçülmüş verinin ne kadarını kapsadığını anlatır; tamamı bilinmeyen bölgeleri sihirli biçimde tamamlamaz." },
        { title: "4 · Genom yeniden kurma ile canlı üretme farklı işlerdir", body: "Dizileri bilgisayarda bir araya getirerek araştırma hipotezi oluşturmak, hücre içinde çalışan bir genom elde etmekle aynı şey değildir. Genlerin düzenlenişi, düzenleyici bölgeler, kromozom yapısı, epigenetik işaretler, hücresel sistemler ve gelişim boyunca gerçekleşen etkileşimler önem taşır. Eksik veriler varsa sonuç bir hipotez veya model olabilir; eksiksiz tarih öncesi genom diye sunulmamalıdır." },
        { title: "5 · Günümüzdeki yöntemlerin sınırları", body: "Korunmuş ve uygun hücre çekirdeği bulunan bazı örnekler için somatik hücre çekirdeği transferi (SCNT) gibi klonlama araştırmaları düşünülebilir; ancak çok sayıda memeli klonlama çalışmasında yeniden programlama, embriyo gelişimi, plasenta ve doğum sonrası sağlık sorunları verimi sınırlar. Çok eski kemik veya fosilden çıkarılan kısa DNA parçaları, tek başına klonlanabilir canlı hücre yerine geçmez. Türler arası çekirdek transferinde evrimsel uzaklık, yumurta hücresi uyumu ve gelişimsel uyumsuzluk ayrı engellerdir." },
        { title: "6 · Genom düzenleme bir ‘kopya’ değil, proxy üretebilir", body: "Bir yaşayan akrabanın hücrelerinde belirli genetik değişiklikler yapılarak bazı özellikleri hedefleyen bir proxy (benzer özellikli organizma) araştırılabilir. Bu organizma, kayıp türün bütün genomuna, epigenetiğine, davranışına veya ekolojisine otomatik olarak sahip olmaz. Geriye dönük seçici yetiştirme bazı eski özellikleri yakın akrabalarda artırabilir; bu da orijinal türü yeniden yaratmakla aynı değildir. Milyonlarca yıl önce yaşamış dinozorlar için doğrulanmış, yeniden kurulabilir bir genom veya yaşayan hücre örneği mevcut değildir; kuşlarla ilişkiler, dinozor genomunu yeniden oluşturmak demek değildir." },
        { title: "7 · Embriyo, taşıyıcı, sağlık ve refah", body: "Uygun bir hücresel aday bulunsa bile gelişimin başlayıp devam etmesi, hücre çekirdeğinin yeniden programlanması, embriyo ve plasenta gelişimi, gebelik, doğum, bağışıklık ve uzun dönem sağlık sorunları ayrı belirsizliklerdir. Genetik yakınlık tek başına gebelik uyumluluğunu garanti etmez. Araştırma tasarımı hayvan refahı, etik onay, taşıyıcı türün sağlığı, genetik çeşitlilik ve başarısız denemelerin sonuçlarını hesaba katmalıdır. Bu ekranda gerçek bir canlı üretme protokolü veya klinik başarı olasılığı hesaplanmaz." },
        { title: "8 · Ekosisteme bırakmak ayrı bir karar", body: "Yaşayan bir proxy elde edildiği varsayılsa bile doğal yaşama bırakılması otomatik sonraki adım değildir. Yaşam alanının değişmiş olması, besin ağı, hastalık taşıma, istilacılık riski, mevcut türlerle etkileşim ve uzun dönem izleme değerlendirilmelidir. Laboratuvar benzeri başarı, ekolojik veya koruma başarısı anlamına gelmez." },
        { title: "9 · Kanıt seviyeleri aynı şey değildir", body: "Bir fosil kemiğin şekli doğrudan gözlenebilir morfolojik kanıttır. Bir müzede tutulan etiket ve kazı kaydı, örneğin kökenine dair bağlam sağlayabilir. Örnekte ölçülmüş kısa DNA parçaları moleküler kanıttır; bu parçaların bir referansa hizalanması başka bir analiz adımıdır. Geniş genom kapsamı bile otomatik olarak bütün belirsizliklerin çözüldüğü anlamına gelmez. Bir bilgisayarın eksik bölgeleri modelle doldurması ise doğrudan gözlem değil, açıkça etiketlenmesi gereken çıkarımdır. Rapor her cümle için bu düzeyleri karıştırmamalıdır." },
        { title: "10 · Genom kapsamı, eksik veri ve kontaminasyon", body: "‘24/24 eşleşme’ gibi kısa bir örnek, sadece ekranda gösterilen 24 konumun eşleştiğini söyler; tüm genomun 24 konumdan oluştuğunu ya da tamamlandığını söylemez. Kapsam, okunan verinin referansın hangi bölümlerini temsil ettiğini; derinlik ise bölgelerde kaç gözlem olduğunu anlatır. Tekrarlı diziler, yapısal farklılıklar, eksik bölgeler ve karışık kaynaklardan gelen okumalar özel belirsizlikler yaratabilir. Kontaminasyon olasılığı ayrıca izlenmelidir. Bu simülasyondaki sayaçlar bu kavramları öğretmek için basitleştirilmiştir; gerçek dizileme çıktısı gibi yorumlanmamalıdır." },
        { title: "11 · Genler tek başına bütün canlıyı tarif etmez", body: "Bir organizmanın biçimi ve işlevleri yalnızca birkaç genin varlığına indirgenemez. Genlerin ne zaman, hangi dokuda ve ne miktarda ifade edildiği; düzenleyici DNA; kromozom mimarisi; hücre durumu; epigenetik işaretler; gelişim ortamı ve çevreyle etkileşim birlikte rol oynar. Bir özelliği etkileyen varyantı tahmin etmek, aynı özelliğin tarih öncesi canlıda kesin ortaya çıkacağını ispatlamaz. Özellikle davranış ve karmaşık fizyoloji için fosil morfolojisinden çıkarım yapmak sınırlıdır." },
        { title: "12 · Klonlama, genom düzenleme ve seçici yetiştirme", body: "Bunlar farklı araştırma yaklaşımlarıdır. Klonlama, uygun bir hücresel donör materyaline ve yeniden programlanabilir hücre sistemlerine bağlıdır; hasarlı fosil parçaları bunun yerine geçmez. Genom düzenleme yaşayan bir organizmada seçilmiş hedefleri değiştirebilir ama eksik tarihsel genomu kendiliğinden geri yüklemez. Seçici yetiştirme kalıtılabilir özelliklerin sıklığını nesiller boyunca değiştirebilir, fakat sonuç orijinal türün birebir kopyası olmaz. Her yaklaşımın kanıt gereksinimi, refah riski ve başarı tanımı farklı olduğundan tek bir genel yüzdeyle karşılaştırılmamalıdır." },
        { title: "13 · Hücre uyumu ve gelişim biyolojisi", body: "Bir DNA dizisinin okunabilmesi ile bu dizinin bir hücre içinde düzgün çalışması arasında çok sayıda ara basamak bulunur. Hücre çekirdeği ve hücresel bileşenlerin uyumu, gen ifadesinin zamanlaması, erken gelişim, plasenta ve bağışıklık gibi sistemler birbirini etkiler. Türler arası yaklaşımlarda evrimsel uzaklık ve hücre içi etkileşimler önem kazanır. Bu yüzden bir yaşayan akrabanın bulunması çok değerli karşılaştırmalı kanıt sağlayabilir ama onun hücresinin kayıp tür için uygun bir taşıyıcı sistem olacağını garanti etmez." },
        { title: "14 · Başarısız denemeler de veri üretmelidir", body: "İyi bir araştırma kaydı yalnızca sonucu değil; hangi örneğin kullanıldığını, hangi varsayımların yapıldığını, hangi parametrelerin değiştirildiğini, hangi ölçümlerin eksik kaldığını ve kararın hangi kanıta dayandığını da saklar. Tek denemede birden çok şeyi değiştirmek, sonucun neden değiştiğini anlamayı zorlaştırır. Önceden belirlenmiş bir değerlendirme ölçütü, karşılaştırılabilir kayıtlar ve tekrarlanabilir analiz bilimsel yorumun temelidir. Paleo Nexus'taki başarısızlık raporu bu nedenle hata mesajı değil, bir sonraki araştırma sorusunun başlangıcıdır." },
        { title: "15 · Hayvan refahı, etik ve yönetişim", body: "Araştırmanın teknik olarak mümkün görünmesi, yapılmasının etik veya ekolojik açıdan doğru olduğu anlamına gelmez. Donör ve taşıyıcı hayvanların sağlığı, başarısız embriyo gelişimleri, yavruların yaşam kalitesi, genetik çeşitlilik, hastalık riski, çevreye kaçış ve uzun dönem bakım planı değerlendirilmelidir. Gerekli bilimsel izinler, etik değerlendirme ve uzman gözetimi bu resmin parçasıdır. Simülasyonda bütçe ve puan başarı ölçütü olsa da gerçek araştırmada refah ve sorumluluk puanlardan daha temel sınırlardır." },
        { title: "16 · Paleontolojik çıkarımları nasıl yazmalı?", body: "Her bilgi türünü açık etiketle: doğrudan gözlem, yayımlanmış kaynakta ölçüm, yaşayan akrabadan yapılan karşılaştırma, model çıkarımı veya henüz bilinmeyen. ‘Bilinmiyor’ ifadesi başarısız araştırma değildir; veri ile tahmini dürüstçe ayırır. Tür dosyasındaki görseller anatomiyi anlatmaya yardımcı olabilir ancak tek başlarına genetik veya fizyolojik kanıt sayılmazlar. Bir varsayım seçildiğinde rapora gerekçesini ve hangi yeni kanıtın o varsayımı değiştirebileceğini yaz." }
    ];
    const sources = [
        ["Antik DNA ve genom rekonstrüksiyonu", "https://www.nature.com/articles/nrg3935"],
        ["Antik DNA analizinin yöntemsel sınırları", "https://www.nature.com/articles/s43586-020-00011-0"],
        ["Memeli SCNT ve klonlamanın verim / gelişim sorunları", "https://pubmed.ncbi.nlm.nih.gov/35809358/"],
        ["Türler arası SCNT ve evrimsel uzaklık", "https://doi.org/10.1111/MAM.12352"],
        ["De-extinction yöntemleri ve proxy kavramı", "https://pmc.ncbi.nlm.nih.gov/articles/PMC6265789/"],
        ["Proxy canlıların ekolojik risk değerlendirmesi", "https://www.sciencedirect.com/science/article/pii/S1617138120300844"],
    ];
    return `<details class="production-science-guide"><summary><span><strong>Canlılar nasıl yeniden oluşturulmaya çalışılıyor?</strong><small>Bilimsel yaklaşımlar, olasılıklar ve sınırlar · ayrıntılı rehber</small></span><span class="guide-chevron">+</span></summary><div class="production-science-body"><div class="production-science-warning"><strong>Önemli ayrım</strong><p>Paleo Nexus bir eğitim simülasyonudur. Aşağıdaki açıklamalar bilimsel yaklaşımların kavramsal özetidir; laboratuvar protokolü, uygulanabilir üretim tarifi veya tür bazında doğrulanmış başarı yüzdesi değildir.</p></div>${stages.map((stage) => `<article class="production-science-stage"><h4>${esc(stage.title)}</h4><p>${esc(stage.body)}</p></article>`).join("")}<section class="production-evidence-levels"><h4>Kanıt merdiveni · hangi sonuca ne zaman izin var?</h4><div class="production-evidence-level-grid"><article><span>01</span><strong>Gözlem</strong><p>Fosil görüntüsü, kemik yapısı veya kayıtlı numune bağlamı.</p></article><article><span>02</span><strong>Ölçülmüş moleküler parça</strong><p>Belirli örnekten okunan, kalite kontrolü yapılan dizi parçası.</p></article><article><span>03</span><strong>Karşılaştırmalı çıkarım</strong><p>Bir referans türle karşılaştırılarak desteklenen ama belirsizlik taşıyan yorum.</p></article><article><span>04</span><strong>Model / hipotez</strong><p>Eksik bölgeler veya olası özellikler için üretilen ve varsayım diye etiketlenen sonuç.</p></article><article><span>05</span><strong>Canlı proxy</strong><p>Seçilmiş bazı özellikleri taklit eden yaşayan organizma; orijinal türle özdeş olduğu söylenemez.</p></article></div></section><section class="production-method-matrix"><h4>Bilimsel yaklaşım haritası · hangi yol neyi gerçekten sağlayabilir?</h4><p class="production-method-intro">Bu yaklaşımlar birbirinin yerine geçmez. Olası sonuç, eldeki materyal ve hedeflenen iddiaya göre değişir.</p><div class="production-method-grid"><article><span>YOL 01</span><h5>Korunmuş, canlı hücre materyali</h5><p><strong>Gerekli kanıt:</strong> Hücre veya çekirdek materyalinin gerçekten korunmuş olması ve kalite/kimlik doğrulaması.</p><p><strong>Ne sağlayabilir?</strong> Uygun koşullar bulunursa hücre temelli yeniden üretim araştırmasına başlangıç olabilir.</p><p><strong>Ana sınır:</strong> Eski bir fosilde görülen DNA izi, çalışabilir hücre çekirdeği demek değildir. Başarı gelişim ve sağlık boyunca ayrıca değerlendirilir.</p></article><article><span>YOL 02</span><h5>Antik DNA parçalarından genom çıkarımı</h5><p><strong>Gerekli kanıt:</strong> Kaynağı ve hasar örüntüsü değerlendirilen DNA okumaları, uygun karşılaştırma verisi ve açık belirsizlik kaydı.</p><p><strong>Ne sağlayabilir?</strong> Belirli bölgeler için dizilim hipotezleri ve evrimsel karşılaştırmalar.</p><p><strong>Ana sınır:</strong> Bilgisayarda çıkarılan dizi yaşayan hücre değildir; eksik bölgeler ve referansa bağlı tahminler kesin veri gibi sunulamaz.</p></article><article><span>YOL 03</span><h5>Yaşayan akrabada sınırlı genetik değişiklikler</h5><p><strong>Gerekli kanıt:</strong> Hedeflenen özelliği ve etkisini destekleyen genetik/işlevsel araştırma; canlı refahı ve biyogüvenlik değerlendirmesi.</p><p><strong>Ne sağlayabilir?</strong> Bazı seçilmiş özellikleri araştıran bir proxy organizma fikri.</p><p><strong>Ana sınır:</strong> Proxy, kayıp türün tüm genomu, gelişimi, davranışı veya ekolojisiyle özdeş değildir.</p></article><article><span>YOL 04</span><h5>Seçici yetiştirme</h5><p><strong>Gerekli kanıt:</strong> Hâlen yaşayan popülasyonda kalıtsal varyasyon ve uzun dönemli refah/gözetim.</p><p><strong>Ne sağlayabilir?</strong> Var olan kalıtsal özelliklerin sıklığını nesiller içinde değiştirmek.</p><p><strong>Ana sınır:</strong> Kaybolmuş genetik varyasyonu garantiyle geri getirmez ve tarih öncesi türün yeniden yaratılması sayılmaz.</p></article><article><span>YOL 05</span><h5>Çok eski fosil veya dinozor genomu</h5><p><strong>Mevcut kanıt sınırı:</strong> Dinozor genomunu yeniden kurmaya yetecek doğrulanmış tam genom veya kullanılabilir yaşayan hücre materyali bulunmuyor.</p><p><strong>Bilimsel olarak anlamlı çalışma:</strong> Fosil morfolojisi, filogenetik ilişkiler ve kuşlar/timsahlar gibi yaşayan akrabalar üzerinden sınırlı karşılaştırmalı çıkarım.</p><p><strong>Ana sınır:</strong> Bu tür çıkarımlar bir dinozoru genetik olarak yeniden üretmeye eşdeğer değildir.</p></article></div></section><section class="production-probability-note"><h4>Gerçek dünyada olasılık neden tek bir yüzde değildir?</h4><p>Bir iddianın gerçekleşmesi ardışık koşullara bağlıdır: uygun materyal bulunması, moleküler verinin doğrulanması, genom çıkarımının yeterli olması, hücresel sistemle uyum, gelişimin devam etmesi, sağlıklı doğum ve uzun dönemli refah. Kavramsal olarak toplam başarı olasılığı, her sonraki basamağın önceki basamaklara koşullu olasılıklarına bağlıdır; bu basamaklar bağımsız değildir. Bu yüzden bir aşamada ölçülen oran başka türe veya başka yönteme taşınamaz. Paleo Nexus'un yüzde değerleri yalnızca kod içindeki simülasyon formülüdür; gerçek de-extinction olasılığı olarak yorumlanamaz. Türe ve aşamaya özgü ölçülmüş veri yoksa sistem sayı uydurmaz ve “bilinmiyor / araştırma gerekli” der.</p></section><section class="production-reading-list"><h4>Bilimsel okuma listesi</h4><ul>${sources.map(([label, url]) => `<li><button type="button" class="text-action" data-action="open-source-url" data-url="${esc(url)}">${esc(label)} ↗</button></li>`).join("")}</ul></section></div></details>`;
}

function renderFailureAnalysis(report, includeGuide = true) {
    if (!report || report.success) return "";
    const exactFmt = (value) => new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(Number(value) || 0);
    const reasons = Array.isArray(report.failureReasons) ? report.failureReasons : [];
    const actions = Array.isArray(report.suggestedActions) ? report.suggestedActions : [];
    const factors = Array.isArray(report.factorAnalysis) ? report.factorAnalysis : [];
    const breakdown = report.probabilityBreakdown || null;
    const snapshot = report.assessmentSnapshot || {};
    const settingValues = report.settings || {};
    const reasonCards = reasons.length ? reasons.map((reason, index) => `<article class="failure-reason-card"><span class="failure-reason-index">${String(index + 1).padStart(2, "0")}</span><div><strong>${esc(reason.title || "Model uyarısı")}</strong><p>${esc(reason.detail || "Ayrıntı bulunmuyor.")}</p></div></article>`).join("") : `<div class="failure-data-gap"><strong>Bu eski raporda ayrıntılı telemetri yok.</strong><p>Bu kayıtta başarısızlık nedenlerini ayrıştırmak için gereken ara değerler tutulmamış. Yeni döngülerde girdiler, puan bileşenleri ve rastgele çekiliş birlikte kaydedilir.</p></div>`;
    const factorRows = factors.length ? `<section class="failure-analysis-block"><div class="failure-block-heading"><span>02</span><div><h4>Gelişim modeli girdileri</h4><p>Her ayar, bu döngü için kaydedilmiş hedef hipoteziyle karşılaştırılır.</p></div></div><div class="failure-factor-grid">${factors.map((factor) => `<div class="failure-factor ${factor.severity === "high" ? "high" : factor.severity === "medium" ? "medium" : "low"}"><span>${esc(factor.title)}</span><strong>${esc(factor.actual)} <small>/ hedef ${esc(factor.reference)}</small></strong><small>Mutlak sapma: ${fmt(factor.deviation)} puan</small><p>${esc(factor.explanation || "Ayar hedefinden sapma bu faktörün simülasyon puanını etkiledi.")}</p></div>`).join("")}</div></section>` : "";
    const scoreBreakdown = snapshot.assessmentScoreBreakdown || (() => {
        const hasInputs = snapshot.quality !== undefined && snapshot.gci !== undefined && snapshot.rnaMatches !== undefined && snapshot.researchCoverage !== undefined && snapshot.researchDepth !== undefined;
        if (!hasInputs) return null;
        const quality = Number(snapshot.quality);
        const gci = Number(snapshot.gci);
        const rnaMatches = Number(snapshot.rnaMatches);
        const researchCoverage = Number(snapshot.researchCoverage);
        const mismatchCount = snapshot.mismatchCount;
        const mismatchPenalty = mismatchCount === null || mismatchCount === undefined ? 100 : Math.max(0, Number(mismatchCount)) * 4.5;
        const relativeCount = Math.max(0, Number(snapshot.relativeCount ?? snapshot.researchDepth) || 0);
        const components = [
            { key: "base", label: "Model taban puanı", value: 78, operation: "plus", explanation: "Simülasyon modelinin sabit başlangıç değeri; biyolojik bir ölçüm değildir." },
            { key: "gci", label: "GCI karmaşıklık etkisi", value: -gci * 4.4, operation: "minus", explanation: `GCI ${gci} × 4,4 katsayısı model puanından düşülür.` },
            { key: "quality", label: "Numune kalite etkisi", value: (quality - 50) * 0.28, operation: (quality - 50) * 0.28 < 0 ? "minus" : "plus", explanation: `(Kalite ${quality} − 50) × 0,28; bu yalnızca kayıtlı simülasyon puanıdır.` },
            { key: "relatives", label: "Yaşayan referans katkısı", value: Math.min(relativeCount, 3) * 3.6, operation: "plus", explanation: `En fazla 3 araştırma kaydı sayılır; her biri 3,6 simülasyon puanı ekler.` },
            { key: "rna", label: "RNA model eşleşmesi", value: rnaMatches * 4.2, operation: "plus", explanation: `${rnaMatches}/3 sentetik model eşleşmesi × 4,2.` },
            { key: "mismatch", label: "Dizi uyuşmazlığı", value: -mismatchPenalty, operation: "minus", explanation: `${mismatchCount === null || mismatchCount === undefined ? "Geçersiz / bilinmeyen uzunluk" : mismatchCount} simülasyon uyuşmazlığı; her biri 4,5 puan ceza.` },
            { key: "coverage", label: "Araştırma kapsamı", value: -(100 - researchCoverage) * 0.07, operation: "minus", explanation: `Eksik kapsam ${(100 - researchCoverage).toFixed(2)}% × 0,07.` }
        ].map((item) => ({ ...item, value: Number(item.value.toFixed(2)) }));
        const rawScore = Number(components.reduce((sum, item) => sum + item.value, 0).toFixed(2));
        return { rawScore, clampedScore: Number(Math.min(92, Math.max(8, rawScore)).toFixed(2)), roundedScore: Math.round(Math.min(92, Math.max(8, rawScore))), clampedAtLimit: rawScore < 8 || rawScore > 92, estimatedFromLegacySnapshot: true, minimum: 8, maximum: 92, components, formula: "78 − (GCI × 4,4) + ((kalite − 50) × 0,28) + (min(referans, 3) × 3,6) + (RNA eşleşmesi × 4,2) − (uyuşmazlık × 4,5) − (eksik kapsam × 0,07). Eski kayıt için girdi anlık görüntüsünden yaklaşık yeniden hesaplandı; canlı kaydedilmiş puan dökümü değildir." };
    })();
    const assessmentScorePanel = scoreBreakdown && Array.isArray(scoreBreakdown.components) ? `<section class="failure-analysis-block failure-genome-score-block"><div class="failure-block-heading"><span>00A</span><div><h4>Başlangıç puanı nereden geldi?</h4><p>Bu, biyoreaktör çekilişinden önce DNA/RNA değerlendirmesinin ürettiği simülasyon puanıdır. Her bileşenin etkisi kayda alınmıştır.</p></div></div><div class="failure-score-components">${scoreBreakdown.components.map((component) => { const value = Number(component.value || 0); const signed = value > 0 ? `+${exactFmt(value)}` : value < 0 ? `−${exactFmt(Math.abs(value))}` : exactFmt(value); return `<article><div><strong>${esc(component.label)}</strong><small>${esc(component.explanation || "Model bileşeni")}</small></div><b class="${value < 0 ? "negative" : value > 0 ? "positive" : "neutral"}">${signed}</b></article>`; }).join("")}</div><div class="failure-score-equation"><span>Formül</span><p>${esc(scoreBreakdown.formula || "Kayıtlı formül yok.")}</p>${scoreBreakdown.estimatedFromLegacySnapshot ? `<small class="failure-clamp-warning">Bu eski rapor için döküm tam kaydedilmemişti; aşağıdaki bileşenler eldeki anlık görüntüden yaklaşık yeniden hesaplandı.</small>` : ""}<div><span>Ham puan</span><strong>${exactFmt(scoreBreakdown.rawScore)}%</strong><span>Sınırlandırılmış puan</span><strong>${exactFmt(scoreBreakdown.clampedScore)}%</strong><span>Simülasyona aktarılan tam sayı</span><strong>${exactFmt(scoreBreakdown.roundedScore ?? Math.round(scoreBreakdown.clampedScore))}%</strong></div>${scoreBreakdown.clampedAtLimit ? `<small class="failure-clamp-warning">Ham puan ${exactFmt(scoreBreakdown.minimum)}–${exactFmt(scoreBreakdown.maximum)} sınırlarının dışındaydı; model puanı bu aralığa kırptı.</small>` : ""}</div></section>` : `<section class="failure-analysis-block"><div class="failure-block-heading"><span>00A</span><div><h4>Başlangıç puanının ayrıntısı</h4><p>Bu eski rapor DNA/RNA modelinin her ara katkısını kaydetmemiş; geçmiş sonucu bugün eksiksiz geri hesaplamak mümkün değil. Yeni denemelerde kayıt eklenecek.</p></div></div></section>`;
    const probabilityPanel = breakdown ? `<section class="failure-analysis-block failure-probability-block"><div class="failure-block-heading"><span>01</span><div><h4>Başarısızlık tam olarak nasıl kararlaştırıldı?</h4><p>Bu sayılar simülasyonun kendi olasılık modelinin izidir; gerçek canlı üretme şansı değildir.</p></div></div><p class="failure-primary-conclusion">${esc(report.diagnosticConclusion || breakdown.explanation || "Olasılık modelinin ayrıntılı sonucu kaydedildi.")}</p><div class="failure-probability-grid"><div><span>Başlangıç puanı</span><strong>${exactFmt(breakdown.baseChance)}%</strong><small>DNA / RNA / referans değerlendirmesinden</small></div><div><span>Parametre cezası</span><strong>−${exactFmt(breakdown.settingPenalty)}</strong><small>Ortalama hedef sapması × 0,34</small></div><div><span>Eksik araştırma cezası</span><strong>−${exactFmt(breakdown.researchPenalty)}</strong><small>${exactFmt(100 - Number(breakdown.researchCoverage || 0))}% eksik kapsam × 0,055</small></div><div><span>Rastgele düzeltme</span><strong>${Number(breakdown.randomAdjustment) > 0 ? "+" : ""}${exactFmt(breakdown.randomAdjustment)}</strong><small>Simülasyon çekilişinden önce −5 ile +5 arası</small></div><div><span>Hesaplanan ham değer</span><strong>${exactFmt(breakdown.rawChance)}%</strong><small>Yuvarlama / sınır uygulamasından önce</small></div><div class="threshold"><span>Son başarı eşiği</span><strong>${exactFmt(breakdown.successThreshold)}%</strong><small>${breakdown.clampedAtLimit ? "Model alt/üst sınırına sabitlendi" : "5–92 aralığına sınırlandırıldı"}</small></div><div><span>Bu denemenin çekilişi</span><strong>${exactFmt(breakdown.draw)}</strong><small>0–100 arası kurgusal rastgele değer</small></div><div class="${Number(breakdown.margin) > 0 ? "over" : "under"}"><span>Eşik farkı</span><strong>${Number(breakdown.margin) > 0 ? "+" : ""}${exactFmt(breakdown.margin)} puan</strong><small>${Number(breakdown.margin) > 0 ? "Çekiliş eşiği aştı ve döngü başarısız işaretlendi" : "Çekiliş eşik altındaydı"}</small></div></div><div class="failure-math-line"><strong>Model hesabı:</strong> ${exactFmt(breakdown.baseChance)} − ${exactFmt(breakdown.settingPenalty)} − ${exactFmt(breakdown.researchPenalty)} + (${Number(breakdown.randomAdjustment) > 0 ? "+" : ""}${exactFmt(breakdown.randomAdjustment)}) = ${exactFmt(breakdown.rawChance)} → son eşik ${exactFmt(breakdown.successThreshold)}. Çekiliş ${exactFmt(breakdown.draw)} olduğundan ${Number(breakdown.margin) > 0 ? `eşikten ${exactFmt(breakdown.margin)} puan yüksek çıktı` : `eşikten düşük çıktı`}.</div></section>` : `<section class="failure-analysis-block"><div class="failure-block-heading"><span>01</span><div><h4>Bu raporda sayısal ayrıştırma bulunmuyor</h4><p>Eski kayıt, başarı eşiği ve çekilişin bütün ara değerlerini kaydetmemiş. Yeni denemede bu alanlar otomatik saklanacak.</p></div></div></section>`;
    const inputsPanel = `<section class="failure-analysis-block"><div class="failure-block-heading"><span>03</span><div><h4>Kararda kullanılan diğer kanıtlar</h4><p>Bu özet, kaydedilmiş girdiler ile eksik bilgileri birbirinden ayırır.</p></div></div><div class="failure-input-grid"><div><span>Numune kalite puanı</span><strong>${snapshot.quality === undefined ? "Eski raporda yok" : `${esc(snapshot.quality)}/100`}</strong></div><div><span>Sentetik dizi uyuşmazlığı</span><strong>${snapshot.mismatchCount === undefined || snapshot.mismatchCount === null ? "Kayıt yok" : esc(snapshot.mismatchCount)}</strong></div><div><span>Referans parçası</span><strong>${snapshot.referenceLength ? `${esc(snapshot.referenceLength)} bp` : "Uzunluk kaydı yok"}</strong></div><div><span>Referans kaynağı</span><strong>${esc(snapshot.referenceSource || "Eski raporda yok")}</strong></div><div><span>RNA model eşleşmesi</span><strong>${snapshot.rnaMatches === undefined ? "Eski raporda yok" : `${esc(snapshot.rnaMatches)}/${esc(snapshot.rnaTotal ?? 3)}`}</strong></div><div><span>Yaşayan referans kapsamı</span><strong>${snapshot.researchCoverage === undefined ? "Eski raporda yok" : `${esc(snapshot.researchCoverage)}% (${esc(snapshot.researchDepth ?? "?")}/${esc(snapshot.researchTotal ?? "?")})`}</strong></div><div><span>GCI · simülasyon zorluk indeksi</span><strong>${snapshot.gci === undefined ? "Eski raporda yok" : esc(snapshot.gci)}</strong></div><div><span>Varyasyon riski</span><strong>${snapshot.mutationRisk === undefined ? "Eski raporda yok" : `${esc(snapshot.mutationRisk)}/100`}</strong></div></div><p class="failure-setting-note"><strong>Oda ayarları:</strong> Termal ${esc(settingValues.thermal ?? "?")}, kaynak ${esc(settingValues.nutrient ?? "?")}, tempo ${esc(settingValues.pace ?? "?")}. Bunlar deneyin kurgusal kontrol değişkenleridir; gerçek laboratuvar koşulları veya canlıya özel reçete değildir.</p></section>`;
    const nextSteps = actions.length ? `<section class="failure-next-steps"><strong>Bir sonraki denemede neyi gözden geçirmeli?</strong><ol>${actions.map((action) => `<li>${esc(action)}</li>`).join("")}</ol><p>Aynı ayarlarla tekrar denemek yalnızca başka bir rastgele sonuç verebilir; yeni kanıt eklemeden sonucu bilimsel olarak daha güvenilir yapmaz.</p></section>` : "";
    const limits = Array.isArray(report.modelLimitations) && report.modelLimitations.length ? `<ul class="failure-limits-list">${report.modelLimitations.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>` : "";
    const rootCausePanel = `<section class="failure-analysis-block"><div class="failure-block-heading"><span>00</span><div><h4>Kayda geçen nedenler ve uyarılar</h4><p>Bu liste modelin bu deneme için kaydettiği nedenleri gösterir. Bir uyarı, gerçek biyolojik mekanizmanın kanıtı değil; simülasyondaki girdilerin yorumudur.</p></div></div><div class="failure-reason-list">${reasonCards}</div></section>`;
    const scientificReadout = `<section class="failure-analysis-block failure-interpretation-block"><div class="failure-block-heading"><span>05</span><div><h4>Bu başarısızlık ne anlama geliyor?</h4><p>Sonucu doğru düzeyde yorumla.</p></div></div><div class="failure-interpretation-grid"><article><strong>Simülasyon içinde</strong><p>${esc(breakdown ? `Başarı eşiği ${exactFmt(breakdown.successThreshold)} idi. Rastgele çekiliş ${exactFmt(breakdown.draw)} geldi${Number(breakdown.margin) > 0 ? ` ve eşiği ${exactFmt(breakdown.margin)} puan aştı` : " ve eşik altında kaldı"}. Bu nedenle bu döngü başarısız kaydedildi.` : "Eski kayıtta bu hesabı yeniden kurmak için yeterli değer tutulmamış.")}</p></article><article><strong>Bilimsel olarak</strong><p>Bu ekran, gerçek bir türde hücrelerin yaşayamayacağını veya bir embriyonun kesin başarısız olacağını kanıtlamaz. Sadece simülasyondaki sayısal kuralların verdiği sonucu açıklar. Bilinmeyen veri, gerçek dünyada “sıfır başarı” veya “başarılı olur” anlamına gelmez.</p></article><article><strong>Bir sonraki mantıklı adım</strong><p>Önce ölçülmüş kanıt ile simülasyon varsayımını ayır; ilgili numune ve yaşayan referans kayıtlarını kontrol et. Sonra tek bir değişikliği test edip önceki döngüyle karşılaştır. Birden çok ayarı aynı anda değiştirmek hangi değişikliğin etkili olduğunu ayırt etmeyi zorlaştırır.</p></article></div></section>`;
    return `<section class="failure-analysis"><div class="failure-analysis-heading"><div><span class="panel-label">POST-CYCLE DIAGNOSTICS · V16.1</span><h3>Neden başarısız oldu?</h3><p>Rapor; tetikleyici sonucu, model girdilerini, etkileyen faktörleri ve hangi soruların hâlâ bilinmediğini açıklar. Gerçek biyolojik başarı tahmini değildir.</p></div><span class="pill danger">DÖNGÜ ANALİZİ</span></div><div class="failure-causal-banner"><span>DOĞRUDAN TETİKLEYİCİ</span><strong>${esc(report.diagnosticConclusion || breakdown?.explanation || "Modelin nihai başarısızlık kararı raporda kaydedildi.")}</strong></div>${rootCausePanel}${assessmentScorePanel}${probabilityPanel}${factorRows}${inputsPanel}${scientificReadout}<section class="failure-analysis-block"><div class="failure-block-heading"><span>06</span><div><h4>Sonuç hangi sınırlar içinde yorumlanmalı?</h4><p>Modelin dışına taşan sonuçlar otomatik olarak çıkarılamaz.</p></div></div>${limits}</section>${nextSteps}${includeGuide ? renderBiologicalProductionGuide() : ""}</section>`;
}

async function openImageCredit(url) {
    try {
        const result = await api.openImageCredit(url);
        if (!result?.success) toast("Görsel kaynak sayfası açılamadı.", "warning");
    } catch {
        toast("Görsel kaynak sayfası açılamadı.", "warning");
    }
}

async function openSourceUrl(rawUrl) {
    const value = String(rawUrl || "").trim();
    const url = /^doi:/i.test(value) ? `https://doi.org/${value.replace(/^doi:/i, "").trim()}` : value;
    try {
        const result = await api.openSourceUrl(url);
        if (!result?.success) toast(result?.message || "Kaynak adresi açılamadı.", "warning");
    } catch {
        toast("Kaynak adresi açılamadı.", "warning");
    }
}


function openDnaRnaHelp() {
    openOverlay(`<div class="dialog-header"><div><div class="panel-label">LABORATORY FIELD GUIDE · DNA / RNA</div><h2>DNA ve RNA: gerçek zincir nasıl çalışır?</h2><p>Bu rehber, baz eşleşmesini ve laboratuvar ekranındaki sentetik modeli anlamana yardımcı olur.</p></div><button class="dialog-close" data-action="close-overlay" aria-label="Bilgi penceresini kapat">×</button></div><div class="dialog-content dna-rna-help-dialog">
        <div class="dna-rna-hint-banner"><span>ⓘ</span><div><strong>Hızlı ipucu</strong><p>DNA–DNA: A ↔ T ve C ↔ G. DNA kalıbından RNA üretimi: A → U, T → A, C → G, G → C. RNA'da T değil U (urasil) bulunur.</p></div></div>
        <section class="dna-rna-help-section"><span class="panel-label">01 · DNA'NIN YAPISI</span><h3>Çift sarmal, iki antiparalel iplik</h3><p>DNA (deoksiribonükleik asit), genetik bilginin saklanmasında görev alan bir nükleik asittir. İki nükleotit zinciri birbirinin çevresinde dolanarak çift sarmalı oluşturur. Her nükleotit; fosfat grubu, deoksiriboz şekeri ve bir azotlu bazdan oluşur. Şeker-fosfat omurgası zincirin dış tarafında, bazlar ise iç tarafta yer alır.</p><p>İki iplik aynı yönde ilerlemez: biri 5′ → 3′, diğeri 3′ → 5′ yönündedir. Bu düzene <strong>antiparalel</strong> denir. Zincirdeki nükleotitler fosfodiester bağlarıyla birbirine bağlanır; karşılıklı bazlar hidrojen bağlarıyla eşleşir.</p><div class="dna-rna-pair-grid"><div><strong>A ↔ T</strong><span>Adenin – Timin</span><small>2 hidrojen bağı</small></div><div><strong>C ↔ G</strong><span>Sitozin – Guanin</span><small>3 hidrojen bağı</small></div></div></section>
        <section class="dna-rna-help-section"><span class="panel-label">02 · DNA'DAN RNA'YA</span><h3>Transkripsiyon nasıl işler?</h3><p>Transkripsiyonda RNA polimeraz, DNA'nın <strong>kalıp ipliğini 3′ → 5′ yönünde okur</strong> ve tamamlayıcı RNA zincirini <strong>5′ → 3′ yönünde üretir</strong>. RNA, DNA'daki timin (T) yerine urasil (U) kullanır.</p><div class="dna-rna-transcription-table"><div><b>DNA kalıp bazı</b><b>RNA bazı</b></div><div><span>A</span><strong>→ U</strong></div><div><span>T</span><strong>→ A</strong></div><div><span>C</span><strong>→ G</strong></div><div><span>G</span><strong>→ C</strong></div></div><p><strong>Kodlayan DNA ipliği</strong>, mRNA ile T/U farkı dışında aynı baz sırasını taşır. Bu yüzden hangi ipliğe baktığını ve yönünü belirtmeden yalnızca harfleri karşılaştırmak yanıltıcı olabilir.</p></section>
        <section class="dna-rna-help-section"><span class="panel-label">03 · RNA'NIN TÜRLERİ</span><h3>RNA tek bir molekül görevinden ibaret değildir</h3><div class="dna-rna-role-grid"><article><strong>mRNA · Haberci RNA</strong><p>Protein sentezinde kullanılacak genetik mesajı ribozoma taşır.</p></article><article><strong>tRNA · Taşıyıcı RNA</strong><p>Uygun amino asitleri ribozoma getirir; antikodonuyla mRNA kodonunu tanır.</p></article><article><strong>rRNA · Ribozomal RNA</strong><p>Ribozomun yapısına ve protein sentezinin katalitik işlevine katılır.</p></article></div><p>RNA çoğunlukla tek iplikli bulunur; kendi üzerine katlanıp ikincil yapılar oluşturabilir. Hücrede gen ifadesinin düzenlenmesinde de farklı RNA türleri görev alır.</p></section>
        <section class="dna-rna-help-section"><span class="panel-label">04 · PALEO NEXUS MODELİ</span><h3>Bu ekranda hangi veri gerçek, hangisi simülasyon?</h3><ul><li><strong>DNA eşleştirme:</strong> Ekran, kaynak/referans ipliğiyle sentetik örnek ipliğini A–T ve C–G kurallarına göre karşılaştırır.</li><li><strong>RNA transkripti:</strong> Örnek iplik bu eğitim senaryosunda kalıp iplik kabul edilerek mRNA karşılığı gösterilir.</li><li><strong>Sınırlama:</strong> 24 baz veya kısa bir dizinin eşleşmesi, tam genomun doğrulandığı, gerçek tarih öncesi RNA bulunduğu ya da canlı üretilebileceği anlamına gelmez.</li></ul></section>
        <div class="dna-rna-help-sources"><span class="panel-label">OKUMA KAYNAKLARI</span><p>NHGRI · Deoxyribonucleic Acid (DNA) Fact Sheet</p><button class="text-action" data-action="open-source-url" data-url="https://www.genome.gov/about-genomics/fact-sheets/Deoxyribonucleic-Acid-Fact-Sheet">Kaynağı aç ↗</button><p>NIH Research Glossary · Base Pair ve Double Helix</p><button class="text-action" data-action="open-source-url" data-url="https://research.nih.gov/genetics-glossary/Base-Pair">Baz çifti açıklamasını aç ↗</button></div>
        <div class="dialog-actions"><button class="button primary" data-action="close-overlay">Anladım</button></div>
    </div>`);
}

function openIncubationSettingHelp(key) {
    const details = {
        thermal: {
            title: "Isı kararlılığı",
            summary: "Bu kaydırıcı, yalnızca simülasyon içindeki gelişim odasının varsayımsal ısı kararlılığını temsil eder. Gerçek Smilodon veya başka bir soyu tükenmiş tür için ölçülmüş derece vermez.",
            effect: "Seçtiğin değer, simülasyonun referans hipotezinden ne kadar saptığına göre simülasyon tahminine katılır. Daha yakın değer genellikle daha düşük model cezası üretir.",
            image: "assets/illustrations/thermal-stability.svg",
            imageAlt: "Isı sensörleri ve kontrollü gelişim haznesini gösteren özgün simülasyon illüstrasyonu", credit: "Paleo Nexus · özgün arayüz illüstrasyonu", page: null
        },
        nutrient: {
            title: "Kaynak yeterliliği",
            summary: "Bu ayar, simülasyon senaryosunda kaynakların sınırlı mı yeterli mi olduğunu gösterir. Gerçek bir tür için kanıtlanmış beslenme reçetesi değildir.",
            effect: "Ayarın hedef modelinden sapması varyasyon riskini artırabilir. Kaynakların daha yüksek seçilmesi simülasyondaki kurulum maliyetini tek başına değil, simülasyon varsayımlarını da temsil eder.",
            image: "assets/illustrations/resource-balance.svg",
            imageAlt: "Kaynak akışı ve kültür ortamını gösteren özgün simülasyon illüstrasyonu", credit: "Paleo Nexus · özgün arayüz illüstrasyonu", page: null
        },
        pace: {
            title: "Gelişim temposu",
            summary: "Bu değer, hızlandırılmış eğitim simülasyonunun temposunu belirler. Yaşayan bir akrabanın gebelik veya yavru gelişim süresi, soyu tükenmiş hedef türün süresini doğrudan kanıtlamaz.",
            effect: "Simülasyondaki hedef hipotezden uzaklaştığında simülasyon puanı ve risk göstergesi değişir. Bu, gerçek bir biyolojik protokol değil, senaryo mekaniğidir.",
            image: "assets/illustrations/development-tempo.svg",
            imageAlt: "Zaman çizelgesi üzerinde hücresel aşamaları gösteren özgün simülasyon illüstrasyonu", credit: "Paleo Nexus · özgün arayüz illüstrasyonu", page: null
        }
    };
    const item = details[key] || details.thermal;
    openOverlay(`<div class="dialog-header"><div><div class="panel-label">BİYOREAKTÖR · GÖRSEL REHBER</div><h2>${item.title}</h2><p>Bu ayarın eğitim simülasyonundaki karşılığı</p></div><button class="dialog-close" data-action="close-overlay" aria-label="Açıklamayı kapat">×</button></div><div class="dialog-content setting-help-dialog"><figure class="setting-help-image"><img data-reference-image src="${item.image}" alt="${esc(item.imageAlt)}" loading="eager" referrerpolicy="no-referrer"><span class="protocol-photo-fallback" aria-hidden="true">PN</span><figcaption>${item.page ? `<button type="button" data-action="open-image-credit" data-url="${item.page}">Görsel kaynağı ↗</button>` : `<strong>Özgün simülasyon illüstrasyonu</strong>`}<span>${esc(item.credit)}</span></figcaption></figure><div class="setting-help-copy"><h3>Ne anlama geliyor?</h3><p>${item.summary}</p><h3>Simülasyon sonucuna etkisi</h3><p>${item.effect}</p><div class="setting-help-example"><strong>Unutma</strong><p>Bu görsel bir laboratuvar / referans örneğidir; türe özgü gerçek kuluçka koşullarını kanıtlamaz. Kaynakta bulunmayan bilgiler hâlâ bilinmiyor kabul edilir.</p></div></div><div class="dialog-actions"><button class="button secondary" data-action="close-overlay">Kapat</button><button class="button primary" data-action="close-overlay">Ayara dön</button></div></div>`);
}

function updateIncubationPreview() {
    const card = document.getElementById("protocol-result-card");
    if (!card) return;
    const values = { ...(state.incubationDraft?.values || {}) };
    const keys = ["thermal", "nutrient", "pace"];
    keys.forEach((key) => {
        const input = document.querySelector(`[data-inc-setting="${key}"]`);
        if (input) values[key] = Number(input.value);
    });
    if (state.incubationDraft) state.incubationDraft.values = { ...state.incubationDraft.values, ...values };
    const deviations = keys.map((key) => Math.abs(Number(values[key] ?? 50) - Number(card.dataset[`target${key[0].toUpperCase()}${key.slice(1)}`] ?? 50)));
    keys.forEach((key, index) => {
        const controlCard = document.querySelector(`[data-active-setting="${key}"]`);
        const output = document.getElementById(`out-${key}`);
        const deviation = deviations[index];
        if (controlCard) {
            controlCard.classList.toggle("setting-match", deviation <= 8);
            controlCard.classList.toggle("setting-near", deviation > 8 && deviation <= 18);
            controlCard.classList.toggle("setting-far", deviation > 18);
        }
        if (output) {
            const currentValue = Math.round(Number(values[key] ?? 50));
            const targetValue = Number(card.dataset[`target${key[0].toUpperCase()}${key.slice(1)}`] ?? 50);
            output.textContent = deviation <= 8
                ? `${currentValue}/100 · HEDEF BANDINDA`
                : `${currentValue}/100 · ${currentValue < targetValue ? "YÜKSELT" : "DÜŞÜR"} · fark ${Math.round(deviation)}`;
        }
    });
    const averageDeviation = deviations.reduce((sum, value) => sum + value, 0) / deviations.length;
    const researchPenalty = (100 - Number(card.dataset.researchCoverage ?? 100)) * 0.055;
    const success = Math.round(Math.max(5, Math.min(92, Number(card.dataset.baseSuccess || 8) - averageDeviation * 0.34 - researchPenalty)));
    const risk = Math.round(Math.max(1, Math.min(99, Number(card.dataset.baseRisk || 50) + averageDeviation * 0.2 + researchPenalty * 0.25)));
    const successNode = card.querySelector("[data-preview-success]");
    const riskNode = card.querySelector("[data-preview-risk]");
    if (successNode) successNode.textContent = `${success}%`;
    if (riskNode) riskNode.textContent = `${risk}%`;
    const feedbackNode = card.querySelector("[data-target-feedback]");
    const matched = deviations.filter((value) => value <= 8).length;
    if (feedbackNode) {
        const step = Math.max(0, Math.min(2, Number(state.incubationDraft?.step) || 0));
        const activeKey = keys[step];
        const activeDeviation = deviations[step];
        const activeValue = Number(values[activeKey] ?? 50);
        const activeTarget = Number(card.dataset[`target${activeKey[0].toUpperCase()}${activeKey.slice(1)}`] ?? 50);
        feedbackNode.textContent = matched === 3
            ? "✓ Üç ayar da hedef bandında. Gelişim simülasyonunu başlatabilirsin."
            : activeDeviation <= 8
                ? `${matched}/3 ayar hedef bandında. Bu karar tamamlandı; sonraki adıma geçebilirsin.`
                : `Bu ayar henüz hedefte değil. Değeri ${activeValue < activeTarget ? "yükselt" : "düşür"}; sapma 8 puanın altına indiğinde sütun yeşile döner.`;
    }
    const nextButton = document.querySelector('[data-action="incubation-step-next"]');
    const startButton = document.querySelector('[data-action="start-incubation"]');
    const step = Math.max(0, Math.min(2, Number(state.incubationDraft?.step) || 0));
    if (nextButton) nextButton.disabled = deviations[step] > 8;
    if (startButton) startButton.disabled = deviations.some((value) => value > 8);
    card.dataset.currentSuccess = String(success);
    card.dataset.currentRisk = String(risk);
}

const DEVELOPMENT_PHASES = Object.freeze([
    { label: "Model başlangıcı", short: "Başlangıç", start: 0, end: 14, detail: "Montaj kaydı, numune kalite notu ve araştırma kapsamı sanal gelişim oturumu için bir araya getiriliyor." },
    { label: "Hücresel temsil", short: "Hücresel model", start: 14, end: 34, detail: "Soyut hücresel tutarlılık göstergeleri işleniyor. Bu aşama gerçek hücre kültürü veya laboratuvar işlemi değildir." },
    { label: "Doku ve yapı modeli", short: "Yapı modeli", start: 34, end: 58, detail: "Tür dosyasındaki anatomik ipuçları ve karşılaştırmalı referanslar sanal yapı modelinde değerlendiriliyor." },
    { label: "Fenotip varyasyonu", short: "Fenotip", start: 58, end: 82, detail: "Boyut, hareketlilik, stabilite ve diğer simülasyon özellikleri için varyasyon senaryosu hesaplanıyor." },
    { label: "Sanal canlılık değerlendirmesi", short: "Değerlendirme", start: 82, end: 100, detail: "Model bütünlüğü, belirsizlik ve sonuç raporu tamamlanıyor. Çıktı gerçek bir organizmanın üretildiği anlamına gelmez." }
]);

function getDevelopmentPhase(progressValue) {
    const progress = Math.max(0, Math.min(100, Number(progressValue) || 0));
    const index = Math.max(0, DEVELOPMENT_PHASES.findIndex((phase, phaseIndex) => progress < phase.end || phaseIndex === DEVELOPMENT_PHASES.length - 1));
    const phase = DEVELOPMENT_PHASES[index];
    const phaseProgress = Math.max(0, Math.min(100, ((progress - phase.start) / Math.max(1, phase.end - phase.start)) * 100));
    return { index, phase, progress, phaseProgress };
}

function renderDevelopmentTimeline(activeIndex) {
    return `<div class="development-phase-list" id="development-phase-list">${DEVELOPMENT_PHASES.map((phase, index) => `<div class="development-phase-step ${index < activeIndex ? "complete" : index === activeIndex ? "current" : "pending"}" data-development-phase="${index}"><span class="development-phase-number">${index < activeIndex ? "✓" : String(index + 1).padStart(2, "0")}</span><div><strong>${esc(phase.label)}</strong><small>${esc(phase.detail)}</small></div><i></i></div>`).join("")}</div>`;
}

function renderOrganismModelProfile(metrics = {}) {
    const indicators = [
        { key: "mobility", label: "Hareketlilik", hint: "Model içi hareket kapasitesi", value: metrics.mobility },
        { key: "stability", label: "Yapısal stabilite", hint: "Modelin yapısal tutarlılığı", value: metrics.stability },
        { key: "hp", label: "Sağlık endeksi", hint: "Kurgusal dayanıklılık göstergesi", value: metrics.hp },
        { key: "armor", label: "Koruyucu yapı", hint: "Tür modeline ait savunma göstergesi", value: metrics.armor }
    ];
    const rows = indicators.map((item) => {
        const value = Number.isFinite(Number(item.value)) ? Math.max(0, Math.min(100, Number(item.value))) : 0;
        const shown = Number.isFinite(Number(item.value)) ? Math.round(value) : "???";
        return `<div class="organism-model-indicator"><div><span>${esc(item.label)}</span><strong>${shown}<small>/100</small></strong></div><div class="organism-model-track"><i style="width:${value}%"></i></div><small>${esc(item.hint)}</small></div>`;
    }).join("");
    const stages = DEVELOPMENT_PHASES.map((phase, index) => `<div class="organism-stage-chip"><span>0${index + 1}</span><strong>${esc(phase.short)}</strong><small>Raporlandı</small></div>`).join("");
    return `<section class="organism-model-profile"><header><div><span class="panel-label">VIRTUAL PHENOTYPE PROFILE</span><h2>Gelişim modelinin son profili</h2><p>Bu göstergeler yalnızca tamamlanan simülasyon döngüsünün çıktılarını özetler; klinik, genetik veya gerçek biyometrik ölçüm değildir.</p></div><span class="pill success">5 AŞAMA TAMAMLANDI</span></header><div class="organism-stage-strip">${stages}</div><div class="organism-model-indicators">${rows}</div><div class="organism-model-footnote"><span>i</span> Türün fosil dosyasındaki doğrudan bulgular ile simülasyonun ürettiği varsayımsal özellikler ayrı değerlendirilmelidir.</div></section>`;
}

function renderProductionBlueprint(species, assembly) {
    const stats = species?.baseStats || {};
    const clues = Array.isArray(species?.scanClues) ? species.scanClues : [];
    const coverage = Math.max(0, Math.min(100, Number(assembly?.assessment?.researchCoverage ?? 0)));
    const firstClue = clues[0] || "Ayırt edici anatomik özellik bu türün dosyasında henüz tanımlanmamış.";
    const secondClue = clues[1] || "İkinci anatomik ipucu henüz kayıtlı değil.";
    return `<section class="production-blueprint">
        <div class="production-blueprint-head"><div><span class="atlas-panel-kicker">SPECIES DEVELOPMENT BLUEPRINT</span><h2>Gelişim hedef dosyası</h2><p>Bu alan, tür kataloğundaki özellikleri sanal modelin hangi başlıklarda değerlendirdiğini gösterir. Genetik talimat veya gerçek üretim reçetesi değildir.</p></div><span class="production-coverage-pill">Araştırma kapsamı <strong>${coverage}%</strong></span></div>
        <div class="production-trait-grid">
            <article class="production-trait-card"><span>01 · ANATOMİK İPUCU</span><strong>${esc(firstClue)}</strong><small>Tür dosyasındaki tarama / fosil ipucu</small></article>
            <article class="production-trait-card"><span>02 · İKİNCİL YAPI</span><strong>${esc(secondClue)}</strong><small>Karşılaştırma ve morfoloji bağlamı</small></article>
            <article class="production-trait-card"><span>03 · VÜCUT ÖLÇEĞİ</span><strong>${Number.isFinite(Number(stats.sizeM)) ? `${fmt(stats.sizeM)} m` : "???"} · ${Number.isFinite(Number(stats.weightKg)) ? `${fmt(stats.weightKg)} kg` : "???"}</strong><small>Katalog temel değeri; final varyasyonu değildir</small></article>
            <article class="production-trait-card"><span>04 · EKOLOJİK BAĞLAM</span><strong>${esc(species?.diet || "Diyet kaydı bilinmiyor")} · ${esc(species?.region || "Bölge kaydı bilinmiyor")}</strong><small>${esc((species?.ecology || "Ekolojik açıklama henüz kaydedilmemiş.").slice(0, 180))}</small></article>
        </div>
        <div class="production-blueprint-footer"><span class="production-legend-dot fossil"></span><span>Katalog / fosil girdisi</span><span class="production-legend-dot model"></span><span>Simülasyon modeli</span><span class="production-legend-dot unknown"></span><span>Eksik kanıt</span><p>Başarılı bir simülasyon sonucu, gerçek bir hayvanın üretildiğini veya tarih öncesi türün genomunun yeniden kurulduğunu göstermez.</p></div>
    </section>`;
}

function renderIncubation() {
    const player = state.player;
    const active = player.activeIncubation;
    const ready = player.genomeAssemblies.filter((item) => item.status === "ready-for-incubation");
    const latestReport = player.incubationHistory?.[0] || null;
    const latestOrganism = player.createdOrganisms?.[0] || null;
    if (active) {
        const elapsed = Date.now() - active.startedAt;
        const progress = Math.min(100, Math.max(0, elapsed / Math.max(1, active.durationMs) * 100));
        const remaining = Math.max(0, Math.ceil((active.endsAt - Date.now()) / 1000));
        const species = speciesById(active.speciesId);
        const phaseState = getDevelopmentPhase(progress);
        const settings = active.settings || {};
        return `<div class="page-shell incubation-page incubation-active-page">
            ${pageHeading("BIOREACTOR / ACTIVE DEVELOPMENT", "Sanal gelişim döngüsü çalışıyor.", "Aşağıdaki aşamalar Paleo Nexus'un soyut simülasyon modelidir. Gerçek embriyo gelişimini veya uygulanabilir bir canlı üretim protokolünü temsil etmez.", `<span>DÖNGÜ DURUMU</span><strong class="text-mint">AKTİF</strong>`)}
            <section class="development-cycle-shell">
                <header class="development-cycle-header"><div><span class="panel-label">PN / VIRTUAL ORGANISM DEVELOPMENT</span><h2>${esc(active.speciesName)}</h2><p><em>${esc(species?.scientificName || "")}</em> · ${esc(species?.period || "Dönem kaydı")}</p></div><div class="development-cycle-id"><span>OTURUM KODU</span><strong>${esc(active.id || "PN-INC")}</strong><small>${esc(species?.gciNote || "GCI yalnızca simülasyon zorluk indeksidir.")}</small></div></header>
                <div class="development-cycle-grid">
                    <section class="development-visual-card">
                        <div class="development-visual-top"><span><i></i> GELİŞİM ODASI · A-01</span><b id="development-stage-index">AŞAMA ${String(phaseState.index + 1).padStart(2,"0")} / 05</b></div>
                        <div class="development-scene" id="development-scene" data-stage="${phaseState.index}">
                            <div class="development-orbit orbit-one"></div><div class="development-orbit orbit-two"></div><div class="development-scan-ring"></div>
                            <div class="development-species-reference">${species ? makeImage(species, "development-species-art") : `<div class="art-placeholder"><span class="art-placeholder-symbol">PN</span></div>`}</div>
                            <div class="development-cell-cluster" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
                            <div class="development-scene-readout readout-top"><span>MODEL UYUMU</span><strong>${pct(active.assessment?.successChance || 0)}</strong></div>
                            <div class="development-scene-readout readout-bottom"><span>VARYASYON ENDEKSİ</span><strong>${pct(active.assessment?.mutationRisk || 0)}</strong></div>
                            <div class="development-scene-caption"><span>CANLI MODEL · TEMSİLİ GÖRSEL</span><strong id="development-phase-label">${esc(phaseState.phase.label)}</strong><p id="development-phase-detail">${esc(phaseState.phase.detail)}</p></div>
                        </div>
                        <div class="development-subject-strip"><div class="development-subject-thumb">${species ? makeImage(species, "development-subject-art") : ""}</div><div><span>SEÇİLİ TÜR</span><strong>${esc(active.speciesName)}</strong><small>${esc(species?.diet || "Diyet kaydı bilinmiyor")} · ${esc(species?.region || "Bölge kaydı bilinmiyor")}</small></div><span class="development-subject-gci">GCI <b>${Number(active.assessment?.gci || species?.gci || 0).toFixed(1)}</b></span></div>
                    </section>
                    <section class="development-monitor-card">
                        <div class="development-monitor-heading"><div><span class="panel-label">LIVE DEVELOPMENT TELEMETRY</span><h3>Gelişim izleme</h3><p>Her aşama simülasyon zamanına bağlıdır.</p></div><span class="pill warning">İŞLENİYOR</span></div>
                        <div class="development-main-progress"><div><span id="incubation-status">${esc(phaseState.phase.label)}</span><strong id="incubation-percent">${Math.floor(progress)}%</strong></div><div class="development-progress-track"><span id="incubation-progress-fill" style="width:${progress}%"></span></div><div class="development-progress-meta"><span id="development-stage-progress">Aşama içi ilerleme ${Math.floor(phaseState.phaseProgress)}%</span><span><b id="incubation-remaining">${remaining} sn</b> kaldı</span></div></div>
                        ${renderDevelopmentTimeline(phaseState.index)}
                        <div class="development-telemetry-grid"><div><span>BAŞLANGIÇ MODEL PUANI</span><strong>${pct(active.assessment?.successChance || 0)}</strong><small>Genom montajı değerlendirmesi</small></div><div><span>ARAŞTIRMA KAPSAMI</span><strong>${pct(active.assessment?.researchCoverage || 0)}</strong><small>${Number(active.assessment?.researchDepth || 0)}/${Number(active.assessment?.researchTotal || 0)} referans</small></div><div><span>TERMAL MODEL</span><strong>${esc(settings.thermal ?? "???")}/100</strong><small>Simülasyon değişkeni</small></div><div><span>KAYNAK MODELİ</span><strong>${esc(settings.nutrient ?? "???")}/100</strong><small>Simülasyon değişkeni</small></div><div><span>GELİŞİM TEMPOSU</span><strong>${esc(settings.pace ?? "???")}/100</strong><small>Hızlandırılmış simülasyon zamanı</small></div><div><span>OTURUM SÜRESİ</span><strong>${Math.ceil(active.durationMs / 1000)} sn</strong><small>Simülasyon süresi</small></div></div>
                        <div class="development-live-note"><span>i</span><p>Sonuç, sunucu tarafında başlatma sırasında kaydedilen model girdileriyle hesaplanır. Pencere kapatılsa bile aktif döngünün bitiş zamanı saklanır.</p></div>
                    </section>
                </div>
                <div class="development-cycle-footer"><strong>Bilimsel sınır</strong><p>Bu görselleştirme hücre kültürü, embriyo, gen düzenleme veya gerçek hayvan üretimi değildir. Yalnızca araştırma girdilerine dayanan kurgusal bir gelişim senaryosunu canlandırır.</p></div>
            </section>
        </div>`;
    }
    if (ready.length) {
        const assembly = ready.find((item) => item.id === state.selectedAssemblyId) || ready[0];
        const species = speciesById(assembly.speciesId);
        const researchedCount = studiedRelatives(assembly.speciesId).length;
        const reference = player.comparativeProfiles?.[assembly.speciesId] || {};
        const referenceStatus = window.PaleoNexusIncubationReference?.resolveIncubationReference(
            species,
            researchedCount,
            reference
        ) || { totalReferences: species?.relatives?.length || 0, researchedCount, requiredResearchCount: 1, researchComplete: false, known: { thermal: false, nutrient: false, pace: false }, values: { thermal: 50, nutrient: 50, pace: 50 }, unknownCount: 3, complete: false };
        const totalReferences = referenceStatus.totalReferences;
        const known = referenceStatus.known;
        const referenceValues = referenceStatus.values;
        if (!state.incubationDraft || state.incubationDraft.assemblyId !== assembly.id || state.incubationDraft.used) {
            const scenarioSeed = hashString(`${assembly.id}|${Date.now()}|${Math.random()}|reactor`);
            const random = seededRandom(scenarioSeed);
            const keys = ["thermal", "nutrient", "pace"];
            const targets = {};
            const values = {};
            for (const key of keys) {
                const baseTarget = Math.max(30, Math.min(100, Number(referenceValues[key] ?? 50)));
                const offsetOptions = [-19, -13, -8, 7, 12, 18];
                const offset = offsetOptions[Math.floor(random() * offsetOptions.length)];
                targets[key] = Math.max(35, Math.min(95, Math.round(baseTarget + offset)));
                const startCandidates = Array.from({ length: 71 }, (_, index) => index + 30)
                    .filter((candidate) => Math.abs(candidate - targets[key]) > 12);
                values[key] = startCandidates[Math.floor(random() * startCandidates.length)];
            }
            const baseCost = Math.round((600 + (species?.gci || 1) * 210) * 100);
            const scenarioCostExtra = 1500 + Math.floor(random() * 18501);
            state.incubationDraft = { assemblyId: assembly.id, step: 0, values, targets, scenarioSeed, scenarioCost: baseCost + scenarioCostExtra, used: false };
        }
        state.incubationDraft.step = Math.max(0, Math.min(2, Number(state.incubationDraft.step) || 0));
        state.incubationDraft.values = { ...referenceValues, ...(state.incubationDraft.values || {}) };
        const targets = { ...referenceValues, ...(state.incubationDraft.targets || {}) };
        const values = state.incubationDraft.values;
        const parameterKeys = ["thermal", "nutrient", "pace"];
        const activeSettingKey = parameterKeys[state.incubationDraft.step];
        const settingDetails = {
            thermal: {
                number: "01", label: "Isı kararlılığı", instruction: "Bu ayar, simülasyon içindeki gelişim odasının ısı modelinin ne kadar dalgalandığını belirler. Gerçek bir türün ölçülmüş sıcaklığı değildir.", lowText: "Dalgalı", highText: "Kararlı",
                impact: "Referans hipotezinden uzaklaştıkça bu denemenin sanal kararlılık tahmini düşebilir.",
                image: "assets/illustrations/thermal-stability.svg",
                imageAlt: "Isı sensörleri ve kontrollü gelişim haznesini gösteren özgün simülasyon illüstrasyonu", imageCredit: "Paleo Nexus · özgün arayüz illüstrasyonu", imagePage: null
            },
            nutrient: {
                number: "02", label: "Kaynak yeterliliği", instruction: "Bu ayar, kurgusal gelişim odasındaki kaynakların yeterli olup olmadığını temsil eder. Gerçek beslenme protokolü veya türün gerçek ihtiyacı değildir.", lowText: "Kısıtlı", highText: "Bol kaynak",
                impact: "Kaynak seviyesini yükseltmek simülasyon bütçesi ve simülasyon girdileri varsayımını etkiler.",
                image: "assets/illustrations/resource-balance.svg",
                imageAlt: "Kaynak akışı ve kültür ortamını gösteren özgün simülasyon illüstrasyonu", imageCredit: "Paleo Nexus · özgün arayüz illüstrasyonu", imagePage: null
            },
            pace: {
                number: "03", label: "Gelişim temposu", instruction: "Bu ayar hızlandırılmış simülasyon zamanını belirler. Daha yüksek değer, gerçek gelişim süresi hakkında bilimsel bir sonuç değildir.", lowText: "Yavaş", highText: "Hızlı",
                impact: "Simülasyondaki hedef değerden uzaklaşmak modelin risk ve başarı tahminini değiştirebilir.",
                image: "assets/illustrations/development-tempo.svg",
                imageAlt: "Zaman çizelgesi üzerinde hücresel aşamaları gösteren özgün simülasyon illüstrasyonu", imageCredit: "Paleo Nexus · özgün arayüz illüstrasyonu", imagePage: null
            }
        };
        const fullProfile = referenceStatus.complete;
        const previousReport = latestReport ? `<section class="cycle-report-strip ${latestReport.success ? "success" : "failed"}"><div class="cycle-report-mark">${latestReport.success ? "✓" : "!"}</div><div><span>SON RAPOR · ${latestReport.success ? "BAŞARILI DÖNGÜ" : "BAŞARISIZ DÖNGÜ"}</span><strong>${esc(latestReport.speciesName)} · ${latestReport.success ? "Tamamlandı" : "Tamamlanamadı"}</strong><p>${esc(latestReport.summary)} ${latestReport.assemblyId === assembly.id ? "Bu montajla yeni bir deneme başlatabilirsin; eski rapor korunur." : "Son rapor farklı bir montaja aittir."}</p>${!latestReport.success ? renderFailureAnalysis(latestReport, false) : ""}</div></section>` : "";
        const parameter = (key) => {
            const item = settingDetails[key];
            const isKnown = known[key];
            const value = values[key];
            return `<section class="protocol-control ${isKnown ? "reference-known" : "reference-unknown"}" data-active-setting="${key}">
                <div class="protocol-setting-visual">
                    <figure class="protocol-guide-photo">
                        <img data-reference-image src="${item.image}" alt="${esc(item.imageAlt)}" loading="lazy" referrerpolicy="no-referrer">
                        <span class="protocol-photo-fallback" aria-hidden="true">PN</span>
                        <figcaption>${item.imagePage ? `<button type="button" data-action="open-image-credit" data-url="${item.imagePage}">Görsel kaynağı ↗</button>` : `<strong>Özgün simülasyon illüstrasyonu</strong>`} <span>${esc(item.imageCredit)}</span></figcaption>
                    </figure>
                    <div class="protocol-guide-copy">
                        <span class="protocol-guide-step">KARAR ${item.number} / 03</span>
                        <h3>${item.label}</h3>
                        <p>${item.instruction}</p>
                        <div class="protocol-impact-note"><strong>OYUNDA ETKİSİ</strong><p>${item.impact}</p></div>
                        <div class="protocol-reference-tag ${isKnown ? "known" : "unknown"}">${isKnown ? `<span>ARAŞTIRMA SONRASI MODEL REFERANSI</span><strong>${referenceValues[key]}/100</strong>` : `<span>ARAŞTIRMA BEKLİYOR</span><strong>???</strong>`}</div>
                    </div>
                </div>
                <div class="protocol-range-row"><span>${item.lowText}</span><input id="setting-${key}" type="range" min="30" max="100" value="${value}" data-inc-setting="${key}" data-inc-known="${isKnown ? "true" : "false"}" aria-label="${item.label}" aria-describedby="setting-help-${key}"><output id="out-${key}">${value}/100 · hedef farkı ${Math.abs(value - targets[key])}</output><span>${item.highText}</span></div>
                <div class="protocol-control-foot"><span>${isKnown ? "Araştırma tamamlandı · sentetik simülasyon modeli referansı" : "Kendi hipotezin · doğrulanmış değer değil"}</span><button class="text-action" type="button" data-action="explain-inc-setting" data-setting="${key}" id="setting-help-${key}">Görsel açıklamayı aç</button></div>
            </section>`;
        };
        const cost = Number(state.incubationDraft.scenarioCost) || Math.round((600 + (species?.gci || 1) * 210) * 100);
        const unknownCount = referenceStatus.unknownCount;
        const riskLabel = fullProfile ? "Referans araştırması tamamlandı" : `${unknownCount} parametre hipotez bekliyor`;
        return `<div class="page-shell incubation-page">
            ${pageHeading("BİYOREAKTÖR · GELİŞİM PROTOKOLÜ", "Son aşama. En yüksek belirsizlik.", "Bu ekran gerçek bir canlı üretim yöntemi değil; önceki araştırmalarına ve senin seçtiğin hipotezlere dayalı bir gelişim simülasyonudur.", `<span>HAZIR MONTAJ</span><strong>${ready.length} kayıt</strong>`)}
            ${previousReport}
            <div class="incubation-step-line" aria-label="Biyoreaktör işlem sırası"><div class="step-done"><span>01</span><strong>Kanıtlar</strong><small>${researchedCount}/${totalReferences} referans</small></div><i></i><div class="step-current"><span>02</span><strong>Protokolü kur</strong><small>3 karar</small></div><i></i><div class="step-pending"><span>03</span><strong>Döngüyü çalıştır</strong><small>Sonuç raporu</small></div></div>
            <div class="incubation-studio">
                <section class="incubation-visual-card"><div class="incubation-visual-header"><span><i></i> PN / GELİŞİM ODASI 01</span><span class="incubation-standby">BAŞLATMA BEKLİYOR</span></div><div class="incubation-vessel-scene"><div class="incubation-vessel-ring ring-a"></div><div class="incubation-vessel-ring ring-b"></div><div class="incubation-vessel"><div class="vessel-glass"><div class="vessel-light"></div><div class="vessel-sample-mark">${esc((species?.name || assembly.speciesName).slice(0, 1))}</div><div class="vessel-particles"><i></i><i></i><i></i><i></i><i></i><i></i></div></div><span class="vessel-port port-top"></span><span class="vessel-port port-bottom"></span></div><div class="vessel-floor"></div><div class="vessel-axis axis-x"></div><div class="vessel-axis axis-y"></div><div class="vessel-coord coord-a">CHAMBER / A-01</div><div class="vessel-coord coord-b">SIMÜLASYON GÖRSELİ</div></div><div class="incubation-visual-caption">${species ? `<div class="incubation-target-thumb">${makeImage(species, "incubation-target-species-art")}</div>` : ""}<div class="incubation-target-copy"><span>SEÇİLİ HEDEF</span><h2>${esc(assembly.speciesName)}</h2><p><em>${esc(species?.scientificName || "")}</em> · ${esc(species?.period || "Dönem kaydı")}</p></div><div class="incubation-gci"><span>GCI · OYUN İNDEKSİ</span><strong>${Number(assembly.assessment.gci).toFixed(1)}<small>/10</small></strong></div></div><div class="incubation-evidence-status ${fullProfile ? "complete" : "incomplete"}"><span class="evidence-status-symbol">${fullProfile ? "✓" : "?"}</span><div><strong>${fullProfile ? "Karşılaştırma profili tamamlandı" : "Araştırma verisi eksik"}</strong><p>${fullProfile ? `${referenceStatus.researchedCount}/${referenceStatus.totalReferences} gerekli yaşayan referans araştırıldı. Üç ayar tür dosyasındaki sentetik simülasyon modeli referanslarını kullanıyor; gerçek biyolojik ölçüm değildir.` : `${referenceStatus.researchedCount}/${referenceStatus.requiredResearchCount || referenceStatus.totalReferences} gerekli yaşayan referans araştırıldı. Araştırma tamamlanana kadar parametreleri kendi hipotezin olarak ayarlayabilirsin.`}</p>${!fullProfile ? `<button class="button secondary small" data-action="open-comparative" data-id="${esc(assembly.specimenId)}">Eksik kanıtları incele ↗</button>` : ""}</div></div></section>
                <section class="incubation-protocol-card"><div class="protocol-card-heading"><div><div class="atlas-panel-kicker">DENEY KURULUMU · ${state.incubationDraft.step + 1}/03</div><h2>Gelişim odasını hazırla</h2><p>Üç kısa karar vereceksin. Her adımda tek bir ayar gösterilir; sonuçlarını görüp sonra ilerleyebilirsin.</p></div><span class="protocol-completeness ${fullProfile ? "complete" : "partial"}">${riskLabel}</span></div>
                    <label class="assembly-pick"><span>Hangi genom montajını kullanacaksın?</span><select class="field-select" id="assembly-select" data-action="select-assembly">${ready.map((item) => `<option value="${esc(item.id)}" ${item.id === assembly.id ? "selected" : ""}>${esc(item.speciesName)} · ${esc(item.id)}</option>`).join("")}</select></label>
                    <div class="protocol-control-list">${parameter(activeSettingKey)}</div>
                    <div class="protocol-step-progress" aria-label="Ayar adımı ${state.incubationDraft.step + 1} / 3"><span class="${state.incubationDraft.step >= 0 ? "active" : ""}">01 Isı</span><i class="${state.incubationDraft.step >= 1 ? "active" : ""}"></i><span class="${state.incubationDraft.step >= 1 ? "active" : ""}">02 Kaynak</span><i class="${state.incubationDraft.step >= 2 ? "active" : ""}"></i><span class="${state.incubationDraft.step >= 2 ? "active" : ""}">03 Tempo</span></div>
                    <div class="protocol-result-card" id="protocol-result-card" data-base-success="${Number(assembly.assessment.successChance) || 8}" data-base-risk="${Number(assembly.assessment.mutationRisk) || 50}" data-research-coverage="${Number(assembly.assessment.researchCoverage ?? 100)}" data-target-thermal="${Number(targets.thermal)}" data-target-nutrient="${Number(targets.nutrient)}" data-target-pace="${Number(targets.pace)}"><div class="protocol-result-top"><div><span>GÜNCEL OYUN TAHMİNİ</span><strong data-preview-success>${pct(assembly.assessment.successChance)}</strong></div><div><span>VARYASYON RİSKİ</span><strong data-preview-risk>${pct(assembly.assessment.mutationRisk)}</strong></div><div><span>TAHMİNİ MALİYET</span><strong>$${fmt(cost)}</strong></div></div><p class="incubation-target-feedback" data-target-feedback>Bu göstergeler simülasyon modeline aittir. Ayarlar değiştikçe hedefe yakınlık ve simülasyon tahmini güncellenir.</p></div>
                    <div class="protocol-actions"><button class="button secondary" data-action="incubation-step-prev" ${state.incubationDraft.step === 0 ? "disabled" : ""}>← Önceki</button>${state.incubationDraft.step < 2 ? `<button class="button primary" data-action="incubation-step-next">Sonraki karar →</button>` : `<button class="button primary incubator-launch" data-action="start-incubation" data-assembly-id="${esc(assembly.id)}">${fullProfile ? "Gelişim simülasyonunu başlat" : "Hipotezlerle deneyi başlat"} <span aria-hidden="true">→</span></button>`}</div>
                    <p class="protocol-footnote">Bu oturumdaki seçimlerin korunur. Deneyi başlattığında ayarlar ve sonuç raporu günlüğe kaydedilir; başarısızlıkta etkili simülasyon değişkenleri açıklanır.</p>
                </section>
            </div>
            ${renderProductionBlueprint(species, assembly)}
            ${renderBiologicalProductionGuide()}
        </div>`;
    }
    if (latestReport) {
        const species = speciesById(latestReport.speciesId);
        const success = latestReport.success;
        const metrics = latestReport.metrics || {};
        return `<div class="page-shell">${pageHeading("BIOREACTOR / FINAL REPORT", "Deneyin sonucu kayda geçti.", "Başarı kadar başarısızlık da araştırma tarihçesinin parçasıdır. Rapor silinmez ve sonraki kararlar için erişilebilir kalır.", `<span>SON DÖNGÜ</span><strong>${dateText(latestReport.completedAt)}</strong>`)}<div class="report-hero ${success ? "" : "failed"}"><div class="report-mark">${success ? "✓" : "×"}</div><div><div class="eyebrow">${success ? "DEVELOPMENT COMPLETE" : "DEVELOPMENT INTERRUPTED"}</div><h2>${success ? `${esc(latestReport.speciesName)} simülasyonu tamamlandı` : `${esc(latestReport.speciesName)} gelişim döngüsü başarısız`}</h2><p>${esc(latestReport.summary)} Tüm parametreler ve çıktı raporu deney günlüğünde korunuyor.</p></div></div><div class="report-grid"><div class="report-metric"><span>SONUÇ DURUMU</span><strong>${success ? "BAŞARILI" : "BAŞARISIZ"}</strong><small>Gelişim simülasyonu</small></div><div class="report-metric"><span>GERÇEKLEŞEN MUTASYON ENDEKSİ</span><strong>${latestReport.mutationIndex}/100</strong><small>Simülasyon değişkeni</small></div><div class="report-metric"><span>BAŞLANGIÇ TAHMİNİ</span><strong>${pct(latestReport.successChance)}</strong><small>Montaj raporundan</small></div></div>${!success ? renderFailureAnalysis(latestReport) : ""}${success ? `<section class="organism-record-hero"><div class="organism-record-art">${makeImage(species, "organism-final-art")}</div><div class="organism-record-copy"><span class="panel-label">ORGANİZMA KAYDI · ${esc(species?.period || "DÖNEM BİLİNMİYOR")}</span><h2>${esc(species?.name || latestReport.speciesName)}</h2><p class="latin">${esc(species?.scientificName || "Scientific profile unavailable")}</p><p>${esc(species?.summary || latestReport.summary)}</p><p>${esc(species?.ecology || "Ekolojik ayrıntılar katalogda mevcut değil.")}</p><div class="organism-general-facts"><div><span>DÖNEM</span><strong>${esc(species?.period || "???")}</strong></div><div><span>COĞRAFİ BÖLGE</span><strong>${esc(species?.region || "???")}</strong></div><div><span>BOYUT</span><strong>${esc(species?.dimensions || `${fmt(metrics.sizeM)} m · model çıktısı`)}</strong></div><div><span>AĞIRLIK</span><strong>${esc(species?.weight || `${fmt(metrics.weightKg)} kg · model çıktısı`)}</strong></div><div><span>BESLENME</span><strong>${esc(species?.diet || "???")}</strong></div><div><span>ARAŞTIRMA SINIRI</span><strong>${esc(species?.gciNote || "Simülasyon sonucu varsayımsaldır.")}</strong></div></div></div></section><section class="organism-results-panel"><div class="panel-header"><div><div class="panel-label">SİMÜLASYON SONUÇLARI</div><h2>Bu denemede elde edilen model özellikleri</h2><p>Bu sayısal değerler bu döngüde oluşan sanal varyasyonlardır; gerçek biyolojik ölçüm değildir.</p></div><span class="pill success">ARŞİVLENDİ</span></div><div class="report-grid"><div class="report-metric"><span>MODEL BOYU</span><strong>${fmt(metrics.sizeM)} m</strong></div><div class="report-metric"><span>MODEL KÜTLESİ</span><strong>${fmt(metrics.weightKg)} kg</strong></div><div class="report-metric"><span>HAREKETLİLİK</span><strong>${metrics.mobility}/100</strong></div><div class="report-metric"><span>STABİLİTE</span><strong>${metrics.stability}/100</strong></div><div class="report-metric"><span>SAĞLIK ENDEKSİ</span><strong>${metrics.hp}/100</strong></div><div class="report-metric"><span>ZIRH ENDEKSİ</span><strong>${metrics.armor}/100</strong></div></div></section>${renderOrganismModelProfile(metrics)}` : ""}<div class="hero-actions"><button class="button primary" data-action="open-expedition">Yeni keşif seferi</button><button class="button secondary" data-action="open-logs">Deney günlüğünü incele</button>${success ? `<button class="button secondary" data-action="open-database">Tür veri bankası</button>` : ""}</div>${notice("<strong>Final notu:</strong> Bu sonuç, bilimsel verilerden esinlenen kurgusal bir masaüstü simülasyonudur; gerçek bir canlı oluşturulmamıştır.")}${success ? renderBiologicalProductionGuide() : ""}</div>`;
    }
    const latestAssembly = player.genomeAssemblies?.[0] || null;
    return `<div class="page-shell">${pageHeading("BIOREACTOR / PREPARATION", "Henüz bir döngü başlatılmadı.", "Önce keşif yap, numuneyi tarat, yaşayan karşılaştırma türünü incele, DNA dizisini doğrula ve sentetik genom montajını tamamla.")}<div class="content-panel"><div class="panel-body">${emptyState("◈", "Biyoreaktör beklemede", "Genom montajı hazır olduğunda burada gelişim parametreleri, asenkron sayaç ve final raporu görünür.", latestAssembly ? "open-genetics" : "open-expedition", latestAssembly ? "Genetik laboratuvarına dön" : "Keşif seferine başla")}</div></div>${latestOrganism ? `<div class="section-row"><div><h2>Son organizma kaydı</h2><p>${esc(latestOrganism.speciesName)} · ${dateText(latestOrganism.createdAt)}</p></div></div>` : ""}</div>`;
}

function renderDatabase() {
    const identified = (state.player.specimens || []).filter((item) => item.scanStatus === "identified");
    const unique = new Map();
    identified.forEach((specimen) => {
        const species = speciesById(specimen.speciesId);
        if (species && species.catalogVisible !== false && !unique.has(species.id)) unique.set(species.id, { species, specimen });
    });
    const discovered = [...unique.values()];
    const cards = discovered.map(({ species, specimen }) => {
        const findings = (specimen.scanFindings || []).slice(0, 2);
        const knownRelativeCount = studiedRelatives(species.id).length;
        return `<article class="paleo-dossier-card"><div class="paleo-dossier-art">${makeImage(species, "species-art paleo-fullplate-art")}</div><div class="paleo-dossier-body"><div class="paleo-dossier-meta"><span>${esc(species.period || "Dönem bilinmiyor")}</span><span>${esc(specimen.fieldCode)}</span></div><h2>${esc(species.name)}</h2><p class="latin">${esc(species.scientificName)}</p><div class="paleo-facts"><div><small>FOSİL KAYDI</small><strong>${esc(specimen.siteName || specimen.region || "Saha kaydı")}</strong></div><div><small>ARAŞTIRMA SINIRI</small><strong>${esc(species.gciNote || "Bazı biyolojik özellikler fosillerden kesin çıkarılamaz.")}</strong></div></div><div class="paleo-findings"><strong>Tarama bulguları</strong>${findings.length ? `<ul>${findings.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>` : `<span>???</span>`}</div><div class="paleo-card-actions"><button class="button secondary small" data-action="inspect-species" data-id="${esc(species.id)}">Tür dosyasını aç</button><button class="button primary small" data-action="open-comparative" data-id="${esc(specimen.id)}">Yaşayan akrabayı araştır ↗</button></div><p class="paleo-progress-note">${knownRelativeCount ? `${knownRelativeCount} referans araştırma kaydı` : "Yaşayan referans henüz araştırılmadı"}</p></div></article>`;
    }).join("");
    const activeCatalogCount = (state.catalog || []).filter((item) => item.catalogVisible !== false).length;
    const placeholderCards = Array.from({ length: Math.max(0, activeCatalogCount - Math.min(activeCatalogCount, discovered.length)) }, (_, index) => { const number = discovered.length + index + 1; return `<article class="paleo-unknown-card" data-unknown-slot="${number}" aria-label="Henüz keşfedilmemiş tür dosyası"><div class="paleo-unknown-art" aria-hidden="true"><span>${String(number).padStart(2, "0")}</span><i></i><b></b></div><div class="paleo-unknown-mark">KİLİTLİ DOSYA</div><h3>Fosil hedefi ${String(number).padStart(2, "0")}</h3><p>Kimlik için saha bulgusu ve tomografi gerekli</p><small>ARAŞTIRMA BEKLİYOR</small></article>`; }).join("");
    const empty = discovered.length ? "" : `<div class="paleo-discovery-prompt"><div><span class="panel-label">GİZLİ FOSİL ARŞİVİ</span><h2>Tür kimlikleri henüz bilinmiyor</h2><p>Arşivde Mezozoik dinozorlar ve Senozoyik memeliler dâhil ${activeCatalogCount} aktif katalog türü bulunur. Her dosya ancak numune sahada bulunup tarama tamamlandığında açılır.</p></div><button class="button primary" data-action="open-expedition">İlk fosili ara ↗</button></div>`;
    return `<div class="page-shell paleo-page">${pageHeading("PALEO NEXUS · PALEOPEDIA", "Keşfedilen fosil dosyaları", "Bulunmamış türlerin kimliği ve bilgileri gizli kalır. Fosili keşfet, numuneyi tara ve yalnızca kanıtla desteklenen dosyayı aç.", `<span>AÇILAN FOSİL DOSYASI</span><strong>${discovered.length}/${activeCatalogCount}</strong>`)}<div class="paleo-library-status"><div><span class="paleo-status-symbol">PP</span><div><strong>${discovered.length}/${activeCatalogCount} tür dosyası tanımlandı</strong><small>${identified.length} tanımlanmış numune · açılmamış yuvalar ??? olarak gizli</small></div></div><button class="button secondary small" data-action="open-archive">Numune arşivi ↗</button></div>${empty}${discovered.length ? `<div class="paleo-dossier-grid">${cards}</div>` : ""}${placeholderCards ? `<div class="paleo-unknown-grid" aria-label="Henüz keşfedilmemiş tür dosyaları">${placeholderCards}</div>` : ""}<div class="notice"><strong>Bilimsel çerçeve:</strong> Fosiller bazı özellikleri destekler; genomun tamamını, davranışı veya embriyonik gelişimi tek başına vermez. Bilinmeyen alanlar tahminle doldurulmaz.</div></div>`;
}

function renderSpeciesCard(species, locked) {
    const art = `<div class="species-card-art-wrap">${makeImage(species, "species-card-art")}${locked ? `<span class="locked-overlay">MODÜL KİLİTLİ</span>` : ""}<span class="gci-tag">GCI ${Number(species.gci).toFixed(1)}</span></div>`;
    return `<article class="species-card ${locked ? "locked" : ""}" tabindex="0" role="button" data-action="inspect-species" data-id="${esc(species.id)}" aria-label="${esc(species.name)} tür profilini aç">${art}<div class="species-card-copy"><span class="species-era">${species.era === "Cenozoic" ? "SENOZOİK / MEMELİ" : "MEZOZOİK / DİNOZOR"}</span><h3>${esc(species.name)}</h3><p class="latin">${esc(species.scientificName)}</p><p>${esc(locked ? "İleri dönem profili. Dosya kimliği görünür; araştırma aşaması henüz kilitli." : species.summary)}</p><div class="species-card-bottom"><span>${esc(species.period)} · ${esc(species.diet)}</span><span>${locked ? "KİLİTLİ" : "PROFİLİ AÇ ↗"}</span></div></div></article>`;
}

function selectSpeciesGalleryImage(element) {
    const speciesId = element?.dataset.speciesId;
    const imagePath = element?.dataset.imageSrc;
    const species = speciesById(speciesId);
    if (!species || !Array.isArray(species.gallery) || !species.gallery.includes(imagePath)) return toast("Bu görsel türün yerel galerisinde bulunmuyor.", "warning");
    const target = overlayRoot.querySelector("[data-species-gallery-main]");
    if (target) {
        target.src = imagePath;
        target.hidden = false;
        target.alt = `${species.name} · görsel ${Number(element.dataset.imageIndex) + 1}`;
        target.closest(".species-local-art")?.classList.remove("image-unavailable");
        const placeholder = target.parentElement?.querySelector(".art-placeholder");
        if (placeholder) placeholder.hidden = true;
    }
    overlayRoot.querySelectorAll("[data-action='select-species-image']").forEach((button) => {
        const active = button.dataset.imageSrc === imagePath;
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", String(active));
    });
    api.setSpeciesCoverImage(speciesId, imagePath).then((result) => {
        if (result.playerData) state.player = result.playerData;
        if (!result.success) return toast(result.message || "Kapak görseli kaydedilemedi.", "error");
        toast("Türün tercih edilen görseli güncellendi.", "success", 2200);
    }).catch(() => toast("Görsel tercihi kaydedilemedi.", "error"));
}

function openSpeciesDetails(speciesId) {
    const species = speciesById(speciesId);
    if (!species) return toast("Tür profili bulunamadı.", "error");
    const discoveredSpecimen = identifiedSpecimens().find((item) => item.speciesId === species.id) || null;
    if (!discoveredSpecimen || !isSpeciesUnlocked(species)) return toast("Bu türün dosyası henüz açılmadı. Önce fosili keşfet ve taramayı tamamla.", "warning", 5200);
    const locked = false;
    const taxonomy = speciesTaxonomy[species.id] || [species.era, species.period, "Belirtilmemiş", species.name];
    const taxonomyRows = [
        ["SINIF", taxonomy[0]],
        ["TAKSONOMİK GRUP", taxonomy[1]],
        ["AİLE / DAL", taxonomy[2]],
        ["CİNS", taxonomy[3]]
    ].map(([label, value]) => `<div class="atlas-taxonomy-row"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`).join("");
    const facts = [
        ["DÖNEM", species.period],
        ["BESLENME", species.diet],
        ["BÖLGE", species.region],
        ["BOYUT", species.dimensions],
        ["AĞIRLIK", species.weight]
    ].map(([label, value]) => `<div class="atlas-fact-row"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`).join("");
    const eraLabel = species.era === "Cenozoic" ? "SENOZOİK" : "MEZOZOİK";
    const speciesGallery = Array.isArray(species.gallery) ? species.gallery : [];
    const selectedCover = state.player.speciesCoverImages?.[species.id];
    const currentCover = speciesGallery.includes(selectedCover) ? selectedCover : speciesGallery[0];
    const galleryControls = speciesGallery.length > 1 ? `<section class="atlas-gallery-panel"><div class="atlas-gallery-heading"><div><span class="atlas-panel-kicker">TÜR GÖRSEL ARŞİVİ</span><strong>${speciesGallery.length} görsel mevcut</strong></div><small>Kapak olarak görmek istediğine tıkla</small></div><div class="atlas-gallery-strip">${speciesGallery.map((imagePath, index) => `<button type="button" class="atlas-gallery-thumb ${imagePath === currentCover ? "active" : ""}" data-action="select-species-image" data-species-id="${esc(species.id)}" data-image-src="${esc(imagePath)}" data-image-index="${index}" aria-pressed="${imagePath === currentCover}" aria-label="${esc(species.name)} görsel ${index + 1} seç"><img src="${esc(imagePath)}" alt="" loading="lazy"><span>${String(index + 1).padStart(2, "0")}</span></button>`).join("")}</div></section>` : `<section class="atlas-gallery-empty"><span class="atlas-panel-kicker">TÜR GÖRSEL ARŞİVİ</span><p>${speciesGallery.length ? "Bu tür klasöründe 1 görsel var." : "Bu tür klasöründe henüz yerel görsel yok."} Birden fazla görsel eklemek için tür klasörüne PNG, JPG, JPEG veya WebP dosyaları koy; uygulama yeniden açıldığında galeriye otomatik alınır.</p></section>`;
    const relatives = Array.isArray(species.relatives) ? species.relatives : [];
    const referenceSamples = state.player.referenceSamples || [];
    const researchedRelativesForSpecies = state.player.researchedRelatives || [];
    const relativeCards = relatives.length ? relatives.map((relative, index) => {
        const sample = referenceSamples.find((item) => item.speciesId === species.id && item.relativeId === relative.id);
        const researched = researchedRelativesForSpecies.find((item) => item.speciesId === species.id && item.relativeId === relative.id);
        return `<article class="species-relative-card"><div class="species-relative-number">${String(index + 1).padStart(2, "0")}</div><div class="species-relative-copy"><strong>${esc(relative.name)}</strong><em>${esc(relative.scientificName)}</em><span>${esc(relative.relationship || "Karşılaştırmalı yaşayan referans")}</span><p>${esc(relative.note || "Bu aday için araştırma notu eklenmeli.")}</p><small class="${sample ? "complete" : "pending"}">${sample ? `ÖRNEK KAYITLI · ${esc(sample.sampleCode || "PN-REF")}` : researched ? "KANIT İNCELENDİ · ÖRNEK GEREKLİ" : "ARAŞTIRMA GEREKLİ"}</small><button type="button" class="button secondary small" data-action="open-relative-study-for-species" data-species-id="${esc(species.id)}">Bu akrabayı araştır ↗</button></div></article>`;
    }).join("") : `<p class="source-empty-note">Bu tür için yaşayan karşılaştırma adayı girilmemiş. Akrabalık bilgisi tahminle doldurulmayacak; araştırma gerekli.</p>`;
    openOverlay(`<div class="dialog-header atlas-dossier-header"><div><div class="panel-label">TÜR DOSYASI · ${esc(species.assetId || species.id.toUpperCase())}</div><h2>${esc(species.name)}</h2><p><em>${esc(species.scientificName)}</em> <span>·</span> ${esc(species.region)}</p></div><div class="atlas-dossier-header-actions"><span class="pill ${locked ? "warning" : "success"}">${locked ? "İLERİ AŞAMA" : "KATALOG PROFİLİ"}</span><button class="species-audio-trigger" type="button" data-action="play-species-audio" data-species-id="${esc(species.id)}" title="Tür sesini dinle" aria-label="${esc(species.name)} sesini dinle">♫ <span>SESİ DİNLE</span></button></div><button class="dialog-close" data-action="close-overlay" aria-label="Tür profilini kapat">×</button></div><div class="dialog-content atlas-dossier-dialog"><div class="atlas-dossier-main-grid">
        <aside class="atlas-dossier-facts"><div class="atlas-panel-kicker">SINIFLANDIRMA</div><h3>Taksonomi</h3>${taxonomyRows}<div class="atlas-profile-divider"></div><div class="atlas-panel-kicker">ÖLÇÜLER VE TEMEL BİLGİLER</div>${facts}<div class="atlas-gci-line"><span>GCI · OYUN ZORLUK İNDEKSİ</span><strong>${Number(species.gci).toFixed(1)} <small>/ 10</small></strong></div><p class="atlas-caveat">GCI bilimsel bir standart değil, simülasyon içi senaryo göstergesidir.</p></aside>
        <section class="atlas-dossier-center"><div class="atlas-dossier-model-stage"><div class="atlas-orbit atlas-orbit-one"></div><div class="atlas-orbit atlas-orbit-two"></div>${makeImage(species, "atlas-modal-creature-art")}<div class="atlas-stage-crosshair" aria-hidden="true"><span></span><i></i></div><div class="atlas-stage-caption"><div><span>${eraLabel} · ${esc(species.period)}</span><h3>${esc(species.name)}</h3><p><em>${esc(species.scientificName)}</em></p></div><span class="atlas-stage-id">${esc(species.assetId || species.id.toUpperCase())}</span></div></div><section class="atlas-description-block"><div class="atlas-panel-kicker">ARAŞTIRMA ÖZETİ</div><p>${esc(species.summary)}</p><div class="atlas-ecology-block"><strong>Paleoekoloji</strong><p>${esc(species.ecology || "Bu tür için ekolojik ayrıntı kaydı bulunmuyor.")}</p></div></section></section>
        <aside class="atlas-dossier-context"><div class="atlas-panel-kicker">BÖLGE DOSYASI</div><h3>Bilinen yayılım</h3><div class="atlas-map-visual compact-map" role="img" aria-label="Şematik bölge görselleştirmesi; koordinat göstermez"><svg viewBox="0 0 300 155" aria-hidden="true"><defs><pattern id="atlasModalGrid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="currentColor" stroke-opacity=".14"/></pattern></defs><rect width="300" height="155" fill="url(#atlasModalGrid)"/><g fill="#68827b" fill-opacity=".6" stroke="#a8c3b8" stroke-opacity=".65"><path d="M32 38l24-18 25 4 18 18 22 3 10 15-14 16-9 17-18 1-13-15-20-3-11-15-15-8z"/><path d="M102 90l14 12-2 21-10 15-9-18 1-16z"/><path d="M160 35l22-15 21 8 23-4 21 15 17 16-11 13-17 2-14 10-19-6-17 5-15-11-6-14z"/><path d="M183 82l19 7 11 21-10 24-12-9-8-20z"/><path d="M245 101l23-11 18 8 5 16-13 10-21-5z"/></g><circle cx="76" cy="44" r="5" fill="#edb06a"/><circle cx="76" cy="44" r="12" fill="none" stroke="#edb06a" stroke-opacity=".65"/></svg></div><div class="atlas-region-label"><span>BÖLGE</span><strong>${esc(species.region)}</strong></div><div class="atlas-era-block"><div class="atlas-panel-kicker">JEOLOJİK ZAMAN</div><div class="atlas-era-title"><strong>${esc(species.period)}</strong><span>${eraLabel}</span></div><div class="atlas-era-track"><span>Önceki dönem</span><i></i><span class="active">${esc(species.period)}</span><i></i><span>Sonraki dönem</span></div><p>Bu şerit dönemsel bağlam içindir; kesin yaş aralığı kaynakla doğrulanmadan sayısal yaş verilmez.</p></div><div class="atlas-gci-context"><span>SENTEZ ZORLUĞU · OYUN MODELİ</span><strong>${Number(species.gci).toFixed(1)} / 10</strong><p>${esc(species.gciNote || "Bu değer Paleo Nexus senaryosu için tanımlanmıştır.")}</p></div></aside></div>
        ${galleryControls}
        <section class="species-relatives-board"><div class="species-board-heading"><div><span class="atlas-panel-kicker">YAŞAYAN AKRABALAR / KARŞILAŞTIRMALI KANIT</span><h3>Günümüzdeki yaşayan akrabaları</h3><p>Yaşayan referans, doğrudan ata veya genom eşdeğeri olarak kabul edilmez. Her adayın araştırma durumu aşağıda gösterilir.</p></div><span class="species-board-count">${relatives.length} aday</span></div><div class="species-relative-list">${relativeCards}</div></section>
        <div class="atlas-dossier-footer"><button class="button secondary" data-action="close-overlay">Dosyayı kapat</button><span>${locked ? `Deney senaryosu için ${Math.max(0, 3 - (state.player?.completed_syntheses || 0))} başarılı memeli döngüsü daha gerekiyor.` : "Profil görüntülemek, araştırma ve numune koşullarını tamamlamış sayılmaz."}</span>${discoveredSpecimen ? `<button class="button primary" data-action="open-comparative" data-id="${esc(discoveredSpecimen.id)}">Yaşayan akrabayı araştır ↗</button>` : ""}</div>
    </div>`);
    if (audioEngine?.getSettings().creatureAutoplay) audioEngine.playCreature(species.id);
}
function renderLogs() {
    const logs = state.player.researchLog || [];
    const expeditions = state.player.expeditionHistory || [];
    const samples = state.player.specimens || [];
    const dna = state.player.dnaSamples || [];
    const reports = state.player.incubationHistory || [];
    const records = [...logs].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const typeTag = { expedition: "EX", scan: "CT", comparative: "REF", dna: "DNA", sequence: "SEQ", genome: "GEN", incubation: "INC", synthesis: "OUT", budget: "$" };
    return `<div class="page-shell">${pageHeading("AUDIT TRAIL / PERSISTENT DATA", "Her kararın kaydı var.", "Seferler, numune taramaları, karşılaştırmalı araştırmalar, sentetik DNA işlemleri ve biyoreaktör sonuçları yerel kayıt dosyasında tutulur.", `<span>İŞLEM KAYDI</span><strong>${fmt(records.length)} olay</strong>`)}<div class="metric-strip" style="margin-bottom:16px"><div class="metric-tile"><span>SEFER</span><strong>${expeditions.length}</strong></div><div class="metric-tile"><span>NUMUNE</span><strong>${samples.length}</strong></div><div class="metric-tile"><span>DNA</span><strong>${dna.length}</strong></div></div><div class="content-panel"><div class="panel-header"><div><div class="panel-label">YEREL ARAŞTIRMA GÜNLÜĞÜ</div><h2>Deney geçmişi</h2><p>En yeni kayıt en üstte gösterilir.</p></div><span class="pill success">KALICI</span></div><div class="panel-body">${records.length ? `<div class="log-list">${records.map((record) => `<div class="log-item"><div class="log-symbol">${esc(typeTag[record.category] || "PN")}</div><div><h3>${esc(record.title)}</h3><p>${esc(record.description)}</p>${record.relatedId ? `<p class="text-muted">Kayıt: ${esc(record.relatedId)}</p>` : ""}</div><time>${dateText(record.createdAt)}</time></div>`).join("")}</div>` : emptyState("LOG", "Henüz işlem kaydı yok", "İlk seferini tamamladığında araştırma günlüğü otomatik dolmaya başlayacak.", "open-expedition", "İlk seferi başlat")}</div></div><div class="section-row"><div><h2>Arşiv bütünlüğü</h2><p>Kaynak ilişkilerini ve kalıcı kayıt sayısını doğrula.</p></div><span class="pill success">ÇEVRİMDIŞI</span></div><div class="metric-strip"><div class="metric-tile"><span>DNA BAĞLI NUMUNE</span><strong>${samples.filter((sample) => sample.dnaSampleId).length}</strong><small>Kaynak kaydıyla bağlı</small></div><div class="metric-tile"><span>GENOM MONTAJI</span><strong>${state.player.genomeAssemblies.length}</strong><small>Gelişim girdileri</small></div><div class="metric-tile"><span>FINAL RAPORU</span><strong>${reports.length}</strong><small>Başarılı + başarısız</small></div></div>${notice("<strong>Dosya konumu:</strong> Kayıt dosyası Electron'un kullanıcı veri klasöründeki <code>player_data.json</code> dosyasında tutulur. Kaynak klasördeki dosya yalnızca ilk kurulum verisidir.")}</div>`;
}

function updateRnaPreview() {
    const controls = [...viewRoot.querySelectorAll("[data-rna-key]")];
    const sample = selectedDnaSample();
    if (!sample) return;
    const keys = Object.keys(rnaLabels);
    const values = Object.fromEntries(keys.map((key) => [key, sample.rnaSettings?.[key] ? levelToValue(sample.rnaSettings[key]) : 50]));
    controls.forEach((control) => {
        values[control.dataset.rnaKey] = Number(control.value);
        const output = viewRoot.querySelector(`[data-rna-output="${control.dataset.rnaKey}"]`);
        if (output) output.textContent = `${control.value}/100 · ${levelText(valueToLevel(control.value))}`;
    });
    const plot = document.getElementById("rna-signal-plot");
    if (plot) {
        const targets = {
            signalBalance: Number(plot.dataset.rnaTargetSignal ?? 50),
            expression: Number(plot.dataset.rnaTargetExpression ?? 50),
            stability: Number(plot.dataset.rnaTargetStability ?? 50)
        };
        const seed = Number(plot.dataset.rnaSeed) || hashString(`${sample.id}|${sample.speciesId}|${sample.quality}|rna-signal-v13`);
        plot.innerHTML = buildRnaBars(values, targets, seed);
        const matchCount = keys.filter((key) => valueToLevel(values[key]) === valueToLevel(targets[key])).length;
        const allMatch = matchCount === keys.length;
        const activeKey = controls[0]?.dataset.rnaKey || keys[Math.min(2, Number(state.rnaSignalStep) || 0)];
        const currentMatch = valueToLevel(values[activeKey]) === valueToLevel(targets[activeKey]);
        plot.classList.toggle("all-green", allMatch);
        plot.classList.toggle("has-mismatch", !allMatch);
        const status = document.getElementById("rna-signal-status");
        if (status) {
            status.classList.toggle("complete", currentMatch);
            status.classList.toggle("adjusting", !currentMatch);
            status.textContent = currentMatch ? `✓ ${rnaLabels[activeKey].title.toLocaleUpperCase("tr-TR")} HEDEFTE` : `AYAR GEREKLİ · ${matchCount}/3 PARAMETRE HEDEFTE`;
        }
        const stability = document.getElementById("rna-stability-readout");
        if (stability) stability.textContent = String(values.stability ?? 50);
    }
}

function hydrateImages() {
    document.querySelectorAll("#view-root img[data-species-image], #overlay-root img[data-species-image]").forEach((image) => {
        image.addEventListener("load", () => {
            image.hidden = false;
            const placeholder = image.parentElement?.querySelector(".art-placeholder");
            if (placeholder) placeholder.hidden = true;
        }, { once: true });
        image.addEventListener("error", () => {
            image.hidden = true;
            const placeholder = image.parentElement?.querySelector(".art-placeholder");
            if (placeholder) {
                placeholder.hidden = false;
                const label = placeholder.querySelector("[data-fallback-label]");
                if (label) label.textContent = label.dataset.fallbackLabel || "GÖRSEL YEDEĞİ";
            }
        }, { once: true });
        if (image.complete && image.naturalWidth > 0) {
            image.hidden = false;
            const placeholder = image.parentElement?.querySelector(".art-placeholder");
            if (placeholder) placeholder.hidden = true;
        }
    });
    document.querySelectorAll("#view-root img[data-reference-image], #overlay-root img[data-reference-image]").forEach((image) => {
        const setLoaded = () => {
            image.hidden = false;
            image.parentElement?.classList.remove("image-unavailable");
            const placeholder = image.parentElement?.querySelector(".art-placeholder");
            if (placeholder) placeholder.hidden = true;
        };
        const setUnavailable = () => {
            image.hidden = true;
            image.parentElement?.classList.add("image-unavailable");
            const placeholder = image.parentElement?.querySelector(".art-placeholder");
            if (placeholder) {
                placeholder.hidden = false;
                const label = placeholder.querySelector("[data-fallback-label]");
                if (label) label.textContent = label.dataset.fallbackLabel || "GÖRSEL YEDEĞİ";
            }
        };
        image.addEventListener("load", setLoaded, { once: true });
        image.addEventListener("error", setUnavailable, { once: true });
        if (image.complete) image.naturalWidth > 0 ? setLoaded() : setUnavailable();
    });
}

function openOverlay(content) {
    state.overlayEpoch = (state.overlayEpoch || 0) + 1;
    state.overlayCloseToken = (state.overlayCloseToken || 0) + 1;
    const wideResearchDialog = String(content).includes("sequential-evidence-dialog");
    const dialogClass = wideResearchDialog ? "dialog-card dialog-card-wide-research" : "dialog-card";
    overlayRoot.innerHTML = `<div class="dialog-backdrop overlay-enter"><section class="${dialogClass}" role="dialog" aria-modal="true">${content}</section></div>`;
    hydrateImages();
}

function openAudioSettings() {
    const settings = audioEngine?.getSettings() || {};
    const summary = audioEngine?.getLibrarySummary() || { uiEffects: 0, backgroundTracks: 0, creatureTracks: 0 };
    const range = (key, title, hint) => `<label class="audio-setting-range"><span><strong>${title}</strong><small>${hint}</small></span><b data-audio-value="${key}">${Math.round((settings[key] || 0) * 100)}%</b><input type="range" min="0" max="100" value="${Math.round((settings[key] || 0) * 100)}" data-audio-setting="${key}"></label>`;
    const toggle = (key, title, hint) => `<label class="audio-setting-toggle"><span><strong>${title}</strong><small>${hint}</small></span><input type="checkbox" data-audio-setting="${key}" ${settings[key] ? "checked" : ""}><i></i></label>`;
    audioEngine?.stopCreature();
    openOverlay(`<div class="dialog-header"><div><div class="panel-label">PALEO NEXUS · AUDIO CONTROL CENTER</div><h2>Ses ayarları</h2><p>Arka plan müziğini, arayüz efektlerini ve tür seslerini ayrı ayrı yönet.</p></div><button class="dialog-close" data-action="close-overlay" aria-label="Ses ayarlarını kapat">×</button></div><div class="dialog-content audio-settings-dialog">
        <section class="audio-settings-hero"><div class="audio-settings-mark">♫</div><div><strong>Ses motoru etkin</strong><p>Sesler yalnızca kullanıcı etkileşiminden sonra başlatılır. Böylece uygulama açılışında izinsiz otomatik ses çalmaz.</p><small>${summary.uiEffects} arayüz efekti · ${summary.backgroundTracks} arka plan parçası · ${summary.creatureTracks} tür sesi dosyası bulundu</small></div></section>
        <div class="audio-settings-columns"><section class="audio-settings-group"><div class="panel-label">SES DÜZEYLERİ</div>${range("masterVolume", "Ana ses", "Bütün kategorilerin genel seviyesi")}${range("musicVolume", "Arka plan müziği", "Bölümlere göre çalma listeleri")}${range("effectsVolume", "Arayüz efektleri", "Tıklama, bildirim ve görev sesleri")}${range("creatureVolume", "Canlı sesleri", "PaleoPedia ve tür profili sesleri")}</section><section class="audio-settings-group"><div class="panel-label">DAVRANIŞ</div>${toggle("muted", "Bütün sesleri sustur", "Ses çıkışını geçici olarak kapat")}${toggle("musicEnabled", "Arka plan müziği", "Bölüme göre müzik çal ve parçaları sırayla değiştir")}${toggle("effectsEnabled", "Arayüz efektleri", "Buton ve görev geri bildirim sesleri")}${toggle("creatureEnabled", "Tür sesleri", "Tür profillerindeki ses dosyalarını etkinleştir")}${toggle("creatureAutoplay", "Tür seçildiğinde ses çal", "Tür profili açıldığında uygun ses dosyası varsa oynat")}${toggle("shuffle", "Karışık çalma", "Arka plan listesindeki sırayı rastgele belirle")}</section></div>
        <section class="audio-settings-test"><div><div class="panel-label">SES TESTİ</div><strong>Sesleri kontrol et</strong><p>Dosya eklenmediyse arayüz efektleri yerleşik sentetik sesleri kullanır; müzik ve hayvan sesleri için kendi kayıtların gerekir.</p></div><div class="audio-test-actions"><button class="button secondary small" data-action="audio-test-click">Tıklama</button><button class="button secondary small" data-action="audio-test-success">Başarı</button><button class="button primary small" data-action="audio-preview-music">Müziği dene</button><button class="button secondary small" data-action="audio-stop-music">Müziği durdur</button></div></section>
        <div class="audio-folder-guide"><strong>MP3 klasörleri</strong><code>assets/audio/ui/</code><code>assets/audio/background/expedition/</code><code>assets/audio/background/laboratory/</code><code>assets/audio/creatures/&lt;tür-kimliği&gt;/</code><small>MP3, OGG ve WAV desteklenir. Her klasörde birden fazla dosya varsa otomatik çalma listesi oluşturulur.</small></div>
        <div class="dialog-actions"><button class="button primary" data-action="close-overlay">Tamam</button></div>
    </div>`);
}

function openProfileEditor() {
    const player = state.player || {};
    state.profileAvatarDraft = ["cyan", "orange", "violet", "mint"].includes(player.profileAvatar) ? player.profileAvatar : "cyan";
    state.profileImageDraft = player.profileImage ? { path: player.profileImage, url: player.profileImageUrl || null } : null;
    const imageUrl = state.profileImageDraft?.url || "assets/ui/researcher-avatar.svg";
    openOverlay(`<div class="dialog-header"><div><div class="panel-label">RESEARCHER IDENTITY</div><h2>Araştırmacı profilin</h2><p>Profil kimliğin ve seçtiğin fotoğraf bu bilgisayarda saklanır. Araştırma seferleri temiz başlangıçta sıfırlanabilir; profil tercihin korunur.</p></div><button class="dialog-close" data-action="close-overlay" aria-label="Profili kapat">×</button></div><div class="dialog-content"><div class="profile-editor-hero"><div class="profile-editor-avatar" data-avatar="${esc(state.profileAvatarDraft)}"><img data-profile-editor-image src="${esc(imageUrl)}" alt="Araştırmacı profil fotoğrafı"></div><div><strong>${esc(player.director_id || "Araştırmacı")}</strong><p>${esc(player.profileInstitute || "Paleo Nexus Araştırma Enstitüsü")}</p><span>YEREL ARAŞTIRMACI KİMLİĞİ</span><div class="profile-photo-actions"><button type="button" class="button secondary small" data-action="choose-profile-image">Bilgisayardan fotoğraf seç</button><button type="button" class="text-action" data-action="remove-profile-image" ${state.profileImageDraft ? "" : "disabled"}>Varsayılan avatara dön</button></div><small class="profile-photo-hint" id="profile-photo-hint">PNG, JPG veya WebP · en fazla 10 MB</small></div></div><div class="form-field full-field"><label>Avatar çerçevesi rengi</label><div class="avatar-choice-row">${[{id:"cyan",name:"Neon mavi"},{id:"orange",name:"Turuncu"},{id:"violet",name:"Mor"},{id:"mint",name:"Nane"}].map((avatar) => `<button type="button" class="avatar-choice ${state.profileAvatarDraft === avatar.id ? "active" : ""}" data-action="select-profile-avatar" data-avatar="${avatar.id}" aria-pressed="${state.profileAvatarDraft === avatar.id}"><i class="avatar-choice-dot ${avatar.id}"></i>${avatar.name}</button>`).join("")}</div></div><div class="profile-form-grid"><div class="form-field"><label for="profile-name-input">Görünen ad</label><input class="field-input" id="profile-name-input" type="text" maxlength="48" value="${esc(player.director_id || "Emirhan")}" autocomplete="name"></div><div class="form-field"><label for="profile-role-input">Görev unvanı</label><input class="field-input" id="profile-role-input" type="text" maxlength="64" value="${esc(player.profileRole || "Baş araştırmacı")}"></div><div class="form-field full-field"><label for="profile-institute-input">Kurum / araştırma birimi</label><input class="field-input" id="profile-institute-input" type="text" maxlength="80" value="${esc(player.profileInstitute || "Paleo Nexus Araştırma Enstitüsü")}"></div></div><p class="feedback">Özel fotoğraf seçmediysen varsayılan avatar kullanılır. Profil fotoğrafı araştırma oturumu sıfırlansa da korunur.</p><div class="dialog-actions"><button class="button secondary" data-action="close-overlay">Vazgeç</button><button class="button primary" data-action="save-profile">Profili kaydet</button></div></div>`);
    const preview = overlayRoot.querySelector("[data-profile-editor-image]");
    if (preview) preview.onerror = () => { preview.onerror = null; preview.src = "assets/ui/researcher-avatar.svg"; };
}

async function chooseProfileImage() {
    try {
        const result = await api.chooseProfileImage();
        if (result.cancelled) return;
        if (!result.success) return toast(result.message || "Profil fotoğrafı seçilemedi.", "error");
        state.profileImageDraft = { path: result.imagePath, url: result.imageUrl };
        const preview = overlayRoot.querySelector("[data-profile-editor-image]");
        if (preview) {
            preview.src = result.imageUrl;
            preview.onerror = () => { preview.onerror = null; preview.src = "assets/ui/researcher-avatar.svg"; };
        }
        const reset = overlayRoot.querySelector("[data-action='remove-profile-image']");
        if (reset) reset.disabled = false;
        const hint = overlayRoot.querySelector("#profile-photo-hint");
        if (hint) hint.textContent = "Fotoğraf seçildi · değişiklikleri uygulamak için Profili kaydet.";
        toast("Fotoğraf önizlemesi hazır. Kalıcı yapmak için Profili kaydet.", "success", 3000);
    } catch {
        toast("Fotoğraf seçici açılamadı.", "error");
    }
}

function removeProfileImage() {
    state.profileImageDraft = null;
    const preview = overlayRoot.querySelector("[data-profile-editor-image]");
    if (preview) preview.src = "assets/ui/researcher-avatar.svg";
    const reset = overlayRoot.querySelector("[data-action='remove-profile-image']");
    if (reset) reset.disabled = true;
    const hint = overlayRoot.querySelector("#profile-photo-hint");
    if (hint) hint.textContent = "Varsayılan araştırmacı avatarı kullanılacak.";
}

function selectProfileAvatar(element) {
    const allowed = ["cyan", "orange", "violet", "mint"];
    const avatar = allowed.includes(element?.dataset.avatar) ? element.dataset.avatar : "cyan";
    state.profileAvatarDraft = avatar;
    overlayRoot.querySelectorAll(".avatar-choice").forEach((button) => {
        const active = button.dataset.avatar === avatar;
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", String(active));
    });
    const preview = overlayRoot.querySelector(".profile-editor-avatar");
    if (preview) preview.dataset.avatar = avatar;
}

async function saveProfile() {
    const profile = {
        name: document.getElementById("profile-name-input")?.value || "",
        role: document.getElementById("profile-role-input")?.value || "",
        institute: document.getElementById("profile-institute-input")?.value || "",
        avatar: state.profileAvatarDraft || "cyan",
        imagePath: state.profileImageDraft?.path || "",
        clearImage: !state.profileImageDraft
    };
    try {
        const result = await api.updateProfile(profile);
        if (result.playerData) state.player = result.playerData;
        if (!result.success) return toast(result.message || "Profil kaydedilemedi.", "error");
        closeOverlay();
        renderView();
        toast(result.message || "Profil güncellendi.");
    } catch (error) {
        toast("Profil kaydı yazılamadı.", "error");
    }
}

function openResetConfirmation() {
    openOverlay(`<div class="dialog-header"><div><div class="panel-label">YENİ ARAŞTIRMA OTURUMU</div><h2>Temiz bir başlangıç yapalım mı?</h2><p>Bu işlem yerel ilerleme kaydını sıfırlar.</p></div><button class="dialog-close" data-action="close-overlay" aria-label="Pencereyi kapat">×</button></div><div class="dialog-content"><div class="reset-warning"><strong>Silinecek kayıtlar</strong><ul><li>Saha seferleri ve numuneler</li><li>DNA düzenlemeleri ve montajlar</li><li>Karşılaştırma notları ve gelişim raporları</li><li>Deney günlüğü ve ilerleme</li></ul><p>Tür kataloğu ve uygulama dosyaları silinmez. İşlem geri alınamaz.</p></div><div class="dialog-actions"><button class="button secondary" data-action="close-overlay">Vazgeç</button><button class="button danger" data-action="confirm-reset">Kaydı sıfırla</button></div></div>`);
}

async function resetResearchData() {
    state.rnaRequestSerial = (state.rnaRequestSerial || 0) + 1;
    const button = overlayRoot.querySelector('[data-action="confirm-reset"]');
    const restore = loadingButtonText(button, "Kayıt sıfırlanıyor…");
    try {
        const result = await api.resetPlayerData();
        if (!result?.success || !result.playerData) throw new Error("Reset failed");
        state.player = result.playerData;
        state.selectedSpecimenId = null;
        state.selectedDnaId = null;
        state.selectedAssemblyId = null;
        state.selectedBaseIndex = null;
        state.sequenceWindowStart = 0;
        state.relativeStudy = null;
        state.expeditionGuide = null;
        state.fieldObservationPending = false;
        state.visitedPaleoPedia = false;
        state.visitedZooPedia = false;
        state.visitedGenetics = false;
        state.incubationDraft = null;
        state.dnaUndo = null;
        state.geneticsStage = "alignment";
        state.geneticsSampleId = null;
        state.rnaSignalStep = 0;
        state.rnaQuizFeedback = null;
        state.incubationCompleting = false;
        state.incubationRetryAt = 0;
        if (state.incubationTimer) clearInterval(state.incubationTimer);
        state.incubationTimer = null;
        closeOverlay();
        navigate("expedition");
        toast("Temiz başlangıç hazır. Araştırma sıfırdan başladı.");
    } catch (error) {
        restore();
        toast("Kayıt sıfırlanamadı. Yerel kayıt dosyasını kontrol et.", "error");
    }
}

function closeOverlay() {
    state.overlayEpoch = (state.overlayEpoch || 0) + 1;
    audioEngine?.stopCreature();
    const closeToken = state.overlayCloseToken = (state.overlayCloseToken || 0) + 1;
    state.fieldScan = null;
    state.fieldScanActive = false;
    const cancelledTimedAction = Boolean(state.scanTimer || state.expeditionTimer || state.extractionTimer);
    if (state.scanTimer) clearInterval(state.scanTimer);
    state.scanTimer = null;
    if (state.expeditionTimer) clearInterval(state.expeditionTimer);
    state.expeditionTimer = null;
    if (state.extractionTimer) clearInterval(state.extractionTimer);
    state.extractionTimer = null;
    const backdrop = overlayRoot.querySelector(".dialog-backdrop");
    if (backdrop) {
        backdrop.classList.remove("overlay-enter");
        backdrop.classList.add("overlay-closing");
        setTimeout(() => {
            if (closeToken === state.overlayCloseToken) overlayRoot.innerHTML = "";
        }, 155);
    } else {
        overlayRoot.innerHTML = "";
    }
    if (cancelledTimedAction) state.actionPending = false;
}

async function runScan(specimenId) {
    if (state.actionPending) return;
    const specimen = state.player.specimens.find((item) => item.id === specimenId);
    if (!specimen) return toast("Numune arşivde bulunamadı.", "error");
    if (state.player.budget < 18000) return toast("Tomografi için $18.000 gerekli.", "error");
    state.actionPending = true;
    openOverlay(`<div class="dialog-header"><div><div class="panel-label">TOMOGRAFİ / CANLI TARAMA</div><h2>Numune katmanları taranıyor</h2></div><button class="dialog-close" data-action="close-overlay" aria-label="Pencereyi kapat">×</button></div><div class="dialog-content"><div class="scan-dialog-art"><span>⌘</span><i></i></div><div class="scan-progress visible"><div class="scan-progress-label"><span id="scan-phase">Yüzey taraması başlatılıyor</span><strong id="scan-percent">0%</strong></div><div class="scan-progress-track"><span id="scan-progress-fill"></span></div></div><p class="feedback" id="scan-feedback">Taramadan önce tür kimliği gösterilmez. Anatomik ve stratigrafik sinyaller karşılaştırılıyor.</p></div>`);
    let progress = 0;
    const operationOverlayEpoch = state.overlayEpoch;
    const phases = ["Yüzey taraması", "İç katman haritalama", "Anatomik özellik çıkarımı", "Referans arşivi karşılaştırması", "Eşleşme puanlama"];
    state.scanTimer = setInterval(async () => {
        progress = Math.min(100, progress + 2.5);
        const fill = document.getElementById("scan-progress-fill");
        const percent = document.getElementById("scan-percent");
        const phase = document.getElementById("scan-phase");
        if (fill) fill.style.width = `${progress}%`;
        if (percent) percent.textContent = `${Math.floor(progress)}%`;
        if (phase) phase.textContent = phases[Math.min(phases.length - 1, Math.floor(progress / 22))];
        const scanArtwork = overlayRoot.querySelector(".scan-dialog-art");
        if (scanArtwork) scanArtwork.style.setProperty("--scan-sweep-top", `${6 + progress * 0.88}%`);
        if (progress >= 100) {
            clearInterval(state.scanTimer);
            state.scanTimer = null;
            const scanArt = overlayRoot.querySelector(".scan-dialog-art");
            if (scanArt) scanArt.classList.add("scan-complete");
            if (phase) phase.textContent = "Tarama tamamlandı · rapor derleniyor";
            state.scanTimer = setTimeout(async () => {
            try {
                const result = await api.scanSpecimen(specimenId);
                state.actionPending = false;
                if (result.playerData) state.player = result.playerData;
                if (state.overlayEpoch !== operationOverlayEpoch) { renderResources(); return; }
                if (!result.success) {
                    closeOverlay();
                    renderView();
                    toast(result.message || "Tarama tamamlanamadı.", "error");
                    return;
                }
                state.selectedSpecimenId = specimenId;
                const target = result.species;
                openOverlay(`<div class="dialog-header"><div><div class="panel-label">TOMOGRAPHY REPORT · VERIFIED CANDIDATE</div><h2>Tarama raporu hazır</h2></div><button class="dialog-close" data-action="close-overlay" aria-label="Pencereyi kapat">×</button></div><div class="dialog-content"><div class="scan-result-layout">${target ? makeImage(target, "species-art") : `<div class="species-art"><div class="art-placeholder">⌘</div></div>`}<div class="scan-result-profile"><span class="pill success">${pct(result.specimen.scanConfidence)} EŞLEŞME GÜVENİ</span><h2>${esc(target?.name || result.specimen.speciesName)}</h2><p class="scan-result-scientific"><em>${esc(target?.scientificName || "")}</em></p><p class="scan-result-summary">${esc(target?.summary || "Tarama verileri kaydedildi.")}</p><div class="species-detail-grid"><div class="species-detail"><span>NUMUNE KALİTESİ</span><strong>${result.specimen.quality}/100</strong></div><div class="species-detail"><span>GCI · OYUN DEĞERİ</span><strong>${target?.gci?.toFixed(1) ?? "—"}</strong></div><div class="species-detail"><span>SONRAKİ AŞAMA</span><strong>AKRABA ARAŞTIRMASI</strong></div></div></div></div><div class="dialog-actions"><button class="button secondary" data-action="close-overlay">Sonra incele</button><button class="button primary" data-action="scan-result-research" data-id="${esc(specimenId)}">Yaşayan akrabaları araştır ↗</button></div></div>`);
                renderResources();
            } catch (error) {
                state.actionPending = false;
                if (state.overlayEpoch === operationOverlayEpoch) {
                    closeOverlay();
                    toast("Tarama isteği başarısız oldu. Kayıt dosyasını kontrol et.", "error");
                }
            }
            }, 420);
        }
    }, 90);
}

function runExpedition(siteId) {
    const site = state.sites.find((item) => item.id === siteId);
    if (!site) return toast("Saha kaydı bulunamadı.", "error");
    if (state.player.budget < site.cost) return toast(`Bu sefer için $${fmt(site.cost)} gerekli.`, "error");
    state.expeditionGuide = { siteId, startedAt: new Date().toISOString(), scenarioSeed: hashString(`${siteId}|${Date.now()}|${Math.random()}`), markerPositions: null, terrainVariants: null, completed: [], observations: {}, activeStep: "strata", coverage: { strata: [], surface: [], preservation: [] }, discoveries: { strata: [], surface: [], preservation: [] }, fieldEvents: [], eventHours: 0, eventCost: 0, pendingEvent: null };
    startFieldEvent(state.expeditionGuide, "weather");
    renderExpeditionGuide();
}

const EXCAVATION_COLUMNS = 6;
const EXCAVATION_ROWS = 4;
const EXCAVATION_MAX_STROKES = 20;
const EXCAVATION_GOAL_TILES = 10;
const EXCAVATION_GOAL_FRAGMENTS = 6;
const EXCAVATION_GOAL_SECTORS = 8;

function ensureExcavationState(guide) {
    if (guide.excavation?.version === 2 && Array.isArray(guide.excavation.grid)) {
        const existing = guide.excavation;
        existing.strokesUsed = Math.max(0, Math.min(EXCAVATION_MAX_STROKES, Number.isFinite(Number(existing.strokesUsed)) ? Math.floor(Number(existing.strokesUsed)) : 0));
        existing.movesRemaining = Math.max(0, EXCAVATION_MAX_STROKES - existing.strokesUsed);
        existing.toolsUsed ||= { brush: 0, trowel: 0, pick: 0 };
        existing.damageIndex = 0;
        return existing;
    }
    const seed = guide.excavationSeed || hashString(`${guide.scenarioSeed || 1}|${guide.siteId}|surface-excavation`);
    guide.excavationSeed = seed;
    const random = seededRandom(seed);
    const mirror = random() > 0.5;
    const offsetY = random() > 0.5 ? 1 : 0;
    const template = [
        [0, 1, "skull"], [1, 1, "jaw"], [2, 1, "vertebra"], [3, 1, "vertebra"], [4, 1, "vertebra"], [5, 1, "tail"],
        [2, 0, "rib"], [3, 0, "rib"], [2, 2, "rib"], [3, 2, "rib"]
    ];
    const fossilMap = new Map();
    for (const [sourceX, sourceY, kind] of template) {
        const x = mirror ? EXCAVATION_COLUMNS - 1 - sourceX : sourceX;
        const y = sourceY + offsetY;
        fossilMap.set(y * EXCAVATION_COLUMNS + x, kind);
    }
    const grid = Array.from({ length: EXCAVATION_COLUMNS * EXCAVATION_ROWS }, (_, index) => {
        const x = index % EXCAVATION_COLUMNS;
        const y = Math.floor(index / EXCAVATION_COLUMNS);
        const fossilKind = fossilMap.get(index) || null;
        const depth = random() < (fossilKind ? 0.55 : 0.8) ? 1 : 2;
        return { index, x, y, depth, initialDepth: depth, fossil: Boolean(fossilKind), kind: fossilKind, touched: false, damaged: false };
    });
    guide.coverage ||= { strata: [], surface: [], preservation: [] };
    guide.coverage.surface = [];
    guide.discoveries ||= { strata: [], surface: [], preservation: [] };
    guide.discoveries.surface = [];
    guide.excavation = {
        version: 2,
        layoutSeed: seed,
        grid,
        selectedTool: "brush",
        strokesUsed: 0,
        movesRemaining: EXCAVATION_MAX_STROKES,
        damageIndex: 0,
        toolsUsed: { brush: 0, trowel: 0, pick: 0 },
        lastMessage: "Bir kareyi seç ve fırçayla temizle. Temizlenen karedeki sayı, komşu karelerdeki kemik buluntusu sayısını gösterir."
    };
    return guide.excavation;
}

function excavationSectorForTile(tile) {
    return Math.max(0, Math.min(EXCAVATION_COLUMNS * EXCAVATION_ROWS - 1, Number(tile.index) || 0));
}

function excavationNeighbourFossils(grid, tile) {
    let count = 0;
    for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
            if (!dx && !dy) continue;
            const x = tile.x + dx;
            const y = tile.y + dy;
            if (x < 0 || y < 0 || x >= EXCAVATION_COLUMNS || y >= EXCAVATION_ROWS) continue;
            if (grid[y * EXCAVATION_COLUMNS + x]?.fossil) count += 1;
        }
    }
    return count;
}

function excavationStats(guide) {
    const dig = ensureExcavationState(guide);
    const soilCleared = dig.grid.filter((tile) => tile.depth === 0).length;
    const exposedFragments = dig.grid.filter((tile) => tile.fossil && tile.depth === 0).length;
    const sectorsVisited = (guide.coverage?.surface || []).length;
    return { soilCleared, exposedFragments, sectorsVisited, ready: soilCleared >= EXCAVATION_GOAL_TILES && exposedFragments >= EXCAVATION_GOAL_FRAGMENTS && sectorsVisited >= EXCAVATION_GOAL_SECTORS };
}

function excavationProgressPercent(stats) {
    const fragmentProgress = Math.min(1, stats.exposedFragments / EXCAVATION_GOAL_FRAGMENTS);
    const soilProgress = Math.min(1, stats.soilCleared / EXCAVATION_GOAL_TILES);
    const sectorProgress = Math.min(1, stats.sectorsVisited / EXCAVATION_GOAL_SECTORS);
    return Math.min(100, Math.round((fragmentProgress * 0.65 + soilProgress * 0.2 + sectorProgress * 0.15) * 100));
}

function renderExcavationWorkspace(guide, active, stepDone) {
    const dig = ensureExcavationState(guide);
    const stats = excavationStats(guide);
    const progressPercent = excavationProgressPercent(stats);
    const outOfMoves = dig.movesRemaining <= 0 && !stats.ready;
    const tilesHtml = dig.grid.map((tile) => {
        if (tile.depth === 0 && tile.fossil) return `<div class="excavation-tile revealed-bone bone-${tile.kind}" role="img" aria-label="Ortaya çıkarılmış ${tile.kind === "skull" ? "kafatası" : tile.kind === "rib" ? "kaburga" : "kemik parçası"}"><span class="excavation-fragment" aria-hidden="true"></span></div>`;
        if (tile.depth === 0) {
            const near = excavationNeighbourFossils(dig.grid, tile);
            return `<div class="excavation-tile cleared-soil hint-${Math.min(near, 4)}" aria-label="Temizlenmiş kare, çevresinde ${near} kemik parçası"><span class="excavation-hint" aria-hidden="true">${near || "·"}</span></div>`;
        }
        const disabled = stepDone || stats.ready || outOfMoves;
        return `<button type="button" class="excavation-tile soil-layer depth-${tile.depth} ${tile.touched ? "soil-touched" : ""}" data-action="excavation-hit-cell" data-cell-index="${tile.index}" ${disabled ? "disabled" : ""} aria-label="Tortu karesi, kalan katman ${tile.depth}"><span class="soil-grain grain-a" aria-hidden="true"></span><span class="soil-grain grain-b" aria-hidden="true"></span><span class="soil-strata-line" aria-hidden="true"></span>${tile.depth > 1 ? `<span class="excavation-layers" aria-hidden="true">${"▪".repeat(tile.depth)}</span>` : ""}</button>`;
    }).join("");
    const status = stats.ready ? "FOSİL YÜZEYE ÇIKARILDI" : outOfMoves ? "KAZI ADIMLARI BİTTİ" : "KAZI DEVAM EDİYOR";
    const statusClass = stats.ready ? "ready" : outOfMoves ? "exhausted" : "live";
    const message = stats.ready
        ? "Hedef buluntu sayısına ulaşıldı. Kazı raporunu kaydedebilirsin."
        : outOfMoves ? "Kazı adımların bitti ve hedefler eksik. “Yeni katman” ile yeni bir kazı karesi aç." : dig.lastMessage;
    return `<section class="field-instrument-workspace excavation-workspace">
        <div class="field-instrument-header"><div><span class="panel-label">KAZI KARE SİSTEMİ · TABAKALI KAZI</span><h3>${esc(active.title)}</h3><p>Kazı alanı karelere (grid) bölünmüştür. Her kare tabaka tabaka temizlenir ve kaydedilir. Temizlenen karedeki sayı, komşu karelerdeki kemik buluntusu sayısını gösteren saha kayıt notudur.</p></div><span class="field-instrument-status ${statusClass}">${status}</span></div>
        <div class="excavation-objectives"><div><span>TEMİZLENEN KARE</span><strong>${stats.soilCleared}<small>/${EXCAVATION_GOAL_TILES}</small></strong></div><div><span>BELGELENEN PARÇA</span><strong>${Math.min(EXCAVATION_GOAL_FRAGMENTS, stats.exposedFragments)}<small>/${EXCAVATION_GOAL_FRAGMENTS}</small></strong>${stats.exposedFragments > EXCAVATION_GOAL_FRAGMENTS ? `<em class="excavation-extra-findings">+${stats.exposedFragments - EXCAVATION_GOAL_FRAGMENTS} ek parça</em>` : ""}</div><div><span>KALAN KAZI ADIMI</span><strong>${dig.movesRemaining}<small>/${EXCAVATION_MAX_STROKES}</small></strong></div></div>
        <div class="excavation-bench"><div class="excavation-bench-top"><span>KAZI ALANI · ${esc(String(guide.siteId).toUpperCase())}</span><span>${stats.ready ? "KAYDA HAZIR" : `${dig.strokesUsed}/${EXCAVATION_MAX_STROKES} ADIM`}</span></div><div class="excavation-strata-backdrop"><div class="excavation-grid" role="group" aria-label="Kazı alanı. Tortu karelerine dokunarak temizle." style="grid-template-columns:repeat(${EXCAVATION_COLUMNS}, minmax(0, 1fr))">${tilesHtml}</div></div><div class="excavation-legend"><span><i class="lg soil"></i>Tortu</span><span><i class="lg bone"></i>Kemik</span><span><i class="lg hint">2</i>Komşu karedeki buluntu sayısı</span></div></div>
        <div class="excavation-progress"><div class="excavation-progress-copy"><strong>Kazı ilerlemesi</strong><span>${progressPercent}%</span></div><div class="field-scan-progress"><span style="width:${progressPercent}%"></span></div><p class="excavation-feedback">${esc(message)}</p></div>
        <div class="field-instrument-footer"><p>${stats.ready ? `Kazı tamamlandı. ${stats.exposedFragments} kemik parçası belgelendi.` : `Hedef: ${EXCAVATION_GOAL_TILES} kareyi temizle ve en az ${EXCAVATION_GOAL_FRAGMENTS} kemik parçasını belgele.`}</p><div class="excavation-actions">${!stats.ready && !stepDone ? `<button type="button" class="button secondary" data-action="restart-excavation">${outOfMoves ? "Yeni katman aç ↻" : "Kazıyı baştan başlat ↻"}</button>` : ""}<button type="button" class="button primary" data-action="save-field-observation" data-step-id="surface" ${!stats.ready || stepDone || state.fieldObservationPending ? "disabled" : ""}>${state.fieldObservationPending ? "Kaydediliyor…" : stepDone ? "Kazı kaydedildi" : "Kazı raporunu kaydet"}</button></div></div>
    </section>`;
}

function renderPreservationProtocol(guide, discoveries) {
    const answers = guide.preservationAnswers || {};
    const decisionsComplete = preservationAnswersComplete(answers);
    const order = Array.isArray(guide.preservationOrder) ? guide.preservationOrder : [];
    const entries = Object.entries(PRESERVATION_DECISIONS);
    const pageIndex = Math.max(0, Math.min(entries.length - 1, Number.isInteger(guide.preservationPage) ? guide.preservationPage : 0));
    guide.preservationPage = pageIndex;
    const [id, task] = entries[pageIndex];
    const found = discoveries.includes(id);
    const selected = answers[id] || "";
    const complete = selected === PRESERVATION_UI_CORRECT[id];
    const options = task.options.map((option) => `<button type="button" class="preservation-option ${selected === option.id ? "selected" : ""}" data-action="choose-preservation-answer" data-marker-id="${id}" data-answer-id="${option.id}" ${!found || complete ? "disabled" : ""}>${esc(option.label)}</button>`).join("");
    const currentTask = `<article class="preservation-task-page preservation-task ${!found ? "locked" : complete ? "complete" : "active"}">
        <div class="preservation-task-head"><span>${!found ? "KANIT HENÜZ BULUNMADI" : complete ? "✓ DOĞRU KARAR KAYDEDİLDİ" : "KANIT İNCELENDİ"}</span><strong>${esc(task.title)}</strong><em>${String(pageIndex + 1).padStart(2, "0")} / ${String(entries.length).padStart(2, "0")}</em></div>
        ${found ? `<p>${esc(task.question)}</p><div class="preservation-options">${options}</div>${complete ? `<p class="preservation-answer-feedback">✓ Bu kanıt için doğru koruma kararı kaydedildi. Sonraki kanıta geçebilirsin.</p>` : `<p class="preservation-answer-hint">Bir karar seç. Yanlış yanıt numuneyi kaydetmez; kanıt açıklamasını tekrar inceleyebilirsin.</p>`}` : `<div class="preservation-locked-note"><strong>Önce bu bulguyu sahada keşfetmelisin.</strong><p>Tarama haritasında “${esc(task.title)}” sinyalini bulup işaretle. Kanıt açılmadan karar verilemez.</p></div>`}
    </article>`;
    const pageDots = entries.map(([entryId, entryTask], index) => {
        const isFound = discoveries.includes(entryId);
        const isDone = answers[entryId] === PRESERVATION_UI_CORRECT[entryId];
        const isCurrent = index === pageIndex;
        return `<button type="button" class="preservation-page-dot ${isCurrent ? "active" : ""} ${isDone ? "done" : ""} ${!isFound ? "unfound" : ""}" data-action="preservation-page" data-page-index="${index}" aria-current="${isCurrent ? "step" : "false"}" aria-label="Kanıt ${index + 1}: ${esc(entryTask.title)}">${isDone ? "✓" : String(index + 1).padStart(2, "0")}<small>${esc(entryTask.title)}</small></button>`;
    }).join("");
    const pager = `<nav class="preservation-pager" aria-label="Koruma kanıtları arasında gezin">
        <button type="button" class="button secondary preservation-page-arrow" data-action="preservation-page" data-page-index="${Math.max(0, pageIndex - 1)}" ${pageIndex === 0 ? "disabled" : ""}>← Önceki</button>
        <div class="preservation-page-dots">${pageDots}</div>
        <button type="button" class="button primary preservation-page-arrow" data-action="preservation-page" data-page-index="${Math.min(entries.length - 1, pageIndex + 1)}" ${pageIndex === entries.length - 1 ? "disabled" : ""}>Sonraki kanıt →</button>
    </nav>`;
    const orderMarkup = decisionsComplete ? `<section class="preservation-order-panel">
        <div class="preservation-order-head"><div><span class="panel-label">SON AŞAMA · İŞLEM SIRASI</span><h4>Koruma adımlarını doğru sıraya koy</h4><p>Bir adımı seç. Yanlış sıra seçilirse sıra baştan başlar.</p></div><span class="pill ${preservationOrderComplete(order) ? "success" : "warning"}">${order.length}/3 adım</span></div>
        <div class="preservation-order-progress">${PRESERVATION_UI_ORDER.map((stepId, index) => `<span class="${order[index] === stepId ? "done" : ""}">${index + 1}. ${esc(PRESERVATION_ORDER_LABELS[stepId])}</span>`).join("")}</div>
        <div class="preservation-order-options">${PRESERVATION_UI_ORDER.map((stepId) => `<button type="button" class="preservation-order-option" data-action="choose-preservation-order-step" data-order-id="${stepId}" ${order.includes(stepId) || order.length >= 3 ? "disabled" : ""}>${esc(PRESERVATION_ORDER_LABELS[stepId])}</button>`).join("")}</div>
        ${preservationOrderComplete(order) ? `<p class="preservation-complete-note">✓ Kanıt kararları ve işlem sırası tamamlandı. Gözlem kaydedilebilir.</p>` : ""}
    </section>` : `<div class="preservation-order-locked"><strong>İşlem sırası kilitli</strong><span>Önce üç kanıtın kararını doğru değerlendir.</span></div>`;
    return `<section class="preservation-protocol-panel">
        <div class="preservation-panel-heading"><div><span class="panel-label">NUMUNE KORUMA PROTOKOLÜ</span><h4>Kanıtı değerlendir, doğru kararı ver</h4><p>Üç kanıtı tek tek incele. Her sayfada bir bulgu ve onunla ilgili karar yer alır. Bu eğitim etkinliği gerçek numunede uygulanacak bir laboratuvar talimatı değildir.</p></div><span class="pill ${decisionsComplete && preservationOrderComplete(order) ? "success" : "warning"}">${Object.values(answers).filter(Boolean).length}/3 karar</span></div>
        <div class="preservation-task-grid">${currentTask}</div>
        ${pager}
        ${orderMarkup}
    </section>`;
}
function renderFieldScannerWorkspace(guide, active, coverage, discoveries, terrainStyle, readyToSave, stepDone, percent) {
    const markerRevealed = (marker) => {
        const position = guide.markerPositions?.[marker.id];
        if (!position || discoveries.includes(marker.id)) return true;
        const markerColumn = Math.max(0, Math.min(5, Math.floor(position.left / 100 * 6)));
        const markerRow = Math.max(0, Math.min(3, Math.floor(position.top / 100 * 4)));
        return coverage.some((cellIndex) => Math.abs((cellIndex % 6) - markerColumn) + Math.abs(Math.floor(cellIndex / 6) - markerRow) <= 1);
    };
    const isPreservation = active.id === "preservation";
    const answersComplete = isPreservation && preservationAnswersComplete(guide.preservationAnswers);
    const orderComplete = isPreservation && preservationOrderComplete(guide.preservationOrder);
    const decisionCount = isPreservation ? Object.values(guide.preservationAnswers || {}).filter(Boolean).length : 0;
    const orderCount = isPreservation ? (guide.preservationOrder || []).length : 0;
    const status = stepDone ? "GÖREV TAMAMLANDI" : readyToSave ? "KAYDA HAZIR" : isPreservation && coverage.length >= 8 && discoveries.length >= active.required ? answersComplete ? "İŞLEM SIRASI" : "KARAR GEREKLİ" : coverage.length >= 8 ? "KANIT DEĞERLENDİR" : "TARAMA GEREKLİ";
    const protocolMarkup = isPreservation ? renderPreservationProtocol(guide, discoveries) : "";
    const missingFindings = Math.max(0, active.required - discoveries.length);
    let statusText = stepDone ? "Bu aşama daha önce kaydedildi." : coverage.length < 8 ? `Önce en az 8 farklı alan hücresini tara (${coverage.length}/8 gerekli hücre).` : missingFindings ? `Tarama kapsamı yeterli; ${missingFindings} kanıt kartını haritada bul.` : "Kanıtlar bulundu.";
    if (isPreservation && !stepDone && coverage.length >= 8 && discoveries.length === 3 && !answersComplete) statusText = `3/3 kanıt bulundu. Şimdi üç ayrı koruma kararını tamamla (${decisionCount}/3).`;
    else if (isPreservation && !stepDone && answersComplete && !orderComplete) statusText = `3/3 koruma kararı doğru. Şimdi işlem sırasını tamamla (${orderCount}/3 adım).`;
    else if (isPreservation && !stepDone && answersComplete && orderComplete) statusText = "3/3 kanıt, 3/3 karar ve 3/3 işlem sırası tamamlandı. Gözlem kaydı hazır.";
    const progressMetrics = `<div class="field-progress-metrics">
            <div><small>ALAN TARAMASI</small><strong data-field-coverage-count>${coverage.length}/24</strong></div>
            <div><small>BULGU</small><strong>${discoveries.length}/${active.required}</strong></div>
            ${isPreservation ? `<div><small>KORUMA KARARI</small><strong>${decisionCount}/3</strong></div><div><small>İŞLEM SIRASI</small><strong>${orderCount}/3</strong></div>` : ""}
        </div>`;
    return `<section class="field-instrument-workspace"><div class="field-instrument-header"><div><span class="panel-label">PN / HANDHELD SCANNER</span><h3>${esc(active.title)}</h3><p>${esc(active.body)}</p></div><span class="field-instrument-status ${readyToSave ? "ready" : "live"}">${status}</span></div>
        <div class="field-mini-objective"><div class="field-mini-objective-copy"><strong>GÖREV HEDEFİ</strong><span>${esc(active.objective)}</span></div>${progressMetrics}</div>
        <div class="field-scan-pad ${isPreservation ? "preservation" : "strata"}" style="${terrainStyle}" data-field-pad data-step-id="${active.id}" role="application" aria-label="Saha tarama alanı. Tarayıcıyı ızgarada sürükle; yakındaki anomali sinyalleri görünür hâle gelir. İlgili bulguları işaretleyip en az sekiz farklı alan hücresini tara.">
            <div class="field-scan-grid">${Array.from({ length: 24 }, (_, index) => `<span class="field-scan-cell ${coverage.includes(index) ? "covered" : ""}" data-field-cell="${index}"></span>`).join("")}</div><div class="field-scan-landmark l1"></div><div class="field-scan-landmark l2"></div><div class="field-scan-landmark l3"></div>
            ${active.markers.map((marker) => { const revealed = markerRevealed(marker); const discovered = discoveries.includes(marker.id); return `<button type="button" class="field-discovery-marker ${discovered ? "discovered" : ""} ${revealed ? "" : "signal-hidden"}" style="left:${marker.left};top:${marker.top}" data-marker-left="${marker.leftValue}" data-marker-top="${marker.topValue}" data-marker-label="${esc(marker.label)}" data-action="investigate-field-marker" data-step-id="${active.id}" data-marker-id="${marker.id}" ${discovered || !revealed ? "disabled" : ""} aria-label="${revealed ? esc(marker.label) : "Tarama ile bulunacak gizli sinyal"}"><span>${discovered ? "✓" : "⌕"}</span><small>${esc(discovered ? `${marker.label} bulundu` : revealed ? marker.label : "SİNYAL ARANIYOR")}</small></button>`; }).join("")}
            <div class="field-scan-sweep"></div><div class="field-scanner-reticle" data-field-reticle><span></span></div><div class="field-scan-hud"><span>SAHA KARESİ <strong>PN-${active.number}</strong></span><span>İNCELEMENİZ <strong data-field-count>${coverage.length}/24</strong></span><span>SİNYAL <strong data-field-signal>${Math.min(99, 14 + coverage.length * 3)}%</strong></span></div><div class="field-scan-hint">Sol tuşu basılı tut · sinyal yakındaki hücrelerde belirir</div>
        </div>
        ${protocolMarkup}
        <div class="field-scan-progress-row"><div><strong>Tarama alanı kapsaması</strong><small>Bu gösterge yalnızca gezilen hücreleri ölçer; kanıt kararlarının yerine geçmez.</small></div><strong data-field-percent>${percent}%</strong></div><div class="field-scan-progress"><span data-field-progress-fill style="width:${percent}%"></span></div>
        <div class="field-instrument-footer"><p data-field-feedback>${stepDone ? esc(guide.observations[active.id] || active.result) + " Bu saha görevi zaten kaydedildi." : statusText}</p><button class="button primary" data-action="save-field-observation" data-step-id="${active.id}" ${!readyToSave || stepDone || state.fieldObservationPending ? "disabled" : ""}>${state.fieldObservationPending ? "Kaydediliyor…" : stepDone ? "Görev kaydedildi" : "Gözlemi kaydet"}</button></div></section>`;
}

function renderExpeditionGuide({ preserveScroll = false } = {}) {
    const oldCard = overlayRoot.querySelector(".dialog-card");
    const oldCardScroll = oldCard?.scrollTop || 0;
    const oldContentScroll = oldCard?.querySelector(".dialog-content")?.scrollTop || 0;
    const guide = state.expeditionGuide;
    if (!guide) return;
    const site = state.sites.find((item) => item.id === guide.siteId);
    if (!site) return closeOverlay();
    guide.coverage ||= { strata: [], surface: [], preservation: [] };
    guide.discoveries ||= { strata: [], surface: [], preservation: [] };
    guide.preservationAnswers ||= {};
    guide.preservationOrder ||= [];
    if (!Number.isInteger(guide.preservationPage)) guide.preservationPage = 0;
    const steps = [
        { id: "strata", number: "01", title: "Jeolojik katmanı keşfet", body: "Tarayıcıyı farklı alan hücrelerinde gezdir; iki jeolojik anomaliyi bul ve en az sekiz hücreyi incele.", objective: "2 jeolojik anomali + 8 alan hücresi", markers: [{ id: "strata-a", label: "Yoğunluk bandı" }, { id: "strata-b", label: "Mineral cebi" }], required: 2, result: `Katman kaydı: ${site.substrate}. Bölge: ${site.region}. Yaş tahmini bağımsız kanıt bekliyor.` },
        { id: "surface", number: "02", title: "Fosili kazı ve yüzeyi açığa çıkar", body: "Kazı karesini tabaka tabaka temizle. Komşu karelerdeki buluntu sayısını izleyerek kemik parçalarını belgele.", objective: "16 tortu karesi + 8 kemik parçası + 8 sektör", markers: [{ id: "surface-a", label: "Kemik kenarı" }, { id: "surface-b", label: "Kırık çizgisi" }, { id: "surface-c", label: "Eklem izi" }], required: 3, result: "Fosil yüzeyi elle kazıldı; ortaya çıkarılan parçalar ve alet kaynaklı olası hasar numune raporuna kaydedildi. Tür kimliği hâlâ bilinmiyor." },
        { id: "preservation", number: "03", title: "Numuneyi koruma protokolünü uygula", body: "Taradığın kanıtları değerlendir; numuneyi belgelemek, ani koşul değişimini önlemek ve destekli taşımak için doğru kararları ver.", objective: "3 kanıt kararı + 3 adımlı doğru sıra + 8 alan hücresi", markers: [{ id: "preservation-a", label: "Mikro çatlak" }, { id: "preservation-b", label: "Nemli tortu" }, { id: "preservation-c", label: "Gevşek tabaka" }], required: 3, result: `Numune koruma etkinliği tamamlandı: mikro çatlak, nemli tortu ve gevşek tabaka kanıtları değerlendirildi. Koruma kararları araştırma günlüğüne kaydedildi. Bu eğitim etkinliği gerçek konservasyon prosedürü değildir.` }
    ];
    if (!guide.markerPositions || !guide.terrainVariants) {
        const random = seededRandom(guide.scenarioSeed || hashString(`${guide.siteId}|field-default`));
        guide.markerPositions = {};
        guide.terrainVariants = {};
        for (const step of steps) {
            for (const marker of step.markers) {
                const x = Math.round(12 + random() * 76);
                const y = Math.round(15 + random() * 70);
                guide.markerPositions[marker.id] = { left: x, top: y };
            }
            const makeShape = (width, height) => ({ left: Math.round(10 + random() * 66), top: Math.round(16 + random() * 62), width: Math.round(width[0] + random() * (width[1] - width[0])), height: Math.round(height[0] + random() * (height[1] - height[0])), rotation: Math.round(-40 + random() * 80) });
            guide.terrainVariants[step.id] = [makeShape([90, 204], [22, 53]), makeShape([65, 139], [16, 35]), makeShape([48, 91], [11, 24])];
        }
    }
    for (const step of steps) {
        step.markers = step.markers.map((marker) => {
            const position = guide.markerPositions[marker.id] || { left: 50, top: 50 };
            return { ...marker, left: `${position.left}%`, top: `${position.top}%`, leftValue: position.left, topValue: position.top };
        });
    }
    const doneCount = guide.completed.length;
    const active = steps.find((item) => !guide.completed.includes(item.id)) || steps[steps.length - 1];
    guide.activeStep = active.id;
    const stepDone = guide.completed.includes(active.id);
    if (active.id === "surface") ensureExcavationState(guide);
    const coverage = guide.coverage?.[active.id] || [];
    const discoveries = guide.discoveries?.[active.id] || [];
    const digStats = active.id === "surface" ? excavationStats(guide) : null;
    const percent = active.id === "surface" ? Math.round(digStats.soilCleared / (EXCAVATION_COLUMNS * EXCAVATION_ROWS) * 100) : Math.round(coverage.length / 24 * 100);
    const objectiveComplete = discoveries.length >= active.required;
    const protocolComplete = active.id === "preservation" ? preservationAnswersComplete(guide.preservationAnswers) && preservationOrderComplete(guide.preservationOrder) : true;
    const readyToSave = !stepDone && (active.id === "surface" ? digStats.ready : coverage.length >= 8 && objectiveComplete && protocolComplete);
    const cards = steps.map((step) => {
        const done = guide.completed.includes(step.id);
        const selected = step.id === active.id;
        const locked = !done && !selected;
        let progressText = done ? "KAYITLI" : selected ? `${(guide.discoveries?.[step.id] || []).length}/${step.required} BULGU` : "ÖNCEKİ GÖREVİ BEKLE";
        if (step.id === "surface") progressText = done ? "KAZI KAYITLI" : selected ? `${digStats?.exposedFragments || 0}/${EXCAVATION_GOAL_FRAGMENTS} PARÇA` : "ÖNCEKİ GÖREVİ BEKLE";
        if (step.id === "preservation") {
            const found = (guide.discoveries?.preservation || []).length;
            const decisions = Object.values(guide.preservationAnswers || {}).filter(Boolean).length;
            const sequence = (guide.preservationOrder || []).length;
            progressText = done ? "KORUMA KAYITLI" : selected ? `${found}/3 BULGU · ${decisions}/3 KARAR · ${sequence}/3 SIRA` : "ÖNCEKİ GÖREVİ BEKLE";
        }
        return `<button type="button" class="field-guide-step ${done ? "completed" : ""} ${selected ? "active" : ""} ${locked ? "locked" : ""}" data-action="select-field-step" data-step-id="${step.id}" ${(done || locked) ? "disabled" : ""}><span class="field-guide-step-number">${done ? "✓" : step.number}</span><span class="field-guide-step-copy"><strong>${step.title}</strong><small>${done ? esc(guide.observations[step.id] || step.result) : step.body}</small></span><span class="field-guide-step-state">${progressText}</span></button>`;
    }).join("");
    const activeWorkspace = active.id === "surface"
        ? renderExcavationWorkspace(guide, active, stepDone)
        : renderFieldScannerWorkspace(guide, active, coverage, discoveries, "", readyToSave, stepDone, percent);
    const intro = active.id === "surface"
        ? "Bu aşamada tarayıcıyı bırakıp kazı karesinde fırçayla çalış. Temizlediğin karedeki sayı komşu karelerdeki buluntu sayısını verir; 20 adımda en az 6 parça belgele."
        : "Her aşamanın aracı farklıdır. Tarayıcıyı yüzey üzerinde sürükle, farklı sektörleri ziyaret et ve gizli bulguları sinyallerle keşfet.";
    openOverlay(`<div class="dialog-header"><div><div class="panel-label">FIELD MANUAL · ${esc(site.id.toUpperCase())}</div><h2>Keşif ve saha çalışması</h2><p>${esc(site.name)} · ${esc(site.region)}</p></div><button class="dialog-close" data-action="close-overlay" aria-label="Rehberi kapat">×</button></div><div class="dialog-content field-lab-dialog">${renderFieldEventCard(guide)}${renderFieldHud(guide)}<div class="field-guide-intro"><div class="field-guide-icon">⌖</div><div><strong>${active.id === "surface" ? "Fosili dikkatle ortaya çıkar" : "Numuneyi henüz toplama"}</strong><p>${intro}</p></div></div><div class="field-guide-steps">${cards}</div>${activeWorkspace}<div class="field-guide-summary"><div><span>SEFER MALİYETİ</span><strong>$${fmt(site.cost + (guide.eventCost || 0))}</strong>${guide.eventCost ? `<small>+$${fmt(guide.eventCost)} saha masrafı</small>` : ""}</div><div><span>GÖZLEM TAMAMLANDI</span><strong>${doneCount}/3</strong></div><div><span>KALAN BÜTÇE</span><strong>$${fmt(state.player.budget - site.cost - (guide.eventCost || 0))}</strong></div></div><div class="dialog-actions"><button class="button secondary" data-action="close-overlay">Daha sonra</button><button class="button primary" data-action="collect-expedition" data-site-id="${esc(site.id)}" ${doneCount < 3 || guide.pendingEvent ? "disabled" : ""}>Numuneyi topla ve arşive al ↗</button></div><p class="feedback">Saha kayıtları araştırma günlüğüne aktarılır. Türü belirlemek için numune arşivinde ayrı tomografi yapılır.</p></div>`);
    if (preserveScroll) {
        requestAnimationFrame(() => {
            const newCard = overlayRoot.querySelector(".dialog-card");
            const newContent = newCard?.querySelector(".dialog-content");
            if (newCard) newCard.scrollTop = oldCardScroll;
            if (newContent) newContent.scrollTop = oldContentScroll;
        });
    }
}

function hitExcavationCell(rawIndex) {
    const guide = state.expeditionGuide;
    if (!guide || guide.activeStep !== "surface" || guide.completed.includes("surface")) return;
    const dig = ensureExcavationState(guide);
    const index = Number(rawIndex);
    if (!Number.isInteger(index) || index < 0 || index >= dig.grid.length) return;
    const tile = dig.grid[index];
    if (!tile || tile.depth <= 0) return;
    if (excavationStats(guide).ready) return toast("Kazı hedefleri tamamlandı. Raporunu kaydet.", "success");
    if (dig.movesRemaining <= 0) return toast("Kazı adımların bitti. “Yeni katman” ile yeni bir kazı karesi aç.", "warning");
    tile.touched = true;
    guide.coverage.surface ||= [];
    const sector = excavationSectorForTile(tile);
    if (!guide.coverage.surface.includes(sector)) guide.coverage.surface.push(sector);
    tile.depth = Math.max(0, tile.depth - 1);
    dig.strokesUsed += 1;
    dig.movesRemaining = Math.max(0, EXCAVATION_MAX_STROKES - dig.strokesUsed);
    dig.toolsUsed.brush = (dig.toolsUsed.brush || 0) + 1;
    const stats = excavationStats(guide);
    guide.discoveries.surface = [];
    if (stats.exposedFragments >= 2) guide.discoveries.surface.push("surface-a");
    if (stats.exposedFragments >= 4) guide.discoveries.surface.push("surface-b");
    if (stats.exposedFragments >= EXCAVATION_GOAL_FRAGMENTS) guide.discoveries.surface.push("surface-c");
    if (tile.depth === 0 && tile.fossil) {
        dig.lastMessage = "Kemik parçası ortaya çıktı ve konumu kaydedildi. Komşu karelerdeki sayıları takip et.";
    } else if (tile.depth === 0) {
        const near = excavationNeighbourFossils(dig.grid, tile);
        dig.lastMessage = near ? `Kare temizlendi ve kaydedildi. Komşu karelerde ${near} kemik buluntusu var.` : "Kare temizlendi ve kaydedildi. Komşu karelerde buluntu yok; başka bir bölgeye geç.";
    } else {
        dig.lastMessage = `Bir katman kaldırıldı. ${tile.depth} katman daha var.`;
    }
    if (dig.movesRemaining <= 0 && !stats.ready) dig.lastMessage = "Kazı adımların bitti. “Yeni katman” ile yeni bir kazı karesi aç.";
    renderExpeditionGuide({ preserveScroll: true });
}

function restartExcavation() {
    const guide = state.expeditionGuide;
    if (!guide || guide.activeStep !== "surface" || guide.completed.includes("surface")) return;
    guide.excavationSeed = hashString(`${guide.scenarioSeed}|dig-retry|${Date.now()}|${Math.random()}`);
    guide.excavation = null;
    guide.coverage.surface = [];
    guide.discoveries.surface = [];
    ensureExcavationState(guide);
    renderExpeditionGuide();
    toast("Yeni kazı karesi hazır. Buluntuların konumu değişti.", "success");
}

function selectFieldStep(stepId) {
    const guide = state.expeditionGuide;
    if (!guide || !Object.hasOwn(guide.coverage || {}, stepId) || guide.completed.includes(stepId)) return;
    const nextRequiredStep = ["strata", "surface", "preservation"].find((id) => !guide.completed.includes(id));
    if (stepId !== nextRequiredStep) return toast("Önce açık olan saha görevini tamamla.", "warning");
    guide.activeStep = stepId;
    renderExpeditionGuide();
}

async function saveFieldObservation(stepId) {
    const guide = state.expeditionGuide;
    if (!guide || state.fieldObservationPending || guide.activeStep !== stepId || guide.completed.includes(stepId)) return;
    const coverage = guide.coverage?.[stepId] || [];
    const requirements = { strata: 2, surface: 3, preservation: 3 };
    const discovered = guide.discoveries?.[stepId] || [];
    if (!Object.hasOwn(requirements, stepId)) return toast("Bilinmeyen saha görevi kaydedilemedi.", "error");
    if (coverage.length < 8) return toast(stepId === "surface" ? "Kazı kaydı için en az 8 farklı sektör ziyaret etmelisin." : "Gözlem kaydı için en az 8 farklı alan hücresini taramalısın.", "warning");
    if (discovered.length < requirements[stepId]) return toast("Önce bu görevin bütün zorunlu bulgularını tamamla.", "warning");
    if (stepId === "preservation" && (!preservationAnswersComplete(guide.preservationAnswers) || !preservationOrderComplete(guide.preservationOrder))) return toast("Üç kanıt kararını ve koruma adımlarının doğru sırasını tamamlamalısın.", "warning");
    const site = state.sites.find((item) => item.id === guide.siteId);
    if (!site) return toast("Bu saha görevinin saha kaydı bulunamadı. Pencereyi kapatıp seferi yeniden aç.", "error");
    let finding;
    if (stepId === "strata") {
        finding = `Jeolojik katman görevi tamamlandı: ${discovered.length} anomali işaretlendi, ${coverage.length}/24 sektör tarandı. Katman: ${site.substrate}. Bölge: ${site.region}. Tarih tahmini bağımsız kanıt bekliyor.`;
    } else if (stepId === "surface") {
        const excavation = excavationStats(guide);
        if (!excavation.ready || !guide.excavation || guide.excavation.movesRemaining < 0) return toast("Kazı raporu için en az 10 temizlenmiş kare ve 6 belgelenmiş kemik parçası gerekli.", "warning");
        finding = `Tabakalı kazı tamamlandı: ${excavation.exposedFragments} kemik parçası belgelendi, ${excavation.soilCleared} kare temizlendi, ${guide.excavation.strokesUsed} kazı adımı kullanıldı.`;
    } else {
        finding = `Numune koruma etkinliği tamamlandı: mikro çatlak, nemli tortu ve gevşek tabaka kanıtları değerlendirildi. İşlem sırası: ${PRESERVATION_ORDER_LABELS.document} → ${PRESERVATION_ORDER_LABELS.stabilize} → ${PRESERVATION_ORDER_LABELS.transport}. ${coverage.length}/24 alan hücresi tarandı. Bu kayıt eğitim amaçlıdır; gerçek konservasyon talimatı değildir.`;
    }
    const payload = {
        siteId: guide.siteId,
        stepId,
        sessionKey: `${guide.siteId}:${guide.startedAt || guide.scenarioSeed || "field-session"}`.slice(0, 108),
        finding,
        coverageCount: coverage.length,
        discoveries: [...new Set(discovered)],
        preservationAnswers: stepId === "preservation" ? { ...guide.preservationAnswers } : null,
        preservationOrder: stepId === "preservation" ? [...guide.preservationOrder] : null,
        excavation: stepId === "surface" ? {
            clearedTiles: excavationStats(guide).soilCleared,
            exposedFragments: excavationStats(guide).exposedFragments,
            sectorsVisited: excavationStats(guide).sectorsVisited,
            strokesUsed: guide.excavation?.strokesUsed || 0,
            damageIndex: guide.excavation?.damageIndex || 0
        } : null
    };
    state.fieldObservationPending = true;
    renderExpeditionGuide({ preserveScroll: true });
    const saveOverlayEpoch = state.overlayEpoch;
    let saved = false;
    try {
        const result = await api.saveFieldObservation(payload);
        if (result?.playerData && state.expeditionGuide === guide) state.player = result.playerData;
        if (!result?.success) {
            toast(result?.message || "Gözlem kaydedilemedi. İlerleme korunuyor; tekrar deneyebilirsin.", "error");
        } else if (state.expeditionGuide === guide) {
            if (!guide.completed.includes(stepId)) guide.completed.push(stepId);
            guide.observations[stepId] = finding;
            const next = ["strata", "surface", "preservation"].find((item) => !guide.completed.includes(item));
            if (next) guide.activeStep = next;
            if (typeof startFieldEvent === "function") {
                if (stepId === "strata") startFieldEvent(guide, "crew");
                if (stepId === "surface") startFieldEvent(guide, "find");
            }
            saved = true;
        }
    } catch (error) {
        toast("Gözlem kaydı diske yazılamadı. Saha ilerlemen korunuyor; yeniden dene.", "error");
    } finally {
        state.fieldObservationPending = false;
        if (state.expeditionGuide === guide && state.overlayEpoch === saveOverlayEpoch) renderExpeditionGuide({ preserveScroll: true });
        renderResources();
    }
    if (saved) toast("Gözlem kalıcı olarak araştırma günlüğüne kaydedildi.", "success");
}

function collectGuidedExpedition(siteId) {
    const guide = state.expeditionGuide;
    if (!guide || guide.siteId !== siteId || guide.completed.length < 3) return toast("Önce üç saha gözlemini de tamamla.", "warning");
    if (guide.pendingEvent) return toast("Önce bekleyen saha olayına karar ver.", "warning");
    const surveyRecord = {
        fieldEvents: (guide.fieldEvents || []).map(({ slot, eventId, choiceId }) => ({ slot, eventId, choiceId })),
        siteId: guide.siteId,
        startedAt: guide.startedAt || null,
        completedAt: new Date().toISOString(),
        scanMode: "manual-scan-and-excavation",
        completedSteps: [...guide.completed],
        observations: { ...guide.observations },
        discoveries: Object.fromEntries(Object.entries(guide.discoveries || {}).map(([key, ids]) => [key, [...new Set(ids)]])),
        coverage: Object.fromEntries(Object.entries(guide.coverage || {}).map(([key, cells]) => [key, [...new Set(cells)].filter((cell) => Number.isInteger(cell) && cell >= 0 && cell < 24)])),
        excavation: guide.excavation ? {
            clearedTiles: guide.excavation.grid.filter((tile) => tile.depth === 0).length,
            exposedFragments: guide.excavation.grid.filter((tile) => tile.fossil && tile.depth === 0).length,
            strokesUsed: guide.excavation.strokesUsed,
            movesRemaining: guide.excavation.movesRemaining,
            damageIndex: guide.excavation.damageIndex,
            toolsUsed: { ...guide.excavation.toolsUsed },
            sectorsVisited: [...new Set(guide.coverage?.surface || [])]
        } : null,
        preservationAnswers: { ...(guide.preservationAnswers || {}) },
        preservationOrder: [...(guide.preservationOrder || [])]
    };
    collectExpedition(siteId, surveyRecord);
}

async function collectExpedition(siteId, surveyRecord = null) {
    if (state.actionPending) return;
    const guidedSession = surveyRecord && state.expeditionGuide?.siteId === siteId ? state.expeditionGuide : null;
    const site = state.sites.find((item) => item.id === siteId);
    if (!site) return toast("Saha kaydı bulunamadı.", "error");
    const extraFieldCost = surveyRecord && state.expeditionGuide?.siteId === siteId ? (state.expeditionGuide.eventCost || 0) : 0;
    if (state.player.budget < site.cost + extraFieldCost) return toast(`Bu sefer ve saha masrafları için $${fmt(site.cost + extraFieldCost)} gerekli.`, "error");
    state.actionPending = true;
    openOverlay(`<div class="dialog-header"><div><div class="panel-label">SAHA PROTOKOLÜ</div><h2>${esc(site.name)}</h2></div><span class="pill warning">SEFER AKTİF</span></div><div class="dialog-content"><div class="scan-dialog-art"><span>⌘</span><i></i></div><div class="scan-progress visible"><div class="scan-progress-label"><span id="expedition-phase">Jeolojik harita yükleniyor</span><strong id="expedition-percent">0%</strong></div><div class="scan-progress-track"><span id="expedition-progress-fill"></span></div></div><p class="feedback">Saha kayıtları, taşınabilir numune kodu ve korunma durumu oluşturuluyor. Tür henüz tanımlanmayacak.</p></div>`);
    let progress = 0;
    const operationOverlayEpoch = state.overlayEpoch;
    const phases = ["Jeolojik harita yükleniyor", "Katmanlar karşılaştırılıyor", "Saha taraması", "Numune paketleniyor", "Arşiv kaydı oluşturuluyor"];
    state.expeditionTimer = setInterval(async () => {
        progress = Math.min(100, progress + 2.5);
        const fill = document.getElementById("expedition-progress-fill");
        const percent = document.getElementById("expedition-percent");
        const phase = document.getElementById("expedition-phase");
        if (fill) fill.style.width = `${progress}%`;
        if (percent) percent.textContent = `${Math.floor(progress)}%`;
        if (phase) phase.textContent = phases[Math.min(phases.length - 1, Math.floor(progress / 22))];
        const scanArtwork = overlayRoot.querySelector(".scan-dialog-art");
        if (scanArtwork) scanArtwork.style.setProperty("--scan-sweep-top", `${6 + progress * 0.88}%`);
        if (progress >= 100) {
            clearInterval(state.expeditionTimer);
            state.expeditionTimer = null;
            try {
                const result = await api.runExpedition(siteId, surveyRecord);
                state.actionPending = false;
                if (result.playerData) state.player = result.playerData;
                if (!result.success) {
                    if (state.overlayEpoch === operationOverlayEpoch) {
                        closeOverlay();
                        if (guidedSession && state.expeditionGuide === guidedSession) renderExpeditionGuide();
                        else renderView();
                        toast(result.message || "Sefer tamamlanamadı. Saha kayıtların korundu; tekrar deneyebilirsin.", "error");
                    } else {
                        renderResources();
                    }
                    return;
                }
                if (guidedSession && state.expeditionGuide === guidedSession) state.expeditionGuide = null;
                if (state.overlayEpoch !== operationOverlayEpoch) { renderResources(); return; }
                state.selectedSpecimenId = result.specimen?.id || state.player.specimens?.[0]?.id || null;
                const specimen = result.specimen;
                openOverlay(`<div class="dialog-header"><div><div class="panel-label">FIELD COLLECTION · ARCHIVED</div><h2>Numune güvenli biçimde toplandı</h2></div><span class="pill success">KAYIT TAMAM</span></div><div class="dialog-content"><div class="report-hero"><div class="report-mark">⌘</div><div><div class="eyebrow">TANIMLANMAMIŞ NUMUNE</div><h2>${esc(specimen?.fieldCode || "PN-FIELD")}</h2><p>${esc(site.name)} · ${esc(specimen?.region || site.region)}. Tür kimliği bilinmiyor; numune arşive kaydedildi.</p></div></div><div class="report-grid"><div class="report-metric"><span>KORUNMA KALİTESİ</span><strong>${specimen?.quality ?? "—"}/100</strong><small>Tarama öncesi değerlendirme</small></div><div class="report-metric"><span>İLK İŞLEM</span><strong>CT SCAN</strong><small>Tomografi ve sınıflandırma</small></div><div class="report-metric"><span>SONRAKİ ADIM</span><strong>ARŞİV</strong><small>Kimlik henüz açıklanmadı</small></div></div>${renderFieldEventReport(result.fieldEvents)}<div class="dialog-actions"><button class="button secondary" data-action="close-overlay">Daha sonra</button><button class="button primary" data-action="open-archive">Numuneyi tara ↗</button></div></div>`);
                renderResources();
            } catch (error) {
                state.actionPending = false;
                if (state.overlayEpoch === operationOverlayEpoch) {
                    closeOverlay();
                    if (guidedSession && state.expeditionGuide === guidedSession) renderExpeditionGuide();
                    toast("Sefer sırasında hata oluştu. Saha kayıtların korundu; yeniden deneyebilirsin.", "error");
                }
            }
        }
    }, 90);
}

async function collectReferenceSample(specimenId, relativeId, source = "field") {
    if (state.actionPending) return;
    state.actionPending = true;
    try {
        const result = await api.collectReferenceSample(specimenId, relativeId, source);
        if (result?.playerData) state.player = result.playerData;
        if (!result?.success) {
            renderView();
            toast(result?.message || "Referans örneği kaydedilemedi.", "error");
            return;
        }
        state.selectedSpecimenId = specimenId;
        state.visitedZooPedia = false;
        navigate("zoopedia");
        toast(result.message || "Referans örneği ZooPedia arşivine eklendi.", "success", 5600);
    } catch (error) {
        toast("Referans örneği kaydedilemedi. Araştırma dosyasını kontrol et.", "error");
    } finally {
        state.actionPending = false;
    }
}

function buildEvidenceResearchTasks(species, relative, specimen) {
    const features = {
        thylacine: { anatomy: "kafatası ve diş biçimi", ecology: "açık ormanlık alanlar ve çalılıklarla ilişkilendirilen yaşam alanı", inference: "gece avlanma davranışının tüm ayrıntıları", note: "Tarihsel kayıtlar davranış hakkında ipucu verir; her davranış ayrıntısı fosilden doğrudan ölçülemez." },
        megaloceros: { anatomy: "geniş, kürek biçimli boynuzlar ve uzuv kemikleri", ecology: "açık otlaklar ve tundra ortamları", inference: "boynuzların her bireyde aynı sosyal davranışı belirlemesi", note: "Boynuz biçimi fosil ve iskelet kayıtlarıyla incelenebilir; sosyal davranış çıkarım olarak kalır." },
        "woolly-rhino": { anatomy: "uzun burun bölgesi, iki boynuzun kemik tabanları ve yüksek taçlı yanak dişleri", ecology: "soğuk açık step-tundra ortamları ve ot ağırlıklı beslenme", inference: "her bireyin aynı mevsimsel göç rotasını izlemesi", note: "Kafatası, diş aşınması ve boynuz tabanları fosil kanıtıdır; kürk rengi ve davranış ayrıntıları rekonstrüksiyon/çıkarım içerebilir." },
        smilodon: { anatomy: "uzamış üst köpek dişleri ve güçlü ön uzuvlar", ecology: "büyük otçulların bulunduğu ekosistemler", inference: "her zaman sürü hâlinde avlandığı iddiası", note: "Diş ve iskelet yapısı anatomik kanıttır; sosyal avlanma kesin olarak bilinmez." },
        megatherium: { anatomy: "büyük uzuv kemikleri ve kuyruğun destek rolüne işaret eden iskelet yapısı", ecology: "orman kenarları ve çalılık alanlarla ilişkili bitkisel beslenme", inference: "her bireyin aynı biçimde ve sürede iki ayak üzerinde durması", note: "İskelet yükü ve duruş hakkında çıkarım yapılabilir; davranışın bütün ayrıntıları bilinmez." },
        "woolly-mammoth": { anatomy: "kıvrık fildişleri, kafatası ve uzuv kemikleri", ecology: "soğuk step-tundra çevreleri", inference: "her bireyin aynı göç rotasını izlemesi", note: "İskelet ve korunmuş yumuşak doku örnekleri bazı uyumları destekler; tek bir davranış rotasını kanıtlamaz." },
        kulindadromeus: { anatomy: "kemiklerle birlikte korunmuş pul ve filament izleri", ecology: "bitki örtüsünün bulunduğu karasal ortamlar", inference: "örtü deseninin tüm bireylerde aynı olması", note: "Fosil izleri örtü yapısı hakkında kanıt verir; gelişim mekanizmasının tamamını açıklamaz." },
        "yi-qi": { anatomy: "uzamış bilek elemanı ve zar kanadına işaret eden iskelet yapısı", ecology: "ağaççıl yaşam ve süzülme olasılığıyla uyumlu anatomik özellikler", inference: "aktif uçuşun kesin olarak kanıtlandığı iddiası", note: "Kemik ve membran yapısı biyomekanik yorumlara temel olur; uçuş biçimi kesin değildir." },
        pachyrhinosaurus: { anatomy: "burun bölgesindeki kalın kemiksi çıkıntı ve kafatası yapısı", ecology: "Geç Kretase karasal bitki örtüsüyle ilişkili otçul yaşam", inference: "bütün sürülerin aynı mevsimsel rotayı izlediği iddiası", note: "Kafatası biçimi doğrudan incelenebilir; sürü davranışının tüm ayrıntıları bilinmez." },
        carcharodontosaurus: { anatomy: "tırtıklı dişler ve büyük theropod kafatası", ecology: "Kuzey Afrika'nın Geç Kretase ekosistemleri", inference: "belirli bir avı her seferinde aynı yöntemle yakaladığı iddiası", note: "Dişler ve kafatası beslenme hakkında ipucu verir; avlanma davranışı bütünüyle doğrudan gözlenmez." }
    };
    const feature = features[species.id] || { anatomy: "korunmuş kemik, diş veya kabuk yapıları", ecology: "fosil katmanı ve ekosistem kayıtları", inference: "fosilden doğrudan gözlenemeyen davranış ayrıntısı", note: "Gözlem ile çıkarımın birbirinden ayrılması gerekir." };
    const seedBase = hashString(`${species.id}|${relative.id}|${specimen?.id || "specimen"}`);
    const makeChoices = (choices, seed) => seededShuffle(choices, seed).map((choice) => ({ ...choice }));
    const genomeCorrect = `Karşılaştırmalı referans sağlar; ${species.name} genomunun yerine geçmez.`;
    const definitions = [
        {
            id: "anatomy", title: "Anatomik karşılaştırma", label: "KANIT 01", intro: "Fosil üzerinde doğrudan incelenebilen yapıları ayırt et.",
            detail: `${species.name} için ${feature.anatomy} incelenebilir. ${relative.name} ile karşılaştırma benzerlikleri ortaya koyar; ancak yaşayan tür doğrudan ata veya genetik eşdeğer sayılmaz.`,
            miniGame: {
                title: "Görülebilen özelliği seç", question: `${species.name} fosilinden doğrudan desteklenebilecek bulgu hangisi?`,
                choices: [
                    { text: feature.anatomy[0].toLocaleUpperCase("tr-TR") + feature.anatomy.slice(1), correct: true },
                    { text: "Her bireyin kesin sosyal davranış örüntüsü", correct: false },
                    { text: "Eksiksiz genomun tüm nükleotit sırası", correct: false }
                ], hint: "Kemik, diş veya korunmuş iz gibi fiziksel yapılar doğrudan incelenebilir; bütün davranışlar ve eksiksiz genom fosilden okunamaz."
            }
        },
        {
            id: "ecology", title: "Ekoloji ve yaşam döngüsü", label: "KANIT 02", intro: "Saha kaydı ile biyolojik yorumu ayır.",
            detail: `${species.name} için ${feature.ecology} karşılaştırma bağlamı sağlar. ${feature.note} Yaşayan ${relative.name} verisi hedef türün yaşam döngüsünü tek başına belirlemez.`,
            miniGame: {
                title: "Gözlem mi, çıkarım mı?", question: `Aşağıdakilerden hangisi ${species.name} için doğrudan ölçülmüş bir kayıt değil, yorum olarak işaretlenmeli?`,
                choices: [
                    { text: "Buluntu katmanının konumu ve örnek kodu", correct: false },
                    { text: feature.inference, correct: true },
                    { text: "Fosilde görülebilen kemik veya diş yapısı", correct: false }
                ], hint: "Katman konumu ve fiziksel yapı gözlem kaydı olabilir. Davranış ve yaşam döngüsünün ayrıntıları çoğunlukla çıkarım gerektirir."
            }
        },
        {
            id: "genome", title: "Genom kaynağı ve güven", label: "KANIT 03", intro: "Referans verisinin hangi soruya yanıt verebileceğini belirle.",
            detail: `${relative.name} için erişilebilir genetik kayıtlar karşılaştırmalı araştırmaya referans sağlayabilir. Kapsam, kalite ve türler arası farklar korunur; bu veri ${species.name} için eksik genomu tamamlamaz.`,
            miniGame: {
                title: "Kaynak sınırını belirle", question: `${relative.name} verisi ${species.name} araştırmasına ne kazandırabilir?`,
                choices: [
                    { text: "Eksik fosil genomunu otomatik olarak tamamen doldurur.", correct: false },
                    { text: genomeCorrect, correct: true },
                    { text: `${relative.name} türünün doğrudan ata olduğunu kanıtlar.`, correct: false }
                ], hint: "Yaşayan referans kıyaslama içindir. Tek başına tam genomu geri getirmez, doğrudan atalık veya genetik eşdeğerlik kanıtlamaz."
            }
        },
        {
            id: "physiology", title: "Fizyoloji ve işlevsel karşılaştırma", label: "KANIT 04", intro: "Yaşayan referansın hangi işlevsel sorulara yardımcı olabileceğini belirle.",
            detail: `${relative.name} üzerinde gözlenebilen fizyoloji ve ekolojik uyumlar, ${species.name} için kurulmuş sınırlı bir hipotezi karşılaştırmaya yardım edebilir. Farklılaşmış evrimsel geçmiş, yaşayan türün metabolizmasının veya üreme biyolojisinin hedef türe aynen aktarılabileceği anlamına gelmez.`,
            miniGame: {
                title: "Karşılaştırmanın sınırı", question: `Yaşayan ${relative.name} verisiyle ilgili hangi çıkarım savunulabilir?`,
                choices: [
                    { text: "Yaşayan türün bütün fizyolojisi hedef türle aynıdır.", correct: false },
                    { text: "Belirli işlevsel hipotezler için bir karşılaştırma noktası sağlar; farklar ayrıca araştırılır.", correct: true },
                    { text: "Tüm gelişim ve üreme koşulları doğrudan kanıtlanır.", correct: false }
                ], hint: "Karşılaştırmalı biyoloji benzerlik ve farkları gösterir; tek başına birebir fizyolojik eşdeğerlik veya başarılı gelişim kanıtlamaz."
            }
        },
        {
            id: "uncertainty", title: "Belirsizlik ve kanıt sınırları", label: "KANIT 05", intro: "Gözlem, kaynaklı çıkarım ve bilinmeyen alanı birbirinden ayır.",
            detail: `${species.name} için bazı anatomik özellikler fosille doğrudan incelenebilirken davranışın, gelişimin, düzenleyici genom bölgelerinin veya ekolojik rolün ayrıntıları eksik olabilir. Bu alanları açıkça işaretlemek, raporun güvenilirliğinin parçasıdır.`,
            miniGame: {
                title: "Raporu doğru sınıflandır", question: `Kanıtın bulunmadığı bir biyolojik özellik için en iyi kayıt yaklaşımı hangisidir?`,
                choices: [
                    { text: "En yakın yaşayan türün özelliğini kesin veri olarak kopyalamak.", correct: false },
                    { text: "Eksik alanı gizleyip %100 doğrulanmış göstermek.", correct: false },
                    { text: "Bilinmiyor/araştırma gerekli olarak işaretlemek ve hipotezi kanıttan ayırmak.", correct: true }
                ], hint: "Bilinmeyeni açıkça kaydetmek bilimsel eksiklik değil, kanıt sınırını doğru tanımlamaktır."
            }
        }
    ];
    return definitions.map((item, index) => ({ ...item, miniGame: { ...item.miniGame, choices: makeChoices(item.miniGame.choices, seedBase + (index + 1) * 7919) } }));
}

function studyRelative(specimenId, relativeId, reviewOnly = false) {
    const specimen = state.player.specimens.find((item) => item.id === specimenId && item.scanStatus === "identified");
    const species = specimen ? speciesById(specimen.speciesId) : null;
    const relative = species?.relatives?.find((item) => item.id === relativeId);
    if (!specimen || !species || !relative) return toast("Karşılaştırma kaydı bulunamadı.", "error");
    const archived = state.player.researchedRelatives.find((item) => item.speciesId === species.id && item.relativeId === relativeId);
    if (archived && !reviewOnly) return toast("Bu referansın araştırması zaten arşivde. Dosyayı gözden geçirebilirsin.", "warning");
    if (reviewOnly && !archived) return toast("Henüz açılabilecek bir araştırma dosyası yok.", "warning");
    const recorded = archived ? ["anatomy", "ecology", "genome", "physiology", "uncertainty"].filter((key) => typeof archived.evidenceNotes?.[key] === "string" && archived.evidenceNotes[key].length > 0) : [];
    const tasks = buildEvidenceResearchTasks(species, relative, specimen);
    state.relativeStudy = {
        specimenId,
        relativeId,
        opened: archived ? null : tasks[0].id,
        recorded,
        evidenceConfidence: archived?.evidenceConfidence || {},
        evidenceNotes: archived?.evidenceNotes || {},
        miniGameAnswers: {},
        miniGameFeedback: {},
        reportPageIndex: 0,
        archived: Boolean(archived)
    };
    renderRelativeStudyDialog();
}

function renderRelativeStudyDialog() {
    const job = state.relativeStudy;
    if (!job) return closeOverlay();
    const specimen = state.player.specimens.find((item) => item.id === job.specimenId);
    const species = specimen ? speciesById(specimen.speciesId) : null;
    const relative = species?.relatives?.find((item) => item.id === job.relativeId);
    if (!relative || !species) return closeOverlay();
    const tasks = buildEvidenceResearchTasks(species, relative, specimen);
    const count = job.recorded.length;
    const progress = tasks.map((item, index) => `<span class="${job.recorded.includes(item.id) ? "done" : job.opened === item.id ? "active" : ""}">${job.recorded.includes(item.id) ? "✓" : `0${index + 1}`} ${item.title}</span>`).join("");
    let body;
    let footer;
    if (job.archived || count >= tasks.length) {
        const pageIndex = Math.max(0, Math.min(tasks.length - 1, Number(job.reportPageIndex) || 0));
        job.reportPageIndex = pageIndex;
        const pageTask = tasks[pageIndex];
        const hasNote = Boolean(job.evidenceNotes[pageTask.id]);
        const confidenceLabel = ({ low: "Sınırlı", medium: "Orta", high: "Güçlü" })[job.evidenceConfidence[pageTask.id]] || (job.archived ? "Eski kayıtta yok" : "Orta");
        const reportPageDots = tasks.map((task, index) => `<button type="button" class="relative-report-page-dot ${index === pageIndex ? "active" : ""} ${job.recorded.includes(task.id) ? "done" : "missing"}" data-action="relative-report-index" data-index="${index}" aria-label="${index + 1}. kanıt sayfası" aria-current="${index === pageIndex ? "page" : "false"}"><strong>${String(index + 1).padStart(2, "0")}</strong><small>${job.recorded.includes(task.id) || Boolean(job.evidenceNotes[task.id]) ? "KAYITLI" : "EKSİK"}</small></button>`).join("");
        const reportText = job.evidenceNotes[pageTask.id] || (job.archived ? "Bu başlık eski arşiv kaydında bulunmuyor. Eksik kayıt, doğrulanmış kanıt olarak kabul edilmez." : pageTask.detail);
        body = `<section class="relative-evidence-card ${job.archived ? "archived" : "completed"} relative-report-paged"><div class="relative-evidence-card-top"><span class="relative-evidence-index">${pageTask.label}</span><span class="pill ${hasNote ? "success" : "warning"}">${pageIndex + 1}/${tasks.length} · ${hasNote ? "KAYITLI" : "EKSİK KAYIT"}</span></div><div class="relative-report-heading"><div><h3>${pageTask.title}</h3><p>${esc(species.name)} × ${esc(relative.name)} · ${job.archived ? "Arşivlenmiş araştırma" : "Tamamlanmış araştırma"}</p></div><span class="relative-report-confidence ${hasNote ? "recorded" : "missing"}">Güven sınıfı<strong>${esc(confidenceLabel)}</strong></span></div><div class="relative-report-note"><span class="panel-label">ARAŞTIRMA KAYDI</span><p>${esc(reportText)}</p></div><nav class="relative-report-pager" aria-label="Araştırma raporu sayfaları"><button type="button" class="button secondary relative-report-arrow" data-action="relative-report-prev" ${pageIndex === 0 ? "disabled" : ""}>← Önceki</button><div class="relative-report-page-dots">${reportPageDots}</div><button type="button" class="button secondary relative-report-arrow" data-action="relative-report-next" ${pageIndex === tasks.length - 1 ? "disabled" : ""}>Sonraki →</button></nav><p class="relative-report-progress-copy">${pageIndex + 1}. kanıt / ${tasks.length} · ${count} görev tamamlandı</p></section>`;
        footer = job.archived ? `<button class="button primary" data-action="close-relative-study">Araştırma ekranına dön</button>` : `<div class="relative-step-footcopy"><strong>${tasks.length}/${tasks.length} görev tamamlandı</strong><p>Kanıtları oklarla tek tek gözden geçir. Dosya arşivlendiğinde sonraki laboratuvar değerlendirmesinde kullanılabilir.</p></div><button class="button primary" data-action="complete-relative-study">Karşılaştırma dosyasını arşivle ↗</button>`;
    } else {
        const task = tasks.find((item) => item.id === job.opened) || tasks.find((item) => !job.recorded.includes(item.id)) || tasks[0];
        job.opened = task.id;
        const answer = job.miniGameAnswers?.[task.id];
        const choseCorrect = answer !== undefined && task.miniGame.choices[answer]?.correct;
        const feedback = job.miniGameFeedback?.[task.id] || "Bir seçeneği seç. Yanlış cevapta ipucu alırsın; doğru cevap sonraki araştırma görevini açar.";
        body = `<section class="relative-evidence-card active"><div class="relative-evidence-card-top"><span class="relative-evidence-index">${task.label}</span><span class="pill warning">GÖREV ${count + 1}/${tasks.length}</span></div><h3>${task.title}</h3><p>${task.intro}</p><div class="relative-evidence-detail"><span class="panel-label">ARAŞTIRMA NOTU</span><p>${esc(task.detail)}</p><section class="evidence-mini-game ${choseCorrect ? "correct" : answer !== undefined ? "retry" : ""}"><div class="evidence-mini-game-head"><span>ARAŞTIRMACI GÖREVİ</span><strong>${choseCorrect ? "✓ BULGU DOĞRULANDI" : "KANITI DEĞERLENDİR"}</strong></div><h4>${task.miniGame.title}</h4><p>${esc(task.miniGame.question)}</p><div class="evidence-mini-choices">${task.miniGame.choices.map((choice, index) => `<button type="button" class="evidence-mini-choice ${answer === index ? (choice.correct ? "correct" : "incorrect") : ""}" data-action="answer-relative-mini" data-evidence-id="${task.id}" data-answer="${index}" ${choseCorrect ? "disabled" : ""}>${String.fromCharCode(65 + index)} · ${esc(choice.text)}</button>`).join("")}</div><p class="evidence-mini-feedback ${choseCorrect ? "correct" : answer !== undefined ? "retry" : ""}">${esc(feedback)}</p></section><div class="evidence-learning-note"><strong>Bu seçim neyi değiştirir?</strong><p>Doğru yorum araştırma günlüğüne yazılır. Kaynağın sınırları DNA ve biyoreaktör raporlarında korunur; kesin olmayan bilgiler otomatik doldurulmaz.</p></div></div></section>`;
        footer = `<div class="relative-step-footcopy"><strong>${count}/${tasks.length} görev tamamlandı</strong><p>${count === tasks.length - 1 ? "Son kanıt. Tamamladığında araştırma dosyası arşivlenmeye hazır olacak." : "Bir görev bitince sonraki sayfa otomatik açılır; farklı bir kanıt türünü inceleyeceksin."}</p></div>`;
    }
    const heading = job.archived ? "Arşivlenmiş karşılaştırma" : count >= tasks.length ? "Araştırma tamamlandı" : tasks.find((item) => item.id === job.opened)?.title || "Araştırma görevi";
    openOverlay(`<div class="dialog-header"><div><div class="panel-label">KARŞILAŞTIRMALI BİYOLOJİ · ARAŞTIRMA GÖREVİ</div><h2>${esc(relative.name)} · ${esc(heading)}</h2><p>${esc(species.name)} hedefi için araştırma · ${esc(relative.scientificName)}</p></div><button class="dialog-close" data-action="close-relative-study" aria-label="Araştırmayı kapat">×</button></div><div class="dialog-content relative-research-dialog sequential-evidence-dialog"><div class="relative-research-context"><div class="relative-research-avatar">${esc(relative.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase())}</div><div><strong>${job.archived ? "Arşivlenmiş araştırma kaydı" : count >= tasks.length ? "Beş görev tamamlandı" : "Tek seferde bir kanıt görevi"}</strong><p>${job.archived ? "Önceki oturumun kayıtları korunur." : "Görevi tamamla; sonuç kaydedilir ve bir sonraki araştırma sayfası açılır."}</p></div><div class="relative-research-progress"><strong>${job.archived ? "✓" : `${count}/${tasks.length}`}</strong><small>${job.archived ? "ARŞİV" : "TAMAMLANDI"}</small></div></div><div class="evidence-step-progress">${progress}</div>${body}<div class="relative-research-footer">${footer}</div></div>`);
}

function openRelativeEvidence(evidenceId) {
    const job = state.relativeStudy;
    if (!job || job.archived) return;
    const specimen = state.player.specimens.find((item) => item.id === job.specimenId);
    const species = specimen ? speciesById(specimen.speciesId) : null;
    const relative = species?.relatives?.find((item) => item.id === job.relativeId);
    const tasks = species && relative ? buildEvidenceResearchTasks(species, relative, specimen) : [];
    if (!tasks.some((item) => item.id === evidenceId)) return;
    if (job.recorded.includes(evidenceId)) return toast("Bu görev tamamlandı; sıradaki görev açık.", "info");
    job.opened = evidenceId;
    renderRelativeStudyDialog();
}

function answerRelativeMiniGame(evidenceId, answer) {
    const job = state.relativeStudy;
    if (!job || job.archived || job.opened !== evidenceId || !["anatomy", "ecology", "genome", "physiology", "uncertainty"].includes(evidenceId) || !Number.isInteger(answer)) return;
    const specimen = state.player.specimens.find((item) => item.id === job.specimenId);
    const species = specimen ? speciesById(specimen.speciesId) : null;
    const relative = species?.relatives?.find((item) => item.id === job.relativeId);
    if (!species || !relative || !specimen) return;
    const task = buildEvidenceResearchTasks(species, relative, specimen).find((item) => item.id === evidenceId);
    if (!task || !task.miniGame.choices[answer]) return;
    job.miniGameAnswers ||= {};
    job.miniGameFeedback ||= {};
    job.miniGameAnswers[evidenceId] = answer;
    if (!task.miniGame.choices[answer].correct) {
        job.miniGameFeedback[evidenceId] = `Bu yorum desteklenmiyor. ${task.miniGame.hint}`;
        renderRelativeStudyDialog();
        return toast("Bu yorum kaynakla desteklenmiyor. İpucunu incele ve tekrar dene.", "warning", 3200);
    }
    job.miniGameFeedback[evidenceId] = `Doğru. ${task.miniGame.hint}`;
    if (!job.recorded.includes(evidenceId)) job.recorded.push(evidenceId);
    const confidence = evidenceId === "genome" ? (relative.genomeReference ? "high" : "medium") : evidenceId === "anatomy" && Number(specimen.quality) >= 72 ? "high" : Number(specimen.quality) < 45 ? "low" : "medium";
    job.evidenceConfidence[evidenceId] = confidence;
    job.evidenceNotes[evidenceId] = `${task.detail} Araştırmacı görevi doğru yorumlandı. Güven sınıfı, kayıt kalitesi ve kaynak kapsamına göre otomatik atanmıştır.`;
    const next = buildEvidenceResearchTasks(species, relative, specimen).find((item) => !job.recorded.includes(item.id));
    job.opened = next?.id || null;
    renderRelativeStudyDialog();
    if (next) toast(`${task.title} kaydedildi. Sıradaki görev: ${next.title}.`, "success", 2600);
    else toast("Beş araştırma görevi tamamlandı. Dosyayı arşivleyebilirsin.", "success", 3200);
}

function recordRelativeEvidence() {
    toast("Bu aşamada ayrı güven formu kaldırıldı. Doğru mini görev yanıtı bulguyu ve güven sınıfını otomatik kaydeder.", "info");
}

async function completeRelativeStudy() {
    const job = state.relativeStudy;
    if (!job || job.archived || job.recorded.length < 5) return toast("Önce beş farklı araştırma görevini tamamla.", "warning");
    if (state.actionPending) return;
    state.actionPending = true;
    try {
        const evidenceBundle = { evidenceConfidence: job.evidenceConfidence, evidenceNotes: job.evidenceNotes };
        const result = await api.studyRelative(job.specimenId, job.relativeId, evidenceBundle);
        if (result.playerData) state.player = result.playerData;
        const specimenId = job.specimenId;
        state.relativeStudy = null;
        if (result.success) {
            state.selectedSpecimenId = specimenId;
            closeOverlay();
            renderView();
            toast(result.message || "Karşılaştırma dosyası arşivlendi.", "success");
        } else {
            renderView();
            toast(result.message || "Araştırma tamamlanamadı.", "error");
        }
    } catch (error) {
        toast("Araştırma kaydı yazılamadı.", "error");
    } finally {
        state.actionPending = false;
    }
}

async function extractDna(specimenId) {
    if (state.actionPending) return;
    const specimen = state.player.specimens.find((item) => item.id === specimenId);
    if (!specimen) return toast("Numune arşivde bulunamadı.", "error");
    if (state.player.budget < 32000) return toast("Sentetik DNA işleme için $32.000 gerekli.", "error");
    state.actionPending = true;
    openOverlay(`<div class="dialog-header"><div><div class="panel-label">SAMPLE PROCESSING / SIMULATED</div><h2>Numune katmanları işleniyor</h2></div><button class="dialog-close" data-action="close-overlay" aria-label="İşlemi kapat">×</button></div><div class="dialog-content"><div class="scan-dialog-art"><span>⌁</span><i></i></div><div class="scan-progress visible"><div class="scan-progress-label"><span id="extraction-phase">Numune kimliği doğrulanıyor</span><strong id="extraction-percent">0%</strong></div><div class="scan-progress-track"><span id="extraction-progress-fill"></span></div></div><p class="feedback">Sanal numune kalitesi ölçülüyor; dizi verisi bu işlem sonunda simülasyon amacıyla üretilecek ve kaynak numuneye bağlanacak.</p></div>`);
    let progress = 0;
    const operationOverlayEpoch = state.overlayEpoch;
    const phases = ["Numune kimliği doğrulanıyor", "Korunma kalitesi hesaplanıyor", "Sentetik dizi kaydı oluşturuluyor", "Kalite ve bütünlük kontrolü", "Arşiv zinciri tamamlanıyor"];
    state.extractionTimer = setInterval(async () => {
        progress = Math.min(100, progress + 2.5);
        const fill = document.getElementById("extraction-progress-fill");
        const percent = document.getElementById("extraction-percent");
        const phase = document.getElementById("extraction-phase");
        if (fill) fill.style.width = `${progress}%`;
        if (percent) percent.textContent = `${Math.floor(progress)}%`;
        if (phase) phase.textContent = phases[Math.min(phases.length - 1, Math.floor(progress / 22))];
        const scanArtwork = overlayRoot.querySelector(".scan-dialog-art");
        if (scanArtwork) scanArtwork.style.setProperty("--scan-sweep-top", `${6 + progress * 0.88}%`);
        if (progress >= 100) {
            if (scanArtwork) scanArtwork.classList.add("scan-complete");
            clearInterval(state.extractionTimer);
            state.extractionTimer = null;
            try {
                const result = await api.extractDna(specimenId);
                state.actionPending = false;
                if (result.playerData) state.player = result.playerData;
                if (state.overlayEpoch !== operationOverlayEpoch) { renderResources(); return; }
                if (!result.success) {
                    openOverlay(`<div class="dialog-header"><div><div class="panel-label">SAMPLE PROCESSING</div><h2>İşlem tamamlanamadı</h2></div><button class="dialog-close" data-action="close-overlay" aria-label="Kapat">×</button></div><div class="dialog-content"><div class="feedback error">${esc(result.message || "Sentetik örnek oluşturulamadı.")}</div><div class="dialog-actions"><button class="button primary" data-action="close-overlay">Kapat</button></div></div>`);
                    renderResources();
                    return;
                }
                state.selectedSpecimenId = specimenId;
                state.selectedDnaId = result.sample.id;
                openOverlay(`<div class="dialog-header"><div><div class="panel-label">SYNTHETIC DNA RECORD · ARCHIVED</div><h2>Sentetik dizi kaydı oluşturuldu</h2></div><span class="pill success">KAYIT TAMAM</span></div><div class="dialog-content"><div class="report-hero"><div class="report-mark">⌁</div><div><div class="eyebrow">SAMPLE QUALITY CHECK</div><h2>${esc(result.sample.id)}</h2><p>${esc(result.sample.speciesName)} · Kaynak ${esc(result.sample.specimenCode)}. Bu dizi simülasyon için üretilmiştir ve gerçek genom verisi değildir.</p></div></div><div class="report-grid"><div class="report-metric"><span>ÖRNEK KALİTESİ</span><strong>${result.sample.quality}/100</strong><small>Sentetik model girdisi</small></div><div class="report-metric"><span>İLK UYUŞMAZLIK</span><strong>${result.sample.mismatchCount}</strong><small>Manuel düzeltme gerekir</small></div><div class="report-metric"><span>SONRAKİ AŞAMA</span><strong>DİZİ ANALİZİ</strong><small>Karşılaştırma referansıyla</small></div></div><div class="dialog-actions"><button class="button secondary" data-action="close-overlay">Daha sonra</button><button class="button primary" data-action="open-genetics" data-dna-id="${esc(result.sample.id)}">Genetik laboratuvarına geç ↗</button></div></div>`);
                renderResources();
            } catch (error) {
                state.actionPending = false;
                if (state.overlayEpoch === operationOverlayEpoch) {
                    openOverlay(`<div class="dialog-header"><div><div class="panel-label">SAMPLE PROCESSING</div><h2>Kayıt oluşturulamadı</h2></div><button class="dialog-close" data-action="close-overlay" aria-label="Kapat">×</button></div><div class="dialog-content"><div class="feedback error">Yerel veri kaydı yazılamadı. İşlem kaynak kodu veya kayıt dosyası denetlenmeli.</div><div class="dialog-actions"><button class="button primary" data-action="close-overlay">Kapat</button></div></div>`);
                }
            }
        }
    }, 90);
}

async function editBaseAt(sampleId, index, base) {
    if (state.actionPending) return;
    const sample = state.player.dnaSamples.find((item) => item.id === sampleId);
    if (!sample || sample.sequenceVerified || !["A", "C", "G", "T"].includes(base)) return;
    if (!Number.isInteger(index) || index < 0 || index >= sample.currentSequence.length) return;
    const previousSequence = sample.currentSequence;
    const previousBaseIndex = state.selectedBaseIndex;
    const previousWindowStart = state.sequenceWindowStart;
    const sequence = [...sample.currentSequence];
    sequence[index] = base;
    state.selectedDnaId = sample.id;
    state.selectedBaseIndex = index;
    state.sequenceWindowStart = Math.floor(index / 12) * 12;
    const scrollTop = viewRoot.scrollTop;
    state.actionPending = true;
    try {
        const result = await api.updateSequence(sample.id, sequence.join(""));
        if (result.playerData) state.player = result.playerData;
        if (!result.success) {
            state.selectedBaseIndex = previousBaseIndex;
            state.sequenceWindowStart = previousWindowStart;
            renderView();
            viewRoot.scrollTop = scrollTop;
            return toast(result.message || "Dizi değişikliği kaydedilemedi.", "error");
        }
        state.dnaUndo = { sampleId: sample.id, sequence: previousSequence, index };
        const updatedSample = state.player.dnaSamples.find((item) => item.id === sample.id);
        const updatedBases = updatedSample ? [...updatedSample.currentSequence] : [];
        const updatedReference = updatedSample ? [...updatedSample.referenceSequence] : [];
        const remaining = updatedSample ? updatedBases.reduce((sum, nucleotide, position) => sum + Number(!isComplementaryPair(updatedReference[position], nucleotide)), 0) : 1;
        const chosenBaseMatches = Boolean(updatedSample && isComplementaryPair(updatedReference[index], updatedBases[index]));
        let nextMismatch = -1;
        if (chosenBaseMatches) {
            nextMismatch = updatedBases.findIndex((nucleotide, position) => position > index && !isComplementaryPair(updatedReference[position], nucleotide));
            if (nextMismatch < 0) nextMismatch = updatedBases.findIndex((nucleotide, position) => !isComplementaryPair(updatedReference[position], nucleotide));
        }
        state.geneticsSampleId = sample.id;
        state.geneticsStage = remaining === 0 ? "validate" : "alignment";
        if (remaining > 0) {
            state.selectedBaseIndex = chosenBaseMatches && nextMismatch >= 0 ? nextMismatch : index;
            state.sequenceWindowStart = Math.floor(state.selectedBaseIndex / 12) * 12;
        }
        renderView();
        viewRoot.scrollTop = scrollTop;
        const feedback = document.getElementById("dna-feedback");
        if (feedback) feedback.textContent = chosenBaseMatches ? `Doğru eşleşme! Konum ${index + 1} düzeltildi; sıradaki uyuşmazlık açıldı.` : `Bu baz referansla uyuşmuyor. Konum ${index + 1} turuncu kalır; başka bir baz dene.`;
    } catch (error) {
        state.selectedBaseIndex = previousBaseIndex;
        state.sequenceWindowStart = previousWindowStart;
        renderView();
        viewRoot.scrollTop = scrollTop;
        toast("Nükleotit değişikliği kaydedilemedi.", "error");
    } finally {
        state.actionPending = false;
    }
}

async function undoLastBaseEdit() {
    if (state.actionPending) return;
    const undo = state.dnaUndo;
    if (!undo) return toast("Geri alınabilecek baz değişikliği yok.", "warning");
    const sample = state.player.dnaSamples.find((item) => item.id === undo.sampleId);
    if (!sample || sample.sequenceVerified || !undo.sequence) return toast("Bu kayıt için geri alma kullanılamıyor.", "warning");
    const scrollTop = viewRoot.scrollTop;
    state.actionPending = true;
    try {
        const result = await api.updateSequence(sample.id, undo.sequence);
        if (result.playerData) state.player = result.playerData;
        if (!result.success) return toast(result.message || "Önceki dizi geri yüklenemedi.", "error");
        state.selectedDnaId = sample.id;
        state.selectedBaseIndex = undo.index;
        state.sequenceWindowStart = Math.floor(undo.index / 12) * 12;
        state.dnaUndo = null;
        renderView();
        viewRoot.scrollTop = scrollTop;
        toast("Son baz değişikliği geri alındı.", "success");
    } catch {
        toast("Dizi geri alınamadı; kayıt değişmedi.", "error");
    } finally {
        state.actionPending = false;
    }
}

async function validateSequence(sampleId) {
    if (state.actionPending) return;
    state.actionPending = true;
    try {
        const result = await api.validateSequence(sampleId);
        if (result.playerData) state.player = result.playerData;
        state.selectedDnaId = sampleId;
        state.geneticsSampleId = sampleId;
        if (result.success) {
            state.geneticsStage = "transcript";
            state.rnaQuizFeedback = null;
            state.rnaSignalStep = 0;
        }
        renderView({ soft: Boolean(result.success) });
        toast(result.success ? "DNA doğrulandı. RNA şablonu açılıyor." : (result.message || "Dizi doğrulama işlemi tamamlanamadı."), result.success ? "success" : "error");
    } catch (error) {
        toast("Dizi doğrulanamadı.", "error");
    } finally {
        state.actionPending = false;
    }
}

async function answerRnaMiniGame(answer) {
    if (state.actionPending) return;
    const sample = selectedDnaSample();
    if (!sample || state.geneticsStage !== "transcript") return;
    const question = getRnaMiniQuestion(sample);
    if (answer !== question.correct) {
        state.rnaQuizFeedback = `Yanlış. ${question.explanation} Doğru cevap: ${question.correct}.`;
        renderView();
        return toast("RNA modelindeki eşleşmeyi tekrar incele.", "warning");
    }
    const species = speciesById(sample.speciesId);
    const profile = state.player.comparativeProfiles?.[sample.speciesId];
    const researchedCount = studiedRelatives(sample.speciesId).length;
    const targets = getRnaModelTargets(species, profile, researchedCount);
    const levels = ["low", "medium", "high"];
    const settings = {};
    Object.keys(rnaLabels).forEach((key, index) => {
        const target = valueToLevel(targets[key]);
        const alternatives = levels.filter((level) => level !== target);
        settings[key] = alternatives[(hashString(`${sample.id}|${key}|challenge`) + index) % alternatives.length];
    });
    state.actionPending = true;
    try {
        const result = await api.updateRnaSettings(sample.id, settings);
        if (!result?.success) {
            if (result?.playerData) state.player = result.playerData;
            renderView();
            toast(result?.message || "RNA simülasyon ayarları kaydedilemedi.", "error");
            return;
        }
        if (result.playerData) state.player = result.playerData;
        const refreshedSample = state.player.dnaSamples.find((item) => item.id === sample.id);
        if (refreshedSample) refreshedSample.rnaSettings = { ...settings };
        state.geneticsSampleId = sample.id;
        state.geneticsStage = "signal";
        state.rnaSignalStep = 0;
        state.rnaQuizFeedback = null;
        renderView({ soft: true });
        toast(`Doğru. ${question.explanation} İlk RNA sinyal ayarı açıldı.`, "success", 3200);
    } catch {
        toast("RNA simülasyon ayarları kaydedilemedi.", "error");
    } finally {
        state.actionPending = false;
    }
}

async function assembleGenome(sampleId) {
    if (state.actionPending) return;
    const sample = state.player.dnaSamples.find((item) => item.id === sampleId);
    if (!sample) return;
    const species = speciesById(sample.speciesId);
    const profile = state.player.comparativeProfiles?.[sample.speciesId];
    const researchedCount = studiedRelatives(sample.speciesId).length;
    const targets = getRnaModelTargets(species, profile, researchedCount);
    const settings = Object.fromEntries(Object.keys(rnaLabels).map((key) => [key, sample.rnaSettings?.[key] || "medium"]));
    const matches = Object.keys(rnaLabels).every((key) => settings[key] === valueToLevel(targets[key]));
    if (!matches) return toast("Montaj kilitli. Önce üç RNA sinyal parametresini hedef aralığına getir.", "warning");
    state.actionPending = true;
    try {
        const result = await api.assembleGenome(sampleId, settings);
        if (result.playerData) state.player = result.playerData;
        state.selectedDnaId = sampleId;
        if (result.success) {
            state.selectedAssemblyId = result.assembly.id;
            state.geneticsSampleId = sampleId;
            state.geneticsStage = "assembled";
            renderView({ soft: true });
            toast("Sanal genom montajı kaydedildi. Biyoreaktör aşaması açıldı.", "success", 4500);
        } else {
            renderView();
            toast(result.message || "Genom montajı tamamlanamadı.", "error");
        }
    } catch (error) {
        toast("Genom montajı kaydedilemedi.", "error");
    } finally {
        state.actionPending = false;
    }
}

async function startIncubation(assemblyId) {
    if (state.actionPending) return;
    const draft = state.incubationDraft?.assemblyId === assemblyId ? state.incubationDraft : null;
    const settings = { ...(draft?.values || {}) };
    if (draft?.targets) settings.scenarioTargets = { ...draft.targets };
    const assemblyForCost = state.player.genomeAssemblies.find((item) => item.id === assemblyId);
    const speciesForCost = speciesById(assemblyForCost?.speciesId);
    const baseIncubationCost = Math.round((600 + (speciesForCost?.gci || 1) * 210) * 100);
    if (draft?.scenarioCost) settings.scenarioCost = Math.max(0, Number(draft.scenarioCost) - baseIncubationCost);
    const parameterKeys = ["thermal", "nutrient", "pace"];
    if (draft?.targets) {
        const firstOutsideBand = parameterKeys.findIndex((key) => Math.abs(Number(draft.values?.[key] ?? 50) - Number(draft.targets[key] ?? 50)) > 8);
        if (firstOutsideBand >= 0) {
            state.incubationDraft.step = firstOutsideBand;
            renderView();
            toast("Önce her ayarı kendi hedef bandına getir. Turuncu ayar yeşile dönmeden deney başlatılamaz.", "warning", 3600);
            return;
        }
    }
    parameterKeys.forEach((key) => {
        const currentInput = viewRoot.querySelector(`[data-inc-setting="${key}"]`);
        if (currentInput) settings[key] = Number(currentInput.value);
        if (!Number.isFinite(settings[key])) settings[key] = 60;
    });
    state.actionPending = true;
    try {
        const result = await api.startIncubation(assemblyId, settings);
        if (result.playerData) state.player = result.playerData;
        if (result.success) {
            if (draft) draft.used = true;
            state.selectedAssemblyId = assemblyId;
            navigate("incubation");
            toast(result.message || "Biyoreaktör döngüsü başladı.");
            startIncubationTicker();
        } else {
            renderView();
            toast(result.message || "Biyoreaktör başlatılamadı.", "error");
        }
    } catch (error) {
        toast("Biyoreaktör kaydı başlatılamadı.", "error");
    } finally {
        state.actionPending = false;
    }
}

function startIncubationTicker() {
    if (state.incubationTimer) clearInterval(state.incubationTimer);
    state.incubationCompleting = false;
    state.incubationRetryAt = 0;
    state.incubationTimer = setInterval(async () => {
        const active = state.player?.activeIncubation;
        if (!active) {
            clearInterval(state.incubationTimer);
            state.incubationTimer = null;
            state.incubationCompleting = false;
            return;
        }
        const elapsed = Date.now() - active.startedAt;
        const progress = Math.min(100, Math.max(0, elapsed / Math.max(1, active.durationMs) * 100));
        const remaining = Math.max(0, Math.ceil((active.endsAt - Date.now()) / 1000));
        const fill = document.getElementById("incubation-progress-fill");
        const percent = document.getElementById("incubation-percent");
        const remainingEl = document.getElementById("incubation-remaining");
        const status = document.getElementById("incubation-status");
        if (fill) fill.style.width = `${progress}%`;
        if (percent) percent.textContent = `${Math.floor(progress)}%`;
        if (remainingEl) remainingEl.textContent = `${remaining} sn`;
        const phaseState = getDevelopmentPhase(progress);
        if (status) status.textContent = phaseState.phase.label;
        const phaseLabel = document.getElementById("development-phase-label");
        const phaseDetail = document.getElementById("development-phase-detail");
        const phaseIndex = document.getElementById("development-stage-index");
        const phaseProgress = document.getElementById("development-stage-progress");
        const scene = document.getElementById("development-scene");
        if (phaseLabel) phaseLabel.textContent = phaseState.phase.label;
        if (phaseDetail) phaseDetail.textContent = phaseState.phase.detail;
        if (phaseIndex) phaseIndex.textContent = `AŞAMA ${String(phaseState.index + 1).padStart(2, "0")} / 05`;
        if (phaseProgress) phaseProgress.textContent = `Aşama içi ilerleme ${Math.floor(phaseState.phaseProgress)}%`;
        if (scene) scene.dataset.stage = String(phaseState.index);
        viewRoot.querySelectorAll("[data-development-phase]").forEach((node) => {
            const index = Number(node.dataset.developmentPhase);
            node.classList.toggle("complete", index < phaseState.index);
            node.classList.toggle("current", index === phaseState.index);
            node.classList.toggle("pending", index > phaseState.index);
            const number = node.querySelector(".development-phase-number");
            if (number) number.textContent = index < phaseState.index ? "✓" : String(index + 1).padStart(2, "0");
        });
        if (Date.now() < active.endsAt || state.incubationCompleting || Date.now() < state.incubationRetryAt) return;
        state.incubationCompleting = true;
        try {
            const result = await api.completeIncubation();
            if (result.playerData) state.player = result.playerData;
            if (result.pending) {
                state.incubationRetryAt = Date.now() + Math.max(250, Number(result.remainingMs) || 250);
                return;
            }
            if (result.success || result.completed) {
                clearInterval(state.incubationTimer);
                state.incubationTimer = null;
                state.incubationRetryAt = 0;
                if (state.view === "minigames" && state.activeMinigame) renderResources(); else renderView({ soft: true });
                toast(result.report?.success ? `${result.report.speciesName} simülasyonu tamamlandı.` : result.report?.summary || result.message || "Gelişim raporu kaydedildi.", result.report?.success ? "success" : "warning", 6000);
                return;
            }
            throw new Error(result.message || "Gelişim sonucu doğrulanamadı.");
        } catch (error) {
            state.incubationRetryAt = Date.now() + 3000;
            if (Date.now() - state.incubationLastErrorAt > 10000) {
                state.incubationLastErrorAt = Date.now();
                toast(`Gelişim sonucu alınamadı; yeniden denenecek. ${error.message || ""}`.trim(), "error", 6000);
            }
        } finally {
            state.incubationCompleting = false;
        }
    }, 250);
}

function routeAction(action, element) {
    if (action === "resolve-field-event") return resolveFieldEventChoice(element.dataset.choice);
    if (action === "open-home") return navigate("home");
    if (action === "start-tour") return startTour();
    if (action === "open-minigames") { state.activeMinigame = null; return navigate("minigames"); }
    if (action === "start-minigame") { state.activeMinigame = element.dataset.game; return navigate("minigames"); }
    if (action === "focus-sites") { document.querySelector(".expedition-map-marker")?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    if (action === "select-health-condition") {
        const condition = element.dataset.condition;
        if (!healthGeneticsCases[condition]) return;
        state.healthGeneticsCondition = condition;
        state.healthGeneticsQuiz = null;
        return renderView();
    }
    if (action === "answer-health-quiz") {
        const condition = state.healthGeneticsCondition || "cystic-fibrosis";
        const list = healthGeneticsQuizzes[condition] || [];
        const index = Number(element.dataset.q);
        if (!Number.isInteger(index) || !list[index]) return;
        const quiz = state.healthGeneticsQuiz || { answers: {} };
        if (quiz.answers[index]) return;
        quiz.answers[index] = element.dataset.answer;
        state.healthGeneticsQuiz = quiz;
        const before = viewRoot.scrollTop;
        renderView();
        viewRoot.scrollTop = before;
        return;
    }
    if (action === "open-audio-settings") return openAudioSettings();
    if (action === "play-species-audio") {
        const speciesId = element.dataset.speciesId;
        if (!audioEngine?.playCreature(speciesId)) toast("Bu tür için henüz ses dosyası eklenmemiş. assets/audio/creatures klasörüne tür kimliğiyle bir MP3 koyabilirsin.", "warning", 3600);
        return;
    }
    if (action === "audio-test-click") return;
    if (action === "audio-test-success") { audioEngine?.playEffect("success"); return; }
    if (action === "audio-test-error") { audioEngine?.playEffect("error"); return; }
    if (action === "audio-preview-music") {
        if (!audioEngine?.previewBackground()) toast("Bu bölüm için henüz arka plan müziği bulunamadı. İlgili assets/audio/background klasörüne MP3 ekle.", "warning", 3600);
        return;
    }
    if (action === "audio-stop-music") { audioEngine?.stopBackground(); return; }
    if (["open-expedition", "open-archive", "open-comparative", "open-zoopedia", "open-genetics", "open-incubation", "open-database", "open-logs", "open-laboratory", "open-molecular", "open-genome-library"].includes(action) && overlayRoot.innerHTML) closeOverlay();
    if (action === "toggle-expedition-filters") {
        state.expeditionFiltersOpen = !state.expeditionFiltersOpen;
        renderView();
        return;
    }
    if (action === "set-expedition-filter") {
        const filter = ["all", "cenozoic", "mesozoic"].includes(element.dataset.filter) ? element.dataset.filter : "all";
        state.expeditionMapFilter = filter;
        const inCurrentGroup = state.sites[state.fieldSiteIndex]?.eraGroup === filter;
        if (filter !== "all" && !inCurrentGroup) state.fieldSiteIndex = Math.max(0, state.sites.findIndex((item) => item.eraGroup === filter));
        state.expeditionFiltersOpen = false;
        renderView();
        return;
    }
    if (action === "expedition-map-zoom") {
        const mode = element.dataset.mode;
        if (mode === "reset") state.expeditionMapZoom = 1;
        else state.expeditionMapZoom = Math.max(1, Math.min(1.8, (Number(state.expeditionMapZoom) || 1) + (mode === "in" ? 0.1 : -0.1)));
        renderView();
        return;
    }
    if (action === "field-site-prev" || action === "field-site-next" || action === "field-site-go") {
        const maxIndex = Math.max(0, state.sites.length - 1);
        const targetIndex = action === "field-site-go" ? Number(element.dataset.index) : (Number(state.fieldSiteIndex) || 0) + (action === "field-site-next" ? 1 : -1);
        state.fieldSiteIndex = Math.max(0, Math.min(maxIndex, Number.isFinite(targetIndex) ? targetIndex : 0));
        renderView();
        return;
    }
    if (action === "run-expedition") return runExpedition(element.dataset.siteId);
    if (action === "select-field-step") return selectFieldStep(element.dataset.stepId);
    if (action === "investigate-field-marker") {
        const guide = state.expeditionGuide;
        const stepId = element.dataset.stepId;
        const markerId = element.dataset.markerId;
        if (!guide || guide.activeStep !== stepId || !markerId) return;
        guide.discoveries ||= { strata: [], surface: [], preservation: [] };
        guide.discoveries[stepId] ||= [];
        const position = guide.markerPositions?.[markerId];
        if (!position) return toast("Bu bulgunun koordinatı okunamadı; alanı tekrar tara.", "warning");
        const col = Math.max(0, Math.min(5, Math.floor(position.left / 100 * 6)));
        const row = Math.max(0, Math.min(3, Math.floor(position.top / 100 * 4)));
        const coverage = guide.coverage?.[stepId] || [];
        const scannedNearMarker = coverage.some((cell) => Math.abs((cell % 6) - col) + Math.abs(Math.floor(cell / 6) - row) <= 1);
        if (!scannedNearMarker) {
            return toast("Bulguyu seçmeden önce tarayıcıyı koordinatın üstünden veya komşu hücresinden geçir.", "warning", 2800);
        }
        if (!guide.discoveries[stepId].includes(markerId)) guide.discoveries[stepId].push(markerId);
        if (stepId === "preservation") {
            guide.preservationAnswers ||= {};
            guide.preservationOrder ||= [];
        }
        renderExpeditionGuide();
        toast(stepId === "preservation" ? "Koruma kanıtı açıldı. İlgili karar kartını değerlendir." : "Saha bulgusu tarama kanıtıyla günlüğe eklendi.", "success", 2400);
        return;
    }
    if (action === "preservation-page") {
        const guide = state.expeditionGuide;
        const pageIndex = Number(element.dataset.pageIndex);
        const pageCount = Object.keys(PRESERVATION_DECISIONS).length;
        if (!guide || guide.activeStep !== "preservation" || !Number.isInteger(pageIndex) || pageIndex < 0 || pageIndex >= pageCount) return;
        guide.preservationPage = pageIndex;
        renderExpeditionGuide({ preserveScroll: true });
        return;
    }
    if (action === "choose-preservation-answer") {
        const guide = state.expeditionGuide;
        const markerId = element.dataset.markerId;
        const answerId = element.dataset.answerId;
        const expected = PRESERVATION_UI_CORRECT[markerId];
        if (!guide || guide.activeStep !== "preservation" || !expected || !(guide.discoveries?.preservation || []).includes(markerId)) return;
        if (guide.preservationAnswers?.[markerId] === expected) return;
        if (answerId !== expected) return toast("Bu karar numuneye ek risk oluşturabilir. Kanıt açıklamasını yeniden incele.", "warning", 2600);
        guide.preservationAnswers ||= {};
        guide.preservationAnswers[markerId] = answerId;
        guide.preservationPage = Math.max(0, Object.keys(PRESERVATION_DECISIONS).findIndex((id) => id === markerId));
        renderExpeditionGuide({ preserveScroll: true });
        return toast("Doğru koruma kararı kaydedildi.", "success", 1800);
    }
    if (action === "choose-preservation-order-step") {
        const guide = state.expeditionGuide;
        const orderId = element.dataset.orderId;
        if (!guide || guide.activeStep !== "preservation" || !PRESERVATION_UI_ORDER.includes(orderId)) return;
        if (!preservationAnswersComplete(guide.preservationAnswers)) return toast("Önce üç kanıt kararını tamamla.", "warning");
        guide.preservationOrder ||= [];
        if (guide.preservationOrder.includes(orderId) || guide.preservationOrder.length >= 3) return;
        const expected = PRESERVATION_UI_ORDER[guide.preservationOrder.length];
        if (orderId !== expected) {
            guide.preservationOrder = [];
            renderExpeditionGuide({ preserveScroll: true });
            return toast("Sıra doğru değil. İşlem sırası sıfırlandı; yeniden dene.", "warning", 2600);
        }
        guide.preservationOrder.push(orderId);
        renderExpeditionGuide({ preserveScroll: true });
        if (guide.preservationOrder.length === 3) return toast("Koruma protokolü tamamlandı. Gözlemi kaydedebilirsin.", "success", 2600);
        return toast("Sıra adımı kaydedildi.", "success", 1500);
    }
    if (action === "excavation-hit-cell") return hitExcavationCell(element.dataset.cellIndex);
    if (action === "restart-excavation") return restartExcavation();
    if (action === "save-field-observation") return saveFieldObservation(element.dataset.stepId);
    if (action === "collect-expedition") return collectGuidedExpedition(element.dataset.siteId);
    if (action === "open-profile") return openProfileEditor();
    if (action === "select-profile-avatar") return selectProfileAvatar(element);
    if (action === "open-reset") return openResetConfirmation();
    if (action === "confirm-reset") return resetResearchData();
    if (action === "save-profile") return saveProfile();
    if (action === "choose-profile-image") return chooseProfileImage();
    if (action === "remove-profile-image") return removeProfileImage();
    if (action === "select-species-image") return selectSpeciesGalleryImage(element);
    if (action === "open-relative-study-for-species") {
        const specimen = identifiedSpecimens().find((item) => item.speciesId === element.dataset.speciesId);
        if (!specimen) return toast("Önce bu türün fosil numunesini tanımlamalısın.", "warning");
        state.selectedSpecimenId = specimen.id;
        state.visitedPaleoPedia = true;
        closeOverlay();
        navigate("comparative");
        return;
    }
    if (action === "open-expedition") return navigate("expedition");
    if (action === "open-laboratory") return navigate("laboratory");
    if (action === "open-molecular") { if (element?.dataset.id) state.molecularSpecimenId = element.dataset.id; return navigate("molecular"); }
    if (action === "open-genome-library") return navigate("genomeLibrary");
    if (action === "open-lab-station") { const target = element.dataset.view; if (["archive", "molecular", "genetics", "genomeLibrary", "comparative", "incubation"].includes(target)) return navigate(target); }
    if (action === "run-molecular-analysis") return runMolecularAnalysis(element.dataset.id);
    if (action === "open-archive") return navigate("archive");
    if (action === "open-comparative") {
        if (element?.dataset.id) state.selectedSpecimenId = element.dataset.id;
        if (identifiedSpecimens().length && !state.visitedPaleoPedia) {
            navigate("database");
            toast("Önce PaleoPedia'da fosil dosyasını incele. Sonraki adımda yaşayan referanslar açılacak.", "warning", 5600);
            return;
        }
        return navigate("comparative");
    }
    if (action === "open-zoopedia") return navigate("zoopedia");
    if (action === "select-base") {
        const before = viewRoot.scrollTop;
        state.selectedDnaId = element.dataset.sampleId;
        state.selectedBaseIndex = Number(element.dataset.index);
        state.sequenceWindowStart = Math.floor(state.selectedBaseIndex / 12) * 12;
        renderView();
        viewRoot.scrollTop = before;
        viewRoot.querySelector(`.dna-grid [data-action="select-base"][data-index="${state.selectedBaseIndex}"]`)?.focus({ preventScroll: true });
        return;
    }
    if (action === "choose-base") {
        const sampleId = element.dataset.sampleId;
        const sample = state.player.dnaSamples.find((item) => item.id === sampleId);
        const index = Number(state.selectedBaseIndex);
        if (!sample || !Number.isInteger(index)) return;
        return editBaseAt(sampleId, index, element.dataset.base);
    }
    if (action === "sequence-window-prev" || action === "sequence-window-next") {
        const sample = selectedDnaSample();
        if (!sample) return;
        const maxStart = Math.max(0, Math.floor((sample.currentSequence.length - 1) / 12) * 12);
        state.sequenceWindowStart = Math.max(0, Math.min(maxStart, (state.sequenceWindowStart || 0) + (action === "sequence-window-next" ? 12 : -12)));
        state.selectedBaseIndex = null;
        return renderView();
    }
    if (action === "sequence-next-mismatch") {
        const sample = selectedDnaSample();
        if (!sample) return;
        const reference = [...sample.referenceSequence];
        const sequence = [...sample.currentSequence];
        let next = sequence.findIndex((base, index) => index > (state.selectedBaseIndex ?? -1) && !isComplementaryPair(reference[index], base));
        if (next < 0) next = sequence.findIndex((base, index) => !isComplementaryPair(reference[index], base));
        if (next >= 0) {
            state.selectedBaseIndex = next;
            state.sequenceWindowStart = Math.floor(next / 12) * 12;
            return renderView();
        }
        return toast("Uyuşmazlık kalmadı.");
    }
    if (action === "choose-reference-fasta") return document.getElementById("dna-fasta-input")?.click();
    if (action === "open-thylacine-source") return api.openThylacineSource().catch(() => toast("NCBI referans sayfası açılamadı.", "error"));
    if (action === "set-base") return editBaseAt(element.dataset.sampleId, Number(element.dataset.index), element.dataset.base);
    if (action === "open-genetics") {
        if (element?.dataset.dnaId) state.selectedDnaId = element.dataset.dnaId;
        if (!(state.player?.dnaSamples || []).length) {
            navigate("archive");
            toast("Önce referans örneğini kaydet ve sentetik DNA kaydı oluştur.", "warning", 5600);
            return;
        }
        return navigate("genetics");
    }
    if (action === "open-dna-rna-help") return openDnaRnaHelp();
    if (action === "open-incubation") {
        if (element?.dataset.assemblyId) state.selectedAssemblyId = element.dataset.assemblyId;
        return navigate("incubation");
    }
    if (action === "open-database") return navigate("database");
    if (action === "inspect-species") {
        const found = identifiedSpecimens().find((item) => item.speciesId === element.dataset.id);
        if (found) {
            state.selectedSpecimenId = found.id;
            state.visitedPaleoPedia = true;
            renderResources();
        }
        return openSpeciesDetails(element.dataset.id);
    }
    if (action === "open-logs") return navigate("logs");
    if (action === "focus-sites") return document.getElementById("field-sites")?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (action === "focus-rna") return document.getElementById("rna-panel")?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (action === "select-specimen") {
        state.selectedSpecimenId = element.dataset.id;
        renderView();
        return;
    }
    if (action === "scan-specimen") return runScan(element.dataset.id);
    if (action === "scan-result-research") {
        const id = element.dataset.id;
        closeOverlay();
        state.selectedSpecimenId = id;
        if (!state.visitedPaleoPedia) {
            navigate("database");
            toast("Fosil tanımlandı. Önce PaleoPedia dosyasını açıp kanıtlarını gözden geçir.", "warning", 5600);
            return;
        }
        navigate("comparative");
        return;
    }
    if (action === "extract-dna") return extractDna(element.dataset.id);
    if (action === "study-relative") return studyRelative(element.dataset.specimenId, element.dataset.relativeId);
    if (action === "collect-reference-sample") return collectReferenceSample(element.dataset.specimenId, element.dataset.relativeId, element.dataset.source || "field");
    if (action === "review-relative") return studyRelative(element.dataset.specimenId, element.dataset.relativeId, true);
    if (action === "open-relative-evidence") return openRelativeEvidence(element.dataset.evidenceId);
    if (action === "answer-relative-mini") return answerRelativeMiniGame(element.dataset.evidenceId, Number(element.dataset.answer));
    if (action === "close-relative-evidence") { if (state.relativeStudy) { state.relativeStudy.opened = null; renderRelativeStudyDialog(); } return; }
    if (action === "record-relative-evidence") return recordRelativeEvidence(element.dataset.evidenceId);
    if (action === "relative-report-prev" || action === "relative-report-next" || action === "relative-report-index") {
        const job = state.relativeStudy;
        if (!job) return;
        const specimen = state.player.specimens.find((item) => item.id === job.specimenId);
        const species = specimen ? speciesById(specimen.speciesId) : null;
        const relative = species?.relatives?.find((item) => item.id === job.relativeId);
        const tasks = species && relative ? buildEvidenceResearchTasks(species, relative, specimen) : [];
        if (!tasks.length || (!job.archived && job.recorded.length < tasks.length)) return;
        const currentPage = Math.max(0, Math.min(tasks.length - 1, Number(job.reportPageIndex) || 0));
        const requestedPage = action === "relative-report-prev" ? currentPage - 1 : action === "relative-report-next" ? currentPage + 1 : Number(element.dataset.index);
        job.reportPageIndex = Math.max(0, Math.min(tasks.length - 1, Number.isFinite(requestedPage) ? requestedPage : currentPage));
        return renderRelativeStudyDialog();
    }
    if (action === "complete-relative-study") return completeRelativeStudy();
    if (action === "close-relative-study") { state.relativeStudy = null; return closeOverlay(); }
    if (action === "undo-base-edit") return undoLastBaseEdit();
    if (action === "go-dna-validation") { state.geneticsStage = "validate"; renderView({ soft: true }); return; }
    if (action === "answer-rna-mini") return answerRnaMiniGame(element.dataset.answer);
    if (action === "back-to-rna-signal") { state.geneticsStage = "signal"; state.rnaSignalStep = 0; renderView({ soft: true }); return; }
    if (action === "validate-sequence") return validateSequence(element.dataset.id);
    if (action === "assemble-genome") return assembleGenome(element.dataset.id);
    if (action === "explain-inc-setting") return openIncubationSettingHelp(element.dataset.setting);
    if (action === "open-image-credit") return openImageCredit(element.dataset.url);
    if (action === "open-source-url") return openSourceUrl(element.dataset.url);
    if (action === "incubation-step-next") {
        if (!state.incubationDraft) return;
        const currentInput = viewRoot.querySelector("[data-inc-setting]");
        if (currentInput) state.incubationDraft.values[currentInput.dataset.incSetting] = Number(currentInput.value);
        const key = currentInput?.dataset.incSetting;
        const target = key ? Number(state.incubationDraft.targets?.[key] ?? 50) : 50;
        const value = key ? Number(state.incubationDraft.values[key] ?? 50) : 50;
        if (Math.abs(value - target) > 8) return toast("Önce bu ayarı hedef bandına getir. Değer doğru aralıkta olduğunda sonraki karar açılır.", "warning", 3000);
        state.incubationDraft.step = Math.min(2, state.incubationDraft.step + 1);
        renderView({ soft: true });
        return;
    }
    if (action === "incubation-step-prev") {
        if (!state.incubationDraft) return;
        const currentInput = viewRoot.querySelector("[data-inc-setting]");
        if (currentInput) state.incubationDraft.values[currentInput.dataset.incSetting] = Number(currentInput.value);
        state.incubationDraft.step = Math.max(0, state.incubationDraft.step - 1);
        renderView({ soft: true });
        return;
    }
    if (action === "start-incubation") return startIncubation(element.dataset.assemblyId);
    if (action === "close-overlay") return closeOverlay();
}

function updateFieldScanFromPointer(event) {
    const session = state.fieldScan;
    const guide = state.expeditionGuide;
    if (!session || !guide || !session.pad.isConnected) return;
    const grid = session.pad.querySelector(".field-scan-grid");
    const reticle = session.pad.querySelector("[data-field-reticle]");
    if (!grid) return;
    const rect = grid.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const localX = Math.max(0, Math.min(rect.width - 1, event.clientX - rect.left));
    const localY = Math.max(0, Math.min(rect.height - 1, event.clientY - rect.top));
    const column = Math.max(0, Math.min(5, Math.floor(localX / rect.width * 6)));
    const row = Math.max(0, Math.min(3, Math.floor(localY / rect.height * 4)));
    const cellIndex = row * 6 + column;
    const stepId = session.stepId;
    if (guide.activeStep !== stepId || guide.completed.includes(stepId)) return;
    const coverage = guide.coverage[stepId] || (guide.coverage[stepId] = []);
    const addCell = (x, y) => {
        const index = y * 6 + x;
        if (!coverage.includes(index)) coverage.push(index);
    };
    if (Number.isInteger(session.lastCol) && Number.isInteger(session.lastRow)) {
        let x = session.lastCol;
        let y = session.lastRow;
        const dx = Math.abs(column - x);
        const sx = x < column ? 1 : -1;
        const dy = -Math.abs(row - y);
        const sy = y < row ? 1 : -1;
        let error = dx + dy;
        while (true) {
            addCell(x, y);
            if (x === column && y === row) break;
            const twiceError = 2 * error;
            if (twiceError >= dy) { error += dy; x += sx; }
            if (twiceError <= dx) { error += dx; y += sy; }
        }
    } else {
        addCell(column, row);
    }
    session.lastCol = column;
    session.lastRow = row;
    session.pad.querySelectorAll("[data-field-cell]").forEach((cell) => {
        cell.classList.toggle("covered", coverage.includes(Number(cell.dataset.fieldCell)));
        cell.classList.toggle("scan-current", Number(cell.dataset.fieldCell) === cellIndex);
    });
    if (reticle) {
        reticle.style.left = `${Math.max(0, Math.min(100, localX / rect.width * 100))}%`;
        reticle.style.top = `${Math.max(0, Math.min(100, localY / rect.height * 100))}%`;
        reticle.classList.add("active");
    }
    const countNode = session.pad.querySelector("[data-field-count]");
    const signalNode = session.pad.querySelector("[data-field-signal]");
    if (countNode) countNode.textContent = `${coverage.length}/24`;
    if (signalNode) signalNode.textContent = `${Math.min(99, 14 + coverage.length * 3)}%`;
    const discoveries = guide.discoveries?.[stepId] || [];
    session.pad.querySelectorAll("[data-action='investigate-field-marker']").forEach((marker) => {
        const markerX = Number(marker.dataset.markerLeft);
        const markerY = Number(marker.dataset.markerTop);
        const markerColumn = Math.max(0, Math.min(5, Math.floor(markerX / 100 * 6)));
        const markerRow = Math.max(0, Math.min(3, Math.floor(markerY / 100 * 4)));
        const revealed = discoveries.includes(marker.dataset.markerId) || coverage.some((cell) => Math.abs((cell % 6) - markerColumn) + Math.abs(Math.floor(cell / 6) - markerRow) <= 1);
        const discovered = discoveries.includes(marker.dataset.markerId);
        marker.classList.toggle("signal-hidden", !revealed);
        marker.classList.toggle("discovered", discovered);
        marker.disabled = !revealed || discovered;
        const label = marker.querySelector("small");
        if (label) label.textContent = discovered ? `${marker.dataset.markerLabel} bulundu` : revealed ? marker.dataset.markerLabel : "SİNYAL ARANIYOR";
        marker.setAttribute("aria-label", revealed ? `${marker.dataset.markerLabel} bulgusunu incele` : "Tarama ile bulunacak gizli sinyal");
    });
    const dialog = session.pad.closest(".field-lab-dialog");
    const percentNode = dialog?.querySelector("[data-field-percent]");
    const progress = dialog?.querySelector("[data-field-progress-fill]");
    const saveButton = dialog?.querySelector("[data-action='save-field-observation']");
    const feedback = dialog?.querySelector("[data-field-feedback]");
    const status = dialog?.querySelector(".field-instrument-status");
    const percent = Math.round(coverage.length / 24 * 100);
    const requirements = { strata: 2, surface: 3, preservation: 3 };
    const objectiveTarget = requirements[stepId] || 2;
    const objectivesComplete = discoveries.length >= objectiveTarget;
    const isPreservation = stepId === "preservation";
    const answersComplete = isPreservation && preservationAnswersComplete(guide.preservationAnswers);
    const orderComplete = isPreservation && preservationOrderComplete(guide.preservationOrder);
    const protocolComplete = !isPreservation || (answersComplete && orderComplete);
    const readyToSave = coverage.length >= 8 && objectivesComplete && protocolComplete;
    const coverageCount = dialog?.querySelector("[data-field-coverage-count]");
    if (coverageCount) coverageCount.textContent = `${coverage.length}/24`;
    if (percentNode) percentNode.textContent = `${percent}%`;
    if (progress) progress.style.width = `${percent}%`;
    if (saveButton) saveButton.disabled = !readyToSave || Boolean(state.fieldObservationPending) || guide.completed.includes(stepId);
    if (status) {
        status.textContent = readyToSave ? "KAYDA HAZIR" : coverage.length < 8 ? "TARAMA GEREKLİ" : !objectivesComplete ? "KANIT ARANIYOR" : isPreservation && !answersComplete ? "KARAR GEREKLİ" : isPreservation && !orderComplete ? "SIRA GEREKLİ" : "KAYIT KONTROLÜ";
        status.classList.toggle("ready", readyToSave);
        status.classList.toggle("live", !readyToSave);
    }
    if (feedback) {
        feedback.textContent = readyToSave
            ? `${coverage.length}/24 hücre, ${discoveries.length}/${objectiveTarget} kanıt, ${isPreservation ? "3/3 karar ve 3/3 işlem sırası" : "görev hedefi"} tamam. Gözlemi kaydedebilirsin.`
            : coverage.length < 8
                ? `${coverage.length}/24 hücre tarandı; kaydetmek için en az 8 farklı hücre gerekli.`
                : !objectivesComplete
                    ? `${coverage.length}/24 hücre tarandı; görev bulguları ${discoveries.length}/${objectiveTarget}. Haritadaki kalan işaretleri bul.`
                    : isPreservation && !answersComplete
                        ? `Alan taraması ${coverage.length}/24, kanıt ${discoveries.length}/3. Koruma kararları ${Object.values(guide.preservationAnswers || {}).filter(Boolean).length}/3; karar kartlarını tamamla.`
                        : isPreservation && !orderComplete
                            ? `Üç koruma kararı tamam. İşlem sırası ${(guide.preservationOrder || []).length}/3; sıralamayı tamamla.`
                            : "Görev hedefleri doğrulanıyor.";
    }
}

document.addEventListener("pointerdown", (event) => {
    if (event.target.closest("[data-action='investigate-field-marker']")) return;
    const pad = event.target.closest("[data-field-pad]");
    if (!pad || event.button !== 0 || !state.expeditionGuide) return;
    event.preventDefault();
    state.fieldScan = { pad, stepId: pad.dataset.stepId, pointerId: event.pointerId, lastCol: null, lastRow: null };
    state.fieldScanActive = true;
    pad.classList.add("scanning-active");
    updateFieldScanFromPointer(event);
});

document.addEventListener("pointerdown", (event) => {
    const tile = event.target.closest("[data-drag-base]");
    if (!tile || tile.disabled || state.view !== "genetics" || event.button !== 0) return;
    event.preventDefault();
    state.baseDrag = { base: tile.dataset.dragBase, sampleId: tile.dataset.sampleId, originX: event.clientX, originY: event.clientY, active: false, tile, over: null };
});

document.addEventListener("pointermove", (event) => {
    if (state.fieldScan) updateFieldScanFromPointer(event);
    const drag = state.baseDrag;
    if (!drag) return;
    const distance = Math.hypot(event.clientX - drag.originX, event.clientY - drag.originY);
    if (!drag.active && distance > 5) {
        drag.active = true;
        drag.tile.classList.add("dragging");
        document.body.classList.add("nucleotide-dragging");
        const ghost = document.createElement("div");
        ghost.className = `pn-drag-ghost base-${drag.base.toLowerCase()}`;
        ghost.innerHTML = `<strong>${esc(drag.base)}</strong><span>${({ A: "Adenin", C: "Sitozin", G: "Guanin", T: "Timin" })[drag.base]}</span>`;
        ghost.dataset.pnDragGhost = "true";
        document.body.appendChild(ghost);
    }
    if (!drag.active) return;
    const ghost = document.querySelector("[data-pn-drag-ghost]");
    if (ghost) { ghost.style.left = `${event.clientX + 16}px`; ghost.style.top = `${event.clientY + 16}px`; }
    const under = document.elementFromPoint(event.clientX, event.clientY);
    const target = under?.closest("[data-drop-base-index]") || null;
    if (drag.over && drag.over !== target) drag.over.classList.remove("drop-ready");
    drag.over = target;
    if (target && target.dataset.dropSampleId === drag.sampleId && !target.disabled) target.classList.add("drop-ready");
});

document.addEventListener("pointerup", async (event) => {
    if (state.fieldScan) {
        state.fieldScan.pad?.classList.remove("scanning-active");
        state.fieldScan.pad?.querySelectorAll(".scan-current").forEach((cell) => cell.classList.remove("scan-current"));
        state.fieldScan.pad?.querySelector("[data-field-reticle]")?.classList.remove("active");
        state.fieldScan = null;
        state.fieldScanActive = false;
    }
    const drag = state.baseDrag;
    if (!drag) return;
    const under = document.elementFromPoint(event.clientX, event.clientY);
    const target = drag.active ? under?.closest("[data-drop-base-index]") : null;
    if (drag.active) {
        event.preventDefault();
        state.ignoreNextBaseClick = true;
        setTimeout(() => { state.ignoreNextBaseClick = false; }, 0);
    }
    drag.tile.classList.remove("dragging");
    viewRoot.querySelectorAll(".drop-ready").forEach((node) => node.classList.remove("drop-ready"));
    document.querySelector("[data-pn-drag-ghost]")?.remove();
    document.body.classList.remove("nucleotide-dragging");
    state.baseDrag = null;
    if (!drag.active) return;
    if (!target || target.dataset.dropSampleId !== drag.sampleId || target.disabled) {
        toast("Bazı örnek okuma şeridindeki vurgulu hedef hücreye bırak.", "warning");
        return;
    }
    await editBaseAt(drag.sampleId, Number(target.dataset.dropBaseIndex), drag.base);
});

document.addEventListener("pointercancel", () => {
    if (state.fieldScan?.pad?.isConnected) {
        state.fieldScan.pad.classList.remove("scanning-active");
        state.fieldScan.pad.querySelectorAll(".scan-current").forEach((cell) => cell.classList.remove("scan-current"));
        state.fieldScan.pad.querySelector("[data-field-reticle]")?.classList.remove("active");
    }
    if (state.baseDrag?.tile) state.baseDrag.tile.classList.remove("dragging");
    viewRoot.querySelectorAll(".drop-ready").forEach((node) => node.classList.remove("drop-ready"));
    document.querySelector("[data-pn-drag-ghost]")?.remove();
    document.body.classList.remove("nucleotide-dragging");
    state.fieldScan = null;
    state.fieldScanActive = false;
    state.baseDrag = null;
});

document.addEventListener("click", (event) => {
    if (state.ignoreNextBaseClick && event.target.closest("[data-action='select-base'], [data-action='choose-base']")) {
        event.preventDefault();
        return;
    }
    const nav = event.target.closest("[data-view]");
    if (nav) {
        if (nav.dataset.view === "comparative" && identifiedSpecimens().length && !state.visitedPaleoPedia) {
            navigate("database");
            toast("Önce PaleoPedia'da keşfedilen fosil dosyasını aç. Ardından yaşayan referansı araştırabilirsin.", "warning", 5600);
            return;
        }
        if (nav.dataset.view === "genetics" && !(state.player?.dnaSamples || []).length) {
            navigate("archive");
            toast("Genetik laboratuvarı, referans örneği toplandıktan ve sentetik DNA kaydı oluşturulduktan sonra açılır.", "warning", 5600);
            return;
        }
        navigate(nav.dataset.view);
        return;
    }
    const actionElement = event.target.closest("[data-action]");
    if (actionElement) {
        event.preventDefault();
        routeAction(actionElement.dataset.action, actionElement);
        return;
    }
    if (event.target.classList.contains("dialog-backdrop")) closeOverlay();
});

document.addEventListener("change", async (event) => {
    const target = event.target;
    if (target.matches("[data-audio-setting]") && target.type === "checkbox") {
        audioEngine?.setSetting(target.dataset.audioSetting, target.checked);
        return;
    }
    if (target.matches("[data-molecular-specimen]")) {
        state.molecularSpecimenId = target.value;
        renderView();
        return;
    }
    if (target.matches("[data-archive-filter]")) {
        applyArchiveFilters();
        return;
    }
    if (target.id === "dna-fasta-input" && target.files?.[0]) {
        const file = target.files[0];
        try {
            const text = await file.text();
            const header = text.split(/\r?\n/).find((line) => line.trim().startsWith(">")) || file.name;
            const sequence = text.split(/\r?\n/).filter((line) => !line.trim().startsWith(">") && line.trim()).join("").replace(/\s+/g, "").toUpperCase();
            if (!sequence || !/^[ACGTN]+$/.test(sequence)) return toast("FASTA dosyasında yalnızca A, C, G, T bazlarından oluşan bir dizi gerekli. Belirsiz N bazları olan kaydı önce temizle.", "error", 6500);
            if (sequence.includes("N")) return toast("Bu laboratuvar egzersizi belirsiz N bazlarını henüz desteklemiyor. A/C/G/T içeren bir FASTA bölümü seç.", "warning", 6500);
            const sample = selectedDnaSample();
            if (!sample) return toast("Önce bir DNA kaydı seç.", "warning");
            if (sample.speciesId !== "thylacine") return toast("Bu kaynak şu anda Tazmanya kaplanı senaryosu için tanımlı. Eşleşen hedefin DNA kaydını seç.", "warning", 6500);
            if (sequence.length < 120) return toast("Kaynak dizi en az 120 baz içermeli.", "warning");
            const accession = (header.match(/\b(?:NC|FJ|KY)_?\d+(?:\.\d+)?\b/i) || [])[0] || "FASTA-IMPORT";
            if (!/NC_011944(?:\.1)?|FJ515780|FJ515781|THYLACINUS|THYLACINE/i.test(`${header} ${accession}`)) return toast("Bu kaynak Thylacine mitokondriyal referansı olarak eşleşmedi. NCBI NC_011944.1 FASTA kaydını kullan.", "error", 7000);
            const result = await api.importDnaReference(sample.id, { header, accession, sequence });
            if (result.playerData) state.player = result.playerData;
            if (!result.success) return toast(result.message || "Referans içe aktarılamadı.", "error");
            state.selectedDnaId = sample.id;
            state.selectedBaseIndex = 7;
            state.sequenceWindowStart = 0;
            state.dnaUndo = null;
            state.geneticsSampleId = sample.id;
            state.geneticsStage = "alignment";
            state.rnaSignalStep = 0;
            state.rnaQuizFeedback = null;
            renderView();
            toast(`Yayımlanmış referanstan 120 bp eğitim parçası yüklendi (${accession}). Okuma şeridindeki simüle edilmiş uyuşmazlıkları sürükle-bırak ile düzelt.`, "success", 7000);
        } catch (error) {
            toast("FASTA okunamadı. Dosyanın geçerli bir metin FASTA kaydı olduğundan emin ol.", "error");
        } finally {
            target.value = "";
        }
        return;
    }
    if (target.matches("[data-action='select-dna']")) {
        state.selectedDnaId = target.value;
        state.selectedBaseIndex = null;
        renderView();
        return;
    }
    if (target.matches("[data-action='select-target-specimen']")) {
        state.selectedSpecimenId = target.value;
        renderView();
        return;
    }
    if (target.matches("[data-action='select-assembly']")) {
        state.selectedAssemblyId = target.value;
        renderView();
        return;
    }
    const rnaKey = target.dataset.rnaKey;
    if (rnaKey) {
        const sample = selectedDnaSample();
        if (!sample || !Object.hasOwn(rnaLabels, rnaKey)) return;
        const keys = Object.keys(rnaLabels);
        const signature = Object.fromEntries(keys.map((key) => [key, sample.rnaSettings?.[key] || "medium"]));
        signature[rnaKey] = valueToLevel(target.value);
        sample.rnaSettings = { ...signature };
        updateRnaPreview();
        const requestSerial = ++state.rnaRequestSerial;
        api.updateRnaSettings(sample.id, signature).then((result) => {
            if (requestSerial !== state.rnaRequestSerial) return;
            if (!result?.success) {
                if (result?.playerData) state.player = result.playerData;
                const storedSample = state.player.dnaSamples.find((item) => item.id === sample.id);
                if (storedSample) sample.rnaSettings = { ...storedSample.rnaSettings };
                renderView();
                toast(result?.message || "RNA ayarları kaydedilemedi; son kayıt geri yüklendi.", "error");
                return;
            }
            if (result.playerData) state.player = result.playerData;
            const activeKey = keys[Math.max(0, Math.min(2, Number(state.rnaSignalStep) || 0))];
            if (state.geneticsStage === "signal" && rnaKey === activeKey) {
                const species = speciesById(sample.speciesId);
                const profile = state.player.comparativeProfiles?.[sample.speciesId];
                const researchedCount = studiedRelatives(sample.speciesId).length;
                const targets = getRnaModelTargets(species, profile, researchedCount);
                const correct = signature[rnaKey] === valueToLevel(targets[rnaKey]);
                if (correct) {
                    state.rnaSignalStep += 1;
                    if (state.rnaSignalStep >= keys.length) state.geneticsStage = "rna-complete";
                    renderView();
                    toast(state.geneticsStage === "rna-complete" ? "Üç sinyal hedefi de eşleşti. Montaj hazırlığı açıldı." : `${rnaLabels[rnaKey].title} hedefe ulaştı. Sonraki parametre açılıyor.`, "success", 3200);
                } else {
                    updateRnaPreview();
                    const feedback = document.getElementById("rna-save-feedback");
                    if (feedback) feedback.textContent = `Ayar kaydedildi: ${signature[rnaKey]}. Sinyal hedef aralığında değil; değeri değiştirip tekrar dene.`;
                }
            }
        }).catch(() => {
            if (requestSerial === state.rnaRequestSerial) toast("RNA ayarları kaydedilemedi.", "error");
        });
    }
});

document.addEventListener("input", (event) => {
    const input = event.target;
    if (input.matches("[data-audio-setting]") && input.type === "range") {
        audioEngine?.setSetting(input.dataset.audioSetting, Number(input.value));
        const output = overlayRoot.querySelector(`[data-audio-value="${input.dataset.audioSetting}"]`);
        if (output) output.textContent = `${input.value}%`;
        return;
    }
    if (input.matches("[data-archive-search]")) {
        applyArchiveFilters();
        return;
    }
    if (input.matches("[data-zoopedia-search-input]")) {
        const query = input.value.trim().toLocaleLowerCase("tr-TR");
        viewRoot.querySelectorAll("[data-zoopedia-card]").forEach((card) => {
            card.hidden = query.length > 0 && !card.dataset.searchText.includes(query);
        });
        return;
    }
    if (input.dataset.rnaKey) {
        updateRnaPreview();
        return;
    }
    const key = input.dataset.incSetting;
    if (!key) return;
    if (state.incubationDraft) state.incubationDraft.values[key] = Number(input.value);
    const output = document.getElementById(`out-${key}`);
    if (output) output.textContent = input.dataset.incKnown === "true" ? `${input.value}/100 · referans` : `??? · hipotez ${input.value}/100`;
    updateIncubationPreview();
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && overlayRoot.innerHTML) closeOverlay();
    const speciesCard = event.target.closest("[data-action='inspect-species']");
    if (speciesCard && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        openSpeciesDetails(speciesCard.dataset.id);
        return;
    }
    if (state.view !== "genetics" || overlayRoot.innerHTML || !["A", "C", "G", "T"].includes(event.key.toUpperCase())) return;
    if (!event.target.closest("[data-action='select-base'], .base-palette, .dna-drop-target")) return;
    const sample = selectedDnaSample();
    if (!sample || sample.sequenceVerified) return;
    event.preventDefault();
    editBaseAt(sample.id, state.selectedBaseIndex ?? 0, event.key.toUpperCase());
});

/* ------------------------------------------------------------------
 * Ana sayfa, "Sıradaki adım", sayfa ipuçları, öğretici tur, mini oyunlar
 * ------------------------------------------------------------------ */
const NEXT_STEP_ACTIONS = Object.freeze({ home: "open-home", expedition: "open-expedition", archive: "open-archive", database: "open-database", comparative: "open-comparative", genetics: "open-genetics", incubation: "open-incubation", minigames: "open-minigames" });

function computeNextStep(player = state.player || {}) {
    const make = (stage, title, text, view, label, data = "") => ({ stage, title, text, view, label, data, action: NEXT_STEP_ACTIONS[view] });
    const specimens = Array.isArray(player.specimens) ? player.specimens : [];
    const identified = specimens.filter((item) => item?.scanStatus === "identified" && item.speciesId);
    const unscanned = specimens.find((item) => item?.scanStatus !== "identified");
    if (player.activeIncubation) return make(5, "Biyoreaktör çalışıyor", "Simülasyon sürerken bekleyebilir ya da bütçe kazanmak için bir bilgi etkinliği çözebilirsin.", "incubation", "Biyoreaktöre git");
    if ((player.budget || 0) < 150000) return make(1, "Bütçen azaldı", "Sefer ve araştırma para harcar. Bilgi etkinlikleri çözerek bütçe kazanabilirsin.", "minigames", "Bilgi etkinlikleria git");
    if (!(player.completed_expeditions || 0) || !specimens.length) return make(1, "İlk seferine çık", "Haritadan bir saha seç; tarama, kazı ve koruma görevlerini bitirip numuneyi arşive al.", "expedition", "Haritayı aç");
    if (unscanned) return make(2, "Numuneyi tanımla", "Numune Arşivi'nde tomografiyi başlat; fosilin hangi türe ait olduğunu öğrenirsin.", "archive", "Numune arşivini aç");
    const current = identified.find((item) => item.id === state.selectedSpecimenId) || identified[0];
    if (!current) return make(1, "Yeni numune topla", "Haritadan bir saha seçip yeni bir sefere çık.", "expedition", "Haritayı aç");
    const name = speciesById(current.speciesId)?.name || "Numune";
    if (!state.visitedPaleoPedia) return make(2, `${name}: dosyayı oku`, "PaleoPedia'da türün profilini aç; sonraki adım yaşayan akraba araştırmasıdır.", "database", "PaleoPedia'yı aç");
    if (!(player.researchedRelatives || []).some((item) => item.speciesId === current.speciesId)) return make(3, "Yaşayan akrabayı araştır", "Bir yaşayan akraba seç, kanıtları incele ve araştırma notunu kaydet.", "comparative", "Referans araştırmasını aç", `data-id="${esc(current.id)}"`);
    if (!(player.referenceSamples || []).some((item) => item.speciesId === current.speciesId)) return make(3, "Referans örneği topla", "Araştırdığın yaşayan tür için “Sahadan örnek al” düğmesine bas.", "comparative", "Referans araştırmasını aç", `data-id="${esc(current.id)}"`);
    const dna = (player.dnaSamples || []).find((item) => item.speciesId === current.speciesId);
    if (!dna) return make(4, "Sentetik DNA kaydı oluştur", "Numune Arşivi'nde “Sentetik DNA kaydı oluştur” düğmesine bas.", "archive", "Numune arşivini aç");
    if (!dna.sequenceVerified) return make(4, "DNA dizisini düzelt", "Hatalı baz çiftlerini referansa göre düzelt, sonra “Segment kontrolünü kaydet”e bas.", "genetics", "DNA laboratuvarını aç");
    if (!(player.genomeAssemblies || []).some((item) => item.speciesId === current.speciesId)) return make(4, "Genomu birleştir", "RNA ayarlarını seç ve “Montaj dosyasını oluştur”a bas.", "genetics", "DNA laboratuvarını aç");
    if (!(player.incubationHistory || []).some((item) => item.speciesId === current.speciesId)) return make(5, "Biyoreaktörü çalıştır", "Üç ayarı seç ve gelişim simülasyonunu başlat.", "incubation", "Biyoreaktörü aç");
    return make(1, "Yeni keşfe hazırsın", "Başka bir sahada yeni numune ara ya da bilgi etkinliği çözüp bütçe kazan.", "expedition", "Yeni sefer");
}

const viewHowTo = {
    process: ["Altı adımı yukarıdan aşağı oku.", "Her adımda gerçek bilimi, simülasyondaki karşılığını ve sınırı karşılaştır.", "“Simülasyonda yap” düğmesiyle ilgili ekrana git."],
    expedition: ["Haritada bir saha numarasına tıkla.", "Saha penceresindeki 3 görevi sırayla bitir: katman taraması, tabakalı kazı, koruma kararları.", "En sonda “Numuneyi topla ve arşive al”a bas."],
    archive: ["Bir numune seç ve tomografiyi başlat.", "Tür belli olunca PaleoPedia'dan dosyasını oku.", "Referans araştırması bitince “Sentetik DNA kaydı oluştur”a bas."],
    database: ["Bir tür kartına tıkla ve dosyasını oku.", "Sonra Referans Araştırması açılır."],
    comparative: ["Bir yaşayan akraba seç.", "Kanıtları incele ve notunu kaydet.", "“Sahadan örnek al” ile referans örneği topla."],
    laboratory: ["Altı istasyon tek bir zincir oluşturur.", "“İstasyonu aç” ile ilgili ekrana git.", "Kilitli olanlar önceki adım bitince açılır."],
    genetics: ["Hatalı baz çiftlerini bul.", "Doğru bazı sürükleyip bırak ya da tıkla.", "Bitince “Segment kontrolünü kaydet”, sonra “Montaj dosyasını oluştur”."],
    incubation: ["Üç ayarı seç.", "Başlat'a bas; süre dolunca raporu oku.", "Başarısız olursa hata analizi ne yapacağını söyler."],
    healthGenetics: ["Soldan bir hastalık seç.", "Vaka kartını oku.", "Sayfanın altındaki 3 soruyu cevapla."],
    minigames: ["Bir etkinlik seç ve “Başla”ya bas.", "En az 40 puan alırsan bütçe kazanırsın.", "Aynı etkinliği tekrar edersen katkı azalır."],
    zoopedia: ["Bir yaşayan tür seç ve bilgilerini oku."],
    genomeLibrary: ["Kaydettiğin DNA ve montaj dosyaları burada durur."],
    logs: ["Yaptığın her işlem burada kayıtlıdır."]
};

function renderHowTo() {
    const tips = viewHowTo[state.view];
    if (!tips) return "";
    return `<div class="guide-howto"><span>BU SAYFADA NE YAPILIR?</span>${tips.map((tip, index) => `<div><b>${index + 1}</b>${esc(tip)}</div>`).join("")}</div>`;
}

function renderGuideBar() {
    if (!state.player) return "";
    const step = computeNextStep();
    const here = state.view === step.view;
    const action = here
        ? (state.view === "expedition" ? `<button class="button primary small" type="button" data-action="focus-sites">Aşağıdan saha seç ↓</button>` : `<span class="guide-bar-here">Doğru yerdesin ✓</span>`)
        : `<button class="button primary small" type="button" data-action="${esc(step.action)}" ${step.data}>${esc(step.label)} →</button>`;
    return `<div class="page-shell guide-shell"><section class="guide-bar" aria-label="Sıradaki adım"><div class="guide-bar-stage"><span>SIRADAKİ ADIM</span><strong>${step.stage}<small>/5</small></strong></div><div class="guide-bar-copy"><h2>${esc(step.title)}</h2><p>${esc(step.text)}</p></div><div class="guide-bar-actions">${action}<button class="button ghost small" type="button" data-action="start-tour">Nasıl oynanır?</button></div></section>${renderHowTo()}</div>`;
}

function renderHome() {
    const player = state.player;
    const next = computeNextStep();
    const done = {
        1: (player.completed_expeditions || 0) > 0 || (player.specimens || []).length > 0,
        2: (player.specimens || []).some((item) => item.scanStatus === "identified"),
        3: (player.researchedRelatives || []).length > 0,
        4: (player.genomeAssemblies || []).length > 0,
        5: (player.createdOrganisms || []).length > 0 || (player.incubationHistory || []).length > 0
    };
    const stages = [
        { n: 1, icon: "🧭", name: "Sefer", text: "Fosil numunesi bul", action: "open-expedition" },
        { n: 2, icon: "🔬", name: "Tanı", text: "Tomografi ile türü öğren", action: "open-archive" },
        { n: 3, icon: "🧪", name: "Referans", text: "Yaşayan akrabayı araştır", action: "open-comparative" },
        { n: 4, icon: "🧬", name: "DNA / RNA", text: "Diziyi düzelt, genomu birleştir", action: "open-genetics" },
        { n: 5, icon: "⚗️", name: "Biyoreaktör", text: "Simülasyonu çalıştır", action: "open-incubation" }
    ];
    const finished = Object.values(done).filter(Boolean).length;
    const glossary = [
        ["GCI", "Simülasyon içi zorluk puanı. Büyüdükçe tür daha zor ve pahalıdır; bilimsel bir ölçü değildir."],
        ["Numune", "Seferde bulduğun fosil parçası. Taranana kadar hangi tür olduğu gizlidir."],
        ["Baz (A, C, G, T)", "DNA'nın harfleri. Kural: A–T ve C–G eşleşir."],
        ["Referans türü", "Fosilin yaşayan akrabası (örneğin fil, tavuk). Karşılaştırma için kullanılır."],
        ["Biyoreaktör", "Son aşama. Gerçek canlı üretmez; tamamen eğitim simülasyonudur."],
        ["Bütçe", "Sefer ve araştırma para harcar. Azalırsa Bilgi Etkinlikleri'dan kazanılır."]
    ];
    return `<div class="page-shell home-page">
        <section class="home-hero"><div><div class="eyebrow">PALEO NEXUS · PALEOBİYOLOJİ ENSTİTÜSÜ</div><h1>Soyu tükenmiş bir türü <em>simülasyonda</em> geri getir.</h1><p>5 adım: numune bul, tanı, referans araştır, DNA'yı düzelt ve biyoreaktörü çalıştır. Takılırsan sayfanın üstündeki sarı çubuk ne yapacağını söyler.</p></div>
            <div class="home-ring" style="--p:${finished * 20}"><strong>${finished}/5</strong><span>aşama</span></div></section>
        <section class="home-next"><div><span>ŞİMDİ YAPILACAK</span><h2>${esc(next.title)}</h2><p>${esc(next.text)}</p></div><button class="button primary home-cta" type="button" data-action="${esc(next.action)}" ${next.data}>Devam Et →</button></section>
        <section class="home-pipeline">${stages.map((stage) => `<button type="button" class="home-stage ${done[stage.n] ? "done" : ""} ${stage.n === next.stage ? "current" : ""}" data-action="${stage.action}"><span class="home-stage-icon">${done[stage.n] ? "✓" : stage.icon}</span><strong>${stage.n}. ${stage.name}</strong><small>${stage.text}</small></button>`).join("")}</section>
        <section class="home-extras"><button type="button" class="home-tile" data-action="start-tour"><span>🎓</span><div><strong>Öğreticiyi başlat</strong><small>1 dakikada simülasyonu öğren</small></div></button><button type="button" class="home-tile" data-action="open-minigames"><span>🎮</span><div><strong>Bilgi etkinlikleri</strong><small>Bütçen azaldıysa buradan katkı kazan</small></div></button><button type="button" class="home-tile" data-view="process"><span>🧭</span><div><strong>Bilimsel süreç</strong><small>Bir canlı nasıl yeniden yaratılır?</small></div></button><button type="button" class="home-tile" data-view="healthGenetics"><span>🩺</span><div><strong>Sağlık genetiği</strong><small>4 hastalık, 12 soru</small></div></button></section>
        <div class="section-row home-glossary-head"><h2>Kısa sözlük</h2></div>
        <section class="guide-glossary">${glossary.map(([term, text]) => `<div class="guide-term"><strong>${esc(term)}</strong><span>${esc(text)}</span></div>`).join("")}</section>
    </div>`;
}

function startTour() {
    if (!window.PaleoTour) return;
    navigate("home");
    setTimeout(() => window.PaleoTour.start([
        { title: "Hoş geldin! 👋", text: "Paleo Nexus'ta soyu tükenmiş bir türü simülasyonda geri getiriyorsun. Bu tur 1 dakika sürer. İleri tuşuyla (ya da →) ilerle." },
        { target: ".resource-strip", title: "Paran ve eşyaların", text: "Burada bütçeni, topladığın numuneleri ve DNA kayıtlarını görürsün. Sefer ve araştırma para harcar." },
        { target: ".home-next", title: "Şimdi ne yapacağım?", text: "Burası her zaman sıradaki işi söyler. Büyük “Devam Et” düğmesi seni doğru sayfaya götürür." },
        { target: ".home-pipeline", title: "5 aşama", text: "Sefer → Tanı → Referans → DNA/RNA → Biyoreaktör. Bitirdiğin aşamalarda ✓ görünür." },
        { target: "#primary-nav", title: "Soldaki menü", text: "Her aşamanın kendi sayfası var. Takıldığın sayfada üstteki sarı çubuk ve “Bu sayfada ne yapılır?” kutusu adımları gösterir." },
        { target: '[data-view="process"]', title: "Bilimsel süreç", text: "Gerçek bilimde bir canlı nasıl yeniden yaratılır? Altı adımı, simülasyondaki karşılığını ve bilimsel sınırlarını burada karşılaştırırsın." },
        { target: '[data-view="minigames"]', title: "Bilgi etkinlikleri", text: "Bütçen azaldığında ya da bilgini pekiştirmek istediğinde buraya gel. 5 etkinlik var; başarılı oldukça bütçe kazanırsın." },
        { target: '[data-view="healthGenetics"]', title: "Sağlık genetiği", text: "Kistik fibrozis, orak hücre, ailesel hiperkolesterolemi ve Huntington için eğitim kartları ve sorular burada." },
        { title: "Hazırsın! 🚀", text: "“Devam Et” düğmesine bas ve ilk seferine çık. Öğreticiyi istediğin zaman tekrar açabilirsin." }
    ]), 150);
}

function renderMinigames() {
    const games = window.PaleoMinigames?.games || [];
    if (state.activeMinigame && games.some((game) => game.id === state.activeMinigame)) {
        return `<div class="page-shell"><div id="minigame-stage" class="minigame-stage"></div></div>`;
    }
    state.activeMinigame = null;
    const stats = state.player.minigames || {};
    const totalEarned = Object.values(stats).reduce((sum, item) => sum + (item.totalEarned || 0), 0);
    return `<div class="page-shell">${pageHeading("BİLGİ ETKİNLİKLERİ", "Öğrendiklerini pekiştir, araştırma bütçesi kazan.", "Kısa etkinliklerle DNA, fosil ve tür bilgisini pekiştirirsin. En az 40 puan alırsan araştırma bütçesine katkı verilir. Aynı etkinliği art arda yaparsan katkı azalır; bir saat sonra tamamen yenilenir.", `<span>BİLGİ ETKİNLİKLERİDAN KAZANÇ</span><strong>$${fmt(totalEarned)}</strong>`)}
        <section class="minigame-grid">${games.map((game) => {
            const stat = stats[game.id] || {};
            return `<article class="minigame-card"><div class="minigame-icon" aria-hidden="true">${game.icon}</div><div class="minigame-copy"><h3>${esc(game.name)}</h3><div class="minigame-tags"><span>${esc(game.skill)}</span><span>${esc(game.time)}</span><span>En çok $${fmt(game.max)}</span></div><p>${esc(game.how)}</p><div class="minigame-stats"><span>En iyi: <b>${stat.best ?? 0}/100</b></span><span>Deneme: <b>${stat.plays ?? 0}</b></span></div></div><button class="button primary" type="button" data-action="start-minigame" data-game="${esc(game.id)}">Başla ▶</button></article>`;
        }).join("")}</section>
    </div>`;
}

function mountActiveMinigame() {
    const stage = document.getElementById("minigame-stage");
    if (!stage || !state.activeMinigame || !window.PaleoMinigames) return;
    window.PaleoMinigames.mount(state.activeMinigame, stage, {
        catalog: state.catalog,
        onFinish: async (score) => {
            const result = await api.completeMinigame(state.activeMinigame, score);
            if (result?.playerData) { state.player = result.playerData; renderResources(); }
            if (result?.message) toast(result.message, result.success && result.reward > 0 ? "success" : "warning");
            return result;
        },
        onExit: () => { state.activeMinigame = null; renderView(); }
    });
}

/* ------------------------------------------------------------------
 * Olaylı sefer: hava, ekip ve buluntu kararları
 * ------------------------------------------------------------------ */
function startFieldEvent(guide, slot) {
    const FE = window.PaleoFieldEvents;
    if (!FE || !guide || guide.fieldEvents?.some((item) => item.slot === slot)) return;
    const list = FE.EVENTS[slot] || [];
    if (!list.length) return;
    const event = list[Math.floor(Math.random() * list.length)];
    guide.pendingEvent = { slot, eventId: event.id };
}

function resolveFieldEventChoice(choiceId) {
    const FE = window.PaleoFieldEvents;
    const guide = state.expeditionGuide;
    if (!FE || !guide?.pendingEvent) return;
    const { slot, eventId } = guide.pendingEvent;
    const event = FE.findEvent(slot, eventId);
    const choice = FE.findChoice(event, choiceId);
    if (!choice) return;
    if ((state.player.budget || 0) < (state.sites.find((item) => item.id === guide.siteId)?.cost || 0) + (guide.eventCost || 0) + choice.cost) return toast("Bu seçenek için bütçen yetmiyor; başka bir karar seç.", "warning");
    guide.fieldEvents = [...(guide.fieldEvents || []), { slot, eventId, choiceId: choice.id, hours: choice.hours, cost: choice.cost }];
    guide.eventHours = (guide.eventHours || 0) + choice.hours;
    guide.eventCost = (guide.eventCost || 0) + choice.cost;
    guide.pendingEvent = null;
    renderExpeditionGuide({ preserveScroll: true });
    toast(choice.risk ? "Karar kaydedildi. Riskin sonucu sefer sonunda açıklanır." : "Karar kaydedildi.", choice.risk ? "warning" : "success");
}

function renderFieldHud(guide) {
    const FE = window.PaleoFieldEvents;
    if (!FE) return "";
    const base = FE.STEP_HOURS.strata + FE.STEP_HOURS.surface + FE.STEP_HOURS.preservation;
    const planned = base + (guide.eventHours || 0);
    const over = planned > FE.SESSION_HOURS;
    const weather = (guide.fieldEvents || []).find((item) => item.slot === "weather") || guide.pendingEvent?.slot === "weather" && guide.pendingEvent;
    const weatherEvent = weather ? FE.findEvent("weather", weather.eventId) : null;
    const decisions = (guide.fieldEvents || []).length;
    return `<div class="field-hud" aria-label="Saha durumu"><div class="field-hud-item"><span>HAVA</span><strong>${weatherEvent ? `${weatherEvent.icon} ${esc(weatherEvent.title)}` : "—"}</strong></div><div class="field-hud-item ${over ? "danger" : planned >= FE.SESSION_HOURS - 1 ? "warn" : ""}"><span>SAHA SAATİ</span><strong>${planned} / ${FE.SESSION_HOURS} sa</strong><div class="field-hud-bar"><i style="width:${Math.min(100, Math.round(planned / FE.SESSION_HOURS * 100))}%"></i></div>${over ? `<small>Süre aşımı: kalite −${Math.min(15, (planned - FE.SESSION_HOURS) * 5)}</small>` : ""}</div><div class="field-hud-item"><span>SAHA KARARI</span><strong>${decisions} / 3</strong></div><div class="field-hud-item"><span>EK MASRAF</span><strong>$${fmt(guide.eventCost || 0)}</strong></div></div>`;
}

function renderFieldEventCard(guide) {
    const FE = window.PaleoFieldEvents;
    if (!FE || !guide?.pendingEvent) return "";
    const { slot, eventId } = guide.pendingEvent;
    const event = FE.findEvent(slot, eventId);
    if (!event) return "";
    const site = state.sites.find((item) => item.id === guide.siteId);
    const room = (state.player.budget || 0) - (site?.cost || 0) - (guide.eventCost || 0);
    const choices = event.choices.map((choice) => {
        const tags = [
            choice.cost ? `<span class="fe-tag cost">−$${fmt(choice.cost)}</span>` : `<span class="fe-tag free">Ücretsiz</span>`,
            `<span class="fe-tag time">${choice.hours > 0 ? "+" : ""}${choice.hours} sa</span>`,
            choice.risk ? `<span class="fe-tag risk">⚠ Riskli · %${Math.round(choice.risk.chance * 100)}</span>` : `<span class="fe-tag safe">Güvenli</span>`
        ].join("");
        const blocked = choice.cost > room;
        return `<button type="button" class="field-event-choice" data-action="resolve-field-event" data-choice="${esc(choice.id)}" ${blocked ? "disabled" : ""}><strong>${esc(choice.label)}</strong><div>${tags}</div>${blocked ? "<small>Bütçen yetmiyor</small>" : ""}</button>`;
    }).join("");
    return `<div class="field-event-backdrop" role="dialog" aria-modal="true" aria-label="Saha olayı"><div class="field-event-card"><div class="field-event-kicker">${esc(FE.SLOT_LABELS[slot].toUpperCase())} · SAHA OLAYI</div><div class="field-event-head"><span class="field-event-icon">${event.icon}</span><div><h3>${esc(event.title)}</h3><p>${esc(event.text)}</p></div></div><div class="field-event-choices">${choices}</div><p class="field-event-note">Riskli kararların sonucu sefer sonunda açıklanır. Her saat, 12 saatlik saha süreni azaltır; süre aşılırsa numune kalitesi düşer.</p></div></div>`;
}

function renderFieldEventReport(report) {
    if (!report || !Array.isArray(report.results) || !report.results.length) return "";
    const rows = report.results.map((item) => {
        const tone = item.riskHappened === true ? (item.bonus ? "good" : "bad") : item.risky ? "good" : "neutral";
        const outcome = item.risky ? (item.riskHappened ? (item.bonus ? "Risk karşılık verdi: ek kemik bulundu." : "Risk gerçekleşti.") : "Risk gerçekleşmedi, şanslıydın.") : "Planlandığı gibi ilerledi.";
        return `<div class="fe-report-row ${tone}"><span>${esc(item.icon)}</span><div><strong>${esc(item.eventTitle)}</strong><small>${esc(item.choiceLabel)} · ${esc(outcome)}</small></div><b>${item.quality >= 0 ? "+" : ""}${item.quality} kalite</b></div>`;
    }).join("");
    return `<div class="fe-report"><div class="panel-label">SAHA KARARLARI RAPORU</div>${rows}<div class="fe-report-total">Toplam saha süresi: <b>${report.totalHours} / 12 sa</b>${report.overtimePenalty ? ` · süre aşımı −${report.overtimePenalty}` : ""} · Ek masraf: <b>$${fmt(report.extraCost)}</b> · Net kalite etkisi: <b>${report.qualityDelta >= 0 ? "+" : ""}${report.qualityDelta}</b></div></div>`;
}

/* ------------------------------------------------------------------
 * Bilimsel süreç: bir canlı yeniden nasıl yaratılır?
 * ------------------------------------------------------------------ */
const SCIENCE_PROCESS = Object.freeze([
    { n: 1, icon: "⛏️", title: "Numune bulma ve belgeleme", view: "expedition", action: "open-expedition",
      real: "Fosil, jeolojik katmana (stratigrafi) göre kare sistemiyle kazılır. Her buluntunun konumu, derinliği ve çevresi kaydedilir; kırılgan parçalar alçı ya da reçineyle korunarak laboratuvara taşınır.",
      sim: "Sefer: katman taraması, tabakalı kazı ve koruma kararları. Hava, ekip ve zaman kararları numune kalitesini etkiler.",
      limit: "Kazı geri alınamaz; hatalı kazı ve kötü koruma, sonradan hiçbir laboratuvarın geri getiremeyeceği bilgiyi yok eder." },
    { n: 2, icon: "🔬", title: "Tür tanımlama", view: "archive", action: "open-archive",
      real: "Bilgisayarlı tomografi (CT) ve ölçümlerle numunenin iç yapısı incelenir; anatomik özellikler bilinen türlerle karşılaştırılır (morfoloji ve filogeni).",
      sim: "Numune Arşivi: tomografi taraması ile numunenin hangi türe ait olduğu belirlenir.",
      limit: "Tür tanımı bir olasılıktır; parça sayısı arttıkça güven artar, ama tek parça kesin sonuç vermez." },
    { n: 3, icon: "🧬", title: "Antik DNA eldesi", view: "archive", action: "open-archive",
      real: "Kontaminasyonu önlemek için temiz odada çalışılır. Antik DNA kısa ve hasarlı parçalar halindedir; bu parçalar dizilenir ve modern DNA’dan ayırt edilir.",
      sim: "Sentetik DNA kaydı oluşturulur; numune kalitesi dizinin güvenilirliğini belirler.",
      limit: "DNA zamanla parçalanır. Dizilenen en eski genom yaklaşık 1–1,65 milyon yıllık mamut dişlerine aittir (2021); en eski çevresel DNA yaklaşık 2 milyon yıllıktır (Grönland, 2022). Kuş dışı dinozorlar yaklaşık 66 milyon yıl önce yaşadığı için bilinen bir DNA’ları yoktur; bu yüzden simülasyondaki diziler sentetiktir." },
    { n: 4, icon: "🧪", title: "Referans türle karşılaştırma", view: "comparative", action: "open-comparative",
      real: "Soyu tükenmiş türün yaşayan en yakın akrabasının genomu referans alınır. Eksik ve hasarlı bölgeler akrabanın dizisiyle karşılaştırılarak tahmin edilir (örneğin mamut için Asya fili).",
      sim: "Referans Araştırması: yaşayan akraba seçilir, anatomi, ekoloji ve genom kanıtları incelenir.",
      limit: "Akrabanın dizisi ile tahmin edilen bölge gerçek diziyle aynı olmayabilir; her tahmin ayrı bir belirsizliktir." },
    { n: 5, icon: "✂️", title: "Genom düzenleme ve montaj", view: "genetics", action: "open-genetics",
      real: "Yaşayan akrabanın hücrelerinde CRISPR gibi yöntemlerle seçilmiş genler düzenlenir. 2025’te bir şirket, gri kurdun yaklaşık 19.000 geninden 14’ünde 20 düzenleme yaparak “dire wolf” özellikli yavrular üretti; ayrıca fare embriyolarında 7 gen düzenlenerek “yünlü fare” elde edildi.",
      sim: "DNA/RNA Laboratuvarı: hatalı bazlar düzeltilir, RNA hedefleri ayarlanır ve genom montajı yapılır.",
      limit: "Genomun büyük kısmı yaşayan türün genomu olarak kalır. Birçok bilim insanı bunun “soyu tükenmiş türün geri dönüşü” değil, “hayvan mühendisliği” olduğunu söylüyor." },
    { n: 6, icon: "⚗️", title: "Embriyo ve gelişim", view: "incubation", action: "open-incubation",
      real: "Düzenlenmiş hücreden embriyo üretilir; yaşayan bir vekil anneye (örneğin köpek ya da fil) ya da kuşlarda yapay kuluçkaya yerleştirilir. Gelişim sağlık ve davranış açısından izlenir.",
      sim: "Biyoreaktör: ısı, kaynak ve tempo ayarlarıyla gelişim simülasyonu çalıştırılır ve rapor oluşturulur.",
      limit: "Başarı oranları düşüktür. 2003’te klonlanarak doğan bir Pirene dağ keçisi (Pyrenean ibex) kısa sürede öldü; bu yüzden gerçek bir canlıyı sürdürülebilir biçimde geri getirmek hâlâ çözülmemiş bir sorundur." }
]);

const SCIENCE_EXAMPLES = Object.freeze([
    { year: "1996", title: "Dolly (klonlama)", text: "Tüm genomu yaşayan bir koyundan alındı. Yeniden yaratma yaklaşımından farkı: kaynak genom eksiksiz ve sağlam." },
    { year: "2003", title: "Pirene dağ keçisi", text: "Soyu tükenmiş bir alt türün hücreleri korunmuştu; klonlanan yavru doğdu ama kısa süre yaşadı." },
    { year: "2025", title: "“Yünlü fare”", text: "Fare embriyolarında kürk ve yağ metabolizmasıyla ilgili 7 gen düzenlendi; mamut özelliklerini test etmek için bir model." },
    { year: "2025", title: "“Dire wolf” tartışması", text: "Gri kurt hücrelerinde 14 gende 20 düzenleme yapıldı, embriyolar köpek vekil annelere yerleştirildi. Eleştirmenlere göre sonuç, düzenlenmiş bir gri kurttur." }
]);

function renderProcess() {
    const stepCards = SCIENCE_PROCESS.map((step) => `<article class="process-step"><div class="process-step-head"><span class="process-step-number">${step.n}</span><span class="process-step-icon" aria-hidden="true">${step.icon}</span><h3>${esc(step.title)}</h3></div><div class="process-columns"><div class="process-col real"><span>GERÇEK BİLİMDE</span><p>${esc(step.real)}</p></div><div class="process-col sim"><span>SİMÜLASYONDA</span><p>${esc(step.sim)}</p><button class="button secondary small" type="button" data-action="${step.action}">Simülasyonda yap →</button></div><div class="process-col limit"><span>BİLİMSEL SINIR</span><p>${esc(step.limit)}</p></div></div></article>`).join("");
    const examples = SCIENCE_EXAMPLES.map((item) => `<div class="process-example"><b>${esc(item.year)}</b><strong>${esc(item.title)}</strong><p>${esc(item.text)}</p></div>`).join("");
    return `<div class="page-shell">${pageHeading("BİLİMSEL SÜREÇ", "Bir canlı yeniden nasıl yaratılır?", "Soyu tükenmiş bir türü yeniden yaratma fikri altı adımdan oluşur. Aşağıda her adımı gerçek bilimle, Paleo Nexus’taki karşılığıyla ve bilimsel sınırıyla birlikte görürsün. Simülasyon bu süreci eğitim amacıyla basitleştirir; gerçek bir canlı üretmez.", `<span>SÜREÇ</span><strong>6 adım</strong>`)}
        <section class="process-flow" aria-label="Süreç adımları">${SCIENCE_PROCESS.map((step) => `<span>${step.n}. ${esc(step.title)}</span>`).join("<i>→</i>")}</section>
        <section class="process-steps">${stepCards}</section>
        <div class="section-row"><div><h2>Gerçek örnekler</h2><p>Yeniden yaratma çalışmalarında şimdiye kadar ne yapıldı?</p></div></div>
        <section class="process-examples">${examples}</section>
        <div class="process-note"><strong>Önemli ayrım:</strong> Bir türün özelliklerini yaşayan akrabasına eklemek (genom düzenleme) ile soyu tükenmiş türün kendisini geri getirmek aynı şey değildir. Bilim insanları bu konuda hâlâ tartışıyor; bu yüzden Paleo Nexus “yeniden yaratma”yı bir sonuç olarak değil, bir <em>öğrenme sürecini</em> göstermek için kullanır.</div>
        <p class="process-sources">Kaynaklar: Nature (2021) mamut genomları, Scientific American; MIT Technology Review (2022) iki milyon yıllık DNA; Scientific American, MIT Technology Review ve ScienceAlert (2025) dire wolf tartışması; NPR (2026) Colossal haberi.</p>
    </div>`;
}

async function boot() {
    try {
        const results = await Promise.all([api.getAllCreatures(), api.getPlayerData(), api.getExpeditionSites()]);
        state.catalog = Array.isArray(results[0]) ? results[0] : [];
        audioEngine?.setScene(state.view);
        state.player = results[1];
        state.sites = Array.isArray(results[2]) ? results[2] : [];
        if (!state.player) throw new Error("Araştırmacı kaydı okunamadı.");
        state.selectedSpecimenId = state.player.specimens?.[0]?.id || null;
        state.selectedDnaId = state.player.dnaSamples?.[0]?.id || null;
        state.selectedAssemblyId = state.player.genomeAssemblies?.find((item) => item.status === "ready-for-incubation")?.id || null;
        renderView();
        if (state.player.activeIncubation) {
            navigate("incubation");
            startIncubationTicker();
        } else if (window.PaleoTour && !window.PaleoTour.seen() && !(state.player.specimens || []).length) {
            setTimeout(startTour, 1400);
        }
    } catch (error) {
        viewRoot.innerHTML = `<div class="page-shell">${pageHeading("SİSTEM KONTROLÜ", "Araştırma kaydı yüklenemedi.", "Yerel kayıt dosyası veya uygulama bağlantısı kontrol edilmeli.")}<div class="content-panel"><div class="panel-body"><div class="feedback error">${esc(error.message || "Bilinmeyen başlatma hatası")}</div></div></div></div>`;
    }
}

boot();
