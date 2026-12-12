"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const appSource = fs.readFileSync(path.join(root, "js", "app.js"), "utf8");
const start = appSource.indexOf("function collectGuidedExpedition(siteId) {");
const end = appSource.indexOf("\nasync function collectExpedition(siteId, surveyRecord = null) {", start);
assert.ok(start >= 0 && end > start, "collectGuidedExpedition must be present");
const source = appSource.slice(start, end);

test("final collection request keeps the guided session until the main process confirms success", () => {
  const guide = {
    siteId: "holocene_archive", startedAt: "2026-10-12T12:00:00.000Z", completed: ["strata", "surface", "preservation"],
    observations: { strata: "A sufficiently long geology observation", surface: "A sufficiently long excavation observation", preservation: "A sufficiently long preservation observation" },
    discoveries: { strata: ["strata-a", "strata-b"], surface: ["surface-a", "surface-b", "surface-c"], preservation: ["preservation-a", "preservation-b", "preservation-c"] },
    coverage: { strata: [0,1,2,3,4,5,6,7], surface: [0,1,2,3,4,5,6,7], preservation: [0,1,2,3,4,5,6,7] },
    excavation: { grid: Array.from({length:60},(_,index)=>({depth:index<16?0:1,fossil:index<8})), strokesUsed: 25, movesRemaining: 15, damageIndex: 4, toolsUsed: {brush:25,trowel:0,pick:0} },
    preservationAnswers: { "preservation-a": "document", "preservation-b": "stabilize", "preservation-c": "support" },
    preservationOrder: ["document", "stabilize", "transport"]
  };
  let captured = null;
  const sandbox = { state: { expeditionGuide: guide }, toast() {}, collectExpedition: (siteId, record) => { captured = { siteId, record }; }, Date, Object, Array, Set };
  vm.runInNewContext(`${source}; collectGuidedExpedition("holocene_archive");`, sandbox);
  assert.equal(sandbox.state.expeditionGuide, guide, "the working session must not be cleared before IPC success");
  assert.equal(captured.siteId, "holocene_archive");
  assert.deepEqual(Array.from(captured.record.completedSteps), ["strata", "surface", "preservation"]);
  assert.equal(captured.record.excavation.strokesUsed, 25);
  assert.deepEqual(Array.from(captured.record.preservationOrder), ["document", "stabilize", "transport"]);
  assert.equal(captured.record.preservationAnswers["preservation-c"], "support");
});
