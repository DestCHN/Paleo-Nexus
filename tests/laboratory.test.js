"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const engine = require("../game-engine");
const root = path.join(__dirname, "..");

 test("molecular screening is bounded, evidence-aware and explicitly synthetic", () => {
    const completeEvidence = engine.assessSpecimenMolecularScreen({
        id: "SPEC-001",
        quality: 88,
        fieldSurvey: { excavation: { damageIndex: 10 } }
    });
    assert.equal(completeEvidence.integrityScore, 89);
    assert.equal(completeEvidence.fragmentationIndex, 11);
    assert.equal(completeEvidence.contaminationRisk, "low");
    assert.equal(completeEvidence.damageEvidenceAvailable, true);
    assert.ok(completeEvidence.screeningConfidence <= 92);
    assert.ok(completeEvidence.limitations.some((item) => /gerçek moleküler analiz/i.test(item)));

    const missingDamage = engine.assessSpecimenMolecularScreen({ id: "SPEC-002", quality: 70 });
    assert.equal(missingDamage.damageEvidenceAvailable, false);
    assert.equal(missingDamage.excavationDamage, null);
    assert.equal(missingDamage.contaminationRisk, "medium", "missing damage evidence must never produce the best/green risk state");
    assert.ok(missingDamage.integrityScore <= 100 && missingDamage.integrityScore >= 0);
    assert.throws(() => engine.assessSpecimenMolecularScreen({ quality: 80 }), /numune kaydı/i);
});

test("Research Complex exposes six stations and their routes", () => {
    const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
    const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
    for (const station of ["Numune hazırlama", "Moleküler analiz", "DNA / RNA laboratuvarı", "Genom kütüphanesi", "Karşılaştırmalı genetik", "Gelişim simülasyonu"]) {
        assert.match(app, new RegExp(station.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&"), "i"));
    }
    assert.match(app, /laboratory:\s*renderLaboratory/);
    assert.match(app, /molecular:\s*renderMolecularAnalysis/);
    assert.match(app, /genomeLibrary:\s*renderGenomeLibrary/);
    assert.match(html, /data-view="laboratory"/);
    assert.match(html, /data-view="genomeLibrary"/);
});
