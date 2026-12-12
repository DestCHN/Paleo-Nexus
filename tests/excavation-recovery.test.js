"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");

function loadDig(extra = "") {
  const hashStart = source.indexOf("function hashString(value)");
  const hashEnd = source.indexOf("const rnaLabels", hashStart);
  const digStart = source.indexOf("const EXCAVATION_COLUMNS = 6");
  const digEnd = source.indexOf("function renderExcavationWorkspace", digStart);
  const hitStart = source.indexOf("function hitExcavationCell(rawIndex)");
  const hitEnd = source.indexOf("function restartExcavation()", hitStart);
  assert.ok(hashStart >= 0 && hashEnd > hashStart && digStart > hashEnd && digEnd > digStart && hitStart > digEnd && hitEnd > hitStart);
  const messages = [];
  let renders = 0;
  const guide = { siteId: "holocene_archive", activeStep: "surface", completed: [], scenarioSeed: 4242, coverage: { strata: [], surface: [], preservation: [] }, discoveries: { strata: [], surface: [], preservation: [] } };
  const sandbox = { state: { expeditionGuide: guide }, toast: (message, type = "success") => messages.push({ message, type }), renderExpeditionGuide: () => { renders += 1; } };
  vm.runInNewContext(`${source.slice(hashStart, hashEnd)}\n${source.slice(digStart, digEnd)}\n${source.slice(hitStart, hitEnd)}\n${extra}`, sandbox);
  return { sandbox, guide, messages, get renders() { return renders; } };
}

test("quick dig has a small 6x4 grid with ten fossil pieces and a 20-stroke budget", () => {
  const { sandbox, guide } = loadDig();
  const dig = sandbox.ensureExcavationState(guide);
  assert.equal(dig.grid.length, 24);
  assert.equal(dig.grid.filter((tile) => tile.fossil).length, 10);
  assert.ok(dig.grid.every((tile) => tile.depth >= 1 && tile.depth <= 2));
  assert.equal(dig.movesRemaining, 20);
});

test("fossil layout changes with the session seed", () => {
  const a = loadDig(); const b = loadDig();
  b.guide.scenarioSeed = 98765;
  const bonesA = a.sandbox.ensureExcavationState(a.guide).grid.filter((tile) => tile.fossil).map((tile) => tile.index).join(",");
  const bonesB = b.sandbox.ensureExcavationState(b.guide).grid.filter((tile) => tile.fossil).map((tile) => tile.index).join(",");
  const retry = loadDig(); retry.guide.scenarioSeed = 11111;
  const bonesC = retry.sandbox.ensureExcavationState(retry.guide).grid.filter((tile) => tile.fossil).map((tile) => tile.index).join(",");
  assert.ok(new Set([bonesA, bonesB, bonesC]).size >= 2, "layouts should vary between seeds");
});

test("brushing every fossil tile completes the dig within the stroke budget and records valid survey numbers", () => {
  const ctx = loadDig();
  const { sandbox, guide } = ctx;
  const dig = sandbox.ensureExcavationState(guide);
  const fossils = dig.grid.filter((tile) => tile.fossil).map((tile) => tile.index);
  const extras = dig.grid.filter((tile) => !tile.fossil).slice(0, 2).map((tile) => tile.index);
  for (const index of [...fossils, ...extras]) {
    for (let attempt = 0; attempt < 3 && dig.grid[index].depth > 0 && dig.movesRemaining > 0; attempt += 1) sandbox.hitExcavationCell(index);
  }
  const stats = sandbox.excavationStats(guide);
  assert.equal(stats.ready, true);
  assert.ok(stats.soilCleared >= 10 && stats.exposedFragments >= 6 && stats.sectorsVisited >= 8);
  assert.ok(dig.strokesUsed <= 20);
  assert.equal(dig.toolsUsed.brush, dig.strokesUsed);
  assert.equal(dig.damageIndex, 0);
  assert.deepEqual([...guide.discoveries.surface].sort(), ["surface-a", "surface-b", "surface-c"]);
});

test("running out of strokes blocks further digging and progress stays bounded", () => {
  const ctx = loadDig();
  const { sandbox, guide, messages } = ctx;
  const dig = sandbox.ensureExcavationState(guide);
  dig.strokesUsed = 20; dig.movesRemaining = 0;
  sandbox.hitExcavationCell(0);
  assert.equal(dig.strokesUsed, 20);
  assert.match(messages.at(-1).message, /Kazı adımların bitti/);
  assert.equal(sandbox.excavationProgressPercent({ exposedFragments: 13, soilCleared: 16, sectorsVisited: 20 }), 100);
});

test("neighbour hints count adjacent fossil tiles", () => {
  const { sandbox, guide } = loadDig();
  const dig = sandbox.ensureExcavationState(guide);
  const tile = dig.grid.find((item) => !item.fossil);
  const expected = dig.grid.filter((other) => other.fossil && Math.abs(other.x - tile.x) <= 1 && Math.abs(other.y - tile.y) <= 1).length;
  assert.equal(sandbox.excavationNeighbourFossils(dig.grid, tile), expected);
});

test("a finished dig always offers an enabled save button and unfinished digs keep it disabled", () => {
  const hashStart = source.indexOf("function hashString(value)");
  const hashEnd = source.indexOf("const rnaLabels", hashStart);
  const digStart = source.indexOf("const EXCAVATION_COLUMNS = 6");
  const digEnd = source.indexOf("function renderPreservationProtocol", digStart);
  assert.ok(digEnd > digStart);
  const guide = { siteId: "holocene_archive", activeStep: "surface", completed: [], scenarioSeed: 77, coverage: { strata: [], surface: [], preservation: [] }, discoveries: { strata: [], surface: [], preservation: [] } };
  const sandbox = { state: { expeditionGuide: guide, fieldObservationPending: false }, esc: (value) => String(value), guide };
  vm.runInNewContext(`${source.slice(hashStart, hashEnd)}\n${source.slice(digStart, digEnd)}\nfreshHtml = renderExcavationWorkspace(guide, { title: "Test" }, false);\nconst dig = ensureExcavationState(guide);\nfor (const tile of dig.grid) { if (tile.fossil || tile.index % 2 === 0) { tile.depth = 0; guide.coverage.surface.push(tile.index); } }\nreadyHtml = renderExcavationWorkspace(guide, { title: "Test" }, false);\nreadyStats = excavationStats(guide);`, sandbox);
  const buttonOf = (html) => (html.match(/<button[^>]*data-action="save-field-observation"[^>]*>/) || [""])[0];
  assert.ok(buttonOf(sandbox.freshHtml), "save button must always be rendered");
  assert.match(buttonOf(sandbox.freshHtml), /disabled/);
  assert.equal(sandbox.readyStats.ready, true);
  assert.ok(buttonOf(sandbox.readyHtml));
  assert.doesNotMatch(buttonOf(sandbox.readyHtml), /disabled/);
});
