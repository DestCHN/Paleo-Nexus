"use strict";

const { resolveFieldEvents } = require("./js/field-events.js");
const { app, BrowserWindow, ipcMain, shell, dialog, nativeImage } = require("electron");
const path = require("path");
const fs = require("fs");
const { pathToFileURL } = require("url");
const engine = require("./game-engine");

const SAVE_VERSION = 10;
const DEFAULT_BUDGET = 5000000;
const INCUBATION_BASE_MS = 16000;
const INCUBATION_GCI_MS = 1200;

function getIdentityPreferencesPath() {
    return path.join(app.getPath("userData"), "researcher_identity.json");
}

function readIdentityPreferences() {
    try {
        const value = JSON.parse(fs.readFileSync(getIdentityPreferencesPath(), "utf8"));
        return value && typeof value === "object" && !Array.isArray(value) ? value : {};
    } catch {
        return {};
    }
}

function getProjectLibraryPath() {
    return path.join(app.getPath("userData"), "paleo_project_library.json");
}

function readProjectLibrary() {
    try {
        const value = JSON.parse(fs.readFileSync(getProjectLibraryPath(), "utf8"));
        if (!value || typeof value !== "object" || Array.isArray(value)) return { speciesSources: {}, speciesCoverImages: {} };
        return {
            speciesSources: value.speciesSources && typeof value.speciesSources === "object" && !Array.isArray(value.speciesSources) ? value.speciesSources : {},
            speciesCoverImages: value.speciesCoverImages && typeof value.speciesCoverImages === "object" && !Array.isArray(value.speciesCoverImages) ? value.speciesCoverImages : {}
        };
    } catch {
        return { speciesSources: {}, speciesCoverImages: {} };
    }
}

function writeProjectLibrary(data) {
    const target = getProjectLibraryPath();
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const library = {
        speciesSources: data.speciesSources && typeof data.speciesSources === "object" ? data.speciesSources : {},
        speciesCoverImages: data.speciesCoverImages && typeof data.speciesCoverImages === "object" ? data.speciesCoverImages : {}
    };
    fs.writeFileSync(target, JSON.stringify(library, null, 2), "utf8");
}

function writeIdentityPreferences(player) {
    const target = getIdentityPreferencesPath();
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const value = {
        director_id: String(player.director_id || "Emirhan").slice(0, 48),
        profileRole: String(player.profileRole || "Baş araştırmacı").slice(0, 64),
        profileInstitute: String(player.profileInstitute || "Paleo Nexus Araştırma Enstitüsü").slice(0, 80),
        profileAvatar: ["cyan", "orange", "violet", "mint"].includes(player.profileAvatar) ? player.profileAvatar : "cyan",
        profileImage: typeof player.profileImage === "string" && /^profile-images\/profile-[A-Za-z0-9_-]+\.(png|jpe?g|webp)$/i.test(player.profileImage) ? player.profileImage : null
    };
    fs.writeFileSync(target, JSON.stringify(value, null, 2), "utf8");
}


function listAudioFiles(folder) {
    try {
        if (!fs.existsSync(folder)) return [];
        return fs.readdirSync(folder, { withFileTypes: true })
            .filter((entry) => entry.isFile() && /\.(mp3|ogg|wav)$/i.test(entry.name))
            .sort((a, b) => a.name.localeCompare(b.name, "en"))
            .map((entry) => pathToFileURL(path.join(folder, entry.name)).href);
    } catch {
        return [];
    }
}

function buildAudioLibrary() {
    const root = path.join(__dirname, "assets", "audio");
    const uiRoot = path.join(root, "ui");
    const backgroundRoot = path.join(root, "background");
    const creatureRoot = path.join(root, "creatures");
    const ui = {};
    for (const url of listAudioFiles(uiRoot)) {
        const filename = decodeURIComponent(new URL(url).pathname.split("/").pop() || "");
        const name = filename.replace(/\.(mp3|ogg|wav)$/i, "").toLowerCase();
        if (/^[a-z0-9_-]+$/.test(name)) (ui[name] ||= []).push(url);
    }
    const background = {};
    const allowedScenes = ["main_theme", "expedition", "archive", "comparative", "laboratory", "molecular", "genomeLibrary", "genetics", "incubation", "database", "zoopedia", "logs"];
    const rootBackgroundFiles = listAudioFiles(backgroundRoot);
    for (const scene of allowedScenes) {
        background[scene] = listAudioFiles(path.join(backgroundRoot, scene));
        const directFiles = rootBackgroundFiles.filter((url) => {
            const filename = decodeURIComponent(new URL(url).pathname.split("/").pop() || "");
            return filename.toLowerCase().startsWith(`${scene.toLowerCase()}_`) || filename.replace(/\.(mp3|ogg|wav)$/i, "").toLowerCase() === scene.toLowerCase();
        });
        background[scene].push(...directFiles);
    }
    const namedRootTrack = (url) => {
        const filename = decodeURIComponent(new URL(url).pathname.split("/").pop() || "");
        const stem = filename.replace(/\.(mp3|ogg|wav)$/i, "").toLowerCase();
        return allowedScenes.some((scene) => stem === scene.toLowerCase() || stem.startsWith(`${scene.toLowerCase()}_`));
    };
    background.main_theme.push(...rootBackgroundFiles.filter((url) => !namedRootTrack(url)));
    const creatures = {};
    try {
        if (fs.existsSync(creatureRoot)) {
            for (const entry of fs.readdirSync(creatureRoot, { withFileTypes: true })) {
                if (!/^[a-z0-9-]+$/i.test(entry.name)) continue;
                if (entry.isDirectory()) creatures[entry.name] = listAudioFiles(path.join(creatureRoot, entry.name));
                else if (entry.isFile() && /\.(mp3|ogg|wav)$/i.test(entry.name)) {
                    const id = entry.name.replace(/\.(mp3|ogg|wav)$/i, "");
                    if (/^[a-z0-9-]+$/i.test(id)) (creatures[id] ||= []).push(pathToFileURL(path.join(creatureRoot, entry.name)).href);
                }
            }
        }
    } catch { /* Optional creature audio library. */ }
    for (const key of Object.keys(background)) background[key] = [...new Set(background[key])];
    for (const key of Object.keys(creatures)) creatures[key] = [...new Set(creatures[key])];
    return { ui, background, creatures };
}

function createDefaultPlayerData() {
    const identity = readIdentityPreferences();
    const library = readProjectLibrary();
    return {
        schemaVersion: SAVE_VERSION,
        director_id: typeof identity.director_id === "string" && identity.director_id.trim() ? identity.director_id.slice(0, 48) : "Emirhan",
        profileRole: typeof identity.profileRole === "string" && identity.profileRole.trim() ? identity.profileRole.slice(0, 64) : "Baş araştırmacı",
        profileInstitute: typeof identity.profileInstitute === "string" && identity.profileInstitute.trim() ? identity.profileInstitute.slice(0, 80) : "Paleo Nexus Araştırma Enstitüsü",
        profileAvatar: ["cyan", "orange", "violet", "mint"].includes(identity.profileAvatar) ? identity.profileAvatar : "cyan",
        profileImage: typeof identity.profileImage === "string" && /^profile-images\/profile-[A-Za-z0-9_-]+\.(png|jpe?g|webp)$/i.test(identity.profileImage) ? identity.profileImage : null,
        speciesCoverImages: library.speciesCoverImages,
        speciesSources: library.speciesSources,
        budget: DEFAULT_BUDGET,
        lab_level: 1,
        completed_expeditions: 0,
        completed_incubations: 0,
        completed_syntheses: 0,
        unlocked_genomes: [],
        inventory: { fossil_fragments: 0, raw_dna: 0 },
        specimens: [],
        molecularReports: [],
        dnaSamples: [],
        researchedRelatives: [],
        referenceSamples: [],
        comparativeProfiles: {},
        genomeAssemblies: [],
        activeIncubation: null,
        incubationHistory: [],
        createdOrganisms: [],
        expeditionHistory: [],
        researchLog: [],
        fieldObservationKeys: [],
        minigames: {}
    };
}

