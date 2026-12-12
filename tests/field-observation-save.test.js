"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const appSource = fs.readFileSync(path.join(root, "js", "app.js"), "utf8");
const start = appSource.indexOf("async function saveFieldObservation(stepId) {");
const end = appSource.indexOf("\nfunction collectGuidedExpedition(siteId) {", start);
assert.ok(start >= 0 && end > start, "saveFieldObservation must be present");
const functionSource = appSource.slice(start, end);

async function runSave(stepId, guidePatch, saveResponse = { success: true, playerData: { researchLog: [] }, message: "saved" }) {
  const messages = [];
  const savedPayloads = [];
  const guide = {
    siteId: "holocene_archive", startedAt: "2026-10-12T12:00:00.000Z", scenarioSeed: 12345,
    activeStep: stepId, completed: [], observations: {},
    coverage: { strata: [], surface: [], preservation: [] },
    discoveries: { strata: [], surface: [], preservation: [] }, preservationAnswers: {}, preservationOrder: [],
    ...guidePatch
  };
  const sandbox = {
    state: { expeditionGuide: guide, sites: [{ id: "holocene_archive", substrate: "Kompakt kil", region: "Güney yarımküre" }], player: {}, fieldObservationPending: false },
    toast: (message, type = "success") => messages.push({ message, type }),
    renderExpeditionGuide: () => {},
    renderResources: () => {},
    api: { saveFieldObservation: async (payload) => { savedPayloads.push(payload); return saveResponse; } },
    excavationStats: () => ({ ready: true, exposedFragments: 8, soilCleared: 20, sectorsVisited: 9 }),
    PRESERVATION_UI_CORRECT: { "preservation-a": "document", "preservation-b": "stabilize", "preservation-c": "support" },
    PRESERVATION_UI_ORDER: ["document", "stabilize", "transport"],
    PRESERVATION_ORDER_LABELS: { document: "Bulguyu belgele", stabilize: "Numuneyi stabilize et", transport: "Destekleyerek taşı" },
    preservationAnswersComplete: (answers) => ["preservation-a", "preservation-b", "preservation-c"].every((key, index) => answers?.[key] === ["document", "stabilize", "support"][index]),
    preservationOrderComplete: (order) => JSON.stringify(order) === JSON.stringify(["document", "stabilize", "transport"])
  };
  vm.runInNewContext(`${functionSource}; promise = saveFieldObservation(${JSON.stringify(stepId)});`, sandbox);
  await sandbox.promise;
  return { guide, messages, savedPayloads, state: sandbox.state };
}

test("saving the first geology observation persists locally without evaluating unrelated excavation data", async () => {
  const coverage = Array.from({ length: 13 }, (_, index) => index);
  const result = await runSave("strata", { coverage: { strata: coverage, surface: [], preservation: [] }, discoveries: { strata: ["strata-a", "strata-b"], surface: [], preservation: [] } });
  assert.deepEqual(Array.from(result.guide.completed), ["strata"]);
  assert.match(result.guide.observations.strata, /Jeolojik katman görevi tamamlandı/);
  assert.equal(result.messages.at(-1).type, "success");
  assert.match(result.messages.at(-1).message, /kalıcı olarak araştırma günlüğüne kaydedildi/);
  assert.equal(result.savedPayloads.length, 1);
  assert.equal(result.savedPayloads[0].stepId, "strata");
  assert.equal(result.savedPayloads[0].coverageCount, 13);
});

test("saving the excavation observation evaluates excavation data only for the excavation step", async () => {
  const coverage = Array.from({ length: 10 }, (_, index) => index);
  const result = await runSave("surface", { coverage: { strata: [], surface: coverage, preservation: [] }, discoveries: { strata: [], surface: ["surface-a", "surface-b", "surface-c"], preservation: [] }, excavation: { movesRemaining: 3, strokesUsed: 22, damageIndex: 10 } });
  assert.deepEqual(Array.from(result.guide.completed), ["surface"]);
  assert.match(result.guide.observations.surface, /8 kemik parçası/);
});

test("preservation observation saves only after three evidence decisions and the correct sequence", async () => {
  const coverage = Array.from({ length: 9 }, (_, index) => index);
  const common = { coverage: { strata: [], surface: [], preservation: coverage }, discoveries: { strata: [], surface: [], preservation: ["preservation-a", "preservation-b", "preservation-c"] } };
  const answers = { "preservation-a": "document", "preservation-b": "stabilize", "preservation-c": "support" };
  const order = ["document", "stabilize", "transport"];
  const blocked = await runSave("preservation", { ...common, preservationAnswers: answers, preservationOrder: ["stabilize", "document", "transport"] });
  assert.equal(blocked.guide.completed.length, 0);
  assert.match(blocked.messages[0].message, /koruma adımlarının doğru sırasını/);
  const missingDecision = await runSave("preservation", { ...common, preservationAnswers: { ...answers, "preservation-b": "heat-dry" }, preservationOrder: order });
  assert.equal(missingDecision.guide.completed.length, 0);
  const saved = await runSave("preservation", { ...common, preservationAnswers: answers, preservationOrder: order });
  assert.deepEqual(Array.from(saved.guide.completed), ["preservation"]);
  assert.match(saved.guide.observations.preservation, /mikro çatlak/i);
  assert.equal(saved.savedPayloads.length, 1);
  assert.deepEqual(Array.from(saved.savedPayloads[0].preservationOrder), order);
});


test("failed disk save does not mark a field stage complete or lose its working guide", async () => {
  const coverage = Array.from({ length: 10 }, (_, index) => index);
  const result = await runSave("strata", {
    coverage: { strata: coverage, surface: [], preservation: [] },
    discoveries: { strata: ["strata-a", "strata-b"], surface: [], preservation: [] }
  }, { success: false, message: "Disk offline", playerData: { researchLog: [] } });
  assert.deepEqual(Array.from(result.guide.completed), []);
  assert.equal(result.state.expeditionGuide, result.guide);
  assert.equal(result.state.fieldObservationPending, false);
  assert.equal(result.messages.at(-1).type, "error");
  assert.match(result.messages.at(-1).message, /Disk offline/);
});
