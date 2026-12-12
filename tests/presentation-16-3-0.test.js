"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const Module = require("node:module");

const root = path.join(__dirname, "..");
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), "utf8");

test("HTML files contain no literal backslash-n sequences and link every stylesheet in the head", () => {
    for (const file of ["index.html", "preview.html"]) {
        const html = read(file);
        assert.ok(!html.includes("\\n"), `${file} contains a literal \\n`);
        const head = html.slice(html.indexOf("<head>"), html.indexOf("</head>"));
        assert.match(head, /theme-16-2-5-health-genetics\.css/, `${file}: health CSS must be inside <head>`);
        assert.match(head, /theme-16-3-0-sunum\.css/);
    }
});

test("README is short, current and no stale release clutter remains in the project root", () => {
    const readme = read("README.md");
    assert.match(readme.split("\n")[0], /16\.3\.0/);
    assert.ok(!readme.includes("\\n"));
    assert.match(readme, /npm install/);
    assert.match(readme, /npm test/);
    assert.match(readme, /assets\/creatures/);
    assert.ok(readme.split("\n").length < 90, "README should stay short");
    const clutter = fs.readdirSync(root).filter((name) => /^(CHANGELOG|RELEASE_NOTES|AUDIT_REPORT|DELIVERY_NOTES|TEST_RESULTS|PROJECT_REPORT|BUILD_AND_RELEASE)/.test(name));
    assert.deepEqual(clutter, []);
});

test("home page, next-step bar, how-to chips and tour are wired in HTML and app", () => {
    const app = read("js", "app.js");
    for (const file of ["index.html", "preview.html"]) {
        const html = read(file);
        assert.match(html, /data-view="home"/);
        assert.match(html, /data-view="minigames"/);
        assert.match(html, /data-action="start-tour"/);
        assert.ok(html.indexOf("js/minigames.js") < html.indexOf("js/app.js"));
        assert.ok(html.indexOf("js/tour.js") < html.indexOf("js/app.js"));
    }
    assert.match(app, /view: "home"/);
    for (const name of ["computeNextStep", "renderHome", "renderGuideBar", "renderHowTo", "startTour", "renderMinigames", "mountActiveMinigame"]) {
        assert.match(app, new RegExp(`function ${name}\\b`));
    }
    for (const action of ["open-home", "start-tour", "open-minigames", "start-minigame", "focus-sites"]) {
        assert.ok(app.includes(`action === "${action}"`), `routeAction misses ${action}`);
    }
});

test("every health case has three quiz questions whose correct option exists", () => {
    const app = read("js", "app.js");
    const start = app.indexOf("const healthGeneticsQuizzes = Object.freeze(");
    assert.ok(start > 0);
    const end = app.indexOf("function renderHealthGenetics()", start);
    const quizzes = vm.runInNewContext(`(${app.slice(start + "const healthGeneticsQuizzes = Object.freeze(".length, end).trim().replace(/\);\s*$/, "")})`);
    for (const id of ["cystic-fibrosis", "sickle-cell", "familial-hypercholesterolemia", "huntington"]) {
        assert.equal(quizzes[id].length, 3, `${id} must have 3 questions`);
        for (const question of quizzes[id]) {
            assert.ok(question.options.some(([optionId]) => optionId === question.correct), `${id}: correct option missing`);
            assert.ok(question.why.length > 20);
        }
    }
    assert.equal(quizzes.huntington[0].correct, "ad");
    assert.equal(quizzes["cystic-fibrosis"][0].correct, "ar");
});

test("minigame module exposes five games known to the main process", () => {
    const context = { window: {}, document: { addEventListener() {}, removeEventListener() {} }, performance: { now: () => 0 } };
    vm.runInNewContext(read("js", "minigames.js"), context);
    const mini = context.window.PaleoMinigames;
    assert.equal(mini.games.length, 5);
    const main = read("main.js");
    for (const game of mini.games) assert.ok(main.includes(`"${game.id}"`), game.id);
    assert.ok(read("preload.js").includes("minigame:complete"));
});

