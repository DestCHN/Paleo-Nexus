"use strict";

/*
 * Paleo Nexus mini oyunları.
 * Bu dosya yalnızca arayüz ve oyun mantığını içerir; ödül hesabı ana süreçte (main.js) yapılır.
 * Kullanım: PaleoMinigames.mount(gameId, container, { catalog, onFinish(score), onExit() })
 */
(function () {
    const GAMES = [
        { id: "fossil-memory", icon: "🦴", name: "Fosil Hafızası", max: 60000, time: "≈ 1 dk", skill: "Hafıza", how: "Kartları çevirip aynı çiftleri bul. Ne kadar az hamle yaparsan o kadar çok puan alırsın." },
        { id: "dna-pairing", icon: "🧬", name: "Baz Eşleştirme", max: 70000, time: "30 sn", skill: "Refleks", how: "Ekrandaki bazın eşini seç: A↔T ve C↔G. Klavyede A, C, G, T tuşlarını da kullanabilirsin." },
        { id: "fossil-dig", icon: "⛏️", name: "Fosil Kazısı", max: 80000, time: "≈ 1 dk", skill: "Mantık", how: "Toprağın altında 4 kemik var, her biri yan yana 2 kare. 16 kazma hakkın var. Sayılar, çevresindeki kemikli kare sayısını söyler." },
        { id: "species-quiz", icon: "🦖", name: "Tür Bilgi Yarışması", max: 60000, time: "≈ 1 dk", skill: "Bilgi", how: "5 soruda türleri, beslenmelerini ve dönemlerini tanı. Tür Veri Bankası'ndaki bilgiler sana yardımcı olur." },
        { id: "reactor-balance", icon: "⚗️", name: "Reaktör Dengesi", max: 70000, time: "≈ 30 sn", skill: "Zamanlama", how: "Kayan işaretçi yeşil bölgedeyken tıkla ya da Boşluk tuşuna bas. 5 turda bölge daralır ve işaretçi hızlanır." }
    ];

    let cleanup = [];
    let active = null;

    const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[ch]);
    const shuffle = (list) => {
        const copy = [...list];
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    };
    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
    const money = (value) => `$${Number(value || 0).toLocaleString("tr-TR")}`;

    function onCleanup(fn) { cleanup.push(fn); }

    function unmount() {
        cleanup.forEach((fn) => { try { fn(); } catch (_error) { /* temizlik hatası oyunu durdurmamalı */ } });
        cleanup = [];
        active = null;
    }

    function frame(container, game, bodyHtml, statusHtml = "") {
        container.innerHTML = `<div class="mg-frame">
            <div class="mg-head">
                <div><span class="panel-label">BİLGİ ETKİNLİĞİ · ${esc(game.skill.toUpperCase())}</span><h2>${game.icon} ${esc(game.name)}</h2><p>${esc(game.how)}</p></div>
                <button class="button ghost small" type="button" data-mg-exit>← Etkinlik listesi</button>
            </div>
            <div class="mg-status" data-mg-status>${statusHtml}</div>
            <div class="mg-body" data-mg-body>${bodyHtml}</div>
        </div>`;
        container.querySelector("[data-mg-exit]").addEventListener("click", () => active?.ctx.onExit());
        return { body: container.querySelector("[data-mg-body]"), status: container.querySelector("[data-mg-status]") };
    }

    async function finish(container, game, score, ctx, replay) {
        const points = Math.round(clamp(score, 0, 100));
        const body = container.querySelector("[data-mg-body]");
        if (body) body.innerHTML = `<div class="mg-result"><div class="mg-score"><strong>${points}</strong><span>/ 100 puan</span></div><p class="mg-reward" data-mg-reward>Katkı hesaplanıyor…</p><div class="mg-result-actions"><button class="button primary" type="button" data-mg-replay>Tekrar dene</button><button class="button secondary" type="button" data-mg-exit-2>Etkinlik listesine dön</button></div></div>`;
        container.querySelector("[data-mg-replay]")?.addEventListener("click", replay);
        container.querySelector("[data-mg-exit-2]")?.addEventListener("click", () => ctx.onExit());
        let text;
        try {
            const result = await ctx.onFinish(points);
            if (!result || !result.success) text = result?.message || "Katkı kaydedilemedi.";
            else if (result.reward > 0) text = `🏆 Bütçe katkısı: ${money(result.reward)}${result.multiplier < 1 ? ` (tekrar çarpanı ×${result.multiplier.toFixed(1)}; 1 saat içinde yenilenir)` : ""}`;
            else text = "Bütçe katkısı için en az 40 puan gerekir. Tekrar dene!";
        } catch (_error) {
            text = "Katkı kaydedilemedi.";
        }
        const node = container.querySelector("[data-mg-reward]");
        if (node) node.textContent = text;
    }

    /* 1) Fosil Hafızası */
    function memoryGame(container, game, ctx) {
        const symbols = [["🦴", "Kemik"], ["🦷", "Diş"], ["🥚", "Yumurta"], ["🐾", "İz"], ["🌿", "Bitki"], ["🐚", "Kabuk"]];
        const deck = shuffle([...symbols, ...symbols]);
        let first = null; let lock = false; let moves = 0; let matched = 0;
        const view = frame(container, game, `<div class="mg-memory-grid">${deck.map((item, index) => `<button type="button" class="mg-card" data-index="${index}" aria-label="Kapalı kart"><span>?</span></button>`).join("")}</div>`, `<span>Hamle: <b data-moves>0</b></span><span>Eşleşen: <b data-matched>0</b>/6</span>`);
        const movesNode = view.status.querySelector("[data-moves]");
        const matchedNode = view.status.querySelector("[data-matched]");
        const timers = [];
        onCleanup(() => timers.forEach(clearTimeout));
        view.body.addEventListener("click", (event) => {
            const card = event.target.closest(".mg-card");
            if (!card || lock || card.classList.contains("open") || card.classList.contains("done")) return;
            const index = Number(card.dataset.index);
            card.classList.add("open");
            card.innerHTML = `<span>${deck[index][0]}</span><small>${deck[index][1]}</small>`;
            if (first === null) { first = index; return; }
            moves += 1; movesNode.textContent = moves;
            const a = first; first = null;
            if (deck[a][0] === deck[index][0]) {
                [a, index].forEach((i) => view.body.querySelector(`[data-index="${i}"]`).classList.add("done"));
                matched += 1; matchedNode.textContent = matched;
                if (matched === 6) timers.push(setTimeout(() => finish(container, game, 100 - Math.max(0, moves - 6) * 7, ctx, () => mount(game.id, container, ctx)), 500));
                return;
            }
            lock = true;
            timers.push(setTimeout(() => {
                [a, index].forEach((i) => {
                    const node = view.body.querySelector(`[data-index="${i}"]`);
                    node.classList.remove("open"); node.innerHTML = "<span>?</span>";
                });
                lock = false;
            }, 750));
        });
    }

    /* 2) Baz Eşleştirme */
    function pairingGame(container, game, ctx) {
        const pairs = { A: "T", T: "A", C: "G", G: "C" };
        const names = { A: "Adenin", C: "Sitozin", G: "Guanin", T: "Timin" };
        const view = frame(container, game, `<div class="mg-center"><button class="button primary" type="button" data-start>Başla (30 sn)</button></div>`, `<span>Süre: <b data-time>30.0</b> sn</span><span>Doğru: <b data-right>0</b></span><span>Yanlış: <b data-wrong>0</b></span>`);
        let right = 0; let wrong = 0; let current = ""; let endAt = 0; let running = false; let timer = null;
        const set = (selector, value) => { view.status.querySelector(selector).textContent = value; };
        const next = () => {
            const bases = Object.keys(pairs);
            current = bases[Math.floor(Math.random() * bases.length)];
            const big = view.body.querySelector("[data-base]");
            if (big) { big.textContent = current; big.nextElementSibling.textContent = names[current]; }
        };
        const answer = (base) => {
            if (!running) return;
            if (pairs[current] === base) right += 1; else wrong += 1;
            set("[data-right]", right); set("[data-wrong]", wrong);
            next();
        };
        const stop = () => {
            running = false; clearInterval(timer);
            finish(container, game, right * 5 - wrong * 3, ctx, () => mount(game.id, container, ctx));
        };
        const keyHandler = (event) => {
            const key = event.key.toUpperCase();
            if (running && pairs[key] !== undefined) { event.preventDefault(); answer(key); }
        };
        document.addEventListener("keydown", keyHandler);
        onCleanup(() => { document.removeEventListener("keydown", keyHandler); clearInterval(timer); running = false; });
        view.body.querySelector("[data-start]").addEventListener("click", () => {
            view.body.innerHTML = `<div class="mg-pair"><div class="mg-base-big"><strong data-base></strong><small></small></div><p>Bu bazın eşi hangisi?</p><div class="mg-base-buttons">${["A", "C", "G", "T"].map((b) => `<button type="button" class="mg-base base-${b.toLowerCase()}" data-answer="${b}"><strong>${b}</strong><small>${names[b]}</small></button>`).join("")}</div></div>`;
            view.body.querySelectorAll("[data-answer]").forEach((button) => button.addEventListener("click", () => answer(button.dataset.answer)));
            running = true; endAt = Date.now() + 30000; next();
            timer = setInterval(() => {
                const left = Math.max(0, endAt - Date.now());
                set("[data-time]", (left / 1000).toFixed(1));
                if (left <= 0) stop();
            }, 100);
        });
    }

    /* 3) Fosil Kazısı */
    function digGame(container, game, ctx) {
        const cols = 8; const rows = 6; const maxDigs = 16;
        const bones = new Set();
        let guard = 0;
        let pieces = 0;
        while (pieces < 4 && guard++ < 500) {
            const horizontal = Math.random() < 0.5;
            const r = Math.floor(Math.random() * (horizontal ? rows : rows - 1));
            const c = Math.floor(Math.random() * (horizontal ? cols - 1 : cols));
            const a = r * cols + c; const b = horizontal ? a + 1 : a + cols;
            if (bones.has(a) || bones.has(b)) continue;
            bones.add(a); bones.add(b); pieces += 1;
        }
        const dug = new Set(); let found = 0; let left = maxDigs;
        const neighbours = (index) => {
            const r = Math.floor(index / cols); const c = index % cols; let count = 0;
            for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
                if (!dr && !dc) continue;
                const nr = r + dr; const nc = c + dc;
                if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && bones.has(nr * cols + nc)) count += 1;
            }
            return count;
        };
        const view = frame(container, game, `<div class="mg-dig-grid">${Array.from({ length: cols * rows }, (_, i) => `<button type="button" class="mg-dig" data-index="${i}" aria-label="Toprak"></button>`).join("")}</div>`, `<span>Kalan kazma: <b data-left>${maxDigs}</b></span><span>Bulunan kemik karesi: <b data-found>0</b>/${bones.size}</span>`);
        const timers = [];
        onCleanup(() => timers.forEach(clearTimeout));
        view.body.addEventListener("click", (event) => {
            const cell = event.target.closest(".mg-dig");
            if (!cell || left <= 0 || found >= bones.size) return;
            const index = Number(cell.dataset.index);
            if (dug.has(index)) return;
            dug.add(index); left -= 1;
            cell.classList.add("dug");
            if (bones.has(index)) { found += 1; cell.classList.add("bone"); cell.textContent = "🦴"; }
            else { const n = neighbours(index); cell.textContent = n ? String(n) : "·"; cell.dataset.near = String(n); }
            view.status.querySelector("[data-left]").textContent = left;
            view.status.querySelector("[data-found]").textContent = found;
            if (left <= 0 || found >= bones.size) {
                bones.forEach((b) => { const node = view.body.querySelector(`[data-index="${b}"]`); if (node && !dug.has(b)) { node.classList.add("bone", "missed"); node.textContent = "🦴"; } });
                timers.push(setTimeout(() => finish(container, game, found / bones.size * 100, ctx, () => mount(game.id, container, ctx)), 1100));
            }
        });
    }

    /* 4) Tür Bilgi Yarışması */
    function quizGame(container, game, ctx) {
        const catalog = (ctx.catalog || []).filter((item) => item && item.name && item.catalogVisible !== false && item.diet && item.period && item.region && item.dimensions);
        if (catalog.length < 4) {
            frame(container, game, `<div class="mg-center"><p>Tür verisi yüklenemedi; bu etkinlik şu an kullanılamaz.</p></div>`);
            return;
        }
        const unique = (key) => [...new Set(catalog.map((item) => item[key]).filter(Boolean))];
        const questions = [];
        const pool = shuffle(catalog);
        const kinds = shuffle(["clue", "diet", "period", "clue", "diet", "period", "clue"]);
        for (let i = 0; i < 5; i++) {
            const species = pool[i % pool.length];
            const kind = kinds[i];
            if (kind === "clue" || (kind === "diet" && unique("diet").length < 2) || (kind === "period" && unique("period").length < 2)) {
                const others = shuffle(catalog.filter((item) => item.id !== species.id)).slice(0, 3);
                questions.push({ text: `Bu ipuçları hangi türe ait?<br><em>${esc(species.diet)} · ${esc(species.period)} · ${esc(species.region)} · ${esc(species.dimensions)}</em>`, options: shuffle([species.name, ...others.map((o) => o.name)]), answer: species.name });
            } else {
                const values = unique(kind);
                const wrongs = shuffle(values.filter((value) => value !== species[kind])).slice(0, 3);
                questions.push({ text: kind === "diet" ? `<strong>${esc(species.name)}</strong> ne ile beslenirdi?` : `<strong>${esc(species.name)}</strong> hangi dönemde yaşadı?`, options: shuffle([species[kind], ...wrongs]), answer: species[kind] });
            }
        }
        let index = 0; let correct = 0;
        const view = frame(container, game, "", `<span>Soru: <b data-q>1</b>/5</span><span>Doğru: <b data-correct>0</b></span>`);
        const timers = [];
        onCleanup(() => timers.forEach(clearTimeout));
        const show = () => {
            const q = questions[index];
            view.status.querySelector("[data-q]").textContent = index + 1;
            view.body.innerHTML = `<div class="mg-quiz"><p class="mg-question">${q.text}</p><div class="mg-options">${q.options.map((option) => `<button type="button" class="button secondary mg-option" data-option="${esc(option)}">${esc(option)}</button>`).join("")}</div></div>`;
            view.body.querySelectorAll("[data-option]").forEach((button) => button.addEventListener("click", () => {
                view.body.querySelectorAll("[data-option]").forEach((node) => { node.disabled = true; if (node.dataset.option === q.answer) node.classList.add("right"); });
                if (button.dataset.option === q.answer) { correct += 1; view.status.querySelector("[data-correct]").textContent = correct; }
                else button.classList.add("wrong");
                timers.push(setTimeout(() => {
                    index += 1;
                    if (index >= questions.length) finish(container, game, correct * 20, ctx, () => mount(game.id, container, ctx));
                    else show();
                }, 900));
            }));
        };
        show();
    }

    /* 5) Reaktör Dengesi */
    function reactorGame(container, game, ctx) {
        const rounds = 5;
        let round = 0; let total = 0; let position = 0; let direction = 1; let raf = 0; let zone = { start: 0, end: 0 }; let running = false; let last = 0; let dead = false;
        const timers = [];
        onCleanup(() => { dead = true; timers.forEach(clearTimeout); });
        const view = frame(container, game, `<div class="mg-center"><button class="button primary" type="button" data-start>Başla</button></div>`, `<span>Tur: <b data-round>0</b>/${rounds}</span><span>Toplam: <b data-total>0</b></span>`);
        const hit = () => {
            if (!running) return;
            running = false; cancelAnimationFrame(raf);
            const center = (zone.start + zone.end) / 2; const half = (zone.end - zone.start) / 2;
            const distance = Math.abs(position - center);
            const gained = distance <= half ? Math.round(12 + 8 * (1 - distance / half)) : 0;
            total += gained;
            view.status.querySelector("[data-total]").textContent = total;
            const note = view.body.querySelector("[data-note]");
            if (note) note.textContent = gained ? `+${gained} puan` : "Iskaladın: 0 puan";
            if (round >= rounds) timers.push(setTimeout(() => finish(container, game, total, ctx, () => mount(game.id, container, ctx)), 700));
            else timers.push(setTimeout(startRound, 800));
        };
        const startRound = () => {
            if (dead) return;
            round += 1;
            view.status.querySelector("[data-round]").textContent = round;
            const width = 30 - (round - 1) * 4;
            const start = 10 + Math.random() * (80 - width);
            zone = { start, end: start + width };
            view.body.innerHTML = `<div class="mg-reactor"><div class="mg-track"><div class="mg-zone" style="left:${zone.start}%;width:${width}%"></div><div class="mg-marker" data-marker></div></div><button class="button primary" type="button" data-hit>Dengele (Boşluk)</button><p class="mg-note" data-note>&nbsp;</p></div>`;
            view.body.querySelector("[data-hit]").addEventListener("click", hit);
            position = 0; direction = 1; last = performance.now(); running = true;
            const speed = 45 + round * 14;
            const step = (now) => {
                const delta = (now - last) / 1000; last = now;
                position += direction * speed * delta;
                if (position >= 100) { position = 100; direction = -1; }
                if (position <= 0) { position = 0; direction = 1; }
                const marker = view.body.querySelector("[data-marker]");
                if (marker) marker.style.left = `${position}%`;
                if (running && !dead) raf = requestAnimationFrame(step);
            };
            raf = requestAnimationFrame(step);
        };
        const keyHandler = (event) => { if (event.code === "Space" && running) { event.preventDefault(); hit(); } };
        document.addEventListener("keydown", keyHandler);
        onCleanup(() => { document.removeEventListener("keydown", keyHandler); cancelAnimationFrame(raf); running = false; });
        view.body.querySelector("[data-start]").addEventListener("click", startRound);
    }

    const runners = { "fossil-memory": memoryGame, "dna-pairing": pairingGame, "fossil-dig": digGame, "species-quiz": quizGame, "reactor-balance": reactorGame };

    function mount(gameId, container, ctx) {
        unmount();
        const game = GAMES.find((item) => item.id === gameId);
        if (!game || !runners[gameId]) return false;
        active = { gameId, ctx };
        runners[gameId](container, game, ctx);
        return true;
    }

    window.PaleoMinigames = { games: GAMES, mount, unmount };
})();
