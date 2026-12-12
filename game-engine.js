"use strict";

const DNA_BASES = Object.freeze(["A", "C", "G", "T"]);
const DNA_COMPLEMENT = Object.freeze({ A: "T", T: "A", G: "C", C: "G" });
const RNA_COMPLEMENT = Object.freeze({ A: "U", T: "A", G: "C", C: "G" });
const PRESERVATION_CORRECT_ANSWERS = Object.freeze({ "preservation-a": "document", "preservation-b": "stabilize", "preservation-c": "support" });
const PRESERVATION_REQUIRED_ORDER = Object.freeze(["document", "stabilize", "transport"]);
const RNA_LEVELS = Object.freeze(["low", "medium", "high"]);
const RNA_KEYS = Object.freeze(["signalBalance", "expression", "stability"]);

function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}

function randomInt(min, max, random = Math.random) {
    return Math.floor(random() * (max - min + 1)) + min;
}

function makeId(prefix, now = Date.now(), random = Math.random) {
    const randomPart = Math.floor(random() * 0xffffff).toString(16).padStart(6, "0").toUpperCase();
    return `${prefix}-${now.toString(36).toUpperCase()}-${randomPart}`;
}

function countMismatches(reference, observed) {
    if (typeof reference !== "string" || typeof observed !== "string" || reference.length !== observed.length) return Number.POSITIVE_INFINITY;
    let count = 0;
    for (let index = 0; index < reference.length; index += 1) {
        if (reference[index] !== observed[index]) count += 1;
    }
    return count;
}

function complementBase(base) {
    return DNA_COMPLEMENT[base] || "";
}

function complementSequence(sequence) {
    if (typeof sequence !== "string" || ![...sequence].every((base) => DNA_BASES.includes(base))) return "";
    return [...sequence].map((base) => DNA_COMPLEMENT[base]).join("");
}

function countBasePairMismatches(templateStrand, pairedStrand) {
    const expectedComplement = complementSequence(templateStrand);
    if (!expectedComplement || typeof pairedStrand !== "string" || expectedComplement.length !== pairedStrand.length) return Number.POSITIVE_INFINITY;
    return countMismatches(expectedComplement, pairedStrand);
}

// Input is the DNA template strand written 3′→5′; output is RNA written 5′→3′.
function transcribeTemplateToRna(templateStrand) {
    if (typeof templateStrand !== "string" || !templateStrand.length || ![...templateStrand].every((base) => DNA_BASES.includes(base))) return "";
    return [...templateStrand].map((base) => RNA_COMPLEMENT[base]).join("");
}

// The coding DNA strand and mRNA have the same 5′→3′ order, with U replacing T.
function codingDnaToMrna(codingStrand) {
    if (typeof codingStrand !== "string" || !codingStrand.length || ![...codingStrand].every((base) => DNA_BASES.includes(base))) return "";
    return codingStrand.replaceAll("T", "U");
}

function evaluatePreservationProtocol(answers, order) {
    const source = answers && typeof answers === "object" && !Array.isArray(answers) ? answers : {};
    const normalizedAnswers = Object.fromEntries(Object.keys(PRESERVATION_CORRECT_ANSWERS).map((key) => [key, typeof source[key] === "string" ? source[key].slice(0, 32) : ""]));
    const evidenceComplete = Object.entries(PRESERVATION_CORRECT_ANSWERS).every(([key, expected]) => normalizedAnswers[key] === expected);
    const normalizedOrder = Array.isArray(order) ? order.filter((value) => typeof value === "string").slice(0, 3) : [];
    const orderComplete = normalizedOrder.length === PRESERVATION_REQUIRED_ORDER.length && PRESERVATION_REQUIRED_ORDER.every((value, index) => normalizedOrder[index] === value);
    return { complete: evidenceComplete && orderComplete, evidenceComplete, orderComplete, answers: normalizedAnswers, order: normalizedOrder };
}

function mutateSequence(reference, count, random = Math.random) {
    if (typeof reference !== "string" || !reference.length || ![...reference].every((base) => DNA_BASES.includes(base))) {
        throw new TypeError("Sentetik referans dizisi geçersiz.");
    }
    const output = [...reference];
    const positions = new Set();
    const targetCount = clamp(Math.floor(count), 0, reference.length);
    while (positions.size < targetCount) positions.add(randomInt(0, reference.length - 1, random));
    for (const index of positions) {
        const alternatives = DNA_BASES.filter((base) => base !== reference[index]);
        output[index] = alternatives[randomInt(0, alternatives.length - 1, random)];
    }
    return output.join("");
}

