"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("paleoNexus", {
    getAudioLibrary: () => ipcRenderer.invoke("audio:get-library"),
    getAllCreatures: () => ipcRenderer.invoke("creatures:get-all"),
    getPlayerData: () => ipcRenderer.invoke("player:get-data"),
    resetPlayerData: () => ipcRenderer.invoke("player:reset-data"),
    updateProfile: (profile) => ipcRenderer.invoke("player:update-profile", profile),
    chooseProfileImage: () => ipcRenderer.invoke("profile:choose-image"),
    addSpeciesSource: (speciesId, source) => ipcRenderer.invoke("species:add-source", speciesId, source),
    setSpeciesCoverImage: (speciesId, imagePath) => ipcRenderer.invoke("species:set-cover-image", speciesId, imagePath),
    getExpeditionSites: () => ipcRenderer.invoke("expedition:get-sites"),
    saveFieldObservation: (payload) => ipcRenderer.invoke("field:save-observation", payload),
    runExpedition: (missionId, survey) => ipcRenderer.invoke("expedition:run", missionId, survey),
    scanSpecimen: (specimenId) => ipcRenderer.invoke("specimen:scan", specimenId),
    runMolecularAnalysis: (specimenId) => ipcRenderer.invoke("molecular:run-analysis", specimenId),
    studyRelative: (specimenId, relativeId, evidenceBundle) => ipcRenderer.invoke("research:study-relative", specimenId, relativeId, evidenceBundle),
    collectReferenceSample: (specimenId, relativeId, source) => ipcRenderer.invoke("reference:collect-sample", specimenId, relativeId, source),
    extractDna: (specimenId) => ipcRenderer.invoke("specimen:extract-dna", specimenId),
    updateSequence: (dnaSampleId, sequence) => ipcRenderer.invoke("dna:update-sequence", dnaSampleId, sequence),
    importDnaReference: (dnaSampleId, payload) => ipcRenderer.invoke("dna:import-reference", dnaSampleId, payload),
    openThylacineSource: () => ipcRenderer.invoke("reference:open-thylacine"),
    openImageCredit: (url) => ipcRenderer.invoke("reference:open-image-credit", url),
    openSourceUrl: (url) => ipcRenderer.invoke("source:open-url", url),
    updateRnaSettings: (dnaSampleId, settings) => ipcRenderer.invoke("dna:update-rna-settings", dnaSampleId, settings),
    validateSequence: (dnaSampleId) => ipcRenderer.invoke("dna:validate-sequence", dnaSampleId),
    assembleGenome: (dnaSampleId, rnaSettings) => ipcRenderer.invoke("dna:assemble-genome", dnaSampleId, rnaSettings),
    startIncubation: (assemblyId, settings) => ipcRenderer.invoke("incubation:start", assemblyId, settings),
    completeIncubation: () => ipcRenderer.invoke("incubation:complete"),
    completeMinigame: (gameId, score) => ipcRenderer.invoke("minigame:complete", gameId, score),
    spendBudget: (amount, purpose) => ipcRenderer.invoke("research:spend-budget", amount, purpose)
});
