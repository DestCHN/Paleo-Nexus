"use strict";

(function attachPaleoAudioEngine(root) {
    const STORAGE_KEY = "paleo-nexus-audio-settings-v1";
    const SETTING_KEYS = Object.freeze([
        "masterVolume", "musicVolume", "effectsVolume", "creatureVolume",
        "muted", "musicEnabled", "effectsEnabled", "creatureEnabled", "creatureAutoplay", "shuffle"
    ]);
    const DEFAULT_SETTINGS = Object.freeze({
        masterVolume: 0.78,
        musicVolume: 0.34,
        effectsVolume: 0.62,
        creatureVolume: 0.72,
        muted: false,
        musicEnabled: true,
        effectsEnabled: true,
        creatureEnabled: true,
        creatureAutoplay: true,
        shuffle: true
    });

    function clampVolume(value, fallback) {
        const number = Number(value);
        if (!Number.isFinite(number)) return fallback;
        return Math.max(0, Math.min(1, number > 1 ? number / 100 : number));
    }

    function normalizeAudioSettings(value = {}) {
        const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
        return {
            masterVolume: clampVolume(source.masterVolume, DEFAULT_SETTINGS.masterVolume),
            musicVolume: clampVolume(source.musicVolume, DEFAULT_SETTINGS.musicVolume),
            effectsVolume: clampVolume(source.effectsVolume, DEFAULT_SETTINGS.effectsVolume),
            creatureVolume: clampVolume(source.creatureVolume, DEFAULT_SETTINGS.creatureVolume),
            muted: typeof source.muted === "boolean" ? source.muted : DEFAULT_SETTINGS.muted,
            musicEnabled: typeof source.musicEnabled === "boolean" ? source.musicEnabled : DEFAULT_SETTINGS.musicEnabled,
            effectsEnabled: typeof source.effectsEnabled === "boolean" ? source.effectsEnabled : DEFAULT_SETTINGS.effectsEnabled,
            creatureEnabled: typeof source.creatureEnabled === "boolean" ? source.creatureEnabled : DEFAULT_SETTINGS.creatureEnabled,
            creatureAutoplay: typeof source.creatureAutoplay === "boolean" ? source.creatureAutoplay : DEFAULT_SETTINGS.creatureAutoplay,
            shuffle: typeof source.shuffle === "boolean" ? source.shuffle : DEFAULT_SETTINGS.shuffle
        };
    }

    function normalizeAudioLibrary(value = {}) {
        const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
        const cleanLists = (records) => {
            if (!records || typeof records !== "object" || Array.isArray(records)) return {};
            return Object.fromEntries(Object.entries(records).map(([key, entries]) => [
                key,
                (Array.isArray(entries) ? entries : (typeof entries === "string" ? [entries] : []))
                    .filter((entry) => typeof entry === "string" && entry.startsWith("file:"))
            ]).filter(([, entries]) => entries.length));
        };
        return {
            ui: cleanLists(source.ui),
            background: cleanLists(source.background),
            creatures: cleanLists(source.creatures)
        };
    }

    class PaleoNexusAudioEngine {
        constructor(options = {}) {
            this.document = options.document || (typeof document !== "undefined" ? document : null);
            this.storage = options.storage || (typeof localStorage !== "undefined" ? localStorage : null);
            this.AudioCtor = options.AudioCtor || (typeof Audio !== "undefined" ? Audio : null);
            this.AudioContextCtor = options.AudioContextCtor || (typeof AudioContext !== "undefined" ? AudioContext : (typeof webkitAudioContext !== "undefined" ? webkitAudioContext : null));
            this.settings = this._readSettings();
            this.library = normalizeAudioLibrary();
            this.currentScene = "expedition";
            this.currentTracks = [];
            this.currentTrackIndex = -1;
            this.previousTrackIndex = -1;
            this.failedBackgroundTracks = new Set();
            this.backgroundAudio = null;
            this.creatureAudio = null;
            this.gestureReceived = false;
            this.audioContext = null;
            this.initialized = false;
            this._onGesture = this._onGesture.bind(this);
            this._onClick = this._onClick.bind(this);
        }

        _readSettings() {
            try {
                return normalizeAudioSettings(JSON.parse(this.storage?.getItem(STORAGE_KEY) || "{}"));
            } catch {
                return normalizeAudioSettings();
            }
        }

        _saveSettings() {
            try { this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.settings)); } catch { /* Storage can be unavailable in restricted contexts. */ }
        }

        async init(getLibrary) {
            if (this.initialized) return this.library;
            this.initialized = true;
            if (this.document) {
                this.document.addEventListener("pointerdown", this._onGesture, true);
                this.document.addEventListener("keydown", this._onGesture, true);
                this.document.addEventListener("click", this._onClick, true);
            }
            if (typeof getLibrary === "function") {
                try {
                    const library = await getLibrary();
                    this.setLibrary(library);
                } catch {
                    this.setLibrary({});
                }
            }
            return this.library;
        }

        setLibrary(library) {
            this.library = normalizeAudioLibrary(library);
            // Audio discovery may finish after the first screen render. Re-resolve the
            // active scene without restarting a track that is already playing.
            this.setScene(this.currentScene);
            if (this.gestureReceived) this._ensureBackgroundPlayback();
            return this.getLibrarySummary();
        }

        getSettings() {
            return { ...this.settings };
        }

        setSetting(key, value) {
            if (!SETTING_KEYS.includes(key)) return false;
            if (["masterVolume", "musicVolume", "effectsVolume", "creatureVolume"].includes(key)) {
                this.settings[key] = clampVolume(value, DEFAULT_SETTINGS[key]);
            } else if (typeof value === "boolean") {
                this.settings[key] = value;
            } else {
                return false;
            }
            this._saveSettings();
            this._applyVolumes();
            if (key === "musicEnabled" && !this.settings.musicEnabled) this.stopBackground();
            else if ((key === "musicEnabled" || key === "muted") && this.gestureReceived) this._ensureBackgroundPlayback();
            if ((key === "muted" && this.settings.muted) || (key === "creatureEnabled" && !this.settings.creatureEnabled)) this.stopCreature();
            return true;
        }

        getLibrarySummary() {
            const count = (records) => Object.values(records || {}).reduce((sum, values) => sum + values.length, 0);
            return {
                uiEffects: count(this.library.ui),
                backgroundTracks: count(this.library.background),
                creatureTracks: count(this.library.creatures)
            };
        }

        _effectiveVolume(category) {
            if (this.settings.muted) return 0;
            const key = category === "music" ? "musicVolume" : category === "creature" ? "creatureVolume" : "effectsVolume";
            const enabledKey = category === "music" ? "musicEnabled" : category === "creature" ? "creatureEnabled" : "effectsEnabled";
            if (this.settings[enabledKey] === false) return 0;
            return Math.max(0, Math.min(1, this.settings.masterVolume * this.settings[key]));
        }

        _applyVolumes() {
            if (this.backgroundAudio) this.backgroundAudio.volume = this._effectiveVolume("music");
            if (this.creatureAudio) this.creatureAudio.volume = this._effectiveVolume("creature");
        }

        _onGesture() {
            this.gestureReceived = true;
            if (this.audioContext?.state === "suspended") this.audioContext.resume().catch(() => {});
            this._ensureBackgroundPlayback();
        }

        _onClick(event) {
            const target = event.target?.closest?.("button, [role='button'], .nav-item, a");
            if (!target || target.disabled || target.dataset.noSound === "true") return;
            if (target.matches("input, select, textarea, label")) return;
            this.playEffect("click");
        }

        setScene(scene) {
            const safeScene = typeof scene === "string" && /^[a-zA-Z0-9_-]+$/.test(scene) ? scene : "expedition";
            const nextTracks = this.library.background[safeScene]?.length
                ? [...this.library.background[safeScene]]
                : [...(this.library.background.main_theme || this.library.background.main || [])];
            const activeAudio = this.backgroundAudio;
            const activeTrackUrl = activeAudio?._paleoTrackUrl || null;

            this.currentScene = safeScene;

            // If the current song is still part of the selected playlist (most
            // importantly, the shared main_theme fallback), keep the same Audio
            // element and currentTime. SPA navigation must not restart the music.
            if (activeAudio && activeTrackUrl && nextTracks.includes(activeTrackUrl)) {
                this.currentTracks = nextTracks;
                this.currentTrackIndex = nextTracks.indexOf(activeTrackUrl);
                if (!activeAudio.paused && !activeAudio.ended) return;
                if (this.gestureReceived && this.settings.musicEnabled && !this.settings.muted) {
                    const resume = activeAudio.play?.();
                    if (resume && typeof resume.catch === "function") resume.catch(() => {});
                }
                return;
            }

            // Only switch/restart when the destination has its own distinct
            // playlist and the currently playing track is not shared with it.
            this.currentTracks = nextTracks;
            this.currentTrackIndex = -1;
            this.previousTrackIndex = -1;
            this.failedBackgroundTracks.clear();
            this.stopBackground();
            if (this.gestureReceived) this._ensureBackgroundPlayback();
        }

        _ensureBackgroundPlayback() {
            if (!this.settings.musicEnabled || this.settings.muted || !this.currentTracks.length || this.backgroundAudio) return;
            this._playNextBackground();
        }

        _pickNextTrack() {
            const length = this.currentTracks.length;
            if (!length) return -1;
            if (!this.settings.shuffle || length === 1) return (this.currentTrackIndex + 1) % length;
            let next = Math.floor(Math.random() * length);
            if (length > 1 && next === this.previousTrackIndex) next = (next + 1) % length;
            return next;
        }

        _playNextBackground() {
            if (!this.settings.musicEnabled || this.settings.muted || !this.currentTracks.length || !this.AudioCtor) return false;
            const available = this.currentTracks.map((url, index) => ({ url, index })).filter((entry) => !this.failedBackgroundTracks.has(entry.url));
            if (!available.length) return false;
            let chosen;
            if (this.settings.shuffle && available.length > 1) {
                const candidates = available.filter((entry) => entry.index !== this.previousTrackIndex);
                chosen = (candidates.length ? candidates : available)[Math.floor(Math.random() * (candidates.length ? candidates : available).length)];
            } else {
                chosen = available.find((entry) => entry.index > this.currentTrackIndex) || available[0];
            }
            const nextIndex = chosen.index;
            this.previousTrackIndex = this.currentTrackIndex;
            this.currentTrackIndex = nextIndex;
            const src = chosen.url;
            const audio = new this.AudioCtor(src);
            audio._paleoTrackUrl = src;
            audio.preload = "auto";
            audio.loop = false;
            audio.volume = this._effectiveVolume("music");
            this.backgroundAudio = audio;
            const advance = (failed = false) => {
                if (this.backgroundAudio !== audio) return;
                this.backgroundAudio = null;
                if (failed) this.failedBackgroundTracks.add(src);
                this._playNextBackground();
            };
            audio.addEventListener?.("ended", () => advance(false), { once: true });
            audio.addEventListener?.("error", () => advance(true), { once: true });
            try {
                const promise = audio.play?.();
                if (promise && typeof promise.catch === "function") {
                    promise.catch(() => {
                        if (this.backgroundAudio === audio) this.backgroundAudio = null;
                    });
                }
            } catch {
                if (this.backgroundAudio === audio) this.backgroundAudio = null;
                return false;
            }
            return true;
        }

        stopBackground() {
            const audio = this.backgroundAudio;
            this.backgroundAudio = null;
            if (audio) {
                audio.onended = null;
                audio.onerror = null;
                try { audio.pause(); audio.currentTime = 0; } catch { /* Ignore media teardown errors. */ }
            }
        }

        previewBackground() {
            this.gestureReceived = true;
            if (!this.currentTracks.length) return false;
            this.stopBackground();
            return this._playNextBackground();
        }

        stopCreature() {
            const audio = this.creatureAudio;
            this.creatureAudio = null;
            if (audio) {
                try { audio.pause(); audio.currentTime = 0; } catch { /* Ignore media teardown errors. */ }
            }
        }

        playCreature(speciesId) {
            if (!this.settings.creatureEnabled || this.settings.muted || !this.AudioCtor) return false;
            const key = typeof speciesId === "string" ? speciesId : "";
            const tracks = this.library.creatures[key] || [];
            if (!tracks.length) return false;
            this.stopCreature();
            const src = tracks[Math.floor(Math.random() * tracks.length)];
            const audio = new this.AudioCtor(src);
            audio._paleoTrackUrl = src;
            audio.preload = "auto";
            audio.volume = this._effectiveVolume("creature");
            this.creatureAudio = audio;
            const clear = () => { if (this.creatureAudio === audio) this.creatureAudio = null; };
            audio.addEventListener?.("ended", clear, { once: true });
            audio.addEventListener?.("error", clear, { once: true });
            try {
                const promise = audio.play?.();
                if (promise && typeof promise.catch === "function") promise.catch(clear);
            } catch {
                clear();
                return false;
            }
            return true;
        }

        playEffect(name = "click") {
            if (!this.settings.effectsEnabled || this.settings.muted) return false;
            const safeName = typeof name === "string" ? name : "click";
            const file = this.library.ui[safeName]?.[0];
            if (file && this.AudioCtor) {
                const audio = new this.AudioCtor(file);
                audio.volume = this._effectiveVolume("effects");
                audio.preload = "auto";
                try {
                    const promise = audio.play?.();
                    if (promise && typeof promise.catch === "function") promise.catch(() => this._synthesizeEffect(safeName));
                    return true;
                } catch {
                    return this._synthesizeEffect(safeName);
                }
            }
            return this._synthesizeEffect(safeName);
        }

        _synthesizeEffect(name) {
            if (!this.AudioContextCtor) return false;
            try {
                this.audioContext ||= new this.AudioContextCtor();
                const context = this.audioContext;
                if (context.state === "suspended") context.resume().catch(() => {});
                const volume = this._effectiveVolume("effects");
                if (!volume) return false;
                const now = context.currentTime;
                const presets = {
                    click: [{ hz: 690, endHz: 470, at: 0, duration: 0.045, gain: 0.11, type: "triangle" }],
                    success: [
                        { hz: 523.25, endHz: 523.25, at: 0, duration: 0.12, gain: 0.09, type: "sine" },
                        { hz: 659.25, endHz: 659.25, at: 0.075, duration: 0.14, gain: 0.075, type: "sine" },
                        { hz: 783.99, endHz: 783.99, at: 0.15, duration: 0.2, gain: 0.07, type: "sine" }
                    ],
                    error: [{ hz: 310, endHz: 185, at: 0, duration: 0.16, gain: 0.1, type: "sawtooth" }],
                    notification: [
                        { hz: 740, endHz: 740, at: 0, duration: 0.08, gain: 0.07, type: "sine" },
                        { hz: 988, endHz: 988, at: 0.09, duration: 0.11, gain: 0.065, type: "sine" }
                    ]
                };
                const notes = presets[name] || presets.click;
                for (const note of notes) {
                    const oscillator = context.createOscillator();
                    const gain = context.createGain();
                    oscillator.type = note.type;
                    oscillator.frequency.setValueAtTime(note.hz, now + note.at);
                    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, note.endHz), now + note.at + note.duration);
                    gain.gain.setValueAtTime(0.0001, now + note.at);
                    gain.gain.linearRampToValueAtTime(note.gain * volume, now + note.at + 0.008);
                    gain.gain.exponentialRampToValueAtTime(0.0001, now + note.at + note.duration);
                    oscillator.connect(gain);
                    gain.connect(context.destination);
                    oscillator.start(now + note.at);
                    oscillator.stop(now + note.at + note.duration + 0.01);
                }
                return true;
            } catch {
                return false;
            }
        }

        destroy() {
            this.stopBackground();
            this.stopCreature();
            if (this.document) {
                this.document.removeEventListener("pointerdown", this._onGesture, true);
                this.document.removeEventListener("keydown", this._onGesture, true);
                this.document.removeEventListener("click", this._onClick, true);
            }
            this.initialized = false;
        }
    }

    root.PaleoNexusAudioEngine = PaleoNexusAudioEngine;
    root.PaleoNexusAudioSettings = { STORAGE_KEY, DEFAULT_SETTINGS, SETTING_KEYS, normalizeAudioSettings, normalizeAudioLibrary };
    if (typeof module !== "undefined" && module.exports) {
        module.exports = { PaleoNexusAudioEngine, STORAGE_KEY, DEFAULT_SETTINGS, SETTING_KEYS, normalizeAudioSettings, normalizeAudioLibrary };
    }
})(typeof window !== "undefined" ? window : globalThis);