function createObservedSequence(species, sampleQuality, random = Math.random) {
    const reference = complementSequence(species.referenceSequence);
    if (!reference) throw new TypeError("Sentetik referans dizisinin bazları geçersiz.");
    const qualityPenalty = sampleQuality >= 82 ? 0 : sampleQuality >= 68 ? 1 : 2;
    const count = clamp(randomInt(3, 5, random) + qualityPenalty + Math.round(species.gci / 4), 3, 9);
    return mutateSequence(reference, count, random);
}

function validRnaSettings(settings) {
    return settings && typeof settings === "object" && RNA_KEYS.every((key) => RNA_LEVELS.includes(settings[key]));
}

function assessGenome(species, dnaSample, researchedRelatives, rnaSettings, rnaTargets = null) {
    const reference = dnaSample.referenceSequence || dnaSample.sequenceReference;
    const mismatchCount = countBasePairMismatches(reference, dnaSample.currentSequence);
    const targetProfile = rnaTargets && typeof rnaTargets === "object" ? rnaTargets : species.rnaProfile;
    const rnaMatches = RNA_KEYS.reduce((total, key) => total + Number(rnaSettings[key] === targetProfile?.[key]), 0);
    const relativeCount = Math.max(0, Number(researchedRelatives) || 0);
    const totalReferences = Math.max(1, Number(species.referenceTargetCount) || Math.min(2, Number(species.relatives?.length) || relativeCount || 1));
    const boundedResearch = Math.min(relativeCount, totalReferences);
    const researchCoverage = Math.round(boundedResearch / totalReferences * 100);
    const quality = clamp(Number(dnaSample.quality) || 0, 0, 100);
    const mismatchPenalty = Number.isFinite(mismatchCount) ? mismatchCount * 4.5 : 100;
    const scoreComponents = [
        { key: "base", label: "Model taban puanı", value: 78, operation: "plus", explanation: "Simülasyon modelinin sabit başlangıç değeri; biyolojik bir ölçüm değildir." },
        { key: "gci", label: "GCI karmaşıklık etkisi", value: -Number(species.gci || 0) * 4.4, operation: "minus", explanation: `GCI ${Number(species.gci || 0)} × 4,4 katsayısı model puanından düşülür.` },
        { key: "quality", label: "Numune kalite etkisi", value: (quality - 50) * 0.28, operation: (quality - 50) * 0.28 < 0 ? "minus" : "plus", explanation: `(Kalite ${quality} − 50) × 0,28; kalite puanı yalnızca simülasyon girdisidir.` },
        { key: "relatives", label: "Yaşayan referans katkısı", value: Math.min(relativeCount, 3) * 3.6, operation: "plus", explanation: `En fazla 3 araştırılmış referans sayılır; her biri bu modelde 3,6 puan ekler.` },
        { key: "rna", label: "RNA model eşleşmesi", value: rnaMatches * 4.2, operation: "plus", explanation: `${rnaMatches}/${RNA_KEYS.length} model eşleşmesi × 4,2 puan.` },
        { key: "mismatch", label: "Dizi uyuşmazlığı", value: -mismatchPenalty, operation: "minus", explanation: `${Number.isFinite(mismatchCount) ? mismatchCount : "geçersiz uzunluk"} sentetik uyuşmazlık; bu simülasyon modeli her uyuşmazlık için 4,5 puan düşürür.` },
        { key: "coverage", label: "Araştırma kapsamı", value: -(100 - researchCoverage) * 0.07, operation: "minus", explanation: `Eksik kapsam ${Number((100 - researchCoverage).toFixed(2))}% × 0,07; eksik veri otomatik gerçek kanıtla doldurulmaz.` }
    ];
    const rawScore = scoreComponents.reduce((sum, item) => sum + item.value, 0);
    const chance = clamp(rawScore, 8, 92);
    const assessmentScoreBreakdown = {
        rawScore: Number(rawScore.toFixed(4)),
        clampedScore: Number(chance.toFixed(4)),
        roundedScore: Math.round(chance),
        clampedAtLimit: rawScore < 8 || rawScore > 92,
        minimum: 8,
        maximum: 92,
        relativeCount,
        countedRelativeContribution: Math.min(relativeCount, 3),
        components: scoreComponents.map((item) => ({ ...item, value: Number(item.value.toFixed(4)) })),
        formula: "78 − (GCI × 4,4) + ((kalite − 50) × 0,28) + (min(referans, 3) × 3,6) + (RNA eşleşmesi × 4,2) − (uyuşmazlık × 4,5) − (eksik kapsam × 0,07); ardından 8–92 aralığına sınırlandırılır."
    };
    return {
        validSequence: mismatchCount === 0,
        mismatchCount,
        rnaMatches,
        rnaTotal: RNA_KEYS.length,
        quality,
        gci: species.gci,
        successChance: Math.round(chance),
        assessmentScoreBreakdown,
        mutationRisk: Math.round(clamp(100 - chance + species.gci * 1.3, 5, 95)),
        researchDepth: boundedResearch,
        relativeCount,
        researchTotal: totalReferences,
        researchCoverage,
        referenceLength: typeof reference === "string" ? reference.length : 0,
        referenceSource: dnaSample.referenceSourceAccession || "SENTETİK EĞİTİM REFERANSI"
    };
}