test("minigame rewards are validated, scaled by score and reduced when replayed quickly", async () => {
    const userDataPath = fs.mkdtempSync(path.join(os.tmpdir(), "paleo-nexus-mg-"));
    const handlers = new Map();
    const originalLoad = Module._load;
    class MockBrowserWindow {
        constructor() { this.webContents = { setWindowOpenHandler() {}, on() {} }; }
        loadFile() {}
        once() {}
        show() {}
        static getAllWindows() { return []; }
    }
    const mockElectron = {
        app: { getPath: () => userDataPath, whenReady: () => Promise.resolve(), on() {}, quit() {} },
        BrowserWindow: MockBrowserWindow,
        ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
        dialog: {}, shell: {}, nativeImage: {}
    };
    Module._load = function (request, parent, isMain) {
        if (request === "electron") return mockElectron;
        return originalLoad.call(this, request, parent, isMain);
    };
    try {
        process.chdir(root);
        require(path.join(root, "main.js"));
        await new Promise((resolve) => setTimeout(resolve, 20));
        const call = (channel, ...args) => handlers.get(channel)({}, ...args);
        const start = (await call("player:get-data")).budget;
        assert.equal((await call("minigame:complete", "nope", 100)).success, false);
        assert.equal((await call("minigame:complete", "fossil-dig", "yüz")).success, false);
        assert.equal((await call("minigame:complete", "fossil-dig", NaN)).success, false);
        assert.equal((await call("minigame:complete", "dna-pairing", 20)).reward, 0);
        const full = await call("minigame:complete", "fossil-dig", 100000);
        assert.equal(full.success, true);
        assert.equal(full.points, 100);
        assert.equal(full.reward, 80000);
        assert.equal(full.playerData.budget, start + 80000);
        assert.equal(full.playerData.minigames["fossil-dig"].best, 100);
        assert.equal((await call("minigame:complete", "fossil-dig", 100)).success, false);
        assert.equal((await call("player:get-data")).budget, start + 80000);
    } finally {
        Module._load = originalLoad;
    }
});

test("field events: table is consistent and server-side resolution rejects tampering", () => {
    const FE = require(path.join(root, "js", "field-events.js"));
    assert.deepEqual([...FE.SLOT_ORDER], ["weather", "crew", "find"]);
    for (const slot of FE.SLOT_ORDER) {
        assert.ok(FE.EVENTS[slot].length >= 3, `${slot} needs variety`);
        const ids = new Set();
        for (const event of FE.EVENTS[slot]) {
            assert.ok(!ids.has(event.id), `duplicate event ${event.id}`);
            ids.add(event.id);
            assert.ok(event.choices.length >= 2 && event.choices.length <= 3);
            const choiceIds = new Set(event.choices.map((choice) => choice.id));
            assert.equal(choiceIds.size, event.choices.length);
            assert.ok(event.choices.some((choice) => !choice.risk), `${event.id} needs a safe option`);
            for (const choice of event.choices) {
                assert.ok(Number.isInteger(choice.cost) && choice.cost >= 0 && choice.cost <= 30000);
                assert.ok(Number.isInteger(choice.hours) && choice.hours >= -1 && choice.hours <= 3);
                if (choice.risk) assert.ok(choice.risk.chance > 0 && choice.risk.chance < 1);
            }
        }
    }
    const ok = FE.resolveFieldEvents([{ slot: "weather", eventId: "heat", choiceId: "canopy" }], () => 0.99);
    assert.equal(ok.ok, true);
    assert.equal(ok.extraCost, 12000);
    assert.equal(ok.totalHours, 10);
    const risky = [{ slot: "crew", eventId: "gear", choiceId: "gamble" }];
    assert.equal(FE.resolveFieldEvents(risky, () => 0.0).results[0].riskHappened, true);
    assert.equal(FE.resolveFieldEvents(risky, () => 0.99).results[0].riskHappened, false);
    const overtime = FE.resolveFieldEvents([
        { slot: "weather", eventId: "rain", choiceId: "wait" },
        { slot: "crew", eventId: "gear", choiceId: "improvise" }
    ], () => 0.99);
    assert.equal(overtime.totalHours, 14);
    assert.equal(overtime.overtimePenalty, 10);
    for (const bad of [
        "x", {}, [{}], [{ slot: "weather", eventId: "heat", choiceId: "hack" }],
        [{ slot: "weather", eventId: "heat", choiceId: "canopy" }, { slot: "weather", eventId: "rain", choiceId: "tarp" }],
        [{ slot: "evil", eventId: "heat", choiceId: "canopy" }],
        [{ slot: "weather", eventId: "heat", choiceId: "canopy" }, { slot: "crew", eventId: "gear", choiceId: "spare" }, { slot: "find", eventId: "crack", choiceId: "resin" }, { slot: "find", eventId: "slide", choiceId: "close" }]
    ]) assert.equal(FE.resolveFieldEvents(bad).ok, false);
    assert.equal(FE.resolveFieldEvents(undefined).ok, true);
});

