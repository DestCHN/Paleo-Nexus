"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const Module = require("node:module");

const projectRoot = path.join(__dirname, "..");
const read = (...parts) => fs.readFileSync(path.join(projectRoot, ...parts), "utf8");

function loadMinigameModule() {
    const context = { window: {}, document: { addEventListener() {}, removeEventListener() {} }, performance: { now: () => 0 } };
    vm.runInNewContext(read("js", "minigames.js"), context);
    return context.window.PaleoMinigames;
}

test("minigame module exposes five games and every id is known to the main process", () => {
    const mini = loadMinigameModule();
    assert.equal(mini.games.length, 5);
    const main = read("main.js");
    for (const game of mini.games) {
        assert.ok(main.includes(`"${game.id}"`), `main.js does not know ${game.id}`);
        assert.ok(game.how.length > 20, `${game.id} needs a how-to-play text`);
    }
    assert.ok(read("preload.js").includes("minigame:complete"));
});

test("UI wiring: guide bar, guide page, minigame nav items and scripts exist", () => {
    const app = read("js", "app.js");
    for (const file of ["index.html", "preview.html"]) {
        const html = read(file);
        assert.match(html, /data-view="guide"/);
        assert.match(html, /data-view="minigames"/);
        assert.match(html, /js\/minigames\.js/);
        assert.match(html, /css\/guide-minigames\.css/);
        assert.ok(html.indexOf("js/minigames.js") < html.indexOf("js/app.js"), "minigames.js must load before app.js");
    }
    assert.match(app, /function computeNextStep/);
    assert.match(app, /renderGuideBar\(\)/);
    assert.match(app, /Sıradaki adım|SIRADAKİ ADIM/);
    assert.doesNotMatch(app, /inspectFieldStep/);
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
        ipcMain: { handle: (name, handler) => handlers.set(name, handler) }
    };
    Module._load = function (request, parent, isMain) {
        if (request === "electron") return mockElectron;
        return originalLoad.call(this, request, parent, isMain);
    };
    try {
        process.chdir(projectRoot);
        require(path.join(projectRoot, "main.js"));
        await new Promise((resolve) => setTimeout(resolve, 15));
        const call = (channel, ...args) => handlers.get(channel)({}, ...args);

        const start = (await call("player:get-data")).budget;
        assert.equal((await call("minigame:complete", "nope", 100)).success, false);
        assert.equal((await call("minigame:complete", "fossil-dig", "yüz")).success, false);
        assert.equal((await call("minigame:complete", "fossil-dig", NaN)).success, false);

        const low = await call("minigame:complete", "dna-pairing", 20);
        assert.equal(low.success, true);
        assert.equal(low.reward, 0);

        const full = await call("minigame:complete", "fossil-dig", 100000);
        assert.equal(full.success, true);
        assert.equal(full.points, 100);
        assert.equal(full.reward, 80000);
        assert.equal(full.playerData.budget, start + 80000);
        assert.equal(full.playerData.minigames["fossil-dig"].best, 100);

        const tooFast = await call("minigame:complete", "fossil-dig", 100);
        assert.equal(tooFast.success, false);
        assert.equal((await call("player:get-data")).budget, start + 80000);
    } finally {
        Module._load = originalLoad;
    }
});
