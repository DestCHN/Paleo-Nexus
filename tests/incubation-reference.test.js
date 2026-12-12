"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { resolveIncubationReference } = require("../js/incubation-reference.js");

const spinosaurus = {
  id: "spinosaurus-aegyptiacus",
  referenceTargetCount: 1,
  relatives: [{ id: "ostrich" }],
  incubationProfile: { thermal: 68, nutrient: 90, pace: 43 }
};

test("one completed required living reference unlocks all three defined model parameters", () => {
  const result = resolveIncubationReference(spinosaurus, 1, {
    incubationProfile: { thermal: 68, nutrient: 90, pace: 43 }
  });
  assert.equal(result.totalReferences, 1);
  assert.equal(result.requiredResearchCount, 1);
  assert.equal(result.researchComplete, true);
  assert.deepEqual(result.known, { thermal: true, nutrient: true, pace: true });
  assert.deepEqual(result.values, { thermal: 68, nutrient: 90, pace: 43 });
  assert.equal(result.unknownCount, 0);
  assert.equal(result.complete, true);
});

test("incomplete research does not mark model parameters as researched", () => {
  const species = { ...spinosaurus, referenceTargetCount: 2, relatives: [{ id: "ostrich" }, { id: "emu" }] };
  const result = resolveIncubationReference(species, 1, {
    incubationProfile: { thermal: 68, nutrient: 90, pace: 43 }
  });
  assert.equal(result.requiredResearchCount, 2);
  assert.equal(result.researchComplete, false);
  assert.deepEqual(result.known, { thermal: false, nutrient: false, pace: false });
  assert.equal(result.unknownCount, 3);
});

test("research-complete legacy profile uses species model defaults when stored profile is missing", () => {
  const result = resolveIncubationReference(spinosaurus, 1, {});
  assert.equal(result.complete, true);
  assert.deepEqual(result.values, { thermal: 68, nutrient: 90, pace: 43 });
  assert.deepEqual(result.known, { thermal: true, nutrient: true, pace: true });
});

test("species with no living reference cannot claim completed reference research", () => {
  const result = resolveIncubationReference({ relatives: [], incubationProfile: { thermal: 60, nutrient: 60, pace: 60 } }, 0, {});
  assert.equal(result.researchComplete, false);
  assert.equal(result.complete, false);
  assert.equal(result.unknownCount, 3);
});

test("incubation screen uses the shared research-target resolver", () => {
  const root = path.join(__dirname, "..");
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const app = fs.readFileSync(path.join(root, "js", "app.js"), "utf8");
  assert.match(html, /js\/incubation-reference\.js/);
  assert.match(app, /PaleoNexusIncubationReference\?\.resolveIncubationReference/);
  assert.doesNotMatch(app, /totalReferences\s*>\s*1\s*&&\s*researchedCount\s*>=\s*totalReferences/);
});
