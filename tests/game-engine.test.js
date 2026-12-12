"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const engine = require("../game-engine");

function seededRandom(seed = 17) {
    let value = seed;
    return () => {
        value = (value * 48271) % 2147483647;
        return (value - 1) / 2147483646;
    };
}

test("mismatch counter handles matches, mismatches and invalid lengths", () => {
    assert.equal(engine.countMismatches("ACGT", "ACGT"), 0);
    assert.equal(engine.countMismatches("ACGT", "TCGA"), 2);
    assert.equal(engine.countMismatches("ACGT", "ACG"), Number.POSITIVE_INFINITY);
});

test("DNA complementary pairing follows A-T and G-C on the opposite strand", () => {
    assert.equal(engine.complementBase("A"), "T");
    assert.equal(engine.complementBase("T"), "A");
    assert.equal(engine.complementBase("G"), "C");
    assert.equal(engine.complementBase("C"), "G");
    assert.equal(engine.complementSequence("ACGT"), "TGCA");
    assert.equal(engine.countBasePairMismatches("ACGT", "TGCA"), 0);
    assert.equal(engine.countBasePairMismatches("ACGT", "AGCA"), 1);
    assert.equal(engine.countBasePairMismatches("ACGT", "TGC"), Number.POSITIVE_INFINITY);
});

test("mutateSequence creates the requested number of unique changes", () => {
    const reference = "ACGTACGTACGTACGTACGTACGT";
    const observed = engine.mutateSequence(reference, 5, seededRandom());
    assert.equal(observed.length, reference.length);
    assert.equal(engine.countMismatches(reference, observed), 5);
    assert.ok([...observed].every((base) => engine.DNA_BASES.includes(base)));
});

test("RNA settings require all valid simulation levels", () => {
    assert.equal(engine.validRnaSettings({ signalBalance: "medium", expression: "low", stability: "high" }), true);
    assert.equal(engine.validRnaSettings({ signalBalance: "medium", expression: "", stability: "high" }), false);
    assert.equal(engine.validRnaSettings({ signalBalance: "gene-X", expression: "low", stability: "high" }), false);
});

test("genome assessment rewards exact synthetic matches and bounded GCI", () => {
    const species = {
        gci: 2.5,
        rnaProfile: { signalBalance: "medium", expression: "medium", stability: "high" }
    };
    const dnaSample = { sequenceReference: "ACGTACGT", currentSequence: "TGCATGCA", quality: 68 };
    const perfect = engine.assessGenome(species, dnaSample, 1, species.rnaProfile);
    assert.equal(perfect.validSequence, true);
    assert.equal(perfect.mismatchCount, 0);
    assert.equal(perfect.rnaMatches, 3);
    assert.ok(perfect.successChance >= 75 && perfect.successChance <= 94);
    dnaSample.currentSequence = "AGCATGCA";
    const invalid = engine.assessGenome(species, dnaSample, 1, species.rnaProfile);
    assert.equal(invalid.validSequence, false);
    assert.ok(invalid.successChance < perfect.successChance);
});

test("incubation output remains in valid metric ranges", () => {
    const species = {
        gci: 4,
        incubationProfile: { thermal: 65, nutrient: 75, pace: 55 },
        baseStats: { sizeM: 3.6, weightKg: 1500, hp: 88, speed: 38, armor: 92, mobility: 34 }
    };
    const assessment = { successChance: 78, mutationRisk: 25 };
    const output = engine.calculateIncubationOutcome(species, assessment, { thermal: 65, nutrient: 75, pace: 55 }, seededRandom());
    assert.equal(typeof output.success, "boolean");
    assert.ok(output.successChance >= 5 && output.successChance <= 96);
    assert.ok(output.mutationIndex >= 1 && output.mutationIndex <= 99);
    assert.ok(output.metrics.hp >= 1 && output.metrics.hp <= 100);
    assert.ok(output.metrics.mobility >= 1 && output.metrics.mobility <= 100);
    assert.ok(output.metrics.sizeM > 0);
});


test("failed incubation includes causal factors and next-step guidance", () => {
    const species = {
        gci: 8,
        rnaProfile: { signalBalance: "high", expression: "high", stability: "high" },
        incubationProfile: { thermal: 80, nutrient: 82, pace: 72 },
        baseStats: { sizeM: 5, weightKg: 2000, hp: 80, speed: 50, armor: 55, mobility: 45 }
    };
    const assessment = { successChance: 15, mutationRisk: 88, researchCoverage: 50, rnaMatches: 0, rnaTotal: 3 };
    const fixedFailure = () => 0.999999;
    const result = engine.calculateIncubationOutcome(species, assessment, { thermal: 30, nutrient: 30, pace: 30 }, fixedFailure);
    assert.equal(result.success, false);
    assert.ok(result.factorAnalysis.some((factor) => factor.deviation >= 25));
    assert.ok(result.failureReasons.length >= 2);
    assert.ok(result.suggestedActions.length >= 1);
});

