"use strict";

/* Etkileşimli öğretici tur: hedef elemanı aydınlatır, yanında kısa açıklama gösterir. */
(function () {
    const KEY = "pn-tour-done-v1";
    let root = null; let steps = []; let index = 0; let onEnd = null;

    const seen = () => { try { return localStorage.getItem(KEY) === "1"; } catch (_e) { return false; } };
    const markSeen = () => { try { localStorage.setItem(KEY, "1"); } catch (_e) { /* kayıt yoksa tur her açılışta çıkar */ } };
    const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[c]);

    function close(completed) {
        window.removeEventListener("resize", place);
        document.removeEventListener("keydown", keys);
        root?.remove(); root = null;
        if (completed) markSeen();
        if (onEnd) onEnd(completed);
    }

    function keys(event) {
        if (event.key === "Escape") close(true);
        if (event.key === "ArrowRight" || event.key === "Enter") go(1);
        if (event.key === "ArrowLeft") go(-1);
    }

    function go(delta) {
        const next = index + delta;
        if (next < 0) return;
        if (next >= steps.length) return close(true);
        index = next;
        place();
    }

    function place() {
        if (!root) return;
        const step = steps[index];
        const target = step.target ? document.querySelector(step.target) : null;
        const spot = root.querySelector(".tour-spot");
        const card = root.querySelector(".tour-card");
        root.querySelector("[data-tour-title]").textContent = step.title;
        root.querySelector("[data-tour-text]").textContent = step.text;
        root.querySelector("[data-tour-count]").textContent = `${index + 1} / ${steps.length}`;
        root.querySelector("[data-tour-prev]").style.visibility = index === 0 ? "hidden" : "visible";
        root.querySelector("[data-tour-next]").textContent = index === steps.length - 1 ? "Başla 🚀" : "İleri →";
        if (target) {
            target.scrollIntoView({ block: "nearest" });
            const r = target.getBoundingClientRect();
            spot.style.cssText = `display:block;left:${r.left - 6}px;top:${r.top - 6}px;width:${r.width + 12}px;height:${r.height + 12}px`;
            const cw = 340; const ch = card.offsetHeight || 190; const gap = 16; const W = window.innerWidth; const H = window.innerHeight;
            let left; let top;
            if (r.width < 520 && r.right + gap + cw < W - 12) { left = r.right + gap; top = r.top; }
            else if (r.width < 520 && r.left - gap - cw > 12) { left = r.left - gap - cw; top = r.top; }
            else if (r.bottom + gap + ch < H - 12) { left = r.left + Math.min(40, Math.max(0, r.width - cw)); top = r.bottom + gap; }
            else { left = r.left + Math.min(40, Math.max(0, r.width - cw)); top = r.top - gap - ch; }
            left = Math.max(12, Math.min(W - cw - 12, left));
            top = Math.max(12, Math.min(H - ch - 12, top));
            card.style.cssText = `left:${left}px;top:${top}px`;
        } else {
            spot.style.display = "none";
            card.style.cssText = `left:${Math.max(12, (window.innerWidth - 340) / 2)}px;top:${Math.max(12, window.innerHeight / 2 - 110)}px`;
        }
    }

    function start(list, options = {}) {
        if (root) close(false);
        steps = list; index = 0; onEnd = options.onEnd || null;
        root = document.createElement("div");
        root.className = "tour-root";
        root.innerHTML = `<div class="tour-spot"></div><div class="tour-card" role="dialog" aria-live="polite"><div class="tour-count" data-tour-count></div><h3 data-tour-title></h3><p data-tour-text></p><div class="tour-actions"><button class="button ghost small" type="button" data-tour-skip>Atla</button><span></span><button class="button secondary small" type="button" data-tour-prev>← Geri</button><button class="button primary small" type="button" data-tour-next></button></div></div>`;
        document.body.appendChild(root);
        root.querySelector("[data-tour-skip]").addEventListener("click", () => close(true));
        root.querySelector("[data-tour-prev]").addEventListener("click", () => go(-1));
        root.querySelector("[data-tour-next]").addEventListener("click", () => go(1));
        window.addEventListener("resize", place);
        document.addEventListener("keydown", keys);
        place();
    }

    window.PaleoTour = { start, seen, esc };
})();
