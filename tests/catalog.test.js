"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..", "assets", "creatures");
const folders = fs.readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
const catalog = folders.map((folder) => JSON.parse(fs.readFileSync(path.join(root, folder, `${folder}.json`), "utf8")));
const active = catalog.filter((species) => species.catalogVisible !== false);
const expectedMammals = new Set(["woolly-rhino", "elasmotherium", "juxia", "woolly-mammoth", "megaloceros", "panthera-atrox", "paraceratherium", "peltephilus", "sinotherium", "smilodon", "ursus-spelaeus"]);
const expectedDinosaurs = new Set(["pachyrhinosaurus", "carcharodontosaurus", "yi-qi", "allosaurus-europaeus", "camarasaurus-lentus", "charonosaurus-jiayinensis", "microraptor", "pachyrhinosaurus-lakustai", "parasaurolophus-cyrtocristatus", "plateosaurus-gracilis", "spinosaurus-aegyptiacus", "ugrunaaluk-kuukpikensis", "velociraptor-mongoliensis"]);

test("16.2.4 active catalog contains 24 taxa: 13 dinosaurs and 11 mammals", () => {
    assert.equal(active.length, 24);
    assert.deepEqual(new Set(active.filter((item) => item.catalogGroup === "Mammalia").map((item) => item.id)), expectedMammals);
    assert.deepEqual(new Set(active.filter((item) => item.catalogGroup === "Dinosauria").map((item) => item.id)), expectedDinosaurs);
    assert.equal(catalog.length, 27, "three prior species records remain archived for save compatibility");
    assert.ok(catalog.some((species) => species.id === "thylacine" && species.catalogVisible === false));
    assert.ok(catalog.some((species) => species.id === "megatherium" && species.catalogVisible === false));
    assert.ok(catalog.some((species) => species.id === "kulindadromeus" && species.catalogVisible === false));
});

test("every species has a valid synthetic profile, relatives and incubation settings", () => {
    const ids = new Set();
    for (const species of catalog) {
        assert.ok(species.id && !ids.has(species.id)); ids.add(species.id);
        assert.ok(species.name && species.scientificName);
        assert.ok(Number.isFinite(species.gci) && species.gci >= 0 && species.gci <= 10);
        assert.equal(species.referenceSequence.length, 24);
        assert.ok([...species.referenceSequence].every((base) => "ACGT".includes(base)));
        assert.ok(Array.isArray(species.relatives) && species.relatives.length > 0);
        assert.ok(species.rnaProfile.signalBalance && species.rnaProfile.expression && species.rnaProfile.stability);
        assert.ok(["low", "medium", "high"].includes(species.rnaProfile.signalBalance));
        assert.ok(Number.isFinite(species.incubationProfile.thermal));
        assert.ok(Number.isFinite(species.baseStats.sizeM) && species.baseStats.sizeM > 0);
    }
});

test("16.2.4 active species have full-plate WebP portraits bundled locally", () => {
    for (const species of active) {
        const portraitPath = path.join(root, species.id, "portrait.webp");
        assert.ok(fs.existsSync(portraitPath), `missing local full-plate portrait: ${species.id}`);
        const signature = fs.readFileSync(portraitPath).subarray(0, 12).toString("ascii");
        assert.equal(signature.slice(0, 4), "RIFF", `${species.id} must use a WebP container`);
        assert.equal(signature.slice(8, 12), "WEBP", `${species.id} must be WebP`);
        assert.equal(species.image, "portrait.webp");
    }
});


test("Kulindadromeus remains archived but is not an active expedition species", () => {
    const kulinda = catalog.find((species) => species.id === "kulindadromeus");
    assert.ok(kulinda);
    assert.equal(kulinda.catalogVisible, false);
    const main = fs.readFileSync(path.join(__dirname, "..", "main.js"), "utf8");
    assert.match(main, /id: "kulinda_jurassic"[\s\S]*?pool: \[\], locked: true/);
    assert.match(main, /locked: Boolean\(site\.locked\)/);
});
