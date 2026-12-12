"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const app = fs.readFileSync(path.join(root, "js", "app.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const previewHtml = fs.readFileSync(path.join(root, "preview.html"), "utf8");
const previewMock = fs.readFileSync(path.join(root, "preview-mock.js"), "utf8");
const css = fs.readFileSync(path.join(root, "css", "theme-13.css"), "utf8") + fs.readFileSync(path.join(root, "css", "theme-16-2-3-clarity.css"), "utf8") + fs.readFileSync(path.join(root, "css", "theme-16-2-4-full-species-art.css"), "utf8");

function extractObjectKeys(source, objectName) {
    const match = source.match(new RegExp(`const ${objectName} = \\{([\\s\\S]*?)\\n\\};`));
    assert.ok(match, `${objectName} should exist`);
    return [...match[1].matchAll(/^\s*["']?([\w-]+)["']?\s*:/gm)].map((entry) => entry[1]);
}

function loadSpecies() {
    const dir = path.join(root, "assets", "creatures");
    return fs.readdirSync(dir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => JSON.parse(fs.readFileSync(path.join(dir, entry.name, `${entry.name}.json`), "utf8")));
}

test("researcher profile is above the main navigation and has custom identity/stats", () => {
    const profilePosition = html.indexOf('class="researcher-profile-panel"');
    const navPosition = html.indexOf('id="primary-nav"');
    assert.ok(profilePosition >= 0 && navPosition > profilePosition);
    for (const id of ["researcher-avatar", "profile-role", "profile-institute", "profile-expeditions", "profile-discoveries", "profile-syntheses", "profile-xp", "profile-xp-bar", "profile-rank"]) {
        assert.match(html, new RegExp(`id="${id}"`));
    }
    assert.doesNotMatch(html, /class="researcher-card"/);
});

test("expedition screen is a full-width geographic atlas with 22 geologic field regions", () => {
    const renderStart = app.indexOf("function renderExpedition() {");
    const renderEnd = app.indexOf("function renderArchive", renderStart);
    const render = app.slice(renderStart, renderEnd);
    assert.match(render, /class="expedition-world-image"/);
    assert.match(render, /class="expedition-map-marker/);
    assert.match(render, /class="expedition-region-panel"/);
    assert.match(render, /class="expedition-region-history"/);
    assert.match(render, /class="expedition-region-fauna"/);
    assert.match(render, /class="expedition-target-species-grid"/);
    assert.match(render, /expedition-target-species-image/);
    assert.match(render, /expedition-target-species-placeholder/);
    assert.match(render, /data-action="field-site-go"/);
    assert.match(render, /data-action="run-expedition"/);
    assert.match(render, /data-action="toggle-expedition-filters"/);
    assert.match(render, /data-action="set-expedition-filter"/);
    assert.match(render, /data-action="expedition-map-zoom"/);
    assert.match(render, /data-action="open-source-url"/);
    assert.doesNotMatch(render, /class="field-atlas-card/);
    const siteIds = ["holocene_archive", "eurasian_steppe", "south_america", "north_america", "siberian_permafrost", "mesozoic_formation", "kulinda_jurassic", "tiaojishan_formation", "kem_kem_group", "lourinha_formation", "morrison_formation", "jiufotang_formation", "wapiti_formation", "fruitland_formation", "trossingen_formation", "bahariya_formation", "yuliangze_formation", "prince_creek_formation", "djadochta_formation", "bugti_hills", "linxia_basin", "european_cave_archive"];
    const coordinateKeys = extractObjectKeys(app, "expeditionMapCoordinates");
    const loreKeys = extractObjectKeys(app, "expeditionSiteLore");
    for (const site of siteIds) {
        assert.ok(coordinateKeys.includes(site), `missing map coordinate: ${site}`);
        assert.ok(loreKeys.includes(site), `missing regional history: ${site}`);
    }
    assert.equal(coordinateKeys.length, 22);
    assert.match(css, /expedition-region-reveal/);
    assert.match(css, /expedition-marker-select/);
});

test("the geographic expedition atlas is packaged as a high-resolution widescreen PNG", () => {
    const atlasPath = path.join(root, "assets", "ui", "expedition-world-atlas.png");
    assert.ok(fs.existsSync(atlasPath), "world atlas image must ship with the app");
    const png = fs.readFileSync(atlasPath);
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.equal(png.readUInt32BE(16), 2400);
    assert.equal(png.readUInt32BE(20), 1067);
});

test("every unique living reference candidate has an image route and a source link", () => {
    const images = extractObjectKeys(app, "relativeImageReferences");
    const species = loadSpecies();
    const relatives = new Set(species.flatMap((item) => item.relatives || []).map((item) => item.id));
    assert.equal(relatives.size, 42, "living reference pool size should be stable and broad");
    for (const relative of relatives) assert.ok(images.includes(relative), `missing living-reference image: ${relative}`);
    assert.equal(images.length, relatives.size);
    assert.match(app, /Special:FilePath/);
    assert.match(app, /data-action="open-image-credit"/);
    assert.match(app, /data-fallback-label/);
    assert.match(app, /placeholder\.hidden = false/);
});

test("ZooPedia shows the living-reference photo library before a fossil target is selected", () => {
    assert.match(app, /function renderZoopediaLivingLibrary\(\)/);
    assert.match(app, /if \(!species\) return renderZoopediaLivingLibrary\(\)/);
    assert.match(app, /zoopedia-library-grid/);
    assert.match(app, /makeRelativeImage\(relative, "zoopedia-card-art"\)/);
    assert.match(app, /data-zoopedia-search-input/);
    assert.match(app, /if \(!sample\)[\s\S]*?zoopedia-unknown/);
    assert.match(app, /if \(!species\) return renderZoopediaLivingLibrary\(\)/);
    assert.match(css, /zoopedia-library-card/);
    assert.match(css, /zoopedia-library-intro/);
});

test("PaleoPedia disclaimer has a separate visual gap from its unknown cards and app footer", () => {
    assert.match(css, /\.paleo-unknown-grid\s*\{\s*margin-bottom:\s*30px\s*!important/);
    assert.match(css, /\.paleo-page\s*>\s*\.notice\s*\{[^}]*margin-top:\s*28px\s*!important/s);
    assert.match(css, /\.paleo-page\s*>\s*\.notice\s*\{[^}]*background:\s*#111a23/s);
    assert.match(html, /class="app-footer"/);
});

test("browser preview uses the same 24-species, expanded-reference, 22-field-site catalogue", async () => {
    const context = { window: {} };
    vm.runInNewContext(previewMock, context, { timeout: 1000 });
    const catalog = await context.window.paleoNexus.getAllCreatures();
    const sites = await context.window.paleoNexus.getExpeditionSites();
    assert.equal(catalog.length, 24);
    assert.ok(new Set(catalog.flatMap((item) => item.relatives || []).map((item) => item.id)).size >= 30);
    assert.equal(sites.length, 22);
    assert.ok(sites.some((site) => site.id === "mesozoic_formation"));
    assert.ok(sites.some((site) => site.id === "kem_kem_group"));
    assert.ok(sites.some((site) => site.id === "kulinda_jurassic" && site.locked === true && site.speciesIds.length === 0));
    assert.ok(sites.some((site) => site.id === "tiaojishan_formation"));
    assert.ok(sites.some((site) => site.id === "lourinha_formation"));
    assert.ok(sites.some((site) => site.id === "bugti_hills"));
    assert.match(previewHtml, /researcher-profile-panel/);
    assert.match(previewHtml, /id="primary-nav"/);
});


test("PaleoPedia full-plate images are shown without cropping in a wider art column", () => {
    assert.match(app, /makeImage\(species, "species-art paleo-fullplate-art"\)/);
    assert.match(css, /paleo-fullplate-art/);
    assert.match(css, /object-fit:\s*contain\s*!important/);
    assert.match(css, /grid-template-columns:\s*minmax\(270px, \.88fr\)/);
});
