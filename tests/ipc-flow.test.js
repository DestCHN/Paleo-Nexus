"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Module = require("node:module");

const projectRoot = path.join(__dirname, "..");

test("full research loop persists its specimen, DNA, assembly and final report", async () => {
    const userDataPath = fs.mkdtempSync(path.join(os.tmpdir(), "paleo-nexus-ipc-"));
    const handlers = new Map();
    const originalLoad = Module._load;

    class MockBrowserWindow {
        constructor() {
            this.webContents = { setWindowOpenHandler() {}, on() {} };
        }
        loadFile() {}
        once() {}
        show() {}
        static getAllWindows() { return []; }
    }

    const mockElectron = {
        app: {
            getPath: () => userDataPath,
            whenReady: () => Promise.resolve(),
            on() {},
            quit() {}
        },
        BrowserWindow: MockBrowserWindow,
        ipcMain: { handle: (name, handler) => handlers.set(name, handler) }
    };

    Module._load = function (request, parent, isMain) {
        if (request === "electron") return mockElectron;
        return originalLoad.call(this, request, parent, isMain);
    };

    const call = (channel, ...args) => {
        const handler = handlers.get(channel);
        assert.ok(handler, `IPC handler missing: ${channel}`);
        return handler({}, ...args);
    };

    try {
        process.chdir(projectRoot);
        require(path.join(projectRoot, "main.js"));
        await new Promise((resolve) => setTimeout(resolve, 15));

        const initial = await call("player:get-data");
        assert.equal(initial.director_id, "Emirhan");

        const savedObservation = await call("field:save-observation", {
            siteId: "holocene_archive", stepId: "strata", sessionKey: "holocene_archive:test-session",
            finding: "Jeolojik katman mini görevi tamamlandı ve saha günlüğüne kaydedildi.",
            coverageCount: 12, discoveries: ["strata-a", "strata-b"]
        });
        assert.equal(savedObservation.success, true, "a validated field observation should be written to the local research log");
        assert.equal(savedObservation.playerData.researchLog[0].category, "field");
        const logCountAfterSave = savedObservation.playerData.researchLog.length;
        const repeatedObservation = await call("field:save-observation", {
            siteId: "holocene_archive", stepId: "strata", sessionKey: "holocene_archive:test-session",
            finding: "Jeolojik katman mini görevi tamamlandı ve saha günlüğüne kaydedildi.",
            coverageCount: 12, discoveries: ["strata-a", "strata-b"]
        });
        assert.equal(repeatedObservation.success, true);
        assert.equal(repeatedObservation.alreadySaved, true, "repeated clicks should be idempotent");
        assert.equal(repeatedObservation.playerData.researchLog.length, logCountAfterSave, "repeated clicks must not create duplicate field logs");
        const invalidObservation = await call("field:save-observation", {
            siteId: "holocene_archive", stepId: "strata", sessionKey: "holocene_archive:invalid-session",
            finding: "This should not save because coverage is short.", coverageCount: 7, discoveries: ["strata-a", "strata-b"]
        });
        assert.equal(invalidObservation.success, false, "server-side field save validation must reject incomplete coverage");
        const savedExcavationObservation = await call("field:save-observation", {
            siteId: "holocene_archive", stepId: "surface", sessionKey: "holocene_archive:surface-session",
            finding: "Elle kazı tamamlandı: kemik parçaları açığa çıkarıldı ve alan incelendi.",
            coverageCount: 8, discoveries: ["surface-a", "surface-b", "surface-c"],
            excavation: { clearedTiles: 18, exposedFragments: 10, sectorsVisited: 8, strokesUsed: 30, damageIndex: 12 }
        });
        assert.equal(savedExcavationObservation.success, true, "the local log must accept an excavation only after all three objectives");
        const savedPreservationObservation = await call("field:save-observation", {
            siteId: "holocene_archive", stepId: "preservation", sessionKey: "holocene_archive:preservation-session",
            finding: "Numune koruma kararları ve işlem sırası tamamlandı.",
            coverageCount: 9, discoveries: ["preservation-a", "preservation-b", "preservation-c"],
            preservationAnswers: { "preservation-a": "document", "preservation-b": "stabilize", "preservation-c": "support" },
            preservationOrder: ["document", "stabilize", "transport"]
        });
        assert.equal(savedPreservationObservation.success, true, "the local log must persist the validated evidence decisions");
        assert.match(savedPreservationObservation.playerData.researchLog.find((entry) => entry.relatedId === "holocene_archive:preservation-session:preservation").description, /Numune koruma kararları/);

        const scanCells = Array.from({ length: 12 }, (_, index) => index * 2);
        const survey = {
            siteId: "holocene_archive",
            startedAt: new Date().toISOString(),
            completedSteps: ["strata", "surface", "preservation"],
            observations: {
                strata: "Katman yapısı elle tarandı ve kaydedildi.",
                surface: "Fosil yüzeyi ızgarada elle tarandı.",
                preservation: "Koruma kanıtları ve karar sırası değerlendirildi."
            },
            coverage: { strata: scanCells, surface: scanCells.slice(0, 10), preservation: scanCells.slice(0, 9) },
            discoveries: { strata: ["strata-a", "strata-b"], surface: ["surface-a", "surface-b", "surface-c"], preservation: ["preservation-a", "preservation-b", "preservation-c"] },
            preservationAnswers: { "preservation-a": "document", "preservation-b": "stabilize", "preservation-c": "support" },
            preservationOrder: ["document", "stabilize", "transport"],
            excavation: { clearedTiles: 20, exposedFragments: 8, strokesUsed: 24, movesRemaining: 16, damageIndex: 12, toolsUsed: { brush: 16, trowel: 8, pick: 0 }, sectorsVisited: scanCells.slice(0, 10) }
        };
        let result = await call("expedition:run", "holocene_archive");
        assert.equal(result.success, false);
        assert.match(result.message, /üç manuel saha taramasını/i);
        const withoutDigReport = { ...survey, excavation: null };
        result = await call("expedition:run", "holocene_archive", withoutDigReport);
        assert.equal(result.success, false, "the server must reject a field survey without a completed excavation mini-game");
        result = await call("expedition:run", "holocene_archive", survey);
        assert.equal(result.success, true);
        const specimenId = result.specimen.id;
        assert.equal(result.specimen.scanStatus, "unscanned");
        assert.equal(result.specimen.speciesId, null);
        assert.equal(Object.hasOwn(result.specimen, "targetSpeciesId"), false);
        assert.deepEqual(result.specimen.fieldSurvey.preservationAnswers, { "preservation-a": "document", "preservation-b": "stabilize", "preservation-c": "support" });
        assert.deepEqual(result.specimen.fieldSurvey.preservationOrder, ["document", "stabilize", "transport"]);
        assert.equal(result.specimen.fieldSurvey.coverageCounts.strata, 12);
        assert.equal(result.specimen.fieldSurvey.coverageCounts.surface, 10);
        assert.equal(result.specimen.fieldSurvey.coverageCounts.preservation, 9);
        assert.equal(result.specimen.fieldSurvey.excavation.exposedFragments, 8);
        assert.equal(result.specimen.fieldSurvey.excavation.damageIndex, 12);
        assert.match(result.specimen.notes, /kazı hasar indeksi 12\/100; kalite etkisi -3/i);
        assert.deepEqual(result.specimen.fieldSurvey.discoveryCounts, { strata: 2, surface: 3, preservation: 3 });

        const molecularBudgetBefore = result.playerData.budget;
        const molecular = await call("molecular:run-analysis", specimenId);
        assert.equal(molecular.success, true, "molecular pre-analysis should persist a simulation report for an archived specimen");
        assert.equal(molecular.report.specimenId, specimenId);
        assert.equal(typeof molecular.report.integrityScore, "number");
        assert.equal(molecular.playerData.molecularReports.length, 1);
        const molecularBudgetAfter = molecular.playerData.budget;
        assert.equal(molecularBudgetAfter, molecularBudgetBefore - 12500);
        const repeatedMolecular = await call("molecular:run-analysis", specimenId);
        assert.equal(repeatedMolecular.success, true);
        assert.equal(repeatedMolecular.alreadyAnalyzed, true, "repeated analysis should return the archived report instead of charging twice");
        assert.equal(repeatedMolecular.playerData.budget, molecularBudgetAfter);

        result = await call("specimen:scan", specimenId);
        assert.equal(result.success, true);
        assert.equal(result.specimen.speciesId, "juxia");

        const relative = result.species.relatives[0];
        const prematureReference = await call("reference:collect-sample", specimenId, relative.id, "field");
        assert.equal(prematureReference.success, false, "reference collection requires archived evidence");
        assert.match(prematureReference.message, /kanıt dosyasını/i);
        const evidenceBundle = {
            evidenceConfidence: { anatomy: "medium", ecology: "low", genome: "high", physiology: "medium", uncertainty: "high" },
            evidenceNotes: {
                anatomy: "Anatomik karşılaştırma okundu ve kaydedildi.",
                ecology: "Ekoloji kaydı incelendi ve kaydedildi.",
                genome: "Genom kaynağı incelendi ve kaydedildi.",
                physiology: "Fizyoloji karşılaştırması ve sınırları incelendi.",
                uncertainty: "Belirsizlik alanları sınıflandırılıp not edildi."
            }
        };
        result = await call("research:study-relative", specimenId, relative.id);
        assert.equal(result.success, false);
        result = await call("research:study-relative", specimenId, relative.id, evidenceBundle);
        assert.equal(result.success, true);
        assert.ok(result.profile.incubationProfile.thermal > 0);
        assert.deepEqual(result.record.evidenceConfidence, evidenceBundle.evidenceConfidence);
        assert.deepEqual(result.record.evidenceNotes, evidenceBundle.evidenceNotes);

        result = await call("specimen:extract-dna", specimenId);
        assert.equal(result.success, false, "DNA stays locked until a reference sample is catalogued");
        assert.match(result.message, /örneğini sahadan/i);

        result = await call("reference:collect-sample", specimenId, relative.id, "field");
        assert.equal(result.success, true);
        assert.equal(result.sample.source, "field");
        assert.equal(result.playerData.referenceSamples.length, 1);
        assert.equal(result.sample.status, "catalogued");

        result = await call("specimen:extract-dna", specimenId);
        assert.equal(result.success, true);
        const sample = result.sample;

        const complementarySequence = [...sample.referenceSequence].map((base) => ({ A: "T", T: "A", G: "C", C: "G" })[base]).join("");
        result = await call("dna:update-sequence", sample.id, complementarySequence);
        assert.equal(result.success, true);
        result = await call("dna:validate-sequence", sample.id);
        assert.equal(result.success, true);
        const verifiedLogCount = result.playerData.researchLog.length;
        const repeatedValidation = await call("dna:validate-sequence", sample.id);
        assert.equal(repeatedValidation.success, true);
        assert.equal(repeatedValidation.alreadyVerified, true);
        assert.equal(repeatedValidation.playerData.researchLog.length, verifiedLogCount, "re-validating a locked sequence must not duplicate journal entries");

        const profile = result.playerData.comparativeProfiles.juxia;
        const wrongRnaSettings = {
            signalBalance: profile.signalBalance === "high" ? "low" : "high",
            expression: profile.expression === "high" ? "low" : "high",
            stability: profile.stability === "high" ? "low" : "high"
        };
        const budgetBeforeWrongRna = result.playerData.budget;
        const wrongRna = await call("dna:assemble-genome", sample.id, wrongRnaSettings);
        assert.equal(wrongRna.success, false, "backend must enforce the same RNA target categories as the UI");
        assert.equal(wrongRna.playerData.budget, budgetBeforeWrongRna, "a rejected RNA montage must not consume budget");
        const rnaSettings = { signalBalance: profile.signalBalance, expression: profile.expression, stability: profile.stability };
        result = await call("dna:update-rna-settings", sample.id, rnaSettings);
        assert.equal(result.success, true);
        result = await call("dna:assemble-genome", sample.id, rnaSettings);
        assert.equal(result.success, true);
        assert.equal(result.assembly.assessment.rnaMatches, 3, "the saved assessment must use the same target categories the UI showed");
        const assembly = result.assembly;

        result = await call("incubation:start", assembly.id, result.playerData.comparativeProfiles.juxia.incubationProfile);
        assert.equal(result.success, true);

        const savePath = path.join(userDataPath, "player_data.json");
        const saved = JSON.parse(fs.readFileSync(savePath, "utf8"));
        saved.activeIncubation.endsAt = Date.now() - 1000;
        fs.writeFileSync(savePath, JSON.stringify(saved, null, 2));

        result = await call("incubation:complete");
        assert.equal(result.success, true);
        assert.ok(result.report && ["success", "failed"].includes(result.report.status));

        const finalData = await call("player:get-data");
        assert.equal(finalData.specimens[0].dnaSampleId, sample.id);
        assert.equal(finalData.molecularReports.length, 1);
        assert.equal(finalData.molecularReports[0].specimenId, finalData.specimens[0].id);
        assert.equal(finalData.specimens[0].fieldSurvey.coverageCounts.strata, 12);
        assert.deepEqual(finalData.researchedRelatives[0].evidenceConfidence, evidenceBundle.evidenceConfidence);
        assert.deepEqual(finalData.researchedRelatives[0].evidenceNotes, evidenceBundle.evidenceNotes);
        assert.equal(finalData.dnaSamples[0].assemblyId, assembly.id);
        assert.equal(finalData.incubationHistory.length, 1);
        assert.equal(finalData.genomeAssemblies[0].status === "complete" || finalData.genomeAssemblies[0].status === "ready-for-incubation", true);

        const savedAfterCompletion = JSON.parse(fs.readFileSync(savePath, "utf8"));
        const budgetBeforeInvalidScan = saved.budget;
        const fakeSpecimen = { ...savedAfterCompletion.specimens[0], id: "PN-SMP-INVALID", fieldCode: "FIELD-INVALID", targetSpeciesId: "species-does-not-exist", speciesId: null, speciesName: null, scanStatus: "unscanned", dnaSampleId: null };
        savedAfterCompletion.specimens.unshift(fakeSpecimen);
        savedAfterCompletion.inventory.fossil_fragments = Math.max(1, savedAfterCompletion.inventory.fossil_fragments);
        fs.writeFileSync(savePath, JSON.stringify(savedAfterCompletion, null, 2));
        const invalidScan = await call("specimen:scan", fakeSpecimen.id);
        assert.equal(invalidScan.success, false);
        assert.equal(invalidScan.playerData.budget, budgetBeforeInvalidScan, "invalid scan target must be rejected before spending");
        assert.equal(JSON.parse(fs.readFileSync(savePath, "utf8")).budget, budgetBeforeInvalidScan, "invalid scan target must not desync persisted budget");

        const budgetBeforeInvalidIncubation = JSON.parse(fs.readFileSync(savePath, "utf8")).budget;
        const currentSaved = JSON.parse(fs.readFileSync(savePath, "utf8"));
        const readyClone = { ...currentSaved.genomeAssemblies[0], id: "PN-GEN-MISSING-DNA", status: "ready-for-incubation", dnaSampleId: "PN-DNA-MISSING" };
        currentSaved.genomeAssemblies.unshift(readyClone);
        fs.writeFileSync(savePath, JSON.stringify(currentSaved, null, 2));
        const invalidIncubation = await call("incubation:start", readyClone.id, { thermal: 68, nutrient: 64, pace: 55 });
        assert.equal(invalidIncubation.success, false);
        assert.equal(invalidIncubation.playerData.budget, budgetBeforeInvalidIncubation, "missing source DNA must be rejected before spending");
        assert.equal(JSON.parse(fs.readFileSync(savePath, "utf8")).budget, budgetBeforeInvalidIncubation, "missing source DNA must not desync persisted budget");

        const sitesBeforeAnySynthesis = await call("expedition:get-sites");
        assert.equal(sitesBeforeAnySynthesis.find((site) => site.id === "mesozoic_formation").locked, false, "dinosaur sites must be available before completing mammal syntheses");
        const sitesAfterSynthesis = await call("expedition:get-sites");
        assert.equal(sitesAfterSynthesis.find((site) => site.id === "mesozoic_formation").locked, false);

        const malformedSave = JSON.parse(fs.readFileSync(savePath, "utf8"));
        malformedSave.specimens.unshift(null, "not-a-record", []);
        malformedSave.dnaSamples.unshift(null, { id: "broken-dna", speciesId: "thylacine" });
        malformedSave.researchedRelatives.unshift(null);
        malformedSave.referenceSamples.unshift(null);
        malformedSave.genomeAssemblies.unshift(null);
        malformedSave.incubationHistory.unshift(null);
        malformedSave.createdOrganisms.unshift(null);
        malformedSave.expeditionHistory.unshift(null);
        malformedSave.researchLog.unshift(null);
        fs.writeFileSync(savePath, JSON.stringify(malformedSave, null, 2));
        const recoveredData = await call("player:get-data");
        for (const key of ["specimens", "dnaSamples", "researchedRelatives", "referenceSamples", "genomeAssemblies", "incubationHistory", "createdOrganisms", "expeditionHistory", "researchLog"]) {
            assert.ok(Array.isArray(recoveredData[key]), `${key} remains an array after malformed save recovery`);
            assert.equal(recoveredData[key].some((item) => !item || typeof item !== "object" || Array.isArray(item)), false, `${key} must not expose null or primitive records to the UI`);
        }
        assert.equal(recoveredData.dnaSamples.some((item) => item.id === "broken-dna"), false, "incomplete DNA records must be discarded before the renderer uses them");
    } finally {
        Module._load = originalLoad;
        fs.rmSync(userDataPath, { recursive: true, force: true });
    }
});