test("genome assessment can use hypothesis targets for a partially researched species", () => {
    const species = {
        gci: 1,
        rnaProfile: { signalBalance: "medium", expression: "medium", stability: "high" },
        relatives: [{ id: "relative-a" }, { id: "relative-b" }]
    };
    const dnaSample = { referenceSequence: "ACGT", currentSequence: "TGCA", quality: 80 };
    const hypotheses = { signalBalance: "medium", expression: "high", stability: "low" };
    const result = engine.assessGenome(species, dnaSample, 1, hypotheses, hypotheses);
    assert.equal(result.rnaMatches, 3, "partial research should score the visible hypothesis target, not the hidden full profile");
});


test("genome assessment exposes a reproducible breakdown matching the displayed base-score formula", () => {
    const species = { gci: 3, rnaProfile: { signalBalance: "medium", expression: "low", stability: "high" }, relatives: [{ id: "a" }, { id: "b" }, { id: "c" }] };
    const sample = { referenceSequence: "ACGTACGT", currentSequence: "TGCAAGCA", quality: 70 };
    const profile = { signalBalance: "medium", expression: "low", stability: "high" };
    const result = engine.assessGenome(species, sample, 2, profile);
    const score = result.assessmentScoreBreakdown;
    assert.ok(score);
    assert.ok(Math.abs(score.components.reduce((sum, item) => sum + item.value, 0) - score.rawScore) < 0.001);
    assert.equal(result.successChance, Math.round(score.clampedScore));
    assert.match(score.formula, /uyuşmazlık/);
    assert.equal(score.components.find((item) => item.key === "mismatch").value, -4.5);
});

test("incubation probability report arithmetic matches model penalties, random adjustment and draw", () => {
    const species = { gci: 5, incubationProfile: { thermal: 60, nutrient: 60, pace: 60 }, baseStats: { sizeM: 2, weightKg: 80, hp: 50, speed: 50, armor: 50, mobility: 50 } };
    const assessment = { successChance: 72, mutationRisk: 30, researchCoverage: 60, quality: 75, mismatchCount: 2 };
    const random = seededRandom(23);
    const result = engine.calculateIncubationOutcome(species, assessment, { thermal: 80, nutrient: 60, pace: 40 }, random);
    const breakdown = result.probabilityBreakdown;
    assert.ok(breakdown);
    assert.equal(breakdown.settingPenalty, Number((result.averageDeviation * 0.34).toFixed(2)));
    assert.equal(breakdown.researchPenalty, Number(((100 - assessment.researchCoverage) * 0.055).toFixed(2)));
    assert.equal(breakdown.rawChance, Number((breakdown.baseChance - breakdown.settingPenalty - breakdown.researchPenalty + breakdown.randomAdjustment).toFixed(2)));
    assert.equal(breakdown.successThreshold, result.successChance);
    assert.equal(breakdown.margin, Number((breakdown.draw - breakdown.successThreshold).toFixed(2)));
    assert.equal(result.success, breakdown.draw < breakdown.successThreshold);
    assert.ok(result.modelLimitations.length >= 3);
});


test("DNA template transcription maps A-U, T-A, C-G and G-C in 3′→5′ template order", () => {
    assert.equal(engine.transcribeTemplateToRna("ATGC"), "UACG");
    assert.equal(engine.transcribeTemplateToRna("TTAA"), "AAUU");
    assert.equal(engine.transcribeTemplateToRna("ACGT"), "UGCA");
    assert.equal(engine.transcribeTemplateToRna("ATNX"), "");
    assert.equal(engine.transcribeTemplateToRna(""), "");
});

test("mRNA matches the coding DNA strand in 5′→3′ order with T replaced by U", () => {
    const coding = "TACGTTAA";
    const template = engine.complementSequence(coding);
    const transcript = engine.transcribeTemplateToRna(template);
    assert.equal(template, "ATGCAATT");
    assert.equal(transcript, "UACGUUAA");
    assert.equal(transcript, engine.codingDnaToMrna(coding));
});

test("DNA sequence validation counts complementary pairs rather than identical letters", () => {
    assert.equal(engine.countBasePairMismatches("ACGTACGT", "TGCATGCA"), 0);
    assert.equal(engine.countBasePairMismatches("ACGTACGT", "ACGTACGT"), 8);
});