function safeInteger(value, fallback, min = 0, max = Number.MAX_SAFE_INTEGER) {
    return Number.isSafeInteger(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

function safeRecordArray(value, maxItems, requiredStringKeys = []) {
    if (!Array.isArray(value)) return [];
    return value.filter((item) => item && typeof item === "object" && !Array.isArray(item) && requiredStringKeys.every((key) => typeof item[key] === "string" && item[key].trim().length > 0)).slice(-maxItems);
}

const MINIGAMES = {
    "fossil-memory": { name: "Fosil Hafızası", maxReward: 60000 },
    "dna-pairing": { name: "Baz Eşleştirme", maxReward: 70000 },
    "fossil-dig": { name: "Fosil Kazısı", maxReward: 80000 },
    "species-quiz": { name: "Tür Bilgi Yarışması", maxReward: 60000 },
    "reactor-balance": { name: "Reaktör Dengesi", maxReward: 70000 }
};
const MINIGAME_COOLDOWN_MS = 8000;
const MINIGAME_WINDOW_MS = 60 * 60 * 1000;

function sanitizeMinigames(raw) {
    const result = {};
    if (!raw || typeof raw !== "object") return result;
    for (const id of Object.keys(MINIGAMES)) {
        const entry = raw[id];
        if (!entry || typeof entry !== "object") continue;
        result[id] = {
            plays: safeInteger(entry.plays, 0, 0, 1000000),
            best: safeInteger(entry.best, 0, 0, 100),
            totalEarned: safeInteger(entry.totalEarned, 0, 0, 100000000),
            recent: Array.isArray(entry.recent) ? entry.recent.filter((value) => Number.isSafeInteger(value)).slice(-20) : []
        };
    }
    return result;
}

function minigameMultiplier(entry, now = Date.now()) {
    const recent = (entry?.recent || []).filter((time) => now - time < MINIGAME_WINDOW_MS).length;
    return Math.max(0.2, 1 - recent * 0.2);
}

function normalizePlayerData(raw = {}) {
    const fresh = createDefaultPlayerData();
    const source = raw && typeof raw === "object" ? raw : {};
    const priorVersion = safeInteger(source.schemaVersion, 0, 0, 100);
    const oldBudget = safeInteger(source.budget, DEFAULT_BUDGET, 0, 100000000);
    const migratedBudget = priorVersion < SAVE_VERSION && oldBudget < 100000 ? DEFAULT_BUDGET : oldBudget;
    const normalized = {
        ...fresh,
        ...source,
        schemaVersion: SAVE_VERSION,
        director_id: typeof source.director_id === "string" && source.director_id.trim() ? source.director_id.trim().slice(0, 48) : fresh.director_id,
        profileRole: typeof source.profileRole === "string" && source.profileRole.trim() ? source.profileRole.trim().slice(0, 64) : fresh.profileRole,
        profileInstitute: typeof source.profileInstitute === "string" && source.profileInstitute.trim() ? source.profileInstitute.trim().slice(0, 80) : fresh.profileInstitute,
        profileAvatar: ["cyan", "orange", "violet", "mint"].includes(source.profileAvatar) ? source.profileAvatar : fresh.profileAvatar,
        profileImage: typeof source.profileImage === "string" && /^profile-images\/profile-[A-Za-z0-9_-]+\.(png|jpe?g|webp)$/i.test(source.profileImage) ? source.profileImage : fresh.profileImage,
        speciesCoverImages: source.speciesCoverImages && typeof source.speciesCoverImages === "object" && !Array.isArray(source.speciesCoverImages) ? Object.fromEntries(Object.entries(source.speciesCoverImages).filter(([key, value]) => typeof key === "string" && typeof value === "string" && value.startsWith(`assets/creatures/${key}/`) && !value.includes(".."))) : {},
        speciesSources: source.speciesSources && typeof source.speciesSources === "object" && !Array.isArray(source.speciesSources) ? Object.fromEntries(Object.entries(source.speciesSources).filter(([key, value]) => typeof key === "string" && Array.isArray(value)).map(([key, value]) => [key, value.filter((entry) => entry && typeof entry === "object" && typeof entry.title === "string" && typeof entry.field === "string").slice(-50)])) : {},
        budget: migratedBudget,
        lab_level: safeInteger(source.lab_level, 1, 1, 99),
        completed_expeditions: safeInteger(source.completed_expeditions, 0),
        completed_incubations: safeInteger(source.completed_incubations, 0),
        completed_syntheses: safeInteger(source.completed_syntheses, 0),
        unlocked_genomes: Array.isArray(source.unlocked_genomes) ? [...new Set(source.unlocked_genomes.filter((value) => typeof value === "string"))] : [],
        inventory: {
            fossil_fragments: safeInteger(source.inventory?.fossil_fragments, 0),
            raw_dna: safeInteger(source.inventory?.raw_dna, 0)
        },
        specimens: safeRecordArray(source.specimens, 300, ["id"]),
        molecularReports: safeRecordArray(source.molecularReports, 300, ["id", "specimenId"]),
        dnaSamples: safeRecordArray(source.dnaSamples, 300, ["id", "speciesId", "currentSequence", "referenceSequence"]),
        researchedRelatives: safeRecordArray(source.researchedRelatives, 300, ["id", "speciesId", "relativeId"]),
        referenceSamples: safeRecordArray(source.referenceSamples, 300, ["id", "speciesId", "relativeId"]),
        comparativeProfiles: source.comparativeProfiles && typeof source.comparativeProfiles === "object" && !Array.isArray(source.comparativeProfiles) ? source.comparativeProfiles : {},
        genomeAssemblies: safeRecordArray(source.genomeAssemblies, 200, ["id", "speciesId", "dnaSampleId"]),
        activeIncubation: source.activeIncubation && typeof source.activeIncubation === "object" && !Array.isArray(source.activeIncubation) && typeof source.activeIncubation.id === "string" && typeof source.activeIncubation.speciesId === "string" && Number.isFinite(source.activeIncubation.startedAt) && Number.isFinite(source.activeIncubation.endsAt) && Number.isFinite(source.activeIncubation.durationMs) && source.activeIncubation.plannedResult && typeof source.activeIncubation.plannedResult === "object" ? source.activeIncubation : null,
        incubationHistory: safeRecordArray(source.incubationHistory, 100, ["id", "speciesId"]),
        createdOrganisms: safeRecordArray(source.createdOrganisms, 100, ["id", "speciesId"]),
        expeditionHistory: safeRecordArray(source.expeditionHistory, 300, ["id", "missionId"]),
        researchLog: safeRecordArray(source.researchLog, 500, ["id", "category", "title"]),
        minigames: sanitizeMinigames(source.minigames),
        fieldObservationKeys: Array.isArray(source.fieldObservationKeys) ? [...new Set(source.fieldObservationKeys.filter((value) => typeof value === "string" && value.length <= 140))].slice(-300) : []
    };
    if (priorVersion < SAVE_VERSION) {
        const speciesMap = new Map(getCatalog().map((species) => [species.id, species]));
        for (const assembly of normalized.genomeAssemblies) {
            const sample = normalized.dnaSamples.find((item) => item.id === assembly.dnaSampleId);
            const species = speciesMap.get(assembly.speciesId);
            if (!sample || !species || !sample.sequenceVerified || !sample.currentSequence || !sample.referenceSequence) continue;
            const settings = assembly.rnaSettings || sample.rnaSettings || species.rnaProfile;
            if (!engine.validRnaSettings(settings)) continue;
            const relativeCount = normalized.researchedRelatives.filter((item) => item.speciesId === species.id).length;
            const targets = getRnaAssessmentTargets(species, normalized.comparativeProfiles?.[species.id], relativeCount);
            assembly.assessment = engine.assessGenome(species, sample, relativeCount, settings, targets);
            assembly.migratedAssessmentAt = new Date().toISOString();
        }
    }
    return normalized;
}

function getPlayerDataPath() {
    return path.join(app.getPath("userData"), "player_data.json");
}

function getLegacyPlayerDataPath() {
    return path.join(__dirname, "player_data.json");
}

function writePlayerData(data) {
    const target = getPlayerDataPath();
    const folder = path.dirname(target);
    fs.mkdirSync(folder, { recursive: true });
    const temporary = `${target}.${process.pid}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(normalizePlayerData(data), null, 2), "utf8");
    fs.renameSync(temporary, target);
}

function rawReadPlayerData() {
    const target = getPlayerDataPath();
    fs.mkdirSync(path.dirname(target), { recursive: true });
    if (fs.existsSync(target)) {
        try {
            const parsed = JSON.parse(fs.readFileSync(target, "utf8"));
            const normalized = normalizePlayerData(parsed);
            if (parsed.schemaVersion !== SAVE_VERSION) writePlayerData(normalized);
            return normalized;
        } catch (error) {
            const backup = `${target}.corrupt-${Date.now()}.json`;
            try { fs.copyFileSync(target, backup); } catch {}
            const fresh = createDefaultPlayerData();
            writePlayerData(fresh);
            return fresh;
        }
    }
    const legacy = getLegacyPlayerDataPath();
    let initial = createDefaultPlayerData();
    if (fs.existsSync(legacy)) {
        try {
            initial = normalizePlayerData(JSON.parse(fs.readFileSync(legacy, "utf8")));
        } catch {
            initial = createDefaultPlayerData();
        }
    }
    writePlayerData(initial);
    return initial;
}

function getCatalog() {
    const base = path.join(__dirname, "assets", "creatures");
    if (!fs.existsSync(base)) return [];
    const result = [];
    for (const item of fs.readdirSync(base, { withFileTypes: true })) {
        if (!item.isDirectory()) continue;
        const file = path.join(base, item.name, `${item.name}.json`);
        if (!fs.existsSync(file)) continue;
        try {
            const species = JSON.parse(fs.readFileSync(file, "utf8"));
            if (!species.id || !species.name || !species.scientificName || !Number.isFinite(species.gci)) continue;
            const supportedImage = /\.(png|jpe?g|webp|gif)$/i;
            const discoveredImages = fs.readdirSync(path.join(base, item.name), { withFileTypes: true })
                .filter((entry) => entry.isFile() && supportedImage.test(entry.name))
                .map((entry) => entry.name);
            const requestedImages = Array.isArray(species.images) ? species.images.filter((name) => typeof name === "string" && path.basename(name) === name && supportedImage.test(name) && discoveredImages.includes(name)) : [];
            const preferred = [species.image, "portrait.png", ...requestedImages, ...discoveredImages].filter((name) => typeof name === "string" && discoveredImages.includes(name));
            const gallery = [...new Set(preferred)];
            result.push({ ...species, image: gallery[0] || species.image || "portrait.png", gallery, folderName: item.name });
        } catch (error) {
            console.error(`Tür dosyası okunamadı: ${item.name}`, error);
        }
    }
    return result.sort((a, b) => (a.era === b.era ? a.gci - b.gci : a.era === "Cenozoic" ? -1 : 1));
}

function getSpecies(speciesId) {
    return getCatalog().find((species) => species.id === speciesId) || null;
}

function addLog(data, category, title, description, relatedId = null) {
    data.researchLog.unshift({
        id: engine.makeId("LOG"),
        category,
        title,
        description,
        relatedId,
        createdAt: new Date().toISOString()
    });
    data.researchLog = data.researchLog.slice(0, 500);
}

function getRnaAssessmentTargets(species, comparativeProfile, researchedCount) {
    const profile = comparativeProfile && typeof comparativeProfile === "object" ? comparativeProfile : species.rnaProfile;
    const fullyResearched = (species.relatives?.length || 0) > 0 && researchedCount >= Math.min(Number(species.referenceTargetCount) || 2, species.relatives.length);
    return Object.fromEntries(engine.RNA_KEYS.map((key) => {
        const referenceKnown = fullyResearched || (key === "signalBalance" && researchedCount > 0);
        if (referenceKnown) return [key, profile?.[key] || species.rnaProfile[key]];
        if (key === "expression") return [key, "high"];
        if (key === "stability") return [key, "low"];
        return [key, "medium"];
    }));
}

function speciesUnlocked(_data, species) {
    return Boolean(species);
}

function publicPlayerData(source) {
    const data = JSON.parse(JSON.stringify(source));
    data.specimens = (Array.isArray(data.specimens) ? data.specimens : []).filter((specimen) => specimen && typeof specimen === "object" && !Array.isArray(specimen)).map((specimen) => {
        if (specimen.scanStatus !== "identified") delete specimen.targetSpeciesId;
        return specimen;
    });
    if (data.activeIncubation && Date.now() < data.activeIncubation.endsAt) delete data.activeIncubation.plannedResult;
    data.profileImageUrl = data.profileImage && fs.existsSync(path.join(app.getPath("userData"), data.profileImage))
        ? pathToFileURL(path.join(app.getPath("userData"), data.profileImage)).href
        : null;
    return data;
}

function closeIncubation(data, atTime = Date.now()) {
    const active = data.activeIncubation;
    if (!active || atTime < active.endsAt) return false;
    const result = active.plannedResult;
    const species = getSpecies(active.speciesId);
    if (!result || !species) {
        data.activeIncubation = null;
        return true;
    }
    const report = {
        id: active.id,
        assemblyId: active.assemblyId,
        speciesId: active.speciesId,
        speciesName: species.name,
        startedAt: active.startedAt,
        completedAt: new Date(active.endsAt).toISOString(),
        status: result.success ? "success" : "failed",
        success: result.success,
        successChance: result.successChance,
        mutationIndex: result.mutationIndex,
        averageDeviation: result.averageDeviation,
        factorAnalysis: Array.isArray(result.factorAnalysis) ? result.factorAnalysis : [],
        failureReasons: Array.isArray(result.failureReasons) ? result.failureReasons : [],
        suggestedActions: Array.isArray(result.suggestedActions) ? result.suggestedActions : [],
        roll: Number.isFinite(result.roll) ? result.roll : null,
        probabilityBreakdown: result.probabilityBreakdown && typeof result.probabilityBreakdown === "object" ? result.probabilityBreakdown : null,
        diagnosticConclusion: typeof result.diagnosticConclusion === "string" ? result.diagnosticConclusion : "Bu raporda ayrıntılı sonuç ayrıştırması bulunmuyor.",
        modelLimitations: Array.isArray(result.modelLimitations) ? result.modelLimitations : [],
        assessmentSnapshot: {
            quality: Number(active.assessment?.quality ?? 0),
            mismatchCount: Number.isFinite(active.assessment?.mismatchCount) ? active.assessment.mismatchCount : null,
            referenceLength: Number(active.assessment?.referenceLength ?? 0),
            referenceSource: String(active.assessment?.referenceSource || "Kaynak kaydı yok"),
            rnaMatches: Number(active.assessment?.rnaMatches ?? 0),
            rnaTotal: Number(active.assessment?.rnaTotal ?? 3),
            researchCoverage: Number(active.assessment?.researchCoverage ?? 0),
            researchDepth: Number(active.assessment?.researchDepth ?? 0),
            relativeCount: Number(active.assessment?.relativeCount ?? active.assessment?.researchDepth ?? 0),
            researchTotal: Number(active.assessment?.researchTotal ?? 0),
            gci: Number(active.assessment?.gci ?? species.gci ?? 0),
            mutationRisk: Number(active.assessment?.mutationRisk ?? 0),
            successChance: Number(active.assessment?.successChance ?? result.successChance ?? 0),
            assessmentScoreBreakdown: active.assessment?.assessmentScoreBreakdown && typeof active.assessment.assessmentScoreBreakdown === "object" ? active.assessment.assessmentScoreBreakdown : null
        },
        metrics: result.metrics,
        summary: result.summary,
        settings: active.settings,
        dnaSampleId: active.dnaSampleId
    };
    data.incubationHistory.unshift(report);
    data.incubationHistory = data.incubationHistory.slice(0, 100);
    data.completed_incubations += 1;
    if (result.success) {
        const organism = {
            id: engine.makeId("PN-ORG"),
            reportId: report.id,
            speciesId: species.id,
            speciesName: species.name,
            scientificName: species.scientificName,
            createdAt: report.completedAt,
            metrics: result.metrics,
            mutationIndex: result.mutationIndex,
            variation: {
                sizePercent: Math.round((result.metrics.sizeM / species.baseStats.sizeM - 1) * 100),
                mobility: result.metrics.mobility,
                stability: result.metrics.stability
            }
        };
        data.createdOrganisms.unshift(organism);
        data.createdOrganisms = data.createdOrganisms.slice(0, 100);
        data.completed_syntheses += 1;
        data.lab_level = Math.min(99, 1 + Math.floor(data.completed_syntheses / 2));
        data.unlocked_genomes = [...new Set([...data.unlocked_genomes, species.id])];
        addLog(data, "synthesis", `${species.name} simülasyonu başarılı`, `Gelişim simülasyonu tamamlandı. Varyasyon indeksi ${result.mutationIndex}.`, organism.id);
    } else {
        const leadReason = report.failureReasons[0]?.title || "Olasılıksal model sonucu";
        addLog(data, "incubation", `${species.name} gelişim döngüsü tamamlanamadı`, `${leadReason}. Başarı eşiği ${result.successChance}%. Ayrıntılı nedenler final raporunda saklandı.`, report.id);
    }
    const dna = data.dnaSamples.find((sample) => sample.id === active.dnaSampleId);
    if (dna) dna.status = result.success ? "organism-created" : "incubation-failed";
    const assembly = data.genomeAssemblies.find((item) => item.id === active.assemblyId);
    if (assembly) assembly.status = result.success ? "complete" : "ready-for-incubation";
    data.activeIncubation = null;
    return true;
}

function getFreshPlayerData() {
    const data = rawReadPlayerData();
    if (closeIncubation(data)) writePlayerData(data);
    return data;
}

function spend(data, amount) {
    if (!Number.isSafeInteger(amount) || amount < 0) return false;
    if (data.budget < amount) return false;
    data.budget -= amount;
    return true;
}

function sanitizeFieldSurvey(missionId, input) {
    const steps = ["strata", "surface", "preservation"];
    const allowedMarkers = {
        strata: ["strata-a", "strata-b"],
        surface: ["surface-a", "surface-b", "surface-c"],
        preservation: ["preservation-a", "preservation-b", "preservation-c"]
    };
    const requiredMarkers = { strata: 2, surface: 3, preservation: 3 };
    if (!input || typeof input !== "object" || input.siteId !== missionId) return null;
    const rawExcavation = input.excavation;
    if (!rawExcavation || typeof rawExcavation !== "object") return null;
    const excavation = {
        clearedTiles: Number(rawExcavation.clearedTiles),
        exposedFragments: Number(rawExcavation.exposedFragments),
        strokesUsed: Number(rawExcavation.strokesUsed),
        movesRemaining: Number(rawExcavation.movesRemaining),
        damageIndex: Number(rawExcavation.damageIndex),
        toolsUsed: {
            brush: Number(rawExcavation.toolsUsed?.brush),
            trowel: Number(rawExcavation.toolsUsed?.trowel),
            pick: Number(rawExcavation.toolsUsed?.pick)
        },
        sectorsVisited: Array.isArray(rawExcavation.sectorsVisited) ? [...new Set(rawExcavation.sectorsVisited.filter((cell) => Number.isInteger(cell) && cell >= 0 && cell < 24))] : []
    };
    const toolStrokeTotal = excavation.toolsUsed.brush + excavation.toolsUsed.trowel + excavation.toolsUsed.pick;
    if (!Number.isInteger(excavation.clearedTiles) || excavation.clearedTiles < 10 || excavation.clearedTiles > 60) return null;
    if (!Number.isInteger(excavation.exposedFragments) || excavation.exposedFragments < 6 || excavation.exposedFragments > 20) return null;
    if (!Number.isInteger(excavation.strokesUsed) || excavation.strokesUsed < 1 || excavation.strokesUsed > 40) return null;
    const validMoveBudget = excavation.movesRemaining === 40 - excavation.strokesUsed || (excavation.strokesUsed <= 30 && excavation.movesRemaining === 30 - excavation.strokesUsed) || (excavation.strokesUsed <= 20 && excavation.movesRemaining === 20 - excavation.strokesUsed);
    if (!Number.isInteger(excavation.movesRemaining) || !validMoveBudget) return null;
    if (!Number.isFinite(excavation.damageIndex) || excavation.damageIndex < 0 || excavation.damageIndex > 100) return null;
    if (![excavation.toolsUsed.brush, excavation.toolsUsed.trowel, excavation.toolsUsed.pick].every((value) => Number.isInteger(value) && value >= 0 && value <= 40) || toolStrokeTotal !== excavation.strokesUsed) return null;
    if (excavation.sectorsVisited.length < 8) return null;
    const completedSteps = Array.isArray(input.completedSteps) ? [...new Set(input.completedSteps.filter((step) => steps.includes(step)))] : [];
    if (completedSteps.length !== steps.length) return null;
    const observations = {};
    const coverage = {};
    const discoveries = {};
    for (const step of steps) {
        const note = input.observations?.[step];
        if (typeof note !== "string" || note.trim().length < 8) return null;
        observations[step] = note.replace(/[<>]/g, "").trim().slice(0, 700);
        const cells = Array.isArray(input.coverage?.[step]) ? input.coverage[step].filter((cell) => Number.isInteger(cell) && cell >= 0 && cell < 24) : [];
        coverage[step] = [...new Set(cells)].slice(0, 24);
        if (coverage[step].length < 8) return null;
        const rawDiscoveries = Array.isArray(input.discoveries?.[step]) ? input.discoveries[step] : [];
        discoveries[step] = [...new Set(rawDiscoveries.filter((id) => allowedMarkers[step].includes(id)))];
        if (discoveries[step].length < requiredMarkers[step]) return null;
    }
    if (excavation.sectorsVisited.length !== coverage.surface.length || !excavation.sectorsVisited.every((cell) => coverage.surface.includes(cell))) return null;
    const preservation = engine.evaluatePreservationProtocol(input.preservationAnswers, input.preservationOrder);
    if (!preservation.complete) return null;
    return {
        siteId: missionId,
        startedAt: typeof input.startedAt === "string" ? input.startedAt.slice(0, 40) : null,
        completedAt: new Date().toISOString(),
        scanMode: "manual-scan-and-excavation",
        completedSteps: steps,
        observations,
        coverage,
        discoveries,
        preservationAnswers: preservation.answers,
        preservationOrder: preservation.order,
        excavation,
        coverageCounts: Object.fromEntries(steps.map((step) => [step, coverage[step].length])),
        discoveryCounts: Object.fromEntries(steps.map((step) => [step, discoveries[step].length]))
    };
}

function makeSpecimen(data, mission, targetSpeciesId, random = Math.random) {
    const quality = engine.randomInt(54, 91, random);
    const specimen = {
        id: engine.makeId("PN-SMP", Date.now(), random),
        fieldCode: `FIELD-${String(data.expeditionHistory.length + 1).padStart(3, "0")}`,
        expeditionId: mission.id,
        siteName: mission.name,
        region: mission.region,
        substrate: mission.substrate,
        collectedAt: new Date().toISOString(),
        condition: quality >= 78 ? "İyi korunmuş" : quality >= 64 ? "Kısmi korunma" : "Yoğun ayrışma",
        quality,
        scanStatus: "unscanned",
        speciesName: null,
        speciesId: null,
        targetSpeciesId,
        scanConfidence: null,
        dnaStatus: "not-extracted",
        dnaSampleId: null,
        notes: mission.fieldNote
    };
    data.specimens.unshift(specimen);
    data.specimens = data.specimens.slice(0, 300);
    data.inventory.fossil_fragments += 1;
    return specimen;
}

function getPublicCatalog() {
    return getCatalog().map((species) => {
        const { referenceSequence, rnaProfile, incubationProfile, scanClues, folderName, gallery, ...publicSpecies } = species;
        const relativeImages = (gallery || []).map((filename) => `assets/creatures/${folderName}/${filename}`);
        return { ...publicSpecies, folderName, image: species.image || "portrait.png", gallery: relativeImages };
    });
}

const expeditionSites = {
    holocene_archive: {
        id: "holocene_archive", name: "Şar Murun Paleojen Yatakları", region: "İç Moğolistan · Çin",
        eraGroup: "cenozoic", substrate: "Eosen yaşlı akarsu ve taşkın ovası tortulları", cost: 115000,
        durationLabel: "8–11 dakika saha süresi", risk: "Orta", pool: ["juxia"],
        fieldNote: "Erken tektoynaklı memelilerin kafatası, diş ve uzuv kalıntıları araştırılır."
    },
    eurasian_steppe: {
        id: "eurasian_steppe", name: "Avrasya Soğuk Step Kuşağı", region: "Avrasya · Doğu Avrupa–Orta Asya",
        eraGroup: "cenozoic", substrate: "Rüzgâr kökenli lös, eski otlak ve akarsu çökelleri", cost: 125000,
        durationLabel: "9–12 dakika saha süresi", risk: "Orta", pool: ["megaloceros", "woolly-mammoth", "woolly-rhino", "elasmotherium"],
        fieldNote: "Geç Pleistosen soğuk-step ekosistemiyle ilişkilendirilen büyük otçul kalıntıları ve diş örnekleri araştırılır."
    },
    south_america: {
        id: "south_america", name: "Patagonya Paleojen Yatakları", region: "Güney Amerika · Patagonya, Arjantin",
        eraGroup: "cenozoic", substrate: "Oligosen–Miyosen karasal kumtaşı ve taşkın ovası tortulları", cost: 165000,
        durationLabel: "11–15 dakika saha süresi", risk: "Orta", pool: ["peltephilus"],
        fieldNote: "Zırhlı xenarthran Peltephilus ferox ile ilişkilendirilen osteoderm, kafatası ve çene kalıntıları araştırılır."
    },
    north_america: {
        id: "north_america", name: "Rancho La Brea Fosil Alanı", region: "Kuzey Amerika · Los Angeles, Kaliforniya",
        eraGroup: "cenozoic", substrate: "Doğal asfalt birikintileri ve ince taneli tortullar", cost: 185000,
        durationLabel: "12–16 dakika saha süresi", risk: "Orta-yüksek", pool: ["smilodon", "panthera-atrox"],
        fieldNote: "Son Buzul Çağı Kuzey Amerika büyük memelilerinin asfalt yataklarında korunan fosil kayıtları incelenir."
    },
    siberian_permafrost: {
        id: "siberian_permafrost", name: "Kuzeydoğu Sibirya Permafrostu", region: "Asya · Yakutistan / Kolyma çevresi",
        eraGroup: "cenozoic", substrate: "Donmuş zemin, lös ve organikçe zengin soğuk-step tortulu", cost: 225000,
        durationLabel: "15–19 dakika saha süresi", risk: "Yüksek", pool: ["woolly-mammoth", "woolly-rhino"],
        fieldNote: "Geç Pleistosen mamut stepinin büyük otçulları ve donmuş kalıntıların korunma koşulları araştırılır."
    },
    mesozoic_formation: {
        id: "mesozoic_formation", name: "Dinosaur Provincial Park", region: "Kuzey Amerika · Alberta, Kanada",
        eraGroup: "mesozoic", substrate: "Geç Kretase kıyı ovası kumtaşı ve çamurtaşı", cost: 320000,
        durationLabel: "İleri sefer · 16–20 dakika", risk: "Çok yüksek", pool: ["pachyrhinosaurus", "pachyrhinosaurus-lakustai"],
        fieldNote: "Alberta Geç Kretase'sinin ceratopsid fosilleri ve kıyı ovası katmanları araştırılır."
    },
    kulinda_jurassic: {
        id: "kulinda_jurassic", name: "Kulinda Orta Jura Yatakları", region: "Asya · Transbaykalya, Rusya",
        eraGroup: "mesozoic", substrate: "Volkanoklastik kumtaşı, tüfit ve ince taneli gölsel tortul", cost: 285000,
        durationLabel: "Arşivlenmiş saha · aktif hedef yok", risk: "Arşiv", pool: [], locked: true,
        fieldNote: "Bu saha, Kulindadromeus kaydının aktif PaleoPedia kataloğundan çıkarılması nedeniyle arşivlenmiştir; mevcut seferlerde tür hedefi sunulmaz."
    },
    tiaojishan_formation: {
        id: "tiaojishan_formation", name: "Tiaojishan Formasyonu", region: "Asya · Liaoning–Hebei, Çin",
        eraGroup: "mesozoic", substrate: "Volkanik kül, gölsel çamurtaşı ve ince şeyl katmanları", cost: 300000,
        durationLabel: "İleri sefer · 15–19 dakika", risk: "Yüksek", pool: ["yi-qi"],
        fieldNote: "Orta–Geç Jura Yanliao biyotasına ait fosil kayıtları araştırılır."
    },
    kem_kem_group: {
        id: "kem_kem_group", name: "Kem Kem Grubu", region: "Afrika · Doğu Fas / Sahra kenarı",
        eraGroup: "mesozoic", substrate: "Cenomanien yaşlı deltaik kumtaşı ve çakıllı tortullar", cost: 340000,
        durationLabel: "İleri sefer · 17–21 dakika", risk: "Çok yüksek", pool: ["carcharodontosaurus"],
        fieldNote: "Cenomanien yaşlı deltaik fosil topluluğunda büyük theropodlar ve sucul omurgalılar belgelenmiştir."
    },
    lourinha_formation: {
        id: "lourinha_formation", name: "Lourinhã Formasyonu", region: "Avrupa · Batı Portekiz",
        eraGroup: "mesozoic", substrate: "Geç Jura kıyı ovası, akarsu ve taşkın çökelleri", cost: 305000,
        durationLabel: "İleri sefer · 15–19 dakika", risk: "Yüksek", pool: ["allosaurus-europaeus"],
        fieldNote: "Portekiz Geç Jura'sında Allosaurus europaeus ile ilişkilendirilen theropod fosilleri araştırılır."
    },
    morrison_formation: {
        id: "morrison_formation", name: "Morrison Formasyonu", region: "Kuzey Amerika · Utah, ABD",
        eraGroup: "mesozoic", substrate: "Geç Jura alüvyal çamurtaşı, kumtaşı ve taşkın ovası tortulları", cost: 315000,
        durationLabel: "İleri sefer · 16–20 dakika", risk: "Yüksek", pool: ["camarasaurus-lentus"],
        fieldNote: "Morrison Formasyonu'nun sauropod kemikleri, dişleri ve stratigrafik bağlamı incelenir."
    },
    jiufotang_formation: {
        id: "jiufotang_formation", name: "Jiufotang Formasyonu", region: "Asya · Liaoning, Çin",
        eraGroup: "mesozoic", substrate: "Erken Kretase gölsel şeyl ve volkanoklastik tortullar", cost: 325000,
        durationLabel: "İleri sefer · 16–20 dakika", risk: "Çok yüksek", pool: ["microraptor"],
        fieldNote: "Jehol biyotasının tüylü dinozorları ve ince taneli gölsel yatakları araştırılır."
    },
    wapiti_formation: {
        id: "wapiti_formation", name: "Wapiti Formasyonu", region: "Kuzey Amerika · Alberta, Kanada",
        eraGroup: "mesozoic", substrate: "Geç Kretase nehir ve taşkın ovası kumtaşı-çamurtaşı", cost: 330000,
        durationLabel: "İleri sefer · 17–21 dakika", risk: "Çok yüksek", pool: ["pachyrhinosaurus-lakustai"],
        fieldNote: "Pachyrhinosaurus lakustai örnekleri ve Wapiti stratigrafisi arasındaki bağlam incelenir."
    },
    fruitland_formation: {
        id: "fruitland_formation", name: "Fruitland Formasyonu", region: "Kuzey Amerika · New Mexico, ABD",
        eraGroup: "mesozoic", substrate: "Kampaniyen kıyı ovası çamurtaşı, kumtaşı ve kömürlü katmanlar", cost: 335000,
        durationLabel: "İleri sefer · 17–21 dakika", risk: "Çok yüksek", pool: ["parasaurolophus-cyrtocristatus"],
        fieldNote: "Parasaurolophus cyrtocristatus için fosil buluntu bağlamı ve hadrosaurid materyali araştırılır."
    },
    trossingen_formation: {
        id: "trossingen_formation", name: "Trossingen Formasyonu", region: "Avrupa · Baden-Württemberg, Almanya",
        eraGroup: "mesozoic", substrate: "Geç Triyas kırmızı çamurtaşı ve akarsu tortulları", cost: 290000,
        durationLabel: "İleri sefer · 14–18 dakika", risk: "Yüksek", pool: ["plateosaurus-gracilis"],
        fieldNote: "Plateosaurus materyaliyle ilişkilendirilen Geç Triyas karasal çökelleri araştırılır."
    },
    bahariya_formation: {
        id: "bahariya_formation", name: "Bahariya Formasyonu", region: "Afrika · Batı Çölü, Mısır",
        eraGroup: "mesozoic", substrate: "Senomaniyen deltaik kumtaşı, çamurtaşı ve kıyı tortulları", cost: 360000,
        durationLabel: "İleri sefer · 18–22 dakika", risk: "Çok yüksek", pool: ["spinosaurus-aegyptiacus"],
        fieldNote: "Spinosaurus aegyptiacus ile ilişkilendirilen Bahariya fosil topluluğunun stratigrafik bağlamı incelenir."
    },
    yuliangze_formation: {
        id: "yuliangze_formation", name: "Yuliangze Formasyonu", region: "Asya · Heilongjiang, Kuzeydoğu Çin",
        eraGroup: "mesozoic", substrate: "Geç Maastrihtiyen akarsu ve taşkın ovası çökelleri", cost: 345000,
        durationLabel: "İleri sefer · 17–21 dakika", risk: "Çok yüksek", pool: ["charonosaurus-jiayinensis"],
        fieldNote: "Charonosaurus jiayinensis'in tip bölgesiyle ilişkilendirilen hadrosaurid fosil kayıtları araştırılır."
    },
    prince_creek_formation: {
        id: "prince_creek_formation", name: "Prince Creek Formasyonu", region: "Kuzey Amerika · Alaska, ABD",
        eraGroup: "mesozoic", substrate: "Geç Kretase Arktik taşkın ovası çamurtaşı ve kumtaşı", cost: 355000,
        durationLabel: "İleri sefer · 18–22 dakika", risk: "Çok yüksek", pool: ["ugrunaaluk-kuukpikensis"],
        fieldNote: "Ugrunaaluk kaydı taksonomik açıdan tartışmalıdır; örnekler bu belirsizlik notuyla incelenir."
    },
    djadochta_formation: {
        id: "djadochta_formation", name: "Djadochta Formasyonu", region: "Asya · Gobi Çölü, Moğolistan",
        eraGroup: "mesozoic", substrate: "Kampaniyen yaşlı kumul, paleotoprak ve arid akarsu çökelleri", cost: 335000,
        durationLabel: "İleri sefer · 17–21 dakika", risk: "Çok yüksek", pool: ["velociraptor-mongoliensis"],
        fieldNote: "Velociraptor mongoliensis'in Gobi fosil yatakları, ayak pençeleri ve kafatası materyali araştırılır."
    },
    bugti_hills: {
        id: "bugti_hills", name: "Bugti Tepeleri", region: "Asya · Belucistan, Pakistan",
        eraGroup: "cenozoic", substrate: "Geç Oligosen karasal kumtaşı ve çamurtaşı", cost: 265000,
        durationLabel: "14–18 dakika saha süresi", risk: "Yüksek", pool: ["paraceratherium"],
        fieldNote: "Paraceratherium bugtiense'nin tip bölgesiyle ilişkili büyük rhinocerotoid fosilleri araştırılır."
    },
    linxia_basin: {
        id: "linxia_basin", name: "Linxia Havzası", region: "Asya · Gansu, Çin",
        eraGroup: "cenozoic", substrate: "Geç Miyosen karasal kırıntılı tortullar", cost: 245000,
        durationLabel: "13–17 dakika saha süresi", risk: "Yüksek", pool: ["sinotherium"],
        fieldNote: "Sinotherium lagrelii ile ilişkilendirilen Geç Miyosen gergedan fosilleri ve havza stratigrafisi incelenir."
    },
    european_cave_archive: {
        id: "european_cave_archive", name: "Avrupa Karst Mağaraları", region: "Avrupa · Orta ve Doğu Avrupa",
        eraGroup: "cenozoic", substrate: "Geç Pleistosen mağara breşi, kil ve karbonat çökelimi", cost: 235000,
        durationLabel: "12–16 dakika saha süresi", risk: "Orta-yüksek", pool: ["ursus-spelaeus"],
        fieldNote: "Mağara ayısı kalıntıları; diş, kafatası, izotop ve mağara stratigrafisi bağlamında araştırılır."
    }
};

function registerHandlers() {
    ipcMain.handle("creatures:get-all", () => getPublicCatalog());
    ipcMain.handle("audio:get-library", () => buildAudioLibrary());
    ipcMain.handle("player:get-data", () => publicPlayerData(getFreshPlayerData()));

    ipcMain.handle("player:reset-data", () => {
        const fresh = createDefaultPlayerData();
        writePlayerData(fresh);
        return { success: true, playerData: publicPlayerData(fresh), message: "Temiz araştırma kaydı oluşturuldu." };
    });

    ipcMain.handle("expedition:get-sites", () => {
        const data = getFreshPlayerData();
        return Object.values(expeditionSites).map(({ pool, ...site }) => ({ ...site, speciesIds: [...pool], locked: Boolean(site.locked) }));
    });

    ipcMain.handle("profile:choose-image", async () => {
        try {
            const selection = await dialog.showOpenDialog({
                title: "Araştırmacı profil fotoğrafı seç",
                properties: ["openFile"],
                filters: [{ name: "Profil görseli", extensions: ["png", "jpg", "jpeg", "webp"] }]
            });
            if (selection.canceled || !selection.filePaths?.[0]) return { success: false, cancelled: true };
            const source = selection.filePaths[0];
            const stat = fs.statSync(source);
            if (!stat.isFile() || stat.size <= 0 || stat.size > 10 * 1024 * 1024) return { success: false, message: "Görsel 10 MB sınırını aşmamalı." };
            const image = nativeImage.createFromPath(source);
            if (image.isEmpty()) return { success: false, message: "Seçilen dosya okunabilir bir görsel değil." };
            const ext = path.extname(source).toLowerCase();
            if (![".png", ".jpg", ".jpeg", ".webp"].includes(ext)) return { success: false, message: "PNG, JPG veya WebP görseli seç." };
            const folder = path.join(app.getPath("userData"), "profile-images");
            fs.mkdirSync(folder, { recursive: true });
            const name = `profile-${Date.now()}-${process.pid}${ext}`;
            const destination = path.join(folder, name);
            fs.copyFileSync(source, destination);
            return { success: true, imagePath: `profile-images/${name}`, imageUrl: pathToFileURL(destination).href };
        } catch {
            return { success: false, message: "Profil görseli seçilemedi veya kopyalanamadı." };
        }
    });

    ipcMain.handle("species:add-source", (_event, speciesId, source = {}) => {
        const data = getFreshPlayerData();
        const species = getCatalog().find((item) => item.id === speciesId);
        if (!species) return { success: false, playerData: publicPlayerData(data), message: "Tür dosyası bulunamadı." };
        const title = typeof source.title === "string" ? source.title.trim().slice(0, 120) : "";
        const field = typeof source.field === "string" ? source.field.trim().slice(0, 80) : "";
        const value = typeof source.value === "string" ? source.value.trim().slice(0, 800) : "";
        const author = typeof source.author === "string" ? source.author.trim().slice(0, 120) : "";
        const url = typeof source.url === "string" ? source.url.trim().slice(0, 400) : "";
        const publicationDate = typeof source.publicationDate === "string" ? source.publicationDate.trim().slice(0, 40) : "";
        const kind = source.kind === "hypothesis" ? "hypothesis" : "source";
        const notes = typeof source.notes === "string" ? source.notes.trim().slice(0, 800) : "";
        if (title.length < 2 || field.length < 2 || value.length < 1) return { success: false, playerData: publicPlayerData(data), message: "Kayıt adı, veri alanı ve veri değeri zorunlu." };
        if (url && !/^(https:\/\/|doi:)/i.test(url)) return { success: false, playerData: publicPlayerData(data), message: "Kaynak bağlantısı HTTPS adresi veya DOI olmalı." };
        const entry = { id: `PN-SRC-${Date.now().toString(36).toUpperCase()}`, title, field, value, author, url, publicationDate, kind, notes, createdAt: new Date().toISOString() };
        data.speciesSources[speciesId] ||= [];
        data.speciesSources[speciesId].unshift(entry);
        data.speciesSources[speciesId] = data.speciesSources[speciesId].slice(0, 50);
        writeProjectLibrary(data);
        addLog(data, "source", `${species.name}: veri kaydı eklendi`, `${field}: ${value.slice(0, 180)} · ${kind === "hypothesis" ? "Araştırmacı hipotezi" : "Manuel kaynak/veri kaydı"}`, entry.id);
        writePlayerData(data);
        return { success: true, playerData: publicPlayerData(data), source: entry, message: "Veri ve kaynak kaydı eklendi." };
    });

    ipcMain.handle("species:set-cover-image", (_event, speciesId, imagePath) => {
        const data = getFreshPlayerData();
        const species = getCatalog().find((item) => item.id === speciesId);
        if (!species || typeof imagePath !== "string") return { success: false, playerData: publicPlayerData(data), message: "Tür görseli seçilemedi." };
        const allowed = (species.gallery || []).map((filename) => `assets/creatures/${species.folderName}/${filename}`);
        if (!allowed.includes(imagePath)) return { success: false, playerData: publicPlayerData(data), message: "Bu görsel türün arşiv klasöründe bulunmuyor." };
        data.speciesCoverImages[speciesId] = imagePath;
        writeProjectLibrary(data);
        writePlayerData(data);
        return { success: true, playerData: publicPlayerData(data), message: "Tür kapak görseli güncellendi." };
    });

    ipcMain.handle("player:update-profile", (_event, profile = {}) => {
        const data = getFreshPlayerData();
        const name = typeof profile.name === "string" ? profile.name.trim().replace(/\s+/g, " ") : "";
        const role = typeof profile.role === "string" ? profile.role.trim().replace(/\s+/g, " ") : "";
        const institute = typeof profile.institute === "string" ? profile.institute.trim().replace(/\s+/g, " ") : "";
        const avatar = ["cyan", "orange", "violet", "mint"].includes(profile.avatar) ? profile.avatar : (data.profileAvatar || "cyan");
        if (name.length < 2 || name.length > 48) return { success: false, playerData: publicPlayerData(data), message: "Ad 2–48 karakter arasında olmalı." };
        if (role.length < 2 || role.length > 64) return { success: false, playerData: publicPlayerData(data), message: "Görev unvanı 2–64 karakter arasında olmalı." };
        if (institute.length < 2 || institute.length > 80) return { success: false, playerData: publicPlayerData(data), message: "Kurum adı 2–80 karakter arasında olmalı." };
        data.director_id = name;
        data.profileRole = role;
        data.profileInstitute = institute;
        data.profileAvatar = avatar;
        if (profile.clearImage === true) data.profileImage = null;
        else if (typeof profile.imagePath === "string" && /^profile-images\/profile-[A-Za-z0-9_-]+\.(png|jpe?g|webp)$/i.test(profile.imagePath)) {
            const imagePath = path.join(app.getPath("userData"), profile.imagePath);
            if (fs.existsSync(imagePath) && fs.statSync(imagePath).isFile()) data.profileImage = profile.imagePath;
        }
        writeIdentityPreferences(data);
        addLog(data, "profile", "Araştırmacı profili güncellendi", `${name} · ${role} · ${institute} · avatar ${avatar}`);
        writePlayerData(data);
        return { success: true, playerData: publicPlayerData(data), message: "Araştırmacı profili kaydedildi." };
    });

    ipcMain.handle("field:save-observation", (_event, payload = {}) => {
        const data = getFreshPlayerData();
        const missionId = typeof payload.siteId === "string" ? payload.siteId : "";
        const mission = expeditionSites[missionId];
        const stepId = ["strata", "surface", "preservation"].includes(payload.stepId) ? payload.stepId : "";
        const labels = { strata: "Jeolojik katman gözlemi", surface: "Fosil kazısı gözlemi", preservation: "Numune koruma protokolü" };
        const requirements = { strata: 2, surface: 3, preservation: 3 };
        const coverageCount = safeInteger(payload.coverageCount, -1, 0, 24);
        const discoveries = Array.isArray(payload.discoveries) ? [...new Set(payload.discoveries.filter((value) => typeof value === "string"))] : [];
        const finding = typeof payload.finding === "string" ? payload.finding.replace(/[<>]/g, "").trim().slice(0, 900) : "";
        const sessionKey = typeof payload.sessionKey === "string" ? payload.sessionKey.replace(/[^A-Za-z0-9:_-]/g, "").slice(0, 110) : "";
        if (!mission || !stepId || finding.length < 12 || !sessionKey || coverageCount < 8) return { success: false, playerData: publicPlayerData(data), message: stepId === "surface" ? "Gözlem doğrulanamadı. En az sekiz kazı sektörü ve geçerli bir kayıt gerekli." : "Gözlem doğrulanamadı. En az sekiz alan hücresi ve geçerli bir kayıt gerekli." };
        if (discoveries.length < requirements[stepId]) return { success: false, playerData: publicPlayerData(data), message: "Gözlem kaydedilmedi. Önce bu aşamanın tüm zorunlu bulgularını tamamla." };
        if (stepId === "surface") {
            const excavation = payload.excavation && typeof payload.excavation === "object" ? payload.excavation : {};
            if (safeInteger(excavation.clearedTiles, 0, 0, 60) < 10 || safeInteger(excavation.exposedFragments, 0, 0, 60) < 6 || safeInteger(excavation.sectorsVisited, 0, 0, 24) < 8 || safeInteger(excavation.strokesUsed, -1, 0, 40) < 1) return { success: false, playerData: publicPlayerData(data), message: "Kazı kaydı eksik. En az 10 temiz kare ve 6 kemik parçası gerekli." };
        }
        if (stepId === "preservation") {
            const preservation = engine.evaluatePreservationProtocol(payload.preservationAnswers, payload.preservationOrder);
            if (!preservation.complete || discoveries.length !== 3 || !["preservation-a", "preservation-b", "preservation-c"].every((id) => discoveries.includes(id))) return { success: false, playerData: publicPlayerData(data), message: "Koruma protokolü doğrulanamadı. Üç kanıt kararı ve işlem sırası sunucu tarafında yeniden kontrol edildi." };
        }
        const observationKey = `${sessionKey}:${stepId}`;
        if (data.fieldObservationKeys.includes(observationKey)) return { success: true, alreadySaved: true, playerData: publicPlayerData(data), message: "Bu aşama zaten kaydedilmiş." };
        addLog(data, "field", `${mission.name}: ${labels[stepId]}`, finding, observationKey);
        data.fieldObservationKeys.push(observationKey);
        data.fieldObservationKeys = data.fieldObservationKeys.slice(-300);
        writePlayerData(data);
        return { success: true, playerData: publicPlayerData(data), message: "Gözlem yerel araştırma günlüğüne kaydedildi." };
    });

    ipcMain.handle("expedition:run", (_event, missionId, surveyInput = null) => {
        const mission = expeditionSites[missionId];
        if (!mission) return { success: false, message: "Bilinmeyen saha seçimi." };
        const data = getFreshPlayerData();
        const fieldSurvey = sanitizeFieldSurvey(missionId, surveyInput);
        const fieldEvents = resolveFieldEvents(surveyInput?.fieldEvents, () => engine.randomInt(0, 9999) / 10000);
        if (!fieldEvents.ok) return { success: false, playerData: publicPlayerData(data), message: "Saha olayı kayıtları geçersiz; seferi yeniden başlat." };
        if (!fieldSurvey) return { success: false, playerData: publicPlayerData(data), message: "Numune toplamak için üç manuel saha taramasını da tamamla; her aşamada en az 8 farklı hücre taranmalı." };
        const pool = mission.pool.filter((speciesId) => {
            const species = getSpecies(speciesId);
            return species && speciesUnlocked(data, species);
        });
        if (!pool.length) return { success: false, playerData: publicPlayerData(data), message: "Bu saha için erişilebilir hedef tür yok." };
        if (!spend(data, mission.cost + fieldEvents.extraCost)) return { success: false, playerData: publicPlayerData(data), message: fieldEvents.extraCost ? `Bu sefer ve saha masrafları için $${(mission.cost + fieldEvents.extraCost).toLocaleString("tr-TR")} gerekli.` : "Bu sefer için yeterli bütçe yok." };
        let targetId = pool[engine.randomInt(0, pool.length - 1)];
        if (data.completed_expeditions === 0 && missionId === "holocene_archive") targetId = "juxia";
        const specimen = makeSpecimen(data, mission, targetId);
        if (fieldSurvey.excavation) {
            const damagePenalty = Math.min(26, Math.round(fieldSurvey.excavation.damageIndex * 0.22));
            specimen.quality = Math.max(35, specimen.quality - damagePenalty);
            specimen.condition = specimen.quality >= 78 ? "İyi korunmuş" : specimen.quality >= 64 ? "Kısmi korunma" : "Yoğun ayrışma";
            specimen.notes = `${specimen.notes} Elle kazı hasar indeksi ${fieldSurvey.excavation.damageIndex}/100; kalite etkisi -${damagePenalty}.`;
        }
        if (fieldEvents.results.length) {
            specimen.quality = Math.max(35, Math.min(100, specimen.quality + fieldEvents.qualityDelta));
            specimen.condition = specimen.quality >= 78 ? "İyi korunmuş" : specimen.quality >= 64 ? "Kısmi korunma" : "Yoğun ayrışma";
            specimen.notes = `${specimen.notes} Saha kararları: ${fieldEvents.results.map((item) => `${item.eventTitle} → ${item.choiceLabel}`).join("; ")}. Toplam saha süresi ${fieldEvents.totalHours} saat; kalite etkisi ${fieldEvents.qualityDelta >= 0 ? "+" : ""}${fieldEvents.qualityDelta}.`;
        }
        const eventReport = { results: fieldEvents.results, totalHours: fieldEvents.totalHours, overtimePenalty: fieldEvents.overtimePenalty, qualityDelta: fieldEvents.qualityDelta, extraCost: fieldEvents.extraCost };
        specimen.fieldSurvey = fieldSurvey;
        data.completed_expeditions += 1;
        const expeditionRecord = {
            id: engine.makeId("EXP"),
            missionId,
            missionName: mission.name,
            completedAt: new Date().toISOString(),
            cost: mission.cost + fieldEvents.extraCost,
            fieldEvents: fieldEvents.results.map((item) => ({ slot: item.slot, eventId: item.eventId, choiceId: item.choiceId, quality: item.quality, hours: item.hours, cost: item.cost })),
            specimenId: specimen.id,
            surveyId: `SURVEY-${specimen.id}`,
            surveyCoverage: { ...fieldSurvey.coverageCounts },
            surveyDiscoveries: { ...fieldSurvey.discoveryCounts },
            result: "Üç manuel saha gözlemi, görev bulguları ve tarama kapsaması kaydedildi; numune türü tarama öncesi bilinmiyor."
        };
        data.expeditionHistory.unshift(expeditionRecord);
        data.expeditionHistory = data.expeditionHistory.slice(0, 300);
        addLog(data, "expedition", `${mission.name} tamamlandı`, `${specimen.fieldCode} numunesi arşive alındı. Saha gözlemleri: ${fieldSurvey.coverageCounts.strata}/24 katman, ${fieldSurvey.coverageCounts.surface}/24 yüzey sektörü, ${fieldSurvey.coverageCounts.preservation}/24 korunma sektörü. Elle kazı: ${fieldSurvey.excavation.exposedFragments} parça, ${fieldSurvey.excavation.clearedTiles} temizlenen kare, hasar ${fieldSurvey.excavation.damageIndex}/100. Tür kimliği bilinmiyor.`, specimen.id);
        writePlayerData(data);
        return { success: true, fieldEvents: eventReport, playerData: publicPlayerData(data), specimen: publicPlayerData({ ...createDefaultPlayerData(), specimens: [specimen] }).specimens[0], message: `${specimen.fieldCode} numunesi toplandı. Tür kimliği henüz belirlenmedi.` };
    });

    ipcMain.handle("molecular:run-analysis", (_event, specimenId) => {
        const data = getFreshPlayerData();
        const specimen = data.specimens.find((item) => item.id === specimenId);
        if (!specimen) return { success: false, playerData: publicPlayerData(data), message: "Numune arşivde bulunamadı." };
        const previous = data.molecularReports.find((item) => item.specimenId === specimen.id);
        if (previous) return { success: true, alreadyAnalyzed: true, report: previous, playerData: publicPlayerData(data), message: "Bu numunenin moleküler ön taraması zaten arşivde." };
        const cost = 12500;
        if (!spend(data, cost)) return { success: false, playerData: publicPlayerData(data), message: "Moleküler ön tarama için bütçe yetersiz." };
        const assessment = engine.assessSpecimenMolecularScreen(specimen);
        const report = {
            id: engine.makeId("MOL"),
            specimenId: specimen.id,
            specimenCode: specimen.fieldCode || "PN-SMP",
            speciesId: specimen.speciesId || null,
            speciesName: specimen.speciesName || "Henüz tanımlanmamış numune",
            cost,
            assessedAt: new Date().toISOString(),
            ...assessment
        };
        data.molecularReports.unshift(report);
        data.molecularReports = data.molecularReports.slice(0, 300);
        addLog(data, "molecular-screen", `${report.specimenCode} moleküler ön taraması tamamlandı`, `${report.speciesName}: bütünlük ${report.integrityScore}/100, parçalanma indeksi ${report.fragmentationIndex}/100, model risk sinyali ${report.contaminationRisk}. Bu sonuçlar eğitim simülasyonudur.`, report.id);
        writePlayerData(data);
        return { success: true, report, playerData: publicPlayerData(data), message: "Moleküler ön tarama simülasyonu raporu arşivlendi." };
    });

    ipcMain.handle("specimen:scan", (_event, specimenId) => {
        const data = getFreshPlayerData();
        const specimen = data.specimens.find((item) => item.id === specimenId);
        if (!specimen) return { success: false, playerData: publicPlayerData(data), message: "Numune arşivde bulunamadı." };
        if (specimen.scanStatus === "identified") return { success: false, playerData: publicPlayerData(data), message: "Bu numune zaten taranıp tanımlanmış." };
        if (data.inventory.fossil_fragments < 1) return { success: false, playerData: publicPlayerData(data), message: "Taranabilir fosil materyali kalmadı." };
        const target = getSpecies(specimen.targetSpeciesId);
        if (!target || !speciesUnlocked(data, target)) return { success: false, playerData: publicPlayerData(data), message: "Numune sınıflandırması şu an kullanılamıyor." };
        const cost = 18000;
        if (!spend(data, cost)) return { success: false, playerData: publicPlayerData(data), message: "Tarama bütçesi yetersiz." };
        data.inventory.fossil_fragments = Math.max(0, data.inventory.fossil_fragments - 1);
        specimen.scanStatus = "identified";
        specimen.speciesId = target.id;
        specimen.speciesName = target.name;
        specimen.scanConfidence = engine.clamp(Math.round(56 + specimen.quality * 0.34 + engine.randomInt(-5, 5)), 60, 96);
        specimen.scannedAt = new Date().toISOString();
        specimen.scanFindings = target.scanClues;
        delete specimen.targetSpeciesId;
        addLog(data, "scan", `${target.name} olası eşleşme olarak tanımlandı`, `${specimen.fieldCode} için eşleşme güveni ${specimen.scanConfidence}%.`, specimen.id);
        writePlayerData(data);
        return { success: true, playerData: publicPlayerData(data), specimen, species: getPublicCatalog().find((item) => item.id === target.id), message: `Tarama tamamlandı. En güçlü eşleşme: ${target.name}. Güven: ${specimen.scanConfidence}%.` };
    });

    ipcMain.handle("research:study-relative", (_event, specimenId, relativeId, evidenceBundle = {}) => {
        const data = getFreshPlayerData();
        const specimen = data.specimens.find((item) => item.id === specimenId && item.scanStatus === "identified");
        if (!specimen) return { success: false, playerData: publicPlayerData(data), message: "Önce bir numuneyi tarayıp tanımlamalısın." };
        const species = getSpecies(specimen.speciesId);
        const relative = species?.relatives.find((item) => item.id === relativeId);
        if (!species || !relative) return { success: false, playerData: publicPlayerData(data), message: "Karşılaştırma kaydı bulunamadı." };
        const exists = data.researchedRelatives.some((item) => item.speciesId === species.id && item.relativeId === relative.id);
        if (exists) return { success: true, alreadyStudied: true, playerData: publicPlayerData(data), profile: data.comparativeProfiles[species.id] || { ...species.rnaProfile, incubationProfile: { ...species.incubationProfile } }, message: `${relative.name} karşılaştırması zaten arşivde.` };
        const evidenceKeys = ["anatomy", "ecology", "genome", "physiology", "uncertainty"];
        const bundleValid = evidenceKeys.every((key) => ["low", "medium", "high"].includes(evidenceBundle?.evidenceConfidence?.[key]) && typeof evidenceBundle?.evidenceNotes?.[key] === "string" && evidenceBundle.evidenceNotes[key].trim().length >= 12);
        if (!bundleValid) return { success: false, playerData: publicPlayerData(data), message: "Araştırmayı arşivlemeden önce beş kanıt başlığını ve güven düzeylerini kaydet." };
        if (!spend(data, relative.cost)) return { success: false, playerData: publicPlayerData(data), message: "Bu karşılaştırmalı analiz için yeterli bütçe yok." };
        const record = {
            id: engine.makeId("REF"),
            speciesId: species.id,
            speciesName: species.name,
            relativeId: relative.id,
            relativeName: relative.name,
            scientificName: relative.scientificName,
            relationship: relative.relationship,
            findings: relative.note,
            evidenceConfidence: Object.fromEntries(["anatomy", "ecology", "genome", "physiology", "uncertainty"].filter((key) => ["low", "medium", "high"].includes(evidenceBundle?.evidenceConfidence?.[key])).map((key) => [key, evidenceBundle.evidenceConfidence[key]])),
            evidenceNotes: Object.fromEntries(["anatomy", "ecology", "genome", "physiology", "uncertainty"].filter((key) => typeof evidenceBundle?.evidenceNotes?.[key] === "string").map((key) => [key, evidenceBundle.evidenceNotes[key].slice(0, 500)])),
            cost: relative.cost,
            completedAt: new Date().toISOString()
        };
        data.researchedRelatives.unshift(record);
        const profile = { ...species.rnaProfile, incubationProfile: { ...species.incubationProfile }, studiedAt: record.completedAt, confidence: "simülasyon referansı" };
        data.comparativeProfiles[species.id] = profile;
        addLog(data, "comparative", `${relative.name} karşılaştırması tamamlandı`, `${species.name} için sentetik karşılaştırma profili açıldı.`, record.id);
        writePlayerData(data);
        return { success: true, playerData: publicPlayerData(data), record, profile, message: `Karşılaştırmalı veri kaydedildi: ${relative.name}.` };
    });

    ipcMain.handle("reference:collect-sample", (_event, specimenId, relativeId, source = "field") => {
        const data = getFreshPlayerData();
        const specimen = data.specimens.find((item) => item.id === specimenId && item.scanStatus === "identified");
        if (!specimen) return { success: false, playerData: publicPlayerData(data), message: "Örnek toplamadan önce fosil numunesini tanımlamalısın." };
        const species = getSpecies(specimen.speciesId);
        const relative = species?.relatives.find((item) => item.id === relativeId);
        if (!species || !relative) return { success: false, playerData: publicPlayerData(data), message: "Bu fosil için referans adayı bulunamadı." };
        const researched = data.researchedRelatives.some((item) => item.speciesId === species.id && item.relativeId === relative.id);
        if (!researched) return { success: false, playerData: publicPlayerData(data), message: "Önce referansın kanıt dosyasını araştırıp arşivlemelisin." };
        const existing = data.referenceSamples.find((item) => item.speciesId === species.id && item.relativeId === relative.id);
        if (existing) return { success: true, sample: existing, playerData: publicPlayerData(data), message: `${relative.name} referans örneği zaten ZooPedia'da kayıtlı.` };
        const validSource = source === "biobank" ? "biobank" : "field";
        const record = {
            id: engine.makeId("PN-REF"),
            sampleCode: `REF-${String(data.referenceSamples.length + 1).padStart(3, "0")}`,
            specimenId: specimen.id,
            speciesId: species.id,
            speciesName: species.name,
            relativeId: relative.id,
            relativeName: relative.name,
            scientificName: relative.scientificName,
            source: validSource,
            quality: validSource === "biobank" ? 92 : 76,
            status: "catalogued",
            collectedAt: new Date().toISOString(),
            note: validSource === "biobank" ? "Biyobanka kayıtlı karşılaştırma örneği; kaynak kimliği korunmuştur." : "Saha istasyonunda kaydedilmiş karşılaştırma örneği; kalite ve kapsam sınırlıdır."
        };
        data.referenceSamples.unshift(record);
        data.referenceSamples = data.referenceSamples.slice(0, 300);
        addLog(data, "reference-sample", `${relative.name} referans örneği toplandı`, `${record.sampleCode} ${validSource === "biobank" ? "biyobankadan" : "sahadan"} kataloglandı; örnek kalitesi ${record.quality}/100.`, record.id);
        writePlayerData(data);
        return { success: true, sample: record, playerData: publicPlayerData(data), message: `${record.sampleCode} ${validSource === "biobank" ? "biyobankadan alındı" : "sahada toplandı"} ve ZooPedia dosyası açıldı.` };
    });

    ipcMain.handle("specimen:extract-dna", (_event, specimenId) => {
        const data = getFreshPlayerData();
        const specimen = data.specimens.find((item) => item.id === specimenId && item.scanStatus === "identified");
        if (!specimen) return { success: false, playerData: publicPlayerData(data), message: "DNA çıkarımı için tanımlanmış bir numune gerekli." };
        if (specimen.dnaSampleId) return { success: false, playerData: publicPlayerData(data), message: "Bu numuneden daha önce sentetik materyal kaydı oluşturulmuş." };
        const species = getSpecies(specimen.speciesId);
        if (!species) return { success: false, playerData: publicPlayerData(data), message: "Tür profili bulunamadı." };
        const researched = data.researchedRelatives.filter((item) => item.speciesId === species.id);
        if (!researched.length) return { success: false, playerData: publicPlayerData(data), message: "Önce günümüz akrabalarından en az birini araştırmalısın." };
        const referenceSample = data.referenceSamples.find((item) => item.speciesId === species.id);
        if (!referenceSample) return { success: false, playerData: publicPlayerData(data), message: "DNA aşaması kilitli: önce araştırılmış bir yaşayan referansın örneğini sahadan veya biyobankadan topla." };
        const cost = 32000;
        if (!spend(data, cost)) return { success: false, playerData: publicPlayerData(data), message: "Örnek işleme bütçesi yetersiz." };
        const quality = engine.clamp(specimen.quality + engine.randomInt(-9, 8), 38, 96);
        const observed = engine.createObservedSequence(species, quality);
        const sample = {
            id: engine.makeId("PN-DNA"),
            specimenId: specimen.id,
            specimenCode: specimen.fieldCode,
            speciesId: species.id,
            speciesName: species.name,
            scientificName: species.scientificName,
            referenceSequence: species.referenceSequence,
            originalSequence: observed,
            currentSequence: observed,
            quality,
            mismatchCount: engine.countBasePairMismatches(species.referenceSequence, observed),
            status: "raw",
            sequenceVerified: false,
            validationAttempts: 0,
            rnaSettings: { signalBalance: "", expression: "", stability: "" },
            createdAt: new Date().toISOString(),
            assemblyId: null
        };
        data.dnaSamples.unshift(sample);
        data.dnaSamples = data.dnaSamples.slice(0, 300);
        data.inventory.raw_dna += 1;
        specimen.dnaSampleId = sample.id;
        specimen.dnaStatus = "isolated";
        specimen.extractedAt = sample.createdAt;
        addLog(data, "dna", `${species.name} için sentetik DNA kaydı oluşturuldu`, `${sample.id} kalite puanı ${quality}. Dizi simülasyona özel sentetik veridir.`, sample.id);
        writePlayerData(data);
        return { success: true, playerData: publicPlayerData(data), sample, message: `Sentetik örnek oluşturuldu. Kalite puanı ${quality}. Dizi analizi için laboratuvara gönderildi.` };
    });

    ipcMain.handle("reference:open-image-credit", async (_event, url) => {
        try {
            const parsed = new URL(String(url || ""));
            if (parsed.protocol !== "https:" || parsed.hostname !== "commons.wikimedia.org" || !parsed.pathname.startsWith("/wiki/File:")) {
                return { success: false, message: "Desteklenmeyen görsel kaynak adresi." };
            }
            await shell.openExternal(parsed.href);
            return { success: true };
        } catch {
            return { success: false, message: "Görsel kaynak sayfası açılamadı." };
        }
    });

    ipcMain.handle("source:open-url", async (_event, url) => {
        try {
            const parsed = new URL(String(url || ""));
            if (parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password) return { success: false, message: "Yalnızca güvenli HTTPS kaynakları açılabilir." };
            await shell.openExternal(parsed.href);
            return { success: true };
        } catch {
            return { success: false, message: "Kaynak bağlantısı geçerli değil." };
        }
    });

    ipcMain.handle("reference:open-thylacine", async () => {
        await shell.openExternal("https://www.ncbi.nlm.nih.gov/nuccore/NC_011944.1?report=fasta");
        return { success: true };
    });

    ipcMain.handle("dna:import-reference", (_event, dnaSampleId, payload = {}) => {
        const data = getFreshPlayerData();
        const sample = data.dnaSamples.find((item) => item.id === dnaSampleId);
        if (!sample) return { success: false, playerData: publicPlayerData(data), message: "DNA kaydı bulunamadı." };
        if (sample.speciesId !== "thylacine") return { success: false, playerData: publicPlayerData(data), message: "Bu referans yalnızca Tazmanya kaplanı senaryosu için kullanılabilir." };
        if (sample.sequenceVerified || sample.assemblyId) return { success: false, playerData: publicPlayerData(data), message: "Doğrulanmış veya montajlanmış kayıt değiştirilemez." };
        const sourceSequence = typeof payload.sequence === "string" ? payload.sequence.toUpperCase() : "";
        const header = typeof payload.header === "string" ? payload.header.slice(0, 300) : "";
        const accession = typeof payload.accession === "string" ? payload.accession.slice(0, 50) : "";
        if (!/^[ACGT]+$/.test(sourceSequence) || sourceSequence.length < 120 || sourceSequence.length > 50000) {
            return { success: false, playerData: publicPlayerData(data), message: "Kaynak dizi 120–50.000 baz arasında ve yalnızca A/C/G/T harflerinden oluşmalı." };
        }
        if (!/NC_011944(?:\.1)?|FJ515780|FJ515781|THYLACINUS|THYLACINE/i.test(`${header} ${accession}`)) {
            return { success: false, playerData: publicPlayerData(data), message: "Bu kayıt bilinen Thylacine mitokondriyal referansıyla eşleşmiyor. NCBI NC_011944.1 FASTA kaydını indir." };
        }
        const fragment = sourceSequence.slice(0, 120);
        const observed = [...engine.complementSequence(fragment)];
        const mutationPositions = [7, 22, 38, 53, 79, 104];
        const substitutions = { A: "G", C: "T", G: "A", T: "C" };
        mutationPositions.forEach((index) => { observed[index] = substitutions[observed[index]]; });
        sample.referenceSequence = fragment;
        sample.currentSequence = observed.join("");
        sample.originalSequence = observed.join("");
        sample.mismatchCount = engine.countBasePairMismatches(fragment, sample.currentSequence);
        sample.sequenceVerified = false;
        sample.sequenceVerifiedAt = null;
        sample.status = "raw";
        sample.validationAttempts = 0;
        sample.rnaSettings = { signalBalance: "", expression: "", stability: "" };
        sample.referenceSourceAccession = accession || "NC_011944.1";
        sample.referenceSourceLabel = "NCBI Thylacinus cynocephalus mitokondriyal genom kaydı";
        sample.referenceGenomeLength = sourceSequence.length;
        sample.referenceFragmentStart = 1;
        sample.referenceFragmentEnd = fragment.length;
        sample.referenceIsPublished = true;
        sample.readIsSimulated = true;
        sample.readErrorPositions = mutationPositions.map((index) => index + 1);
        sample.referenceImportedAt = new Date().toISOString();
        addLog(data, "reference", "Yayımlanmış DNA referansı içe aktarıldı", `${sample.referenceSourceAccession} · ${sourceSequence.length} bp kaynak · 120 bp eğitim parçası · 6 simüle edilmiş okuma uyuşmazlığı.`, sample.id);
        writePlayerData(data);
        return { success: true, playerData: publicPlayerData(data), sample, message: "Yayımlanmış referansın 120 bazlık parçası yüklendi; örnek okuması için altı simüle edilmiş uyuşmazlık oluşturuldu." };
    });

    ipcMain.handle("dna:update-sequence", (_event, dnaSampleId, sequence) => {
        const data = getFreshPlayerData();
        const sample = data.dnaSamples.find((item) => item.id === dnaSampleId);
        if (!sample) return { success: false, playerData: publicPlayerData(data), message: "DNA kaydı bulunamadı." };
        if (sample.sequenceVerified || sample.assemblyId) return { success: false, playerData: publicPlayerData(data), message: "Doğrulanmış dizi salt okunur durumda." };
        if (typeof sequence !== "string" || sequence.length !== sample.referenceSequence.length || ![...sequence].every((base) => engine.DNA_BASES.includes(base))) {
            return { success: false, playerData: publicPlayerData(data), message: "Dizi uzunluğu veya nükleotit biçimi geçersiz." };
        }
        sample.currentSequence = sequence;
        sample.mismatchCount = engine.countBasePairMismatches(sample.referenceSequence, sequence);
        writePlayerData(data);
        return { success: true, playerData: publicPlayerData(data), mismatchCount: sample.mismatchCount };
    });

    ipcMain.handle("dna:update-rna-settings", (_event, dnaSampleId, settings) => {
        const data = getFreshPlayerData();
        const sample = data.dnaSamples.find((item) => item.id === dnaSampleId);
        if (!sample) return { success: false, playerData: publicPlayerData(data), message: "DNA kaydı bulunamadı." };
        if (!sample.sequenceVerified || sample.assemblyId) return { success: false, playerData: publicPlayerData(data), message: "RNA ayarları için doğrulanmış ve montajlanmamış bir dizi gerekli." };
        const allowed = ["low", "medium", "high", ""];
        if (!settings || typeof settings !== "object" || !engine.RNA_KEYS.every((key) => allowed.includes(settings[key]))) {
            return { success: false, playerData: publicPlayerData(data), message: "RNA simülasyon ayarları geçersiz." };
        }
        sample.rnaSettings = Object.fromEntries(engine.RNA_KEYS.map((key) => [key, settings[key]]));
        writePlayerData(data);
        return { success: true, playerData: publicPlayerData(data) };
    });

    ipcMain.handle("dna:validate-sequence", (_event, dnaSampleId) => {
        const data = getFreshPlayerData();
        const sample = data.dnaSamples.find((item) => item.id === dnaSampleId);
        if (!sample) return { success: false, playerData: publicPlayerData(data), message: "DNA kaydı bulunamadı." };
        if (sample.sequenceVerified || sample.assemblyId) return { success: true, alreadyVerified: true, playerData: publicPlayerData(data), mismatches: 0, message: "Bu DNA dizisi zaten doğrulanmış; kayıt değişmedi." };
        if (!data.researchedRelatives.some((item) => item.speciesId === sample.speciesId)) return { success: false, playerData: publicPlayerData(data), message: "Karşılaştırmalı biyoloji verisi bulunmadan dizi doğrulanamaz." };
        const mismatches = engine.countBasePairMismatches(sample.referenceSequence, sample.currentSequence);
        sample.validationAttempts += 1;
        sample.mismatchCount = mismatches;
        if (mismatches > 0) {
            writePlayerData(data);
            return { success: false, playerData: publicPlayerData(data), mismatches, message: `${mismatches} uyuşmazlık kaldı. İşaretli konumları karşılaştırma dizisine göre düzenle.` };
        }
        sample.sequenceVerified = true;
        sample.sequenceVerifiedAt = new Date().toISOString();
        sample.status = "sequence-verified";
        addLog(data, "sequence", `${sample.speciesName} sentetik dizisi doğrulandı`, `${sample.id} dizisinde uyuşmazlık kalmadı.`, sample.id);
        writePlayerData(data);
        return { success: true, playerData: publicPlayerData(data), mismatches: 0, message: "Dizi doğrulandı. Sonraki aşamada RNA uyum profili seçilebilir." };
    });

    ipcMain.handle("dna:assemble-genome", (_event, dnaSampleId, rnaSettings) => {
        const data = getFreshPlayerData();
        const sample = data.dnaSamples.find((item) => item.id === dnaSampleId);
        if (!sample) return { success: false, playerData: publicPlayerData(data), message: "DNA kaydı bulunamadı." };
        if (!sample.sequenceVerified || sample.mismatchCount !== 0) return { success: false, playerData: publicPlayerData(data), message: "Önce tüm dizi uyuşmazlıklarını giderip doğrula." };
        if (!data.researchedRelatives.some((item) => item.speciesId === sample.speciesId)) return { success: false, playerData: publicPlayerData(data), message: "Önce karşılaştırmalı biyoloji araştırması gerekli." };
        if (!engine.validRnaSettings(rnaSettings)) return { success: false, playerData: publicPlayerData(data), message: "Üç RNA simülasyon parametresini de seç." };
        if (sample.assemblyId) return { success: false, playerData: publicPlayerData(data), message: "Bu DNA kaydı için genom montajı zaten oluşturulmuş." };
        const species = getSpecies(sample.speciesId);
        if (!species || !speciesUnlocked(data, species)) return { success: false, playerData: publicPlayerData(data), message: "Bu türün araştırma modülü kilitli." };
        const relativeCount = data.researchedRelatives.filter((item) => item.speciesId === species.id).length;
        const rnaTargets = getRnaAssessmentTargets(species, data.comparativeProfiles?.[species.id], relativeCount);
        if (!engine.RNA_KEYS.every((key) => rnaSettings[key] === rnaTargets[key])) {
            return { success: false, playerData: publicPlayerData(data), message: "Montaj kilitli. RNA sinyal ayarlarının üçünü de araştırma hedefleriyle eşleştir." };
        }
        const assemblyCost = Math.round((950 + species.gci * 450) * 100);
        if (!spend(data, assemblyCost)) return { success: false, playerData: publicPlayerData(data), message: `Genom montajı için ${assemblyCost.toLocaleString("tr-TR")} USD gerekli.` };
        const assessment = engine.assessGenome(species, sample, relativeCount, rnaSettings, rnaTargets);
        const assembly = {
            id: engine.makeId("PN-GEN"),
            dnaSampleId: sample.id,
            specimenId: sample.specimenId,
            speciesId: species.id,
            speciesName: species.name,
            createdAt: new Date().toISOString(),
            rnaSettings: { ...rnaSettings },
            assessment,
            cost: assemblyCost,
            status: "ready-for-incubation"
        };
        sample.rnaSettings = { ...rnaSettings };
        sample.assemblyId = assembly.id;
        sample.status = "genome-assembled";
        data.genomeAssemblies.unshift(assembly);
        data.genomeAssemblies = data.genomeAssemblies.slice(0, 200);
        addLog(data, "genome", `${species.name} sanal genomu birleştirildi`, `GCI ${species.gci.toFixed(1)} · Tahmini başarı ${assessment.successChance}% · RNA eşleşmesi ${assessment.rnaMatches}/3.`, assembly.id);
        writePlayerData(data);
        return { success: true, playerData: publicPlayerData(data), assembly, message: `Sanal genom montajı tamamlandı. Tahmini simülasyon başarısı ${assessment.successChance}%.` };
    });

    ipcMain.handle("incubation:start", (_event, assemblyId, settings) => {
        const data = getFreshPlayerData();
        if (data.activeIncubation) return { success: false, playerData: publicPlayerData(data), message: "Bir biyoreaktör döngüsü zaten çalışıyor." };
        const assembly = data.genomeAssemblies.find((item) => item.id === assemblyId && item.status === "ready-for-incubation");
        if (!assembly) return { success: false, playerData: publicPlayerData(data), message: "Kuluçka için hazır bir genom kaydı bulunamadı." };
        const numericKeys = ["thermal", "nutrient", "pace"];
        if (!settings || !numericKeys.every((key) => Number.isFinite(settings[key]) && settings[key] >= 30 && settings[key] <= 100)) {
            return { success: false, playerData: publicPlayerData(data), message: "Biyoreaktör parametreleri geçersiz." };
        }
        const species = getSpecies(assembly.speciesId);
        if (!species) return { success: false, playerData: publicPlayerData(data), message: "Tür profili bulunamadı." };
        const baseCost = Math.round((600 + species.gci * 210) * 100);
        const scenarioCostExtra = settings.scenarioCost === undefined ? 0 : Math.round(Number(settings.scenarioCost));
        if (!Number.isFinite(scenarioCostExtra) || scenarioCostExtra < 0 || scenarioCostExtra > 25000) return { success: false, playerData: publicPlayerData(data), message: "Deney senaryosu maliyet değişkeni geçersiz." };
        const permittedTargetKeys = ["thermal", "nutrient", "pace"];
        let scenarioTargets = null;
        if (settings.scenarioTargets !== undefined) {
            if (!settings.scenarioTargets || typeof settings.scenarioTargets !== "object" || !permittedTargetKeys.every((key) => Number.isFinite(settings.scenarioTargets[key]) && settings.scenarioTargets[key] >= 30 && settings.scenarioTargets[key] <= 100)) {
                return { success: false, playerData: publicPlayerData(data), message: "Senaryo hedefleri eksik veya geçersiz." };
            }
            scenarioTargets = Object.fromEntries(permittedTargetKeys.map((key) => [key, Math.round(settings.scenarioTargets[key])]));
        }
        const expectedTargets = { ...(species.incubationProfile || {}), ...(scenarioTargets || {}) };
        const outsideBand = permittedTargetKeys.filter((key) => Math.abs(Math.round(settings[key]) - Number(expectedTargets[key] ?? 50)) > 8);
        if (outsideBand.length) return { success: false, playerData: publicPlayerData(data), message: "Gelişim simülasyonu kilitli. Isı, kaynak ve tempo ayarlarını hedef bantlarına getir." };
        const cost = baseCost + scenarioCostExtra;
        const dnaSample = data.dnaSamples.find((item) => item.id === assembly.dnaSampleId);
        if (!dnaSample) return { success: false, playerData: publicPlayerData(data), message: "Montajın kaynak DNA kaydı bulunamadı." };
        if (!spend(data, cost)) return { success: false, playerData: publicPlayerData(data), message: `Kuluçka için bütçe yetersiz. Gereken miktar: ${cost}.` };
        const durationMs = Math.round(INCUBATION_BASE_MS + species.gci * INCUBATION_GCI_MS);
        const startedAt = Date.now();
        const result = engine.calculateIncubationOutcome(species, assembly.assessment, settings, undefined, scenarioTargets);
        const active = {
            id: engine.makeId("PN-INC", startedAt),
            assemblyId: assembly.id,
            dnaSampleId: dnaSample.id,
            speciesId: species.id,
            speciesName: species.name,
            startedAt,
            endsAt: startedAt + durationMs,
            durationMs,
            settings: { thermal: Math.round(settings.thermal), nutrient: Math.round(settings.nutrient), pace: Math.round(settings.pace) },
            scenarioTargets,
            assessment: assembly.assessment,
            plannedResult: result,
            cost
        };
        data.activeIncubation = active;
        assembly.status = "incubating";
        dnaSample.status = "incubating";
        addLog(data, "incubation", `${species.name} biyoreaktör döngüsü başladı`, `Kurgusal gelişim simülasyonu başlatıldı. Maliyet ${cost}.`, active.id);
        writePlayerData(data);
        return { success: true, playerData: publicPlayerData(data), activeIncubation: publicPlayerData({ ...createDefaultPlayerData(), activeIncubation: active }).activeIncubation, message: `${species.name} için sanal gelişim döngüsü başlatıldı.` };
    });

    ipcMain.handle("incubation:complete", () => {
        const data = rawReadPlayerData();
        const active = data.activeIncubation;
        if (!active) {
            const latest = data.incubationHistory[0];
            return { success: false, completed: Boolean(latest), report: latest || null, playerData: publicPlayerData(data), message: latest ? "Son kuluçka raporu açıldı." : "Aktif kuluçka bulunmuyor." };
        }
        if (Date.now() < active.endsAt) {
            return { success: false, pending: true, remainingMs: active.endsAt - Date.now(), playerData: publicPlayerData(data), message: "Kuluçka döngüsü devam ediyor." };
        }
        closeIncubation(data);
        writePlayerData(data);
        return { success: true, completed: true, report: data.incubationHistory[0] || null, playerData: publicPlayerData(data), message: data.incubationHistory[0]?.summary || "Kuluçka tamamlandı." };
    });

    ipcMain.handle("minigame:complete", (_event, gameId, score) => {
        const game = typeof gameId === "string" && Object.hasOwn(MINIGAMES, gameId) ? MINIGAMES[gameId] : null;
        if (!game) return { success: false, message: "Bilinmeyen etkinlik." };
        if (!Number.isFinite(score)) return { success: false, message: "Geçersiz etkinlik skoru." };
        const points = Math.round(Math.min(100, Math.max(0, score)));
        const data = getFreshPlayerData();
        const entry = data.minigames[gameId] || { plays: 0, best: 0, totalEarned: 0, recent: [] };
        const now = Date.now();
        const last = entry.recent[entry.recent.length - 1] || 0;
        if (now - last < MINIGAME_COOLDOWN_MS) return { success: false, playerData: publicPlayerData(data), message: "Çok hızlı tekrar ettin; birkaç saniye bekle." };
        const multiplier = minigameMultiplier(entry, now);
        const reward = points >= 40 ? Math.round(game.maxReward * (points / 100) * multiplier / 1000) * 1000 : 0;
        entry.plays += 1;
        entry.best = Math.max(entry.best, points);
        entry.totalEarned += reward;
        entry.recent = [...entry.recent.filter((time) => now - time < MINIGAME_WINDOW_MS), now].slice(-20);
        data.minigames[gameId] = entry;
        data.budget = Math.min(100000000, data.budget + reward);
        addLog(data, "minigame", `${game.name} tamamlandı`, `Skor ${points}/100 · ödül $${reward.toLocaleString("tr-TR")}.`);
        writePlayerData(data);
        return { success: true, points, reward, multiplier, playerData: publicPlayerData(data), message: reward > 0 ? `${game.name}: ${points}/100 puan. $${reward.toLocaleString("tr-TR")} bütçe katkısı sağladın.` : `${game.name}: ${points}/100 puan. Bütçe katkısı için en az 40 puan gerekir.` };
    });

    ipcMain.handle("research:spend-budget", (_event, amount, purpose = "Araştırma") => {
        if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 5000000) return { success: false, message: "Geçersiz bütçe işlemi." };
        const data = getFreshPlayerData();
        if (!spend(data, amount)) return { success: false, playerData: publicPlayerData(data), message: "Yetersiz bütçe." };
        addLog(data, "budget", `${purpose} harcaması`, `$${amount.toLocaleString("tr-TR")} USD kullanıldı.`);
        writePlayerData(data);
        return { success: true, playerData: publicPlayerData(data), message: `$${amount.toLocaleString("tr-TR")} USD harcandı.` };
    });
}

function createWindow() {
    const window = new BrowserWindow({
        width: 1440,
        height: 880,
        minWidth: 980,
        minHeight: 640,
        backgroundColor: "#090d12",
        autoHideMenuBar: true,
        show: false,
        webPreferences: {
            preload: path.join(__dirname, "preload.js"),
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true
        }
    });
    window.loadFile(path.join(__dirname, "index.html"));
    window.once("ready-to-show", () => window.show());
    window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    window.webContents.on("will-navigate", (event, url) => {
        if (!url.startsWith("file://")) event.preventDefault();
    });
}

registerHandlers();

app.whenReady().then(() => {
    // This project is configured as a fresh research session on every app launch.
    // Progress remains saved within the current session, but a later launch starts clean.
    writePlayerData(createDefaultPlayerData());
    createWindow();
    app.on("activate", () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
});
