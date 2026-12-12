"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const app = read("js/app.js");
const main = read("main.js");
const preload = read("preload.js");
const css = read("css/theme-13.css") + read("css/theme-16-2-3-clarity.css");
const readme = read("README.md");

test("species folders auto-discover multiple local gallery images", () => {
  assert.match(main, /supportedImage\s*=\s*\/\\\.\(png\|jpe\?g\|webp\|gif\)\$\/i/);
  assert.match(main, /gallery, folderName/);
  assert.match(app, /atlas-gallery-strip/);
  assert.match(app, /species:set-cover-image|setSpeciesCoverImage/);
  assert.match(readme, /assets\/creatures/);
});

test("custom researcher avatar supports choosing, previewing and clearing local image", () => {
  assert.match(preload, /chooseProfileImage/);
  assert.match(main, /profile:choose-image/);
  assert.match(app, /profileImageDraft/);
  assert.match(app, /Profil fotoğrafı seç/);
  assert.match(main, /profileImageUrl/);
});

test("species dossier stays focused on organism data and relatives, not an embedded manual source form", () => {
  assert.doesNotMatch(app, /species-sources-panel/);
  assert.doesNotMatch(app, /MANUAL DATA CENTER/);
  assert.doesNotMatch(app, /species-source-title/);
  assert.match(app, /Günümüzdeki yaşayan akrabaları/);
  assert.match(app, /atlas-gallery-strip/);
  assert.match(main, /species:add-source/);
});

test("living relatives appear on species dossier and missing information is not invented", () => {
  assert.match(app, /Günümüzdeki yaşayan akrabaları/);
  assert.match(app, /ARAŞTIRMA GEREKLİ/);
  assert.match(app, /open-relative-study-for-species/);
});

test("tomography laser completes a single full sweep and syncs completion", () => {
  assert.match(css, /@keyframes tomography-full-sweep[\s\S]*?0% \{ top: 6%;[\s\S]*?100% \{ top: 94%;/);
  assert.match(css, /top: var\(--scan-sweep-top, 6%\)/);
  assert.match(app, /scanArtwork\.style\.setProperty\("--scan-sweep-top", `\$\{6 \+ progress \* 0\.88\}%`\)/);
  assert.match(app, /setTimeout\(async \(\) => \{[\s\S]*?api\.scanSpecimen/);
});

test("preservation stage is a distinct evidence-and-decision mini-game with server validation", () => {
  assert.match(app, /NUMUNE KORUMA PROTOKOLÜ/);
  assert.match(app, /Mikro çatlak/);
  assert.match(app, /Nemli tortu/);
  assert.match(app, /Gevşek tabaka/);
  assert.match(app, /Koruma adımlarını doğru sıraya koy/);
  assert.match(main, /engine\.evaluatePreservationProtocol/);
  assert.doesNotMatch(app, /const preservationMeta/);
});

test("PaleoPedia and ZooPedia have dedicated readable visual states", () => {
  assert.match(app, /paleo-dossier-grid/);
  assert.match(app, /paleo-unknown-grid/);
  assert.match(app, /function renderZoopediaLivingLibrary\(\)/);
  assert.match(app, /zoopedia-library-grid/);
  assert.match(css, /paleo-dossier-card/);
  assert.match(css, /zoopedia-library-card/);
});


test("live scanner update never references an out-of-scope stepDone variable", () => {
  assert.match(app, /saveButton\.disabled = !readyToSave \|\| Boolean\(state\.fieldObservationPending\) \|\| guide\.completed\.includes\(stepId\)/);
  assert.doesNotMatch(app, /saveButton\.disabled = !readyToSave \|\| Boolean\(state\.fieldObservationPending\) \|\| stepDone/);
  assert.match(app, /const requirements = \{ strata: 2, surface: 3, preservation: 3 \}/);
});

test("field observation must persist through IPC before the UI reports success", () => {
  assert.match(app, /await api\.saveFieldObservation\(payload\)/);
  assert.match(app, /Gözlem kalıcı olarak araştırma günlüğüne kaydedildi/);
  assert.match(app, /Gözlem kaydı diske yazılamadı\. Saha ilerlemen korunuyor/);
  assert.match(require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "preload.js"), "utf8"), /saveFieldObservation: \(payload\) => ipcRenderer\.invoke\("field:save-observation"/);
});