test("field events are wired into main process, UI, mock and HTML", () => {
    assert.match(read("main.js"), /resolveFieldEvents\(surveyInput\?\.fieldEvents/);
    assert.match(read("main.js"), /mission\.cost \+ fieldEvents\.extraCost/);
    const app = read("js", "app.js");
    for (const name of ["startFieldEvent", "resolveFieldEventChoice", "renderFieldHud", "renderFieldEventCard", "renderFieldEventReport"]) assert.match(app, new RegExp(`function ${name}\\b`));
    assert.ok(app.includes('action === "resolve-field-event"'));
    for (const file of ["index.html", "preview.html"]) {
        const html = read(file);
        assert.ok(html.indexOf("js/field-events.js") > 0 && html.indexOf("js/field-events.js") < html.indexOf("js/app.js"));
    }
});

test("server accepts the quick-dig numbers and charges field-event costs end to end", async () => {
    const userDataPath = fs.mkdtempSync(path.join(os.tmpdir(), "paleo-nexus-dig-"));
    const handlers = new Map();
    const originalLoad = Module._load;
    class MockBrowserWindow {
        constructor() { this.webContents = { setWindowOpenHandler() {}, on() {} }; }
        loadFile() {}
        once() {}
        show() {}
        static getAllWindows() { return []; }
    }
    const mockElectron = {
        app: { getPath: () => userDataPath, whenReady: () => Promise.resolve(), on() {}, quit() {} },
        BrowserWindow: MockBrowserWindow,
        ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
        dialog: {}, shell: {}, nativeImage: {}
    };
    Module._load = function (request, parent, isMain) {
        if (request === "electron") return mockElectron;
        return originalLoad.call(this, request, parent, isMain);
    };
    try {
        process.chdir(root);
        delete require.cache[require.resolve(path.join(root, "main.js"))];
        require(path.join(root, "main.js"));
        await new Promise((resolve) => setTimeout(resolve, 20));
        const call = (channel, ...args) => handlers.get(channel)({}, ...args);
        const scanCells = Array.from({ length: 12 }, (_, index) => index * 2);
        const survey = {
            siteId: "holocene_archive",
            startedAt: new Date().toISOString(),
            completedSteps: ["strata", "surface", "preservation"],
            observations: { strata: "Katman yapısı elle tarandı ve kaydedildi.", surface: "Hızlı kazı tamamlandı.", preservation: "Koruma kanıtları değerlendirildi." },
            coverage: { strata: scanCells, surface: scanCells.slice(0, 10), preservation: scanCells.slice(0, 9) },
            discoveries: { strata: ["strata-a", "strata-b"], surface: ["surface-a", "surface-b", "surface-c"], preservation: ["preservation-a", "preservation-b", "preservation-c"] },
            preservationAnswers: { "preservation-a": "document", "preservation-b": "stabilize", "preservation-c": "support" },
            preservationOrder: ["document", "stabilize", "transport"],
            excavation: { clearedTiles: 10, exposedFragments: 6, strokesUsed: 14, movesRemaining: 6, damageIndex: 0, toolsUsed: { brush: 14, trowel: 0, pick: 0 }, sectorsVisited: scanCells.slice(0, 10) },
            fieldEvents: [{ slot: "weather", eventId: "heat", choiceId: "canopy" }, { slot: "find", eventId: "crack", choiceId: "resin" }]
        };
        const before = (await call("player:get-data")).budget;
        const tooEasy = await call("expedition:run", "holocene_archive", { ...survey, excavation: { ...survey.excavation, exposedFragments: 5 } });
        assert.equal(tooEasy.success, false, "fewer than six fragments must be rejected");
        const tampered = await call("expedition:run", "holocene_archive", { ...survey, fieldEvents: [{ slot: "weather", eventId: "heat", choiceId: "free-money" }] });
        assert.equal(tampered.success, false, "unknown event choices must be rejected");
        const result = await call("expedition:run", "holocene_archive", survey);
        assert.equal(result.success, true);
        assert.equal(result.fieldEvents.results.length, 2);
        assert.equal(result.fieldEvents.extraCost, 28000);
        const spent = before - result.playerData.budget;
        assert.ok(spent >= 28000, "event costs must be charged on top of the mission cost");
        assert.match(result.specimen.notes, /Saha kararları/);
    } finally {
        Module._load = originalLoad;
    }
});

test("scientific process page explains six real steps with limits and sources", () => {
    const app = read("js", "app.js");
    assert.match(app, /function renderProcess\(\)/);
    const start = app.indexOf("const SCIENCE_PROCESS = Object.freeze(");
    const end = app.indexOf("const SCIENCE_EXAMPLES", start);
    const steps = vm.runInNewContext(`(${app.slice(start + "const SCIENCE_PROCESS = Object.freeze(".length, end).trim().replace(/\);\s*$/, "")})`);
    assert.equal(steps.length, 6);
    for (const step of steps) {
        assert.ok(step.real.length > 60 && step.sim.length > 30 && step.limit.length > 40, `step ${step.n} must explain real science, simulation and limit`);
        assert.match(step.action, /^open-/);
    }
    assert.deepEqual([...steps.map((step) => step.view)], ["expedition", "archive", "archive", "comparative", "genetics", "incubation"]);
    assert.match(app, /Kaynaklar: Nature \(2021\)/);
    assert.match(app, /yaklaşık 66 milyon yıl önce/);
    for (const file of ["index.html", "preview.html"]) assert.match(read(file), /data-view="process"/);
});
