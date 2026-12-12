"use strict";

/*
 * Paleo Nexus laboratory UI.
 * All nucleotide strings and development outcomes are fictional game data,
 * not biological sequences or real de-extinction protocols.
 */
(() => {
    const BASES = ["A", "C", "G", "T"];
    const LAB_SCAN_COST = 250;
    const INCUBATION_COST = 900;

    const state = {
        creatures: [],
        playerData: null,
        activeExperiment: null,
        history: [],
        intervalId: null,
        interruptedNotice: ""
    };

    let root = null;

    function escapeHtml(value) {
        return String(value ?? "")
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;")
            .replaceAll("'", "&#039;");
    }

    function hashString(value) {
        let hash = 2166136261;
        for (const char of String(value)) {
            hash ^= char.charCodeAt(0);
            hash = Math.imul(hash, 16777619);
        }
        return hash >>> 0;
    }

    function seededSequence(seedValue, length = 18) {
        let seed = hashString(seedValue) || 1;
        let sequence = "";
        for (let i = 0; i < length; i += 1) {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            sequence += BASES[(seed >>> 16) % BASES.length];
        }
        return sequence;
    }

    function createExperiment(creature) {
        const seed = hashString(creature.id);
        const reference = seededSequence(`${creature.id}:reference`, 18).split("");
        const observed = reference.slice();
        const mutationCount = 3 + (seed % 3);
        const shuffledPositions = Array.from({ length: reference.length }, (_, index) => index);
        let cursor = seed || 1;
        // Deterministic Fisher–Yates shuffle. Avoids modulo cycles that can
        // otherwise keep a Set loop stuck on only one or two positions.
        for (let i = shuffledPositions.length - 1; i > 0; i -= 1) {
            cursor = (Math.imul(cursor, 1664525) + 1013904223) >>> 0;
            const j = cursor % (i + 1);
            [shuffledPositions[i], shuffledPositions[j]] = [shuffledPositions[j], shuffledPositions[i]];
        }
        const positions = shuffledPositions.slice(0, mutationCount);

        for (const index of positions) {
            const alternatives = BASES.filter((base) => base !== reference[index]);
            observed[index] = alternatives[(seed + index) % alternatives.length];
        }

        return {
            id: `EXP-${Date.now().toString(36).toUpperCase()}`,
            speciesId: creature.id,
            speciesName: creature.name,
            scientificName: creature.scientificName || creature.name,
            folderName: creature.folderName,
            image: creature.image || "portrait.png",
            region: creature.region || "Belirtilmemiş",
            diet: creature.diet || "Belirtilmemiş",
            referenceSequence: reference.join(""),
            observedSequence: observed.join(""),
            sampleQuality: 48 + (seed % 41),
            status: "scanned",
            scannedAt: new Date().toISOString(),
            settings: { stability: 72, resources: 68, compatibility: 70 },
            incubationProgress: 0,
            outcome: null
        };
    }

    function countMismatches(experiment) {
        if (!experiment) return 0;
        let mismatches = 0;
        const length = Math.min(experiment.referenceSequence.length, experiment.observedSequence.length);
        for (let i = 0; i < length; i += 1) {
            if (experiment.referenceSequence[i] !== experiment.observedSequence[i]) mismatches += 1;
        }
        return mismatches + Math.abs(experiment.referenceSequence.length - experiment.observedSequence.length);
    }

    function calculateChance(experiment = state.activeExperiment) {
        if (!experiment) return 0;
        const settings = experiment.settings || { stability: 70, resources: 70, compatibility: 70 };
        const averageSetting = (settings.stability + settings.resources + settings.compatibility) / 3;
        const alignmentBonus = countMismatches(experiment) === 0 ? 12 : 0;
        const chance = 8 + experiment.sampleQuality * 0.24 + averageSetting * 0.48 + alignmentBonus;
        return Math.max(5, Math.min(95, Math.round(chance)));
    }

    function buildInterface() {
        root.innerHTML = `
            <div class="section-header lab-page-header">
                <div>
                    <span class="section-label">GENESIS LAB · ARAŞTIRMA MODÜLÜ</span>
                    <h1>Genetik Laboratuvarı</h1>
                    <p class="section-subtitle">Numune analizi, sanal dizilim düzeltme ve gelişim simülasyonu.</p>
                </div>
                <div class="lab-version-tag"><span class="status-dot"></span> ÇEVRİMDIŞI SİMÜLASYON</div>
            </div>

            <div class="lab-science-notice" role="note">
                <strong>Simülasyon notu</strong>
                <span>Gösterilen diziler, skorlar ve gelişim sonuçları kurgu amaçlı üretilmiştir; gerçek DNA verisi veya uygulanabilir bir biyolojik protokol değildir.</span>
            </div>

            <div class="lab-layout">
                <section class="lab-card lab-sample-card">
                    <div class="lab-card-heading">
                        <span class="lab-step">01</span>
                        <div><span class="lab-overline">NUMUNE ARŞİVİ</span><h2>Tür ve Numune Seçimi</h2></div>
                    </div>
                    <label class="lab-field-label" for="lab-species-select">Araştırılacak tür</label>
                    <select id="lab-species-select" class="lab-select">
                        <option value="">Katalogdan tür seç...</option>
                    </select>
                    <div id="lab-species-preview" class="lab-species-preview">
                        <div class="lab-preview-placeholder">DNA</div>
                        <div><strong>Numune seçilmedi</strong><span>Bir tür seçerek deney kaydını hazırla.</span></div>
                    </div>
                    <div class="lab-cost-row"><span>Tarama maliyeti</span><strong>$${LAB_SCAN_COST} + 1 fosil parçası</strong></div>
                    <button class="lab-button primary" id="lab-scan-button" type="button">Numuneyi Tara</button>
                    <p class="lab-feedback" id="lab-feedback" aria-live="polite"></p>
                </section>

                <section class="lab-card lab-sequence-card">
                    <div class="lab-card-heading">
                        <span class="lab-step">02</span>
                        <div><span class="lab-overline">DİZİ ANALİZİ</span><h2>Manuel Nükleotit İncelemesi</h2></div>
                    </div>
                    <div id="lab-sequence-content" class="lab-empty-state">
                        <div class="lab-empty-icon">A·T·C·G</div>
                        <strong>Analiz için numune bekleniyor</strong>
                        <span>Tarama başlatıldığında referans ve örnek dizileri karşılaştırılabilir.</span>
                    </div>
                </section>

                <section class="lab-card lab-incubation-card">
                    <div class="lab-card-heading">
                        <span class="lab-step">03</span>
                        <div><span class="lab-overline">GELİŞİM SİMÜLASYONU</span><h2>Kuluçka ve Sonuç</h2></div>
                    </div>
                    <div id="lab-incubation-content" class="lab-empty-state compact">
                        <div class="lab-empty-icon">◌</div>
                        <strong>Gelişim aşaması kilitli</strong>
                        <span>Önce sanal dizi uyuşmazlıklarını gider ve analizi doğrula.</span>
                    </div>
                </section>

                <section class="lab-card lab-history-card">
                    <div class="lab-card-heading">
                        <span class="lab-step muted">LOG</span>
                        <div><span class="lab-overline">ARAŞTIRMA KAYITLARI</span><h2>Deney Geçmişi</h2></div>
                    </div>
                    <div id="lab-history-content" class="lab-history-list"></div>
                </section>
            </div>
        `;

        populateSpeciesSelect();
        root.querySelector("#lab-species-select").addEventListener("change", renderSpeciesPreview);
        root.querySelector("#lab-scan-button").addEventListener("click", startScan);
        root.querySelector("#lab-sequence-content").addEventListener("change", onBaseChange);
        root.querySelector("#lab-sequence-content").addEventListener("click", onSequenceClick);
        root.querySelector("#lab-incubation-content").addEventListener("input", onSettingInput);
    }

    function populateSpeciesSelect() {
        const select = root.querySelector("#lab-species-select");
        const activeId = state.activeExperiment?.speciesId || "";
        select.innerHTML = `<option value="">Katalogdan tür seç...</option>` + state.creatures.map((creature) =>
            `<option value="${escapeHtml(creature.id)}" ${creature.id === activeId ? "selected" : ""}>${escapeHtml(creature.name)} — ${escapeHtml(creature.scientificName || "")}</option>`
        ).join("");
        renderSpeciesPreview();
    }

    function getSelectedCreature() {
        const select = root.querySelector("#lab-species-select");
        return state.creatures.find((creature) => creature.id === select.value) || null;
    }

    function renderSpeciesPreview() {
        const creature = getSelectedCreature();
        const preview = root.querySelector("#lab-species-preview");
        const scanButton = root.querySelector("#lab-scan-button");
        if (!creature) {
            preview.innerHTML = `<div class="lab-preview-placeholder">DNA</div><div><strong>Numune seçilmedi</strong><span>Bir tür seçerek deney kaydını hazırla.</span></div>`;
        } else {
            preview.innerHTML = `
                <img src="assets/creatures/${escapeHtml(creature.folderName)}/${escapeHtml(creature.image || "portrait.png")}" alt="${escapeHtml(creature.name)}" onerror="this.style.display='none'">
                <div><strong>${escapeHtml(creature.name)}</strong><span>${escapeHtml(creature.scientificName || "")}</span><small>${escapeHtml(creature.region || "Bölge belirtilmemiş")} · ${escapeHtml(creature.diet || "Beslenme belirtilmemiş")}</small></div>
            `;
        }
        const activeBlocksNewScan = state.activeExperiment && !["success", "failed"].includes(state.activeExperiment.status);
        scanButton.disabled = !creature || activeBlocksNewScan;
        const speciesSelect = root.querySelector("#lab-species-select");
        speciesSelect.disabled = Boolean(activeBlocksNewScan);
    }

    async function startScan() {
        const creature = getSelectedCreature();
        const feedback = root.querySelector("#lab-feedback");
        if (!creature) {
            feedback.textContent = "Önce katalogdan bir tür seç.";
            feedback.className = "lab-feedback error";
            return;
        }
        if (!window.paleoNexus?.beginLabScan) {
            feedback.textContent = "Laboratuvar bağlantısı kullanılamıyor.";
            feedback.className = "lab-feedback error";
            return;
        }

        const button = root.querySelector("#lab-scan-button");
        button.disabled = true;
        button.textContent = "Numune hazırlanıyor...";
        try {
            const result = await window.paleoNexus.beginLabScan(creature.id);
            button.textContent = "Numuneyi Tara";
            if (result?.playerData) {
                state.playerData = result.playerData;
                window.dispatchEvent(new CustomEvent("paleo:playerdata-updated", { detail: result.playerData }));
            }
            if (!result?.success) {
                feedback.textContent = result?.message || "Tarama başlatılamadı.";
                feedback.className = "lab-feedback error";
                renderSpeciesPreview();
                return;
            }

            state.activeExperiment = createExperiment(creature);
            state.interruptedNotice = "";
            feedback.textContent = `${creature.name} için sanal numune oluşturuldu. Şimdi işaretli uyuşmazlıkları düzelt.`;
            feedback.className = "lab-feedback success";
            await saveState();
            renderAll();
        } catch (error) {
            console.error("Numune taraması başarısız:", error);
            feedback.textContent = "Tarama sırasında beklenmeyen bir hata oluştu.";
            feedback.className = "lab-feedback error";
            renderSpeciesPreview();
        }
    }

    function renderSequence() {
        const container = root.querySelector("#lab-sequence-content");
        const experiment = state.activeExperiment;
        if (!experiment) {
            container.className = "lab-empty-state";
            container.innerHTML = `<div class="lab-empty-icon">A·T·C·G</div><strong>Analiz için numune bekleniyor</strong><span>Tarama başlatıldığında referans ve örnek dizileri karşılaştırılabilir.</span>`;
            return;
        }

        const isEditable = experiment.status === "scanned";
        const mismatchCount = countMismatches(experiment);
        const bases = experiment.referenceSequence.split("").map((base, index) => {
            const observed = experiment.observedSequence[index];
            const match = base === observed;
            return `<div class="lab-base-column ${match ? "is-match" : "is-mismatch"}">
                <span class="lab-base-index">${index + 1}</span>
                <span class="lab-base reference">${base}</span>
                ${isEditable && !match ? `<select aria-label="${index + 1}. konumdaki sanal nükleotit" class="lab-base-select" data-base-index="${index}">${BASES.map((candidate) => `<option value="${candidate}" ${candidate === observed ? "selected" : ""}>${candidate}</option>`).join("")}</select>` : `<span class="lab-base observed">${observed}</span>`}
            </div>`;
        }).join("");

        container.className = "lab-sequence-content";
        container.innerHTML = `
            <div class="lab-sequence-summary">
                <div><span>HEDEF TÜR</span><strong>${escapeHtml(experiment.speciesName)}</strong></div>
                <div><span>ÖRNEK KALİTESİ</span><strong>${experiment.sampleQuality}%</strong></div>
                <div><span>UYUŞMAZLIK</span><strong class="${mismatchCount ? "text-warning" : "text-success"}">${mismatchCount} konum</strong></div>
            </div>
            <p class="lab-instruction">Üst satır referans dizisidir. Farklı renkle gösterilen alt satır konumlarındaki nükleotitleri açılır menüden değiştirerek eşleştir.</p>
            <div class="lab-sequence-legend"><span><i class="legend-reference"></i> Referans</span><span><i class="legend-match"></i> Eşleşme</span><span><i class="legend-mismatch"></i> Uyuşmazlık</span></div>
            <div class="lab-sequence-grid">${bases}</div>
            <div class="lab-sequence-footer">
                <span>${isEditable ? (mismatchCount ? `${mismatchCount} uyuşmazlık daha düzeltilmeli.` : "Diziler eşleşti. Analizi doğrulayabilirsin.") : (experiment.status === "verified" || experiment.status === "incubating" || experiment.status === "success" || experiment.status === "failed" ? "Dizi analizi doğrulandı." : "")}</span>
                ${isEditable ? `<button class="lab-button ${mismatchCount === 0 ? "primary" : "secondary"}" id="lab-verify-sequence" type="button" ${mismatchCount ? "disabled" : ""}>Diziyi Doğrula</button>` : `<span class="lab-verified-badge">${experiment.status === "success" ? "DENEY TAMAMLANDI" : experiment.status === "failed" ? "DENEY SONUÇLANDI" : "ANALİZ DOĞRULANDI"}</span>`}
            </div>
            <div class="lab-small-note">Ekrandaki diziler kısa, sentetik oyun dizileridir; herhangi bir fosilden elde edilmiş gerçek genomu temsil etmez.</div>
        `;

        const verifyButton = container.querySelector("#lab-verify-sequence");
        if (verifyButton) verifyButton.addEventListener("click", verifySequence);
    }

    function onBaseChange(event) {
        const select = event.target.closest("select[data-base-index]");
        if (!select || !state.activeExperiment || state.activeExperiment.status !== "scanned") return;
        const index = Number(select.dataset.baseIndex);
        if (!Number.isInteger(index) || index < 0 || index >= state.activeExperiment.observedSequence.length) return;
        const chars = state.activeExperiment.observedSequence.split("");
        chars[index] = select.value;
        state.activeExperiment.observedSequence = chars.join("");
        saveState();
        renderSequence();
        renderIncubation();
    }

    function onSequenceClick(event) {
        // Delegated for later sequence controls; reserved so the panel can grow
        // without registering handlers on every generated base tile.
        if (event.target.closest("[data-action='sequence-help']")) {
            const feedback = root.querySelector("#lab-feedback");
            feedback.textContent = "Açılır menüler yalnızca farklı görünen konumlarda etkinleştirilir.";
        }
    }

    async function verifySequence() {
        const experiment = state.activeExperiment;
        if (!experiment || experiment.status !== "scanned" || countMismatches(experiment) !== 0) return;
        experiment.status = "verified";
        experiment.verifiedAt = new Date().toISOString();
        const feedback = root.querySelector("#lab-feedback");
        feedback.textContent = "Sanal dizi doğrulandı. Kuluçka simülasyonunun parametrelerini ayarlayabilirsin.";
        feedback.className = "lab-feedback success";
        await saveState();
        renderAll();
    }

    function renderIncubation() {
        const container = root.querySelector("#lab-incubation-content");
        const experiment = state.activeExperiment;
        if (!experiment || !["verified", "incubating", "success", "failed"].includes(experiment.status)) {
            container.className = "lab-empty-state compact";
            container.innerHTML = `<div class="lab-empty-icon">◌</div><strong>Gelişim aşaması kilitli</strong><span>Önce sanal dizi uyuşmazlıklarını gider ve analizi doğrula.</span>`;
            return;
        }

        const settings = experiment.settings || { stability: 72, resources: 68, compatibility: 70 };
        const chance = calculateChance(experiment);
        if (experiment.status === "success" || experiment.status === "failed") {
            const success = experiment.status === "success";
            container.className = `lab-outcome ${success ? "success" : "failed"}`;
            container.innerHTML = `
                <div class="lab-outcome-mark">${success ? "✓" : "×"}</div>
                <span class="lab-overline">DENEY RAPORU · ${escapeHtml(experiment.id)}</span>
                <h3>${success ? "Simülasyon başarılı" : "Gelişim tamamlanamadı"}</h3>
                <p>${success ? `${escapeHtml(experiment.speciesName)} için varsayımsal gelişim senaryosu tamamlandı.` : "Seçilen sanal koşullar altında gelişim hedefe ulaşmadı. Parametreleri değiştirerek yeni bir deney başlatabilirsin."}</p>
                <div class="lab-outcome-stats"><div><span>Hesaplanan şans</span><strong>%${experiment.finalChance ?? chance}</strong></div><div><span>Dizi kalitesi</span><strong>%${experiment.sampleQuality}</strong></div><div><span>Sonuç</span><strong>${success ? "BAŞARILI" : "BAŞARISIZ"}</strong></div></div>
                <div class="lab-progress-track"><div class="lab-progress-fill" style="width:100%"></div></div>
                <button class="lab-button primary" id="lab-new-experiment" type="button">Yeni Deney Oluştur</button>
                <p class="lab-small-note">Bu sonuç yalnızca yazılımın kurgusal olasılık modelinden üretilmiştir; gerçek bir canlı oluşturulduğu anlamına gelmez.</p>
            `;
            const newButton = container.querySelector("#lab-new-experiment");
            newButton.addEventListener("click", startNewExperiment);
            return;
        }

        container.className = "lab-incubation-content";
        container.innerHTML = `
            <div class="lab-incubation-species"><img src="assets/creatures/${escapeHtml(experiment.folderName)}/${escapeHtml(experiment.image)}" alt="" onerror="this.style.display='none'"><div><strong>${escapeHtml(experiment.speciesName)}</strong><span>Simülasyon gelişim profili</span></div></div>
            ${renderSlider("stability", "Gelişim kararlılığı", settings.stability, "Çevresel koşulların simüle edilen tutarlılığı")}
            ${renderSlider("resources", "Kaynak dengesi", settings.resources, "Sanal enerji ve besin kaynağı yeterliliği")}
            ${renderSlider("compatibility", "Gelişim uyumluluğu", settings.compatibility, "Varsayımsal gelişim modelinin uyum puanı")}
            <div class="lab-chance-panel"><div><span>HESAPLANAN BAŞARI OLASILIĞI</span><strong id="lab-chance-value">%${chance}</strong></div><div class="lab-chance-track"><div id="lab-chance-fill" style="width:${chance}%"></div></div></div>
            <div class="lab-progress-track"><div id="lab-incubation-progress" class="lab-progress-fill" style="width:${experiment.incubationProgress || 0}%"></div></div>
            <div id="lab-incubation-status" class="lab-incubation-status">${experiment.status === "incubating" ? "Simülasyon devam ediyor..." : "Analiz doğrulandı. Gelişim simülasyonunu başlatabilirsin."}</div>
            <button class="lab-button primary" id="lab-start-incubation" type="button" ${experiment.status === "incubating" ? "disabled" : ""}>${experiment.status === "incubating" ? "Kuluçka sürüyor..." : `Kuluçka Simülasyonunu Başlat · $${INCUBATION_COST}`}</button>
            <p class="lab-small-note">Kaydırıcılar, oyuna ait soyut parametrelerdir; gerçek sıcaklık, kimyasal veya biyolojik talimatlar değildir.</p>
        `;
        const startButton = container.querySelector("#lab-start-incubation");
        if (startButton) startButton.addEventListener("click", startIncubation);
        if (experiment.status === "incubating") resumeProgressAnimation();
    }

    function renderSlider(key, label, value, hint) {
        return `<label class="lab-slider-row" for="lab-setting-${key}"><span class="lab-slider-heading"><strong>${label}</strong><b id="lab-setting-${key}-value">${value}</b></span><input id="lab-setting-${key}" type="range" min="0" max="100" value="${value}" data-setting="${key}"><small>${hint}</small></label>`;
    }

    function onSettingInput(event) {
        const input = event.target.closest("input[data-setting]");
        if (!input || !state.activeExperiment || state.activeExperiment.status !== "verified") return;
        const key = input.dataset.setting;
        if (!Object.hasOwn(state.activeExperiment.settings, key)) return;
        state.activeExperiment.settings[key] = Number(input.value);
        const valueLabel = root.querySelector(`#lab-setting-${key}-value`);
        if (valueLabel) valueLabel.textContent = input.value;
        const chance = calculateChance();
        const chanceValue = root.querySelector("#lab-chance-value");
        const chanceFill = root.querySelector("#lab-chance-fill");
        if (chanceValue) chanceValue.textContent = `%${chance}`;
        if (chanceFill) chanceFill.style.width = `${chance}%`;
        saveState();
    }

    async function startIncubation() {
        const experiment = state.activeExperiment;
        if (!experiment || experiment.status !== "verified") return;
        const button = root.querySelector("#lab-start-incubation");
        if (button) button.disabled = true;

        try {
            const spendResult = await window.paleoNexus.spendBudget(INCUBATION_COST);
            if (spendResult?.playerData) {
                state.playerData = spendResult.playerData;
                window.dispatchEvent(new CustomEvent("paleo:playerdata-updated", { detail: spendResult.playerData }));
            }
            if (!spendResult?.success) {
                const status = root.querySelector("#lab-incubation-status");
                if (status) status.textContent = spendResult?.message || "Bütçe işlemi başarısız.";
                if (button) button.disabled = false;
                return;
            }

            experiment.status = "incubating";
            experiment.incubationProgress = 0;
            experiment.finalChance = calculateChance(experiment);
            experiment.incubationStartedAt = new Date().toISOString();
            await saveState();
            renderIncubation();
            resumeProgressAnimation();
        } catch (error) {
            console.error("Kuluçka simülasyonu başlatılamadı:", error);
            const status = root.querySelector("#lab-incubation-status");
            if (status) status.textContent = "Kuluçka başlatılırken beklenmeyen bir hata oluştu.";
            if (button) button.disabled = false;
        }
    }

    function resumeProgressAnimation() {
        if (state.intervalId) clearInterval(state.intervalId);
        const experiment = state.activeExperiment;
        if (!experiment || experiment.status !== "incubating") return;
        const progressFill = root.querySelector("#lab-incubation-progress");
        const status = root.querySelector("#lab-incubation-status");
        const button = root.querySelector("#lab-start-incubation");
        if (button) button.disabled = true;
        if (status) status.textContent = "Gelişim aşamaları simüle ediliyor...";
        state.intervalId = setInterval(async () => {
            experiment.incubationProgress = Math.min(100, (experiment.incubationProgress || 0) + 4);
            if (progressFill) progressFill.style.width = `${experiment.incubationProgress}%`;
            if (experiment.incubationProgress >= 100) {
                clearInterval(state.intervalId);
                state.intervalId = null;
                experiment.status = Math.random() * 100 < experiment.finalChance ? "success" : "failed";
                experiment.completedAt = new Date().toISOString();
                experiment.outcome = experiment.status;
                state.history.unshift({
                    id: experiment.id,
                    speciesId: experiment.speciesId,
                    speciesName: experiment.speciesName,
                    status: experiment.status,
                    finalChance: experiment.finalChance,
                    sampleQuality: experiment.sampleQuality,
                    completedAt: experiment.completedAt
                });
                state.history = state.history.slice(0, 50);
                await saveState();
                renderAll();
            }
        }, 70);
    }

    async function startNewExperiment() {
        if (state.intervalId) {
            clearInterval(state.intervalId);
            state.intervalId = null;
        }
        state.activeExperiment = null;
        state.interruptedNotice = "Yeni deney hazır. Bir tür seçip yeni bir numune tarayabilirsin.";
        await saveState();
        renderAll();
        const feedback = root.querySelector("#lab-feedback");
        feedback.textContent = state.interruptedNotice;
        feedback.className = "lab-feedback";
    }

    function renderHistory() {
        const container = root.querySelector("#lab-history-content");
        if (!state.history.length) {
            container.innerHTML = `<div class="lab-history-empty">Henüz tamamlanmış deney yok.<span>Sonuç raporları burada birikir.</span></div>`;
            return;
        }
        container.innerHTML = state.history.map((item) => `
            <article class="lab-history-item">
                <span class="lab-history-status ${item.status === "success" ? "success" : "failed"}">${item.status === "success" ? "BAŞARILI" : "BAŞARISIZ"}</span>
                <div><strong>${escapeHtml(item.speciesName)}</strong><span>${escapeHtml(item.id)} · ${new Date(item.completedAt).toLocaleString("tr-TR")}</span></div>
                <b>%${Number(item.finalChance) || 0}</b>
            </article>
        `).join("");
    }

    function renderAll() {
        renderSpeciesPreview();
        renderSequence();
        renderIncubation();
        renderHistory();
        const feedback = root.querySelector("#lab-feedback");
        if (state.interruptedNotice && feedback && !feedback.textContent) feedback.textContent = state.interruptedNotice;
        const active = state.activeExperiment;
        const scanButton = root.querySelector("#lab-scan-button");
        scanButton.disabled = !getSelectedCreature() || Boolean(active && !["success", "failed"].includes(active.status));
        if (active && root.querySelector("#lab-species-select")) {
            root.querySelector("#lab-species-select").value = active.speciesId;
            root.querySelector("#lab-species-select").disabled = !["success", "failed"].includes(active.status);
        }
    }

    async function saveState() {
        if (!window.paleoNexus?.saveLaboratoryState) return;
        try {
            await window.paleoNexus.saveLaboratoryState({
                activeExperiment: state.activeExperiment,
                history: state.history
            });
        } catch (error) {
            console.error("Laboratuvar kaydedilemedi.", error);
        }
    }

    async function initialize(creatures = []) {
        root = document.querySelector("#tab-laboratory");
        if (!root) return;
        state.creatures = Array.isArray(creatures) ? creatures : [];

        try {
            const persisted = await window.paleoNexus?.getLaboratoryState?.();
            if (persisted && typeof persisted === "object") {
                state.activeExperiment = persisted.activeExperiment || null;
                state.history = Array.isArray(persisted.history) ? persisted.history.slice(0, 50) : [];
            }
        } catch (error) {
            console.error("Laboratuvar kayıtları yüklenemedi.", error);
        }

        // A closed application cannot resume an in-progress visual timer. Return
        // the saved experiment to the verified stage; its costs remain recorded.
        if (state.activeExperiment?.status === "incubating") {
            state.activeExperiment.status = "verified";
            state.activeExperiment.incubationProgress = 0;
            state.interruptedNotice = "Önceki kuluçka uygulama kapanınca yarıda kesildi. Bütçe harcaması kaydedildi; simülasyonu yeniden başlatabilirsin.";
            await saveState();
        }

        buildInterface();
        renderAll();
        if (state.interruptedNotice) {
            const feedback = root.querySelector("#lab-feedback");
            feedback.textContent = state.interruptedNotice;
            feedback.className = "lab-feedback error";
        }
    }

    window.paleoLaboratory = { initialize, getState: () => ({ activeExperiment: state.activeExperiment, history: [...state.history] }) };
})();
