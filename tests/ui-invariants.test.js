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
const css = fs.readFileSync(path.join(root, "css", "main.css"), "utf8") + fs.readFileSync(path.join(root, "css", "theme-9-1.css"), "utf8") + fs.readFileSync(path.join(root, "css", "theme-12.css"), "utf8") + fs.readFileSync(path.join(root, "css", "theme-13.css"), "utf8");
const main = fs.readFileSync(path.join(root, "main.js"), "utf8");

test("DNA workbench uses pointer-driven drag/drop targets and can undo a base edit", () => {
    assert.match(app, /data-drag-base/);
    assert.match(app, /data-drop-base-index/);
    assert.match(app, /if \(event\.target\.closest\(\"\[data-action='investigate-field-marker'\]\"\)\) return;[\s\S]*?const pad = event\.target\.closest\(\"\[data-field-pad\]\"\)/);
    assert.match(app, /document\.addEventListener\(\"pointerup\", async \(event\) =>/);
    assert.match(app, /data-action=\"undo-base-edit\"/);
    assert.match(app, /DNA eşleşme görevi/);
    assert.match(app, /data-action="choose-base"/);
    assert.match(app, /Son baz değişikliğini geri al/);
});

test("field exploration requires all three manual surveys and stores coverage", () => {
    assert.match(app, /data-field-pad/);
    assert.match(app, /coverage\.length < 8/);
    assert.match(main, /sanitizeFieldSurvey/);
    assert.match(main, /specimen\.fieldSurvey = fieldSurvey/);
});

test("comparative research archives evidence and confidence ratings", () => {
    assert.match(app, /evidenceConfidence/);
    assert.match(app, /review-relative/);
    assert.match(main, /evidenceBundle\?\.evidenceConfidence/);
    assert.match(main, /evidenceNotes/);
});

test("readable module-specific color accents and current version are present", () => {
    assert.match(app, /viewRoot\.dataset\.currentView = state\.view/);
    for (const view of ["expedition", "comparative", "genetics", "incubation", "database", "logs"]) assert.ok(css.includes(`data-current-view=\"${view}\"`));
    assert.match(html, /PN \/ 16\.3\.0/);
});

test("research UI explains probability breakdown and biological feasibility", () => {
    assert.match(app, /Neden başarısız oldu\?/);
    assert.match(app, /Bir sonraki denemede neyi gözden geçirmeli\?/);
    assert.match(app, /failure-probability-grid/);
    assert.match(app, /renderBiologicalProductionGuide/);
    assert.match(app, /Antik DNA kanıtı ve kalite kontrolü/);
    assert.match(app, /Genom düzenleme bir/);
    assert.match(app, /\?\?\?/);
    assert.match(app, /data-action="inspect-species"/);
    assert.match(html, /PN \/ 16\.3\.0/);
});

test("Protoceratops is not an active species", () => {
    assert.equal(fs.existsSync(path.join(root, "assets", "creatures", "protoceratops")), false);
    assert.doesNotMatch(app + html, /protoceratops/i);
});


test("13.0 provides an explicit confirmed clean-start flow", () => {
    const preload = fs.readFileSync(path.join(root, "preload.js"), "utf8");
    assert.match(html, /data-action="open-reset"/);
    assert.match(app, /function openResetConfirmation/);
    assert.match(app, /function resetResearchData/);
    assert.match(preload, /resetPlayerData: \(\) => ipcRenderer\.invoke\("player:reset-data"\)/);
    assert.match(main, /ipcMain\.handle\("player:reset-data"/);
});


test("PaleoPedia reveals only identified fossil dossiers and keeps undiscovered profiles unknown", () => {
    assert.match(html, /PaleoPedia/);
    assert.match(app, /function renderDatabase\(\)/);
    assert.match(app, /filter\(\(item\) => item\.scanStatus === "identified"\)/);
    assert.match(app, /class="paleo-unknown-card"/);
    assert.match(app, /length: Math\.max\(0, activeCatalogCount - Math\.min\(activeCatalogCount, discovered\.length\)\)/);
    assert.match(app, /Arşivde Mezozoik dinozorlar ve Senozoyik memeliler dâhil \$\{activeCatalogCount\} aktif katalog türü bulunur/);
    assert.match(app, /aria-label="Henüz keşfedilmemiş tür dosyaları"/);
});

test("ZooPedia profile details and DNA extraction require a catalogued reference sample", () => {
    assert.match(app, /function renderZoopedia\(\)/);
    assert.match(app, /if \(!sample\)[\s\S]*?zoopedia-unknown/);
    assert.match(main, /reference:collect-sample/);
    assert.match(main, /const referenceSample = data\.referenceSamples\.find/);
    assert.match(main, /DNA aşaması kilitli/);
    const preload = fs.readFileSync(path.join(root, "preload.js"), "utf8");
    assert.match(preload, /collectReferenceSample/);
});

test("Academic 14-week deadline is not presented as an in-game countdown", () => {
    assert.doesNotMatch(app, /14 HAFTALIK ARAŞTIRMA PROGRAMI/);
    assert.doesNotMatch(app, /const PROJECT_WEEKS = \[/);
    assert.doesNotMatch(html, /<span>\/ 14<\/span>/);
    assert.doesNotMatch(previewHtml, /<span>\/ 14<\/span>/);
    assert.match(html, /AKTİF HEDEF/);
    assert.match(previewHtml, /AKTİF HEDEF/);
    assert.match(app, /function getCurrentResearchGoal/);
});

test("Each Electron launch initializes a clean local research session", () => {
    assert.match(main, /writePlayerData\(createDefaultPlayerData\(\)\);[\s\S]*?createWindow\(\);/);
});

test("bioreactor decisions are shown one at a time with progress navigation", () => {
    assert.match(app, /const activeSettingKey = parameterKeys\[state\.incubationDraft\.step\]/);
    assert.match(app, /\$\{parameter\(activeSettingKey\)\}/);
    assert.match(app, /data-action="incubation-step-next"/);
    assert.match(app, /data-action="incubation-step-prev"/);
    assert.match(app, /state\.incubationDraft\.values\[currentInput\.dataset\.incSetting\] = Number\(currentInput\.value\)/);
    assert.match(app, /state\.incubationDraft = \{ assemblyId: assembly\.id, step: 0, values, targets, scenarioSeed, scenarioCost:/);
    assert.match(app, /state\.incubationDraft\.values = \{ \.\.\.referenceValues, \.\.\.\(state\.incubationDraft\.values \|\| \{\}\) \}/);
});

test("parameter help opens a single illustrated dialog instead of stacking toasts", () => {
    assert.match(app, /if \(action === "explain-inc-setting"\) return openIncubationSettingHelp/);
    assert.match(app, /function openIncubationSettingHelp\(key\)[\s\S]*?openOverlay\(/);
    assert.match(app, /data-reference-image/);
    assert.match(app, /function updateIncubationPreview\(\)/);
    assert.match(app, /data-preview-success/);
    assert.match(app, /data-preview-risk/);
});

test("Wikimedia visual references are allowed by CSP and have attribution notes", () => {
    assert.match(html, /img-src 'self' data: https:\/\/commons\.wikimedia\.org https:\/\/thumb\.wikimedia\.org/);
    assert.ok(fs.existsSync(path.join(root, "assets", "references", "IMAGE_CREDITS.md")));
    assert.match(fs.readFileSync(path.join(root, "assets", "references", "IMAGE_CREDITS.md"), "utf8"), /CC BY-SA 4\.0/);
    assert.match(main, /reference:open-image-credit/);
    const preload = fs.readFileSync(path.join(root, "preload.js"), "utf8");
    assert.match(preload, /openImageCredit/);
});

test("Smilodon scan report gets a sourced skull image and readable title contrast", () => {
    assert.match(app, /const speciesImageReferences = \{/);
    assert.match(app, /"smilodon": \{ file: "Smilodon reconstructed\.jpg"/);
    assert.match(app, /function makeImage\(species, className = ""\)[\s\S]*?speciesImageReferences\[species\.id\]/);
    assert.match(app, /Smilodon reconstructed\.jpg/);
    assert.match(app, /class="scan-result-profile"/);
    assert.match(css, /\.scan-result-profile h2 \{[^}]*color:#17394f !important/s);
    assert.match(css, /\.reference-photo-source/);
    assert.match(html, /img-src 'self' data: https:\/\/commons\.wikimedia\.org https:\/\/thumb\.wikimedia\.org/);
});


test("All active 16.2 taxa have profile routes and Protoceratops remains excluded", () => {
    const ids = ["yi-qi", "pachyrhinosaurus", "carcharodontosaurus", "megaloceros", "woolly-rhino", "smilodon", "woolly-mammoth", "allosaurus-europaeus", "camarasaurus-lentus", "charonosaurus-jiayinensis", "microraptor", "pachyrhinosaurus-lakustai", "parasaurolophus-cyrtocristatus", "plateosaurus-gracilis", "spinosaurus-aegyptiacus", "ugrunaaluk-kuukpikensis", "velociraptor-mongoliensis", "elasmotherium", "juxia", "panthera-atrox", "paraceratherium", "peltephilus", "sinotherium", "ursus-spelaeus"];
    for (const id of ids) {
        const catalogFile = path.join(root, "assets", "creatures", id, `${id}.json`);
        assert.equal(fs.existsSync(catalogFile), true, `missing species profile: ${id}`);
        const localPortrait = fs.existsSync(path.join(root, "assets", "creatures", id, "portrait.webp")) || fs.existsSync(path.join(root, "assets", "creatures", id, "portrait.png"));
        if (!localPortrait) assert.match(app, new RegExp(`\"${id}\": \{ file:`), `missing local portrait and remote image mapping: ${id}`);
    }
});

test("DNA helix is rendered into the alignment UI and tied to the selected base", () => {
    assert.match(app, /function renderDnaHelix\(reference, bases, start, activeIndex = -1\)/);
    assert.ok(app.includes("${renderDnaHelix(reference, bases, windowStart, activeIndex ?? -1)}"));
    assert.match(app, /class=\"dna-helix-svg dna-helix-3d\"/);
    assert.match(app, /data-helix-index=\"\$\{index\}\"/);
    assert.match(css, /\.dna-helix-svg\.dna-helix-3d/);
});

test("RNA signal bars have live target statuses and montage is gated until all categories match", () => {
    assert.match(app, /function buildRnaBars\(settings, targets/);
    assert.match(app, /signal-good/);
    assert.match(app, /signal-warn/);
    assert.match(app, /signal-bad/);
    assert.match(app, /const allMatch = matchCount === keys.length/);
    assert.match(app, /if \(!matches\) return toast\("Montaj kilitli/);
    assert.match(app, /state\.geneticsStage = "rna-complete"/);
    assert.match(css, /\.rna-signal-plot span\.signal-good/);
    assert.match(css, /\.rna-signal-plot span\.signal-bad/);
});

test("Field mini tasks differ by objective and cannot save after grid coverage alone", () => {
    assert.match(app, /Jeolojik katmanı keşfet/);
    assert.match(app, /Fosili kazı ve yüzeyi açığa çıkar/);
    assert.match(app, /Numuneyi koruma protokolünü uygula/);
    assert.match(app, /function renderPreservationProtocol\(guide, discoveries\)/);
    assert.match(app, /preservationAnswersComplete/);
    assert.match(app, /preservationOrderComplete/);
    assert.match(app, /data-action="choose-preservation-answer"/);
    assert.match(app, /data-action="choose-preservation-order-step"/);
    assert.match(app, /data-action="investigate-field-marker"/);
});

test("Evidence research uses distinct topic-specific mini decisions and automatic page advancement", () => {
    assert.match(app, /function buildEvidenceResearchTasks\(species, relative, specimen\)/);
    assert.match(app, /title: "Görülebilen özelliği seç"/);
    assert.match(app, /title: "Gözlem mi, çıkarım mı\?"/);
    assert.match(app, /title: "Kaynak sınırını belirle"/);
    assert.match(app, /job\.opened = next\?\.id \|\| null/);
    assert.match(app, /if \(!task\.miniGame\.choices\[answer\]\.correct\)/);
    assert.match(app, /class="evidence-step-progress"/);
});

test("Black lab theme keeps high-contrast orange and neon-blue accents", () => {
    const theme = fs.readFileSync(path.join(root, "css", "theme-13.css"), "utf8");
    assert.match(theme, /html, body \{ background: #05070a !important/);
    assert.match(theme, /--pn-blue: #00c8ff/);
    assert.match(theme, /--pn-amber: #ff8a24/);
    assert.match(theme, /color: #f4f7fb !important/);
});

test("DNA alignment presents one active nucleotide challenge instead of stacking several data tables", () => {
    assert.match(app, /dna-single-challenge/);
    assert.match(app, /dna-single-drop-target/);
    assert.match(app, /Doğru cevaptan sonra sıradaki uyuşmazlık otomatik açılır/);
    assert.doesNotMatch(app.slice(app.indexOf("function renderDnaSequence"), app.indexOf("function buildRnaBars")), /class="reading-signal-plot/);
});

test("Light species and relative cards use readable dark typography", () => {
    assert.match(css, /#view-root \.relative-card h3 \{ color:#17364b !important/);
    assert.match(css, /#view-root \.species-card-copy h3,[\s\S]*?#view-root \.species-card h3 \{ color:#17364b !important/);
    assert.match(css, /#view-root \.zoopedia-card h3 \{ color:#17364b !important/);
});


test("bioreactor target-band gameplay gives direction and blocks premature progression", () => {
    assert.match(app, /currentValue < targetValue \? "YÜKSELT" : "DÜŞÜR"/);
    assert.match(app, /nextButton\.disabled = deviations\[step\] > 8/);
    assert.match(app, /startButton\.disabled = deviations\.some\(\(value\) => value > 8\)/);
    assert.match(app, /firstOutsideBand = parameterKeys\.findIndex/);
    assert.match(app, /if \(Math\.abs\(value - target\) > 8\) return toast\("Önce bu ayarı hedef bandına getir/);
    assert.match(css, /\.protocol-control\.setting-match/);
    assert.match(css, /\.protocol-control\.setting-far/);
});

test("field marker detection uses non-wrapping Manhattan adjacency", () => {
    assert.match(app, /Math\.abs\(\(cell % 6\) - col\) \+ Math\.abs\(Math\.floor\(cell \/ 6\) - row\) <= 1/);
    assert.doesNotMatch(app, /const adjacent = \[markerCell, markerCell - 1, markerCell \+ 1, markerCell - 6, markerCell \+ 6\]/);
});

test("randomized incubation scenarios always begin outside the target band", () => {
    assert.match(app, /const startCandidates = Array\.from\(\{ length: 71 \}, \(_, index\) => index \+ 30\)/);
    assert.match(app, /Math\.abs\(candidate - targets\[key\]\) > 12/);
    assert.match(app, /scenarioCostExtra = 1500 \+ Math\.floor\(random\(\) \* 18501\)/);
});


test("sequential evidence dialog explicitly sizes the outer shell and its real nested content", () => {
    assert.match(app, /const wideResearchDialog = String\(content\)\.includes\("sequential-evidence-dialog"\)/);
    assert.match(app, /dialog-card dialog-card-wide-research/);
    assert.match(css, /\.dialog-card\.dialog-card-wide-research \{[\s\S]*?width: min\(1120px, calc\(100vw - 48px\)\)/);
    assert.match(css, /\.dialog-card\.dialog-card-wide-research > \.dialog-content\.sequential-evidence-dialog \{[\s\S]*?overflow-x: hidden !important/);
    assert.match(css, /\.sequential-evidence-dialog \.evidence-mini-game-head \{[\s\S]*?flex-wrap: wrap !important/);
});


test("FASTA import clears stale undo state and restarts the DNA stage cleanly", () => {
    const start = app.indexOf('if (target.id === "dna-fasta-input"');
    const end = app.indexOf('if (target.matches("[data-action=\'select-dna\']")', start);
    assert.ok(start >= 0 && end > start, "FASTA import handler exists");
    const handler = app.slice(start, end);
    assert.match(handler, /state\.dnaUndo = null/);
    assert.match(handler, /state\.geneticsStage = "alignment"/);
    assert.match(handler, /state\.geneticsSampleId = sample\.id/);
    assert.match(handler, /state\.rnaSignalStep = 0/);
});

test("incubation completion ticker prevents duplicate completion requests and catches IPC failures", () => {
    const start = app.indexOf("function startIncubationTicker()");
    const end = app.indexOf("function routeAction(", start);
    assert.ok(start >= 0 && end > start, "ticker handler exists");
    const ticker = app.slice(start, end);
    assert.match(ticker, /state\.incubationCompleting/);
    assert.match(ticker, /state\.incubationRetryAt/);
    assert.match(ticker, /catch \(error\)/);
    assert.match(ticker, /finally/);
});

test("renderer sanitizes failed DNA edit selection and scroll state", () => {
    const start = app.indexOf("async function editBaseAt(");
    const end = app.indexOf("async function undoLastBaseEdit(", start);
    assert.ok(start >= 0 && end > start, "base edit handler exists");
    const handler = app.slice(start, end);
    assert.match(handler, /if \(!result\.success\) \{[\s\S]*?state\.selectedBaseIndex = previousBaseIndex;[\s\S]*?renderView\(\);[\s\S]*?viewRoot\.scrollTop = scrollTop/);
    assert.match(handler, /catch \(error\) \{[\s\S]*?state\.sequenceWindowStart = previousWindowStart/);
});

test("dead field action route is not left pointing at an undefined handler", () => {
    assert.doesNotMatch(app, /if \(action === "inspect-field-step"\) return inspectFieldStep/);
});

test("timed scan, expedition, and DNA extraction release action locks on both outcomes", () => {
    const cases = [
        ["runScan", "function runExpedition("],
        ["collectExpedition", "async function collectReferenceSample("],
        ["extractDna", "async function editBaseAt("]
    ];
    for (const [name, nextName] of cases) {
        const start = app.indexOf(`async function ${name}(`);
        const end = app.indexOf(nextName, start);
        assert.ok(start >= 0 && end > start, `${name} exists`);
        const body = app.slice(start, end);
        assert.match(body, /state\.actionPending = true/);
        assert.match(body, /state\.actionPending = false/);
        assert.match(body, /catch \(error\) \{[\s\S]*?state\.actionPending = false/);
    }
});

test("failed incubation start preserves the user's parameter draft", () => {
    const start = app.indexOf("async function startIncubation(");
    const end = app.indexOf("function startIncubationTicker(", start);
    assert.ok(start >= 0 && end > start, "incubation start handler exists");
    const body = app.slice(start, end);
    const apiCall = body.indexOf("await api.startIncubation(assemblyId, settings)");
    const draftUsed = body.indexOf("draft.used = true");
    assert.ok(apiCall >= 0 && draftUsed > apiCall, "draft should only be marked used after API completion");
    assert.match(body, /if \(result\.success\) \{[\s\S]*?draft\.used = true/);
});

test("mesozoic expedition target override is reachable only through eligible species pool", () => {
    const start = main.indexOf('ipcMain.handle("expedition:run"');
    const end = main.indexOf('ipcMain.handle(', start + 20);
    assert.ok(start >= 0 && end > start, "expedition handler exists");
    const body = main.slice(start, end);
    assert.doesNotMatch(body, /if \(missionId === "mesozoic_formation" && data\.completed_syntheses < 3\) targetId/);
});

test("DNA editing and undo serialize state writes and always release their shared lock", () => {
    const editStart = app.indexOf("async function editBaseAt(");
    const editEnd = app.indexOf("async function undoLastBaseEdit(", editStart);
    const undoEnd = app.indexOf("async function validateSequence(", editEnd);
    assert.ok(editStart >= 0 && editEnd > editStart && undoEnd > editEnd);
    const edit = app.slice(editStart, editEnd);
    const undo = app.slice(editEnd, undoEnd);
    for (const body of [edit, undo]) {
        assert.match(body, /if \(state\.actionPending\) return/);
        assert.match(body, /state\.actionPending = true/);
        assert.match(body, /finally \{\s*state\.actionPending = false;/);
    }
});

test("RNA quiz prevents duplicate writes and slider responses cannot overwrite newer UI state", () => {
    const quizStart = app.indexOf("async function answerRnaMiniGame(");
    const quizEnd = app.indexOf("async function assembleGenome(", quizStart);
    assert.ok(quizStart >= 0 && quizEnd > quizStart);
    const quiz = app.slice(quizStart, quizEnd);
    assert.match(quiz, /if \(state\.actionPending\) return/);
    assert.match(quiz, /finally \{\s*state\.actionPending = false;/);
    assert.match(app, /rnaRequestSerial: 0/);
    assert.match(app, /const requestSerial = \+\+state\.rnaRequestSerial/);
    assert.match(app, /if \(requestSerial !== state\.rnaRequestSerial\) return/);
});

test("visible action buttons are mapped to a route or delegated form handler", () => {
    const actions = new Set([...app.matchAll(/data-action=["']([a-z][a-z0-9-]*)["']/g)].map((match) => match[1]));
    const routeStart = app.indexOf("function routeAction(");
    const routeEnd = app.indexOf('document.addEventListener("pointerdown"', routeStart);
    assert.ok(routeStart >= 0 && routeEnd > routeStart);
    const dispatch = app.slice(routeStart, routeEnd);
    const clickHandlers = app.slice(app.indexOf('document.addEventListener("click"'), app.indexOf('document.addEventListener("change"'));
    const delegated = app.slice(app.indexOf('document.addEventListener("change"'), app.indexOf('document.addEventListener("input"'));
    const known = new Set([
        ...[...dispatch.matchAll(/action\s*===\s*["']([a-z][a-z0-9-]*)["']/g)].map((match) => match[1]),
        ...[...clickHandlers.matchAll(/data-action=['"]([a-z][a-z0-9-]*)['"]/g)].map((match) => match[1]),
        ...[...delegated.matchAll(/data-action=['"]([a-z][a-z0-9-]*)['"]/g)].map((match) => match[1])
    ]);
    assert.deepEqual([...actions].filter((action) => !known.has(action)), []);
});

test("timed operations do not reopen stale result dialogs after the player closes or changes overlays", () => {
    assert.match(app, /overlayEpoch: 0/);
    assert.match(app, /function openOverlay\(content\) \{\s*state\.overlayEpoch = \(state\.overlayEpoch \|\| 0\) \+ 1/);
    assert.match(app, /function closeOverlay\(\) \{\s*state\.overlayEpoch = \(state\.overlayEpoch \|\| 0\) \+ 1/);
    const cases = [
        ["runScan", "function runExpedition("],
        ["collectExpedition", "async function collectReferenceSample("],
        ["extractDna", "async function editBaseAt("]
    ];
    for (const [name, nextName] of cases) {
        const start = app.indexOf(`async function ${name}(`);
        const end = app.indexOf(nextName, start);
        const body = app.slice(start, end);
        assert.match(body, /const operationOverlayEpoch = state\.overlayEpoch/);
        assert.match(body, /if \(state\.overlayEpoch !== operationOverlayEpoch\) \{ renderResources\(\); return; \}/);
    }
});

test("reset invalidates in-flight RNA UI responses", () => {
    const start = app.indexOf("async function resetResearchData()");
    const end = app.indexOf("function closeOverlay()", start);
    assert.ok(start >= 0 && end > start);
    assert.match(app.slice(start, end), /state\.rnaRequestSerial = \(state\.rnaRequestSerial \|\| 0\) \+ 1/);
});

test("surface excavation is a short single-brush dig with hints and server-validated results", () => {
    assert.match(app, /function ensureExcavationState\(guide\)/);
    assert.match(app, /const EXCAVATION_COLUMNS = 6/);
    assert.match(app, /const EXCAVATION_ROWS = 4/);
    assert.match(app, /const EXCAVATION_MAX_STROKES = 20/);
    assert.doesNotMatch(app, /choose-excavation-tool/);
    assert.match(app, /data-action="excavation-hit-cell"/);
    assert.match(app, /function hitExcavationCell\(rawIndex\)/);
    assert.match(app, /function restartExcavation\(\)/);
    assert.match(app, /renderExcavationWorkspace\(guide, active, stepDone\)/);
    assert.match(app, /damageIndex: guide\.excavation\.damageIndex/);
    assert.match(main, /const rawExcavation = input\.excavation/);
    assert.match(main, /excavation\.exposedFragments < 6/);
    assert.match(main, /excavation\.clearedTiles < 10/);
    assert.match(main, /const damagePenalty = Math\.min\(26, Math\.round\(fieldSurvey\.excavation\.damageIndex \* 0\.22\)\)/);
    assert.match(css, /\.excavation-grid \{/);
    assert.match(app, /function excavationSectorForTile\(tile\)/);
    assert.match(app, /function excavationProgressPercent\(stats\)/);
    assert.match(main, /excavation\.strokesUsed > 40/);
    assert.match(main, /excavation\.strokesUsed <= 20 && excavation\.movesRemaining === 20 - excavation\.strokesUsed/);
});


test("All 24 active taxa, including new Mesozoic dinosaurs and mammals, can be encountered before any synthesis", () => {
    assert.match(main, /function speciesUnlocked\(_data, species\) \{\s*return Boolean\(species\);\s*\}/);
    assert.doesNotMatch(main, /missionId === "mesozoic_formation" && data\.completed_syntheses < 3/);
    assert.doesNotMatch(app, /mesozoic_formation" && \(state\.player\.completed_syntheses \|\| 0\) < 3/);
    const ids = ["yi-qi", "pachyrhinosaurus", "carcharodontosaurus", "megaloceros", "woolly-rhino", "smilodon", "woolly-mammoth", "allosaurus-europaeus", "camarasaurus-lentus", "charonosaurus-jiayinensis", "microraptor", "pachyrhinosaurus-lakustai", "parasaurolophus-cyrtocristatus", "plateosaurus-gracilis", "spinosaurus-aegyptiacus", "ugrunaaluk-kuukpikensis", "velociraptor-mongoliensis", "elasmotherium", "juxia", "panthera-atrox", "paraceratherium", "peltephilus", "sinotherium", "ursus-spelaeus"];
    for (const id of ids) assert.match(main, new RegExp(`\"${id}\"`));
    const sitePools = [...main.matchAll(/pool: \[([^\]]+)\]/g)].map((match) => match[1]);
    const mappedTargets = new Set(sitePools.flatMap((pool) => [...pool.matchAll(/["']([^"']+)["']/g)].map((match) => match[1])));
    for (const id of ids) assert.ok(mappedTargets.has(id), `taxon is not assigned to a geographic expedition: ${id}`);
    assert.match(main, /name: "Dinosaur Provincial Park"[\s\S]*?pool: \["pachyrhinosaurus", "pachyrhinosaurus-lakustai"\]/);
    assert.match(main, /name: "Kem Kem Grubu"[\s\S]*?pool: \["carcharodontosaurus"\]/);
});


test("16.1.3 applies soft transitions to navigation, overlays and successful research-stage changes", () => {
  assert.match(app, /function renderView\(options = \{\}\)/);
  assert.match(app, /function navigate\(view\)[\s\S]*?view-soft-leave[\s\S]*?renderView\(\{ soft: true \}\)/);
  assert.match(app, /class=\"dialog-backdrop overlay-enter\"/);
  assert.match(app, /classList\.add\(\"overlay-closing\"\)/);
  assert.match(app, /state\.geneticsStage = \"transcript\";[\s\S]*?renderView\(\{ soft: Boolean\(result\.success\) \}\)/);
  assert.match(app, /state\.geneticsStage = \"signal\";[\s\S]*?renderView\(\{ soft: true \}\)/);
  assert.match(css, /pn-view-enter/);
  assert.match(css, /pn-overlay-card-in/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});

test("16.1.3 virtual organism report explains the five development stages and visual phenotype indicators", () => {
  assert.match(app, /function renderOrganismModelProfile\(metrics = \{\}\)/);
  for (const label of ["Hareketlilik", "Yapısal stabilite", "Sağlık endeksi", "Koruyucu yapı"]) assert.ok(app.includes(label));
  assert.match(app, /5 AŞAMA TAMAMLANDI/);
  assert.match(app, /renderOrganismModelProfile\(metrics\)/);
  assert.match(app, /Bu göstergeler yalnızca tamamlanan simülasyon döngüsünün çıktılarını özetler/);
  assert.match(css, /organism-model-profile/);
  assert.match(css, /organism-model-track/);
});


test("16.1.4 Numune Arşivi is a dedicated archive screen and cannot retain the expedition atlas after a render failure", () => {
    assert.match(app, /archive:\s*renderArchive/);
    assert.match(app, /function renderFieldSurveyRecord\(sample\)/);
    assert.match(app, /const surveyArchivePanel = renderFieldSurveyRecord\(sample\)/);
    const archiveStart = app.indexOf("function renderArchive() {");
    const archiveEnd = app.indexOf("\nfunction renderComparative()", archiveStart);
    assert.ok(archiveStart >= 0 && archiveEnd > archiveStart);
    const archive = app.slice(archiveStart, archiveEnd);
    assert.match(archive, /class="page-shell archive-page"/);
    assert.match(archive, /archive-workspace/);
    assert.match(archive, /data-archive-search/);
    assert.match(archive, /data-archive-filter/);
    assert.doesNotMatch(archive, /EXPEDITION MAP|renderExpedition\(/);
    assert.match(app, /try\s*\{\s*const renderer = renderers\[state\.view\]/);
    assert.match(app, /module-render-error/);
    assert.match(app, /Bu ekran yüklenemedi/);
    assert.match(app, /FİZİKSEL KAZI HASARI/);
    assert.match(app, /Hasar geri alınmış sayılmaz/);
    assert.match(css, /\.archive-workspace/);
    assert.match(css, /\.archive-survey-panel/);
});


test("Numune Arşivi renders its own content and preserves excavation damage in the field report", () => {
    const start = app.indexOf("function renderFieldSurveyRecord(sample)");
    const end = app.indexOf("\nfunction renderComparative()", start);
    assert.ok(start >= 0 && end > start, "archive renderer and survey renderer must exist");
    const specimen = {
        id: "PN-SMP-TEST",
        fieldCode: "FIELD-TEST",
        siteName: "Dinosaur Provincial Park",
        region: "Alberta, Kanada",
        collectedAt: "2026-11-11T10:00:00.000Z",
        condition: "Kısmi korunma",
        quality: 72,
        scanStatus: "unscanned",
        speciesId: null,
        speciesName: null,
        dnaSampleId: null,
        fieldSurvey: {
            completedAt: "2026-11-11T10:00:00.000Z",
            coverageCounts: { strata: 12, surface: 8, preservation: 9 },
            discoveryCounts: { strata: 2, surface: 3, preservation: 3 },
            excavation: { clearedTiles: 16, exposedFragments: 8, strokesUsed: 22, damageIndex: 23, toolsUsed: { brush: 12, trowel: 8, pick: 2 } },
            preservationAnswers: { "preservation-a": "document", "preservation-b": "stabilize", "preservation-c": "support" },
            preservationOrder: ["document", "stabilize", "transport"],
            observations: { strata: "İki jeolojik anomali kaydedildi.", surface: "Sekiz sektör incelendi.", preservation: "Koruma kararları tamamlandı." }
        }
    };
    const context = {
        state: { player: { specimens: [specimen], referenceSamples: [], dnaSamples: [] }, selectedSpecimenId: specimen.id },
        fmt: (value) => String(Number(value) || 0),
        esc: (value) => String(value ?? ""),
        dateText: () => "11 Kasım 2026 10:00",
        pageHeading: (_kicker, title) => `<header>${title}</header>`,
        emptyState: (_icon, title) => `<div>${title}</div>`,
        notice: (value) => `<aside>${value}</aside>`
    };
    const rendered = vm.runInNewContext(`${app.slice(start, end)}\nrenderArchive()`, context);
    assert.match(rendered, /class="page-shell archive-page"/);
    assert.match(rendered, /Numune koleksiyonu/);
    assert.match(rendered, /Dinosaur Provincial Park/);
    assert.match(rendered, /FİZİKSEL KAZI HASARI/);
    assert.match(rendered, /23\/100/);
    assert.match(rendered, /Hasar geri alınmış sayılmaz/);
    assert.match(rendered, /Koruma kararları/);
    assert.doesNotMatch(rendered, /EXPEDITION MAP|Küresel keşif haritası/);
});

test("16.1.5 separates field coverage from evidence decisions and protects the preservation save gate", () => {
    assert.match(app, /field-progress-metrics/);
    assert.match(app, /data-field-coverage-count/);
    assert.match(app, /KORUMA KARARI/);
    assert.match(app, /İŞLEM SIRASI/);
    assert.match(app, /const protocolComplete = !isPreservation \|\| \(answersComplete && orderComplete\);\s*const readyToSave = coverage\.length >= 8 && objectivesComplete && protocolComplete;/);
    assert.match(app, /3\/3 kanıt bulundu\. Şimdi üç ayrı koruma kararını tamamla/);
    assert.match(app, /KARAR GEREKLİ/);
    assert.match(css, /field-progress-metrics/);
});
