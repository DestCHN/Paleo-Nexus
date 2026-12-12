"use strict";

/*
 * Saha olayları: hava durumu, ekip ve buluntu kararları.
 * Bu dosya hem arayüzde (window.PaleoFieldEvents) hem de ana süreçte (require) kullanılır.
 * Kararların sonuçları (özellikle riskli olanlar) yalnızca ana süreçte, resolveFieldEvents içinde hesaplanır;
 * arayüz sadece hangi seçeneğin seçildiğini bildirir.
 */
(function (root, factory) {
    const api = factory();
    if (typeof module === "object" && module.exports) module.exports = api;
    if (root) root.PaleoFieldEvents = api;
})(typeof window !== "undefined" ? window : null, function () {
    const SESSION_HOURS = 12;
    const STEP_HOURS = Object.freeze({ strata: 3, surface: 4, preservation: 2 });
    const SLOT_ORDER = Object.freeze(["weather", "crew", "find"]);
    const SLOT_LABELS = Object.freeze({ weather: "Hava durumu", crew: "Ekip kararı", find: "Buluntu kararı" });

    // choice: cost = ek masraf ($), hours = saha saati, quality = numune kalitesi etkisi,
    // risk = { chance (0-1), quality, hours } -> risk gerçekleşirse EK etki (sonuç sefer sonunda açıklanır).
    const EVENTS = Object.freeze({
        weather: [
            { id: "sandstorm", icon: "🌪️", title: "Kum fırtınası yaklaşıyor", text: "Ufukta koyu bir toz duvarı var. Fırtına birkaç saat içinde sahaya ulaşabilir.", choices: [
                { id: "shelter", label: "Çadırı sağlamlaştır ve bekle", cost: 0, hours: 2, quality: 2 },
                { id: "shield", label: "Rüzgâr kalkanı kur", cost: 18000, hours: 1, quality: 4 },
                { id: "rush", label: "Hızlı çalış, şansını dene", cost: 0, hours: 0, quality: 3, risk: { chance: 0.45, quality: -13 } }
            ] },
            { id: "heat", icon: "☀️", title: "Aşırı sıcak dalgası", text: "Öğleye doğru sıcaklık hızla yükseliyor. Tortu kuruyor, ekip yoruluyor.", choices: [
                { id: "canopy", label: "Gölgelik kur", cost: 12000, hours: 1, quality: 3 },
                { id: "early", label: "Öğleden önce bitirmeye çalış", cost: 0, hours: -1, quality: 2, risk: { chance: 0.4, quality: -10 } },
                { id: "normal", label: "Normal tempoda devam et", cost: 0, hours: 0, quality: -3 }
            ] },
            { id: "rain", icon: "🌧️", title: "Yağmur bulutları", text: "Gökyüzü kararıyor. Islanan tortu fosili kırılganlaştırabilir.", choices: [
                { id: "tarp", label: "Plastik örtü ve drenaj kanalı", cost: 15000, hours: 1, quality: 4 },
                { id: "wait", label: "Yağmurun geçmesini bekle", cost: 0, hours: 3, quality: 0 },
                { id: "run", label: "Yağmurdan önce yetişmeye çalış", cost: 0, hours: -1, quality: 1, risk: { chance: 0.5, quality: -11 } }
            ] },
            { id: "clear", icon: "🌤️", title: "Açık ve sakin hava", text: "Rüzgâr hafif, görüş mükemmel. Koşullar çalışmaya çok uygun.", choices: [
                { id: "careful", label: "Ayrıntılı ve dikkatli çalış", cost: 0, hours: 1, quality: 3 },
                { id: "fast", label: "Tempolu çalış, zaman kazan", cost: 0, hours: -1, quality: 0 }
            ] }
        ],
        crew: [
            { id: "guide", icon: "🧭", title: "Yerel rehber bir yan vadi öneriyor", text: "Rehber, haritada olmayan bir vadide daha iyi korunmuş katmanlar olduğunu söylüyor.", choices: [
                { id: "follow", label: "Rehberi dinle", cost: 0, hours: 1, quality: 5, risk: { chance: 0.4, quality: -9, hours: 1 } },
                { id: "drone", label: "Önce drone ile keşfet", cost: 25000, hours: 0, quality: 4 },
                { id: "plan", label: "Planı koru", cost: 0, hours: 0, quality: 0 }
            ] },
            { id: "gear", icon: "🔧", title: "Ekipman arızası", text: "Ana kazı setinin saplarından biri çatladı. Çalışmaya devam etmek zorlaşıyor.", choices: [
                { id: "spare", label: "Yedek takımı getirt", cost: 20000, hours: 1, quality: 0 },
                { id: "improvise", label: "Elde olanla idare et", cost: 0, hours: 2, quality: -2 },
                { id: "gamble", label: "Arızalı aletle riskli devam", cost: 0, hours: -1, quality: 1, risk: { chance: 0.5, quality: -10 } }
            ] },
            { id: "fatigue", icon: "😮‍💨", title: "Ekip yorgun düştü", text: "Sabahtan beri aralıksız çalışılıyor. Dikkat dağılmaya başladı.", choices: [
                { id: "rest", label: "Kısa mola ver", cost: 0, hours: 1, quality: 2 },
                { id: "extra", label: "Takviye ekip çağır", cost: 22000, hours: 0, quality: 3 },
                { id: "push", label: "Mola vermeden devam et", cost: 0, hours: -1, quality: 0, risk: { chance: 0.4, quality: -9 } }
            ] }
        ],
        find: [
            { id: "crack", icon: "🪨", title: "Fosilde ince bir çatlak", text: "Kazı sırasında kemiğin üzerinde saç inceliğinde bir çatlak fark ettin.", choices: [
                { id: "resin", label: "Hemen koruyucu reçine uygula", cost: 16000, hours: 1, quality: 5 },
                { id: "lift", label: "Dikkatle olduğu gibi kaldır", cost: 0, hours: 1, quality: 2, risk: { chance: 0.35, quality: -11 } },
                { id: "document", label: "Yalnızca belgele, dokunma", cost: 0, hours: 0, quality: -2 }
            ] },
            { id: "second-bone", icon: "🦴", title: "Yanda ikinci bir kemik izi", text: "Kazı alanının kenarında ikinci bir kemik ucu görünüyor. Genişletmek zaman alır.", choices: [
                { id: "expand", label: "Alanı genişlet", cost: 0, hours: 2, quality: 0, risk: { chance: 0.5, quality: 9, bonus: true } },
                { id: "note", label: "Not al ve devam et", cost: 0, hours: 0, quality: 0 }
            ] },
            { id: "slide", icon: "⛰️", title: "Yağış sonrası zemin kayması", text: "Kazı çukurunun duvarı gevşedi. Kayma, açılmış kemikleri örtebilir.", choices: [
                { id: "support", label: "Çukuru destekle", cost: 14000, hours: 1, quality: 3 },
                { id: "quick", label: "Hızlıca kaldır", cost: 0, hours: -1, quality: 1, risk: { chance: 0.45, quality: -12 } },
                { id: "close", label: "Alanı kapat", cost: 0, hours: 0, quality: -4 }
            ] }
        ]
    });

    const findEvent = (slot, eventId) => (EVENTS[slot] || []).find((event) => event.id === eventId) || null;
    const findChoice = (event, choiceId) => (event?.choices || []).find((choice) => choice.id === choiceId) || null;

    /** Seçimleri doğrular ve etkilerini hesaplar. random: () => [0,1) */
    function resolveFieldEvents(input, random = Math.random) {
        const empty = { ok: true, results: [], qualityDelta: 0, extraCost: 0, totalHours: STEP_HOURS.strata + STEP_HOURS.surface + STEP_HOURS.preservation, overtimePenalty: 0 };
        if (input === undefined || input === null) return empty;
        if (!Array.isArray(input) || input.length > SLOT_ORDER.length) return { ok: false };
        const seen = new Set();
        let qualityDelta = 0; let extraCost = 0; let hours = 0;
        const results = [];
        for (const raw of input) {
            if (!raw || typeof raw !== "object") return { ok: false };
            const { slot, eventId, choiceId } = raw;
            if (typeof slot !== "string" || !SLOT_ORDER.includes(slot) || seen.has(slot)) return { ok: false };
            const event = findEvent(slot, eventId);
            const choice = findChoice(event, choiceId);
            if (!event || !choice) return { ok: false };
            seen.add(slot);
            let quality = choice.quality; let extraHours = choice.hours; let riskHappened = null; let bonus = false;
            if (choice.risk) {
                riskHappened = random() < choice.risk.chance;
                if (riskHappened) {
                    quality += choice.risk.quality;
                    extraHours += choice.risk.hours || 0;
                    bonus = Boolean(choice.risk.bonus);
                }
            }
            qualityDelta += quality; extraCost += choice.cost; hours += extraHours;
            results.push({ slot, eventId: event.id, eventTitle: event.title, icon: event.icon, choiceId: choice.id, choiceLabel: choice.label, cost: choice.cost, hours: extraHours, quality, risky: Boolean(choice.risk), riskHappened, bonus });
        }
        const baseHours = STEP_HOURS.strata + STEP_HOURS.surface + STEP_HOURS.preservation;
        const totalHours = baseHours + hours;
        const overtimePenalty = totalHours > SESSION_HOURS ? Math.min(15, (totalHours - SESSION_HOURS) * 5) : 0;
        return { ok: true, results, qualityDelta: qualityDelta - overtimePenalty, extraCost, totalHours, overtimePenalty };
    }

    return { SESSION_HOURS, STEP_HOURS, SLOT_ORDER, SLOT_LABELS, EVENTS, findEvent, findChoice, resolveFieldEvents };
});