function calculateIncubationOutcome(species, assessment, settings, random = Math.random, scenarioTargets = null) {
    const profile = { ...(species.incubationProfile || { thermal: 60, nutrient: 60, pace: 60 }), ...(scenarioTargets || {}) };
    const keys = [
        { key: "thermal", title: "Termal denge", label: "Sıcaklık modeli", target: Number(profile.thermal) },
        { key: "nutrient", title: "Kaynak ve besin dengesi", label: "Kaynak modeli", target: Number(profile.nutrient) },
        { key: "pace", title: "Gelişim ritmi", label: "Zamanlama modeli", target: Number(profile.pace) }
    ];
    const factorAnalysis = keys.map((item) => {
        const actual = Number(settings[item.key]);
        const deviation = Math.abs(actual - item.target);
        const severity = deviation >= 25 ? "high" : deviation >= 14 ? "medium" : "low";
        return {
            key: item.key,
            title: item.title,
            label: item.label,
            actual,
            reference: item.target,
            deviation,
            severity,
            explanation: deviation >= 25 ? `${item.title} referans hipotezinden ${deviation} puan saptı; bu fark model kararlılığını güçlü biçimde düşürdü.` : deviation >= 14 ? `${item.title} referans hipotezinden ${deviation} puan saptı; orta düzeyde uyum kaybı oluştu.` : `${item.title} ayarı referans hipotezine yakın; bu faktörün etkisi sınırlı.`
        };
    });
    const deviations = factorAnalysis.map((item) => item.deviation);
    const averageDeviation = deviations.reduce((sum, value) => sum + value, 0) / deviations.length;
    const settingPenalty = averageDeviation * 0.34;
    const researchCoverage = clamp(Number(assessment.researchCoverage ?? 100), 0, 100);
    const researchPenalty = (100 - researchCoverage) * 0.055;
    const baseChance = clamp(Number(assessment.successChance || 8), 5, 92);
    const variation = randomInt(-5, 5, random);
    const rawChance = baseChance - settingPenalty - researchPenalty + variation;
    const successChance = Math.round(clamp(rawChance, 5, 92));
    const roll = Number((random() * 100).toFixed(2));
    const success = roll < successChance;
    const probabilityBreakdown = {
        modelOnly: true,
        baseChance: Number(baseChance.toFixed(2)),
        averageDeviation: Number(averageDeviation.toFixed(2)),
        settingPenalty: Number(settingPenalty.toFixed(2)),
        researchCoverage: Number(researchCoverage.toFixed(2)),
        researchPenalty: Number(researchPenalty.toFixed(2)),
        randomAdjustment: variation,
        rawChance: Number(rawChance.toFixed(2)),
        successThreshold: successChance,
        draw: roll,
        margin: Number((roll - successChance).toFixed(2)),
        clampedAtLimit: rawChance < 5 || rawChance > 92,
        outcome: success ? "success" : "stochastic-failure",
        explanation: success
            ? `Simülasyon çekilişi ${roll.toFixed(2)}, model eşiği ${successChance} değerinin altında kaldı.`
            : `Simülasyon çekilişi ${roll.toFixed(2)}, model eşiği ${successChance} değerini ${(roll - successChance).toFixed(2)} puan aştı. Bu döngüdeki nihai başarısızlık kararı bu rastgele model çekilişiyle verildi; bu, gerçek biyolojik olasılık değildir.`
    };
    const mutationIndex = Math.round(clamp(Number(assessment.mutationRisk || 50) + randomInt(-8, 12, random) + averageDeviation * 0.2 + researchPenalty * 0.25, 1, 99));
    const sizeVariation = randomInt(-12, 12, random);
    const mobilityVariation = randomInt(-16, 12, random);
    const stabilityVariation = randomInt(-14, 10, random);
    const base = species.baseStats;
    const metrics = {
        sizeM: Number((base.sizeM * (1 + sizeVariation / 100)).toFixed(2)),
        weightKg: Math.round(base.weightKg * (1 + sizeVariation / 100)),
        hp: Math.round(clamp(base.hp + stabilityVariation, 1, 100)),
        speed: Math.round(clamp(base.speed + mobilityVariation, 1, 100)),
        armor: Math.round(clamp(base.armor + randomInt(-8, 8, random), 1, 100)),
        mobility: Math.round(clamp(base.mobility + mobilityVariation, 1, 100)),
        stability: Math.round(clamp(100 - mutationIndex + stabilityVariation, 1, 100))
    };
    const failureReasons = [];
    const suggestedActions = [];
    if (!success) {
        const largestDeviation = [...factorAnalysis].sort((a, b) => b.deviation - a.deviation).filter((item) => item.deviation >= 14).slice(0, 2);
        largestDeviation.forEach((item) => {
            failureReasons.push({ title: item.title, detail: item.explanation });
            suggestedActions.push(`${item.title} için kayıtlı karşılaştırma bulgusunu yeniden aç ve yeni bir hipotez dene.`);
        });
        if (Number(assessment.mutationRisk || 0) >= 55) {
            failureReasons.push({ title: "Montaj kararsızlığı", detail: `Montaj raporundaki varyasyon riski ${Math.round(assessment.mutationRisk)} / 100 düzeyindeydi.` });
            suggestedActions.push("Ek yaşayan referansları araştır, DNA örnek kalitesini ve RNA eşleşmelerini kontrol et.");
        }
        if (researchCoverage < 100) {
            failureReasons.push({ title: "Eksik karşılaştırmalı veri", detail: `Yaşayan referansların ${researchCoverage}% kadarı araştırılmıştı; kalan alanlar varsayımla dolduruldu.` });
            suggestedActions.push("ZooPedia'da bu hedefe ait bekleyen yaşayan referansları incele.");
        }
        if (Number(assessment.rnaMatches ?? 3) < 2) {
            failureReasons.push({ title: "RNA model uyumu", detail: `${assessment.rnaMatches}/${assessment.rnaTotal || 3} RNA modeli ayarı referans profiliyle eşleşti.` });
            suggestedActions.push("RNA çalışma alanında model sinyalini ve referansla eşleşen ayarları yeniden değerlendir.");
        }
        const poorEvidence = Number(assessment.quality ?? 100) < 60 || Number(assessment.mismatchCount ?? 0) > 0;
        if (poorEvidence) {
            failureReasons.push({ title: "Numune / dizi güveni sınırlı", detail: `Bu simülasyon girdisinde numune kalite puanı ${Math.round(Number(assessment.quality ?? 0))}/100 ve ${Number.isFinite(assessment.mismatchCount) ? assessment.mismatchCount : "bilinmeyen"} sentetik dizi uyuşmazlığı vardı. Bu işaretler modeldeki başlangıç güvenini etkileyebilir; gerçek numunenin kalitesini doğrulamaz.` });
            suggestedActions.push("Kaynak numune notlarını, dizi uyuşmazlıklarını ve referansın hangi bölümü temsil ettiğini yeniden gözden geçir.");
        }
        failureReasons.push({
            title: "Olasılıksal model çekilişi eşiği aştı",
            code: "stochastic-threshold",
            detail: `Model eşiği ${successChance} puandı; çekiliş ${roll.toFixed(2)} geldi ve eşiği ${(roll - successChance).toFixed(2)} puan aştı. Parametre sapmaları küçük olsa bile modelin rastgele bileşeni nedeniyle bu deneme başarısız olabilir. Bu bir gerçek canlı üretim olasılığı veya bilimsel başarı oranı değildir.`
        });
        if (!suggestedActions.length) suggestedActions.push("Tekrar denemeden önce parametreleri, numune/referans kapsamını ve deney günlüğünü karşılaştır; aynı ayarları değişiklik yapmadan tekrar etmek yeni bilimsel kanıt sağlamaz.");
    }
    const summary = success
        ? "Sanal gelişim döngüsü tamamlandı. Ölçülen model değerleri, deney kaydıyla birlikte arşivlendi."
        : "Sanal gelişim döngüsü tamamlanamadı. Deney kaydı korundu; başarısızlık nedenleri ve sonraki araştırma önerileri rapora eklendi.";
    return {
        success,
        successChance,
        roll,
        probabilityBreakdown,
        diagnosticConclusion: success
            ? `Model çekilişi ${roll.toFixed(2)} eşik ${successChance} değerinin altında kaldı; simülasyon başarılı olarak kaydedildi.`
            : `Model çekilişi ${roll.toFixed(2)} eşik ${successChance} değerini ${(roll - successChance).toFixed(2)} puan aştı. Başarısızlığın doğrudan tetikleyicisi rastgele simülasyon çekilişidir; parametrelerin etkisi eşiğin hesaplanmasında yer alır.`,
        modelLimitations: [
            "Başarı eşiği gerçek bir türde ölçülmüş biyolojik oran değildir.",
            "Isı, kaynak ve tempo sayıları simülasyona ait soyut değişkenlerdir; laboratuvar protokolü veya gerçek tür koşulları değildir.",
            "Sanal döngü sonucu canlı üretildiğini, genomun tamamının doğrulandığını veya hayvanın yaşama/sağlık olasılığını göstermez."
        ],
        mutationIndex,
        averageDeviation: Number(averageDeviation.toFixed(2)),
        factorAnalysis,
        failureReasons,
        suggestedActions: [...new Set(suggestedActions)],
        metrics,
        summary
    };
}

