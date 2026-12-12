"use strict";

(function attachIncubationReference(root) {
    const PARAMETER_KEYS = Object.freeze(["thermal", "nutrient", "pace"]);

    function hasNumericValue(value) {
        return value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));
    }

    function resolveIncubationReference(species, researchedCount = 0, storedProfile = {}) {
        const relatives = Array.isArray(species?.relatives) ? species.relatives : [];
        const totalReferences = relatives.length;
        const configuredTarget = Number(species?.referenceTargetCount);
        const defaultTarget = Number.isFinite(configuredTarget) && configuredTarget > 0
            ? Math.floor(configuredTarget)
            : Math.min(2, totalReferences);
        const requiredResearchCount = totalReferences > 0
            ? Math.min(totalReferences, Math.max(1, defaultTarget))
            : 0;
        const completedResearchCount = Math.max(0, Math.floor(Number(researchedCount) || 0));
        const researchComplete = requiredResearchCount > 0 && completedResearchCount >= requiredResearchCount;
        const storedIncubation = storedProfile?.incubationProfile && typeof storedProfile.incubationProfile === "object"
            ? storedProfile.incubationProfile
            : {};
        const speciesDefaults = species?.incubationProfile && typeof species.incubationProfile === "object"
            ? species.incubationProfile
            : {};
        const candidateValues = { ...speciesDefaults };
        for (const key of PARAMETER_KEYS) {
            if (hasNumericValue(storedIncubation[key])) candidateValues[key] = storedIncubation[key];
        }
        const known = Object.fromEntries(PARAMETER_KEYS.map((key) => [
            key,
            researchComplete && hasNumericValue(candidateValues[key])
        ]));
        const values = Object.fromEntries(PARAMETER_KEYS.map((key) => [
            key,
            hasNumericValue(candidateValues[key]) ? Number(candidateValues[key]) : 50
        ]));
        const unknownCount = PARAMETER_KEYS.filter((key) => !known[key]).length;

        return {
            totalReferences,
            researchedCount: completedResearchCount,
            requiredResearchCount,
            researchComplete,
            known,
            values,
            unknownCount,
            complete: researchComplete && unknownCount === 0
        };
    }

    const api = { PARAMETER_KEYS, resolveIncubationReference };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    root.PaleoNexusIncubationReference = api;
})(typeof window !== "undefined" ? window : globalThis);
