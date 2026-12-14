/* DIGISAM — motor de la aplicación (sin dependencias). */
(function () {
  "use strict";
  const CFG = window.DIGISAM_CONFIG || {};
  const STORE_KEY = "digisam_state_v1";
  const STEP_COLORS = ["#7ba996", "#e2f7c4", "#99d3df", "#7ba996", "#e2f7c4", "#99d3df", "#7ba996"];
  const app = document.getElementById("app");
  const ENC = window.DIGISAM_ENC;
  const KEY_SLOT = "digisam_k";
  let SCREENS = null, CARDS = null; // se rellenan al descifrar

  let state = freshState();

  function freshState() {
    return { idx: 0, code: "", answers: {}, startedAt: new Date().toISOString(), visited: [] };
  }

  /* ---------- persistencia ---------- */
  function save() {
    if (!CFG.AUTOSAVE) return;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* sin almacenamiento */ }
  }
  function load() {
    if (!CFG.AUTOSAVE) return;
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s && typeof s.idx === "number" && s.idx < SCREENS.length) state = s;
      }
    } catch (e) { /* ignorar */ }
  }
  function clearSaved() {
    try { localStorage.removeItem(STORE_KEY); } catch (e) { /* ignorar */ }
  }

  /* ---------- utilidades ---------- */
  const el = (tag, attrs = {}, html) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") n.className = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) n.setAttribute(k, v);
    }
    if (html != null) n.innerHTML = html;
    return n;
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const mascotImg = (name, cls = "") => `<img class="mascot ${cls}" src="assets/mascota/${name}.png" alt="Cris, la mascota con forma de cerebro">`;

  function titleBlock(text, cls = "") {
    return `<div class="title-block ${cls}"><h1>${text}</h1><div class="title-rule"><span class="dots"><i></i><i></i><i></i><i></i></span></div></div>`;
  }

  function button(label, theme, onclick, extra = "") {
    const b = el("button", { class: `btn btn-${theme} ${extra}`, type: "button", onclick }, esc(label));
    return b;
  }

  function progress(step) {
    if (!step) return "";
    let html = '<ol class="progress" aria-label="Progreso">';
    for (let i = 1; i <= 7; i++) {
      const on = i <= step;
      html += `<li class="${on ? "on" : ""}" style="${on ? `--c:${STEP_COLORS[i - 1]}` : ""}"><span class="sr">Bloque ${i}${i === step ? " (actual)" : on ? " (hecho)" : ""}</span></li>`;
    }
    return html + "</ol>";
  }

  function go(idOrDelta) {
    if (typeof idOrDelta === "string") {
      const i = SCREENS.findIndex((s) => s.id === idOrDelta);
      if (i >= 0) state.idx = i;
    } else {
      state.idx = Math.min(SCREENS.length - 1, state.idx + idOrDelta);
    }
    save();
    render();
    window.scrollTo(0, 0);
  }

  function toast(msg) {
    let t = document.querySelector(".toast");
    if (!t) { t = el("div", { class: "toast", role: "alert" }); document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._h);
    t._h = setTimeout(() => t.classList.remove("show"), 3200);
  }

  /* ---------- pantallas ---------- */
  function renderIntro(s) {
    const wrap = el("section", { class: `screen intro ${s.layout === "mascotLeft" ? "mascot-left" : "mascot-right"}` });
    const text = el("div", { class: "intro-text" },
      titleBlock(s.title, s.bigTitle ? "big" : "") + `<div class="prose">${s.html}</div>`);
    const side = el("div", { class: "intro-side" }, mascotImg(s.mascot, s.layout === "mascotRight" ? "lg" : ""));
    side.appendChild(button(s.button, s.theme, () => {
      if (s.action === "memory" && CFG.MEMORY_TEST_URL) window.open(CFG.MEMORY_TEST_URL, "_blank", "noopener");
      go(1);
    }, s.small ? "btn-sm" : ""));
    wrap.append(text, side);
    return wrap;
  }

  function renderCode(s) {
    const wrap = el("section", { class: "screen code" });
    const left = el("div", { class: "code-left" }, titleBlock(s.title, "huge") +
      `<label for="code" class="code-label"><b>${s.label}</b><span>${s.sublabel}</span></label>`);
    const input = el("input", { id: "code", type: "text", class: "code-input", placeholder: s.placeholder, autocomplete: "off", value: state.code || "" });
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") next(); });
    left.appendChild(input);
    const right = el("div", { class: "code-right" },
      `<div class="bubble">${s.bubble}</div>` + mascotImg(s.mascot, "md"));
    const next = () => {
      const v = input.value.trim();
      if (!v) { input.classList.add("invalid"); input.focus(); toast("Introduce tu código para continuar."); return; }
      state.code = v;
      go(1);
    };
    right.appendChild(button(s.button, s.theme, next));
    wrap.append(left, right);
    setTimeout(() => input.focus(), 50);
    return wrap;
  }

  function optionValue(item, i) {
    return item.values ? item.values[i] : i;
  }

  function renderItem(item, n) {
    if (item.section) return el("h2", { class: "q-section" }, esc(item.section));
    const box = el("fieldset", { class: `q ${item.inline ? "inline" : ""}`, id: "q-" + item.id });
    const legend = `<legend><sup>${n}</sup><span class="${item.caps ? "caps" : ""}">${esc(item.text)}</span></legend>`;
    box.innerHTML = legend + (item.help ? `<p class="q-help">${item.help}</p>` : "");

    if (item.type === "vas") {
      const cur = state.answers[item.id];
      let ticks = "";
      for (let v = 100; v >= 0; v -= 5) ticks += `<span>${v}</span>`;
      box.insertAdjacentHTML("beforeend", `
        <div class="vas">
          <div class="vas-end">La mejor salud que usted se pueda imaginar</div>
          <div class="vas-scale"><input type="range" min="0" max="100" step="1" dir="rtl" aria-label="Escala de salud de 0 a 100" value="${cur ? cur.value : 50}"><div class="vas-ticks">${ticks}</div></div>
          <div class="vas-end">La peor salud que usted se pueda imaginar</div>
        </div>
        <input class="vas-num" type="number" min="0" max="100" step="1" inputmode="numeric" placeholder="Escribe…" aria-label="Número de 0 a 100" value="${cur ? cur.value : ""}">`);
      const range = box.querySelector("input[type=range]");
      const num = box.querySelector(".vas-num");
      const set = (v) => {
        if (v === "" || isNaN(v)) { delete state.answers[item.id]; save(); return; }
        v = Math.max(0, Math.min(100, Math.round(Number(v))));
        state.answers[item.id] = { value: v, text: String(v) };
        box.classList.remove("missing");
        save();
      };
      range.addEventListener("input", () => { num.value = range.value; set(range.value); });
      num.addEventListener("input", () => { if (num.value !== "") range.value = num.value; set(num.value); });
      num.addEventListener("blur", () => { if (num.value !== "") num.value = state.answers[item.id].value; });
      return box;
    }

    const list = el("div", { class: "opts" });
    item.options.forEach((opt, i) => {
      const id = `${item.id}_${i}`;
      const checked = state.answers[item.id] && state.answers[item.id].index === i;
      const pending = /^PENDIENTE/.test(opt);
      const lab = el("label", { for: id, class: pending ? "pending" : "" });
      const inp = el("input", { type: "radio", name: item.id, id, value: i, checked: checked ? "checked" : false });
      inp.addEventListener("change", () => {
        state.answers[item.id] = { index: i, value: optionValue(item, i), text: opt };
        box.classList.remove("missing");
        save();
      });
      lab.append(inp, el("span", {}, esc(opt)));
      list.appendChild(lab);
    });
    box.appendChild(list);
    return box;
  }

  function renderQuestions(s) {
    const wrap = el("section", { class: `screen questions ${s.mascot ? "has-side" : ""}` });
    const head = el("div", { class: "q-head" }, titleBlock(s.title) + progress(s.step));
    wrap.appendChild(head);
    if (s.instructions) wrap.appendChild(el("p", { class: "q-instr" }, s.instructions));

    const body = el("div", { class: "q-body" });
    const list = el("div", { class: "q-list", tabindex: "0", "aria-label": "Preguntas" });
    let n = 0;
    s.items.forEach((it) => {
      if (!it.section) {
        // numeración original: la de cada ítem dentro de su cuestionario
        n = it.id.match(/(\d+)$/) ? parseInt(it.id.match(/(\d+)$/)[1], 10) : n + 1;
      }
      list.appendChild(renderItem(it, it.section ? "" : n || ""));
    });
    // numeración secuencial cuando el id no la lleva (sociodemográficos, EQ-5D)
    if (["sociodemograficos", "estado_salud"].includes(s.block)) {
      list.querySelectorAll("fieldset sup").forEach((sup, i) => (sup.textContent = i + 1));
    }
    body.appendChild(list);

    const side = el("div", { class: "q-side" });
    if (s.mascot) {
      side.innerHTML = `<div class="bubble ${s.bubbleArrow ? "arrow-up" : ""}">${s.bubble}</div>${mascotImg(s.mascot, "sm")}`;
    }
    side.appendChild(button(s.button, s.theme, () => {
      const missing = s.items.filter((it) => !it.section && !state.answers[it.id]);
      if (missing.length) {
        missing.forEach((it) => document.getElementById("q-" + it.id).classList.add("missing"));
        const first = document.getElementById("q-" + missing[0].id);
        first.scrollIntoView({ behavior: "smooth", block: "center" });
        toast("¡Responde todas las preguntas para poder continuar!");
        return;
      }
      go(1);
    }));
    body.appendChild(side);
    wrap.appendChild(body);
    return wrap;
  }

  function garland() {
    // guirnalda de luces (decorativa)
    const pts = [[18, 66], [175, 50], [298, 104], [538, 125], [665, 103], [795, 64], [915, 15], [140, 108], [272, 132], [688, 172], [822, 160], [948, 133], [403, 140], [555, 160]];
    const dots = pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9"/>`).join("");
    return `<svg class="garland" viewBox="0 0 960 200" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0,60 C180,40 320,120 540,125 C700,128 820,60 960,10"/>
      <path d="M0,40 C120,120 300,140 420,138 C620,150 820,160 960,128"/>
      <g class="bulbs">${dots}</g></svg>`;
  }

  function renderCard(s) {
    const c = CARDS[s.card];
    const wrap = el("section", { class: "screen card-screen" });
    wrap.innerHTML = garland();
    const stage = el("div", { class: "card-stage" });
    const revealed = state.visited.includes(s.id + ":open");

    const showFront = () => {
      stage.innerHTML = "";
      stage.classList.add("open");
      stage.appendChild(el("figure", { class: "card front flip" }, `<img src="${c.img}" alt="¿Sabías que…? ${esc(c.text)}">`));
      const msg = el("div", { class: "card-msg" }, `<h1>${s.title}</h1><p>${s.subtitle}</p>`);
      msg.appendChild(button(s.button, s.theme, () => go(1)));
      stage.appendChild(msg);
      if (!state.visited.includes(s.id + ":open")) { state.visited.push(s.id + ":open"); save(); }
    };

    if (revealed) showFront();
    else {
      stage.innerHTML = `<h1 class="tap-title">Toca el cromo…</h1>`;
      const back = el("button", { class: "card back", type: "button", "aria-label": "Toca el cromo para descubrirlo" }, `<img src="assets/cromos/back.png" alt="">`);
      back.addEventListener("click", showFront);
      stage.appendChild(back);
    }
    wrap.appendChild(stage);
    return wrap;
  }

  function renderYesNo(s) {
    const wrap = el("section", { class: "screen intro mascot-left yesno" });
    const side = el("div", { class: "intro-side" }, mascotImg(s.mascot));
    const text = el("div", { class: "intro-text" }, titleBlock(s.title) + `<div class="prose">${s.html}</div>`);
    const row = el("div", { class: "yesno-row" });
    row.append(
      button(s.yes, s.theme, () => { state.answers[s.block] = { index: 0, value: 1, text: s.yes }; go(1); }),
      button(s.no, s.theme, () => { state.answers[s.block] = { index: 1, value: 0, text: s.no }; go(s.ifNo); })
    );
    text.appendChild(row);
    wrap.append(side, text);
    return wrap;
  }

  function renderRewards(s) {
    const wrap = el("section", { class: "screen rewards" });
    wrap.innerHTML = `<div class="rewards-title"><span class="dots"><i></i><i></i><i></i><i></i></span><h1>${s.title}</h1><span class="dots"><i></i><i></i><i></i><i></i></span></div>`;
    const grid = el("div", { class: "rewards-grid" });
    CARDS.forEach((c) => grid.appendChild(el("figure", { class: "card mini" }, `<img src="${c.img}" alt="¿Sabías que…? ${esc(c.text)}">`)));
    wrap.appendChild(grid);
    const status = el("p", { class: "submit-status", role: "status" });
    const b = button(s.button, s.theme, async () => {
      b.disabled = true;
      status.textContent = "Guardando…";
      const ok = await finish();
      if (ok) { clearSaved(); go(1); }
      else { b.disabled = false; status.textContent = "No se han podido enviar las respuestas. Comprueba la conexión y vuelve a pulsar Finalizar."; }
    });
    const foot = el("div", { class: "rewards-foot" });
    foot.append(status, b);
    wrap.appendChild(foot);
    return wrap;
  }

  function renderEnd(s) {
    return el("section", { class: "screen end" }, `
      <div class="end-row"><span class="rule"></span><p>${s.html}</p><span class="rule"></span></div>
      <div class="end-logos"><img src="assets/logos/ue.png" alt="Cofinanciado por la Unión Europea"><img src="assets/logos/isciii.png" alt="Instituto de Salud Carlos III"></div>
      <button class="link-btn" type="button" onclick="location.search='?nuevo'">Nueva participación</button>`);
  }

  /* ---------- resultados ---------- */
  function allItems() {
    const out = [];
    SCREENS.forEach((s) => {
      if (s.type === "questions") s.items.forEach((it) => !it.section && out.push({ block: s.block, item: it }));
      if (s.type === "yesno") out.push({ block: s.block, item: { id: s.block, text: "Cribado: dificultades para conciliar o mantener el sueño" } });
    });
    // sin duplicados (un mismo bloque puede ocupar dos pantallas)
    const seen = new Set();
    return out.filter((x) => !seen.has(x.item.id) && seen.add(x.item.id));
  }

  function payload() {
    const items = allItems().map(({ block, item }) => {
      const a = state.answers[item.id];
      return { bloque: block, item: item.id, pregunta: item.text, valor: a ? a.value : null, respuesta: a ? a.text : null };
    });
    return {
      app: "DIGISAM", version: 1, codigo: state.code,
      inicio: state.startedAt, fin: new Date().toISOString(),
      respuestas: items,
    };
  }

  function toCSV(p) {
    const cols = ["codigo", "inicio", "fin", ...p.respuestas.map((r) => r.item)];
    const vals = [p.codigo, p.inicio, p.fin, ...p.respuestas.map((r) => (r.valor == null ? "" : r.valor))];
    const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
    return "﻿" + cols.map(q).join(";") + "\n" + vals.map(q).join(";") + "\n";
  }

  function download(name, text, type) {
    const blob = new Blob([text], { type });
    const a = el("a", { href: URL.createObjectURL(blob), download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  async function finish() {
    const p = payload();
    const mode = CFG.RESULTS_MODE || "download";
    const safe = (p.codigo || "sin-codigo").replace(/[^\w.-]+/g, "_");
    const stamp = p.fin.slice(0, 10);
    if (mode === "download" || mode === "both") {
      if (CFG.DOWNLOAD_FORMAT === "json") download(`DIGISAM_${safe}_${stamp}.json`, JSON.stringify(p, null, 2), "application/json");
      else download(`DIGISAM_${safe}_${stamp}.csv`, toCSV(p), "text/csv;charset=utf-8");
    }
    if ((mode === "post" || mode === "both") && CFG.SUBMIT_URL) {
      try {
        const r = await fetch(CFG.SUBMIT_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p) });
        return r.ok;
      } catch (e) { return false; }
    }
    return true;
  }

  /* ---------- render ---------- */
  const RENDER = { intro: renderIntro, code: renderCode, questions: renderQuestions, card: renderCard, yesno: renderYesNo, rewards: renderRewards, end: renderEnd };

  function render() {
    const s = SCREENS[state.idx];
    app.className = `app theme-${s.theme || "teal"} t-${s.type}`;
    const main = document.getElementById("main");
    main.innerHTML = "";
    main.appendChild(RENDER[s.type](s));
    document.getElementById("footer").hidden = s.type === "end";
    document.title = `DIGISAM · ${s.title || "Fin"}`;
    main.focus({ preventScroll: true });
  }

  /* ---------- acceso con contraseña ---------- */
  const fromB64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
  const toB64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b)));
  const normalizePw = (pw) => pw.toUpperCase().replace(/[^A-Z0-9]/g, "");

  async function openContent(rawKey) {
    const key = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["decrypt"]);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(ENC.iv) }, key, fromB64(ENC.ct));
    const mod = new Function(new TextDecoder().decode(plain) + "\n;return { SCREENS, CARDS };")();
    SCREENS = mod.SCREENS; CARDS = mod.CARDS;
  }

  function currentPeriod() { return Math.floor((Date.now() - ENC.epoch) / ENC.periodMs); }

  async function unlockWith(pw) {
    const i = currentPeriod();
    const w = ENC.wraps[i];
    if (!w) throw new Error("expired");
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(normalizePw(pw)), "PBKDF2", false, ["deriveKey"]);
    const kek = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: fromB64(w.salt), iterations: ENC.iter },
      base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const raw = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(w.iv) }, kek, fromB64(w.ct)); // falla si la contraseña no es la vigente
    await openContent(raw);
    try { sessionStorage.setItem(KEY_SLOT, toB64(raw)); } catch (e) { /* ignorar */ }
  }

  function renderGate() {
    app.className = "app theme-teal t-gate";
    const main = document.getElementById("main");
    main.innerHTML = "";
    const expired = !ENC || !ENC.wraps[currentPeriod()];
    const wrap = el("section", { class: "screen gate" }, titleBlock("Acceso") +
      `<form class="gate-form" autocomplete="off">
         <label for="pw"><b>Contraseña</b><span>Introduce la contraseña del estudio</span></label>
         <input id="pw" class="code-input" type="password" autocomplete="current-password" spellcheck="false" ${expired ? "disabled" : ""}>
         <p class="gate-msg" role="alert">${expired ? "El periodo de acceso configurado ha terminado. Hay que generar una versión nueva de la app." : ""}</p>
       </form>`);
    const form = wrap.querySelector("form");
    const input = wrap.querySelector("#pw");
    const msg = wrap.querySelector(".gate-msg");
    const btn = button("Entrar", "teal", () => form.requestSubmit());
    btn.disabled = expired;
    form.appendChild(btn);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!input.value.trim()) { input.focus(); return; }
      btn.disabled = true; msg.textContent = "Comprobando…";
      try { await unlockWith(input.value); start(); }
      catch (err) {
        btn.disabled = false; input.value = ""; input.focus();
        msg.textContent = err.message === "expired" ? "El periodo de acceso configurado ha terminado." : "Contraseña incorrecta o caducada.";
      }
    });
    main.appendChild(wrap);
    document.getElementById("footer").hidden = false;
    document.title = "DIGISAM · Acceso";
    setTimeout(() => input.focus(), 50);
  }

  function start() {
    if (new URLSearchParams(location.search).has("nuevo")) { clearSaved(); history.replaceState(null, "", location.pathname); }
    load();
    if (state.idx >= SCREENS.length) state = freshState();
    render();
  }

  (async () => {
    if (!ENC || !window.crypto || !crypto.subtle) {
      document.getElementById("main").innerHTML = "<p>Este navegador no permite abrir la aplicación (se necesita https y un navegador actualizado).</p>";
      return;
    }
    let k = null;
    try { k = sessionStorage.getItem(KEY_SLOT); } catch (e) { /* ignorar */ }
    if (k) {
      try { await openContent(fromB64(k)); start(); return; } catch (e) { try { sessionStorage.removeItem(KEY_SLOT); } catch (_) {} }
    }
    renderGate();
  })();
})();