function assessSpecimenMolecularScreen(specimen) {
    if (!specimen || typeof specimen !== "object" || typeof specimen.id !== "string" || !specimen.id.trim()) {
        throw new TypeError("Moleküler tarama için geçerli bir numune kaydı gerekli.");
    }
    const quality = clamp(Number.isFinite(Number(specimen.quality)) ? Number(specimen.quality) : 0, 0, 100);
    const rawDamage = specimen.fieldSurvey?.excavation?.damageIndex;
    const damageKnown = rawDamage !== null && rawDamage !== undefined && Number.isFinite(Number(rawDamage));
    const damage = damageKnown ? clamp(Number(rawDamage), 0, 100) : null;
    const integrity = Math.round(damageKnown ? quality * 0.68 + (100 - damage) * 0.32 : quality * 0.82);
    const fragmentation = clamp(100 - integrity, 0, 100);
    const contaminationRisk = !damageKnown
        ? integrity >= 52 ? "medium" : "high"
        : integrity >= 78 && damage <= 25 ? "low" : integrity >= 52 ? "medium" : "high";
    const screeningConfidence = clamp(Math.round(48 + quality * 0.32 + (damageKnown ? 12 : 0)), 0, 92);
    return {
        sampleQuality: Math.round(quality),
        excavationDamage: damage,
        integrityScore: integrity,
        fragmentationIndex: fragmentation,
        contaminationRisk,
        screeningConfidence,
        damageEvidenceAvailable: damageKnown,
        interpretation: contaminationRisk === "low"
            ? "Simülasyon modelinde düşük risk sinyali. Gerçek kontaminasyon testi sonucu değildir."
            : contaminationRisk === "medium"
                ? "Simülasyon modelinde orta risk sinyali. Ek kaynak ve numune bilgisi gerekir."
                : "Simülasyon modelinde yüksek risk sinyali. Bu kayıtla güvenilir genetik çıkarım yapılamaz.",
        limitations: [
            "Bu ekran eğitim amaçlı bir eğitim simülasyonudur; gerçek moleküler analiz veya kontaminasyon testi değildir.",
            "Numune kalite puanı ve kazı hasarı gerçek DNA saflığı ya da moleküler bütünlük ölçümü değildir.",
            "Eksik hasar veya kaynak bilgisi doğrulanmış veri olarak kabul edilmez."
        ]
    };
}

function getRnaKeys() {
    return [...RNA_KEYS];
}

function getRnaLevels() {
    return [...RNA_LEVELS];
}

module.exports = {
    DNA_BASES,
    DNA_COMPLEMENT,
    PRESERVATION_CORRECT_ANSWERS,
    PRESERVATION_REQUIRED_ORDER,
    RNA_LEVELS,
    RNA_KEYS,
    clamp,
    randomInt,
    makeId,
    countMismatches,
    complementBase,
    complementSequence,
    countBasePairMismatches,
    transcribeTemplateToRna,
    codingDnaToMrna,
    evaluatePreservationProtocol,
    mutateSequence,
    createObservedSequence,
    validRnaSettings,
    assessGenome,
    assessSpecimenMolecularScreen,
    calculateIncubationOutcome,
    getRnaKeys,
    getRnaLevels
};
