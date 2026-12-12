"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const app = read("js/app.js");
const main = read("main.js");
const css = read("css/theme-13.css");
const pkg = JSON.parse(read("package.json"));

test("bioreactor reports store a reproducible probability breakdown and inputs", () => {
  assert.match(read("game-engine.js"), /probabilityBreakdown/);
  assert.match(main, /probabilityBreakdown: result\.probabilityBreakdown/);
  assert.match(main, /assessmentSnapshot:/);
  assert.match(main, /relativeCount: Number\(active\.assessment\?\.relativeCount/);
  assert.match(main, /assessmentScoreBreakdown:/);
  assert.match(read("game-engine.js"), /assessmentScoreBreakdown/);
  assert.match(app, /failure-probability-grid/);
  assert.match(app, /failure-score-components/);
  assert.ok(app.includes("${rootCausePanel}${assessmentScorePanel}${probabilityPanel}"));
  assert.match(app, /Kayda geçen nedenler ve uyarılar/);
  assert.match(app, /failure-reason-list">\$\{reasonCards\}/);
  assert.match(app, /Eşik farkı/);
  assert.match(read("game-engine.js"), /çekilişi .* eşiği/);
});

test("the production-feasibility guide explains DNA evidence, cell compatibility, proxy organisms and ecological risks", () => {
  for (const phrase of ["Antik DNA kanıtı ve kalite kontrolü", "Genom yeniden kurma ile canlı üretme farklı işlerdir", "Genom düzenleme bir", "Embriyo, taşıyıcı, sağlık ve refah", "Ekosisteme bırakmak ayrı bir karar", "tür bazında doğrulanmış başarı yüzdesi değildir", "Kanıt seviyeleri aynı şey değildir", "Hayvan refahı, etik ve yönetişim", "Kanıt seviyeleri aynı şey değildir", "Hayvan refahı, etik ve yönetişim"]) assert.ok(app.includes(phrase), `missing ${phrase}`);
  assert.match(app, /nrg3935/);
  assert.match(app, /pubmed\.ncbi\.nlm\.nih\.gov\/35809358/);
  assert.match(app, /production-method-matrix/);
  assert.match(app, /Korunmuş, canlı hücre materyali/);
  assert.match(app, /Antik DNA parçalarından genom çıkarımı/);
  assert.match(app, /Seçici yetiştirme/);
});

test("biological feasibility guide is available before a cycle and after a successful report", () => {
  assert.match(app, /<div class=\"incubation-studio\">[\s\S]*?\$\{renderBiologicalProductionGuide\(\)\}/);
  assert.match(app, /success \? renderBiologicalProductionGuide\(\) : \"\"/);
  assert.match(app, /function renderFailureAnalysis\(report, includeGuide = true\)/);
  assert.match(app, /renderFailureAnalysis\(latestReport, false\)/);
});

test("relative research has five distinct, persisted evidence tasks", () => {
  for (const key of ["anatomy", "ecology", "genome", "physiology", "uncertainty"]) {
    assert.match(app, new RegExp(`id: \\"${key}\\"`));
    assert.ok(main.includes(`"${key}"`));
  }
  assert.match(app, /count >= tasks\.length/);
  assert.match(app, /job\.recorded\.length < 5/);
  assert.match(main, /evidenceKeys = \["anatomy", "ecology", "genome", "physiology", "uncertainty"\]/);
});

test("RNA quiz rotates across a fixed bank and validates the selected sample-specific answer", () => {
  assert.match(app, /const bank = \[/);
  assert.match(app, /% bank\.length/);
  assert.match(app, /const question = getRnaMiniQuestion\(sample\)/);
  assert.match(app, /answer !== question\.correct/);
  assert.doesNotMatch(app, /if \(answer !== "U"\)/);
});

test("DNA processing scan sweep follows progress and species dossiers exclude embedded manual source-entry form", () => {
  assert.match(app, /scanArtwork\.style\.setProperty\("--scan-sweep-top", `\$\{6 \+ progress \* 0\.88\}%`\)/);
  assert.doesNotMatch(app, /species-sources-panel/);
  assert.doesNotMatch(app, /MANUAL DATA CENTER/);
  assert.match(app, /atlas-gallery-strip/);
});

test("the comparative modal reserves its footer and uses a responsive five-task progress layout", () => {
  assert.match(css, /\.relative-research-footer \{[\s\S]*?position: static !important/);
  assert.match(css, /grid-template-columns: repeat\(5,minmax\(0,1fr\)\)/);
  assert.match(css, /failure-analysis-block/);
});

test("package and visible version strings are aligned at 16.3.0", () => {
  assert.equal(pkg.version, "16.3.0");
  assert.match(read("index.html"), /PN \/ 16\.3\.0/);
  assert.match(read("preview.html"), /PN \/ 16\.3\.0/);
  assert.doesNotMatch(read("index.html"), /AUDIO CONTINUITY|RESEARCH FIX/i);
  assert.doesNotMatch(read("preview.html"), /AUDIO CONTINUITY|RESEARCH FIX/i);
  for (const file of ["FIX_NOTES_12_1_1.txt", "FIX_NOTES_12_1_2.txt", "FIX_NOTES_12_2_0.txt"]) {
    assert.equal(require("node:fs").existsSync(require("node:path").join(__dirname, "..", file)), false);
  }
});
