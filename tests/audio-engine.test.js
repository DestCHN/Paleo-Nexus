"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {
  PaleoNexusAudioEngine,
  DEFAULT_SETTINGS,
  normalizeAudioSettings,
  normalizeAudioLibrary
} = require("../js/audio-engine.js");

class FakeDocument {
  constructor() { this.handlers = new Map(); }
  addEventListener(name, handler) { this.handlers.set(name, handler); }
  removeEventListener(name) { this.handlers.delete(name); }
  trigger(name, event = {}) { this.handlers.get(name)?.(event); }
}

class FakeAudio {
  static instances = [];
  constructor(src) {
    this.src = src;
    this.volume = 1;
    this.paused = true;
    this.currentTime = 0;
    this.ended = false;
    this.handlers = {};
    FakeAudio.instances.push(this);
  }
  addEventListener(name, handler) { this.handlers[name] = handler; }
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
  trigger(name) { if (name === "ended") this.ended = true; this.handlers[name]?.(); }
}

function makeEngine(library = {}) {
  FakeAudio.instances = [];
  const doc = new FakeDocument();
  const values = new Map();
  const storage = { getItem: (key) => values.get(key) || null, setItem: (key, value) => values.set(key, value) };
  const engine = new PaleoNexusAudioEngine({ document: doc, storage, AudioCtor: FakeAudio });
  return { engine, doc, values };
}

test("audio settings clamp volume and reject unknown settings", () => {
  const settings = normalizeAudioSettings({ masterVolume: 180, musicVolume: -12, muted: true, unknown: 99 });
  assert.equal(settings.masterVolume, 1);
  assert.equal(settings.musicVolume, 0);
  assert.equal(settings.muted, true);
  assert.equal(settings.creatureEnabled, DEFAULT_SETTINGS.creatureEnabled);
  assert.equal(settings.unknown, undefined);
});

test("audio library only accepts local file URLs and normalizes playlist values", () => {
  const library = normalizeAudioLibrary({
    background: { expedition: ["file:///music/01.mp3", "https://bad.example/song.mp3", 42] },
    creatures: { rex: "file:///creatures/rex.mp3" }
  });
  assert.deepEqual(library.background.expedition, ["file:///music/01.mp3"]);
  assert.deepEqual(library.creatures.rex, ["file:///creatures/rex.mp3"]);
});

test("background playlists wait for a user gesture and advance after a track ends", async () => {
  const { engine, doc } = makeEngine();
  await engine.init(async () => ({ background: { expedition: ["file:///expedition/01.mp3", "file:///expedition/02.mp3"] } }));
  engine.setSetting("shuffle", false);
  engine.setScene("expedition");
  assert.equal(FakeAudio.instances.length, 0, "background music must not autoplay on app launch");
  doc.trigger("pointerdown");
  assert.equal(FakeAudio.instances.length, 1);
  assert.equal(FakeAudio.instances[0].src, "file:///expedition/01.mp3");
  FakeAudio.instances[0].trigger("ended");
  assert.equal(FakeAudio.instances.length, 2);
  assert.equal(FakeAudio.instances[1].src, "file:///expedition/02.mp3");
});


test("shared main theme continues from its current position while navigating between views", async () => {
  const { engine, doc } = makeEngine();
  await engine.init(async () => ({ background: {
    main_theme: ["file:///music/main-theme.mp3", "file:///music/main-theme-02.mp3"],
    expedition: [], archive: [], comparative: [], laboratory: [], genetics: [], incubation: [], database: [], zoopedia: []
  } }));
  engine.setSetting("shuffle", false);
  engine.setScene("expedition");
  doc.trigger("pointerdown");
  assert.equal(FakeAudio.instances.length, 1);
  const originalAudio = FakeAudio.instances[0];
  originalAudio.currentTime = 83.5;

  engine.setScene("archive");
  engine.setScene("comparative");
  engine.setScene("zoopedia");

  assert.equal(FakeAudio.instances.length, 1, "fallback to main_theme must reuse the active Audio object");
  assert.equal(engine.backgroundAudio, originalAudio);
  assert.equal(originalAudio.currentTime, 83.5, "navigation must preserve current playback position");
  assert.equal(originalAudio.paused, false);
});

test("a dedicated scene playlist switches only when it does not share the current track", async () => {
  const { engine, doc } = makeEngine();
  await engine.init(async () => ({ background: {
    main_theme: ["file:///music/main-theme.mp3"],
    laboratory: ["file:///music/laboratory.mp3"]
  } }));
  engine.setSetting("shuffle", false);
  engine.setScene("expedition");
  doc.trigger("pointerdown");
  const mainAudio = FakeAudio.instances[0];
  mainAudio.currentTime = 31;

  engine.setScene("laboratory");
  assert.equal(FakeAudio.instances.length, 2);
  assert.equal(mainAudio.paused, true);
  assert.equal(FakeAudio.instances[1].src, "file:///music/laboratory.mp3");
});

test("manual creature playback works when autoplay is disabled and audio settings persist", async () => {
  const { engine, values } = makeEngine();
  await engine.init(async () => ({ creatures: { "pachyrhinosaurus": ["file:///creatures/pachyrhinosaurus/01.mp3"] } }));
  engine.setSetting("creatureAutoplay", false);
  assert.equal(engine.playCreature("pachyrhinosaurus"), true, "manual sound button remains usable when autoplay is off");
  assert.equal(FakeAudio.instances.at(-1).src, "file:///creatures/pachyrhinosaurus/01.mp3");
  assert.ok([...values.keys()].length > 0, "user audio preferences are saved");
});

test("audio controls, species playback and folder discovery are wired into the app", () => {
  const root = path.join(__dirname, "..");
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const app = fs.readFileSync(path.join(root, "js", "app.js"), "utf8");
  const main = fs.readFileSync(path.join(root, "main.js"), "utf8");
  const preload = fs.readFileSync(path.join(root, "preload.js"), "utf8");
  assert.match(html, /data-action="open-audio-settings"/);
  assert.match(html, /js\/audio-engine\.js/);
  assert.match(app, /audioEngine\?\.setScene\(view\)/);
  assert.match(app, /audioEngine\.playCreature\(species\.id\)/);
  assert.match(main, /ipcMain\.handle\("audio:get-library"/);
  assert.match(preload, /getAudioLibrary:/);
  assert.ok(fs.existsSync(path.join(root, "assets", "audio", "README.md")));
});
