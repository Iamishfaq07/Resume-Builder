/* ===== ResumeForge — app logic ===== */
(function () {
  "use strict";

  const STORAGE_KEY = "resumeforge.v3";
  const THEME_KEY = "resumeforge.theme";

  const TEMPLATES = [
    { id: "modern",    name: "Modern" },
    { id: "faang",     name: "FAANG" },
    { id: "classic",   name: "Classic" },
    { id: "sidebar",   name: "Sidebar" },
    { id: "minimal",   name: "Minimal" },
    { id: "elegant",   name: "Elegant" },
    { id: "bold",      name: "Bold" },
    { id: "executive", name: "Executive" },
    { id: "creative",  name: "Creative" },
    { id: "tech",      name: "Tech (Dark)" },
    { id: "compact",   name: "Compact" },
    { id: "academic",  name: "Academic" },
  ];

  const ACCENTS = ["#4f46e5", "#0d9488", "#7c3aed", "#e11d48", "#d97706", "#0f172a"];

  const STD_SECTIONS = ["summary", "experience", "education", "projects", "certifications", "skills", "languages", "interests"];
  const SECTION_LABELS = {
    summary: "Summary", experience: "Experience", education: "Education", projects: "Projects",
    certifications: "Certifications", skills: "Skills", languages: "Languages", interests: "Interests",
  };
  const SIDEBAR_SIDE_KEYS = ["skills", "languages", "certifications", "interests"];
  const COMPACT_SIDE_KEYS = ["skills", "education", "certifications", "languages", "interests"];

  const SECTIONS = {
    experience: {
      fields: [
        { key: "role", label: "Job title", ph: "Software Engineer", w: 2 },
        { key: "company", label: "Company", ph: "Acme Corp", w: 1 },
        { key: "location", label: "Location", ph: "Remote", w: 1 },
        { key: "start", label: "Start", ph: "Jan 2022", w: 1 },
        { key: "end", label: "End", ph: "Present", w: 1 },
        { key: "desc", label: "Description (one bullet per line)", ph: "Built X that improved Y by 30%\nLed a team of 4 engineers", w: 2, type: "textarea" },
      ],
      title: (e) => e.role || e.company || "New experience",
    },
    education: {
      fields: [
        { key: "degree", label: "Degree / Program", ph: "B.Sc. Computer Science", w: 2 },
        { key: "school", label: "School", ph: "State University", w: 1 },
        { key: "location", label: "Location", ph: "Boston, MA", w: 1 },
        { key: "start", label: "Start", ph: "2018", w: 1 },
        { key: "end", label: "End", ph: "2022", w: 1 },
        { key: "desc", label: "Details (optional, one per line)", ph: "GPA 3.8/4.0", w: 2, type: "textarea" },
      ],
      title: (e) => e.degree || e.school || "New education",
    },
    projects: {
      fields: [
        { key: "name", label: "Project name", ph: "Open Source CRM", w: 1 },
        { key: "link", label: "Link (optional)", ph: "github.com/me/project", w: 1 },
        { key: "desc", label: "Description (one bullet per line)", ph: "What it does and what you used", w: 2, type: "textarea" },
      ],
      title: (e) => e.name || "New project",
    },
    certifications: {
      fields: [
        { key: "name", label: "Certification", ph: "AWS Solutions Architect", w: 2 },
        { key: "issuer", label: "Issuer", ph: "Amazon", w: 1 },
        { key: "year", label: "Year", ph: "2024", w: 1 },
      ],
      title: (e) => e.name || "New certification",
    },
  };

  const CUSTOM_FIELDS = [
    { key: "heading", label: "Heading", ph: "Employee of the Year", w: 2 },
    { key: "sub", label: "Subheading (optional)", ph: "Acme Corp", w: 1 },
    { key: "dates", label: "Date (optional)", ph: "2024", w: 1 },
    { key: "desc", label: "Description (one bullet per line)", ph: "Details…", w: 2, type: "textarea" },
  ];

  /* ---------------- State: doc (single resume) + store (list of docs) ---------------- */

  function defaultDoc(name) {
    return {
      name: name || "My Resume",
      template: "modern",
      accent: "#4f46e5",
      font: "sans",
      size: "normal",
      paperSize: "a4",
      photo: "",
      sectionOrder: STD_SECTIONS.slice(),
      show: { summary: true, experience: true, education: true, projects: true, certifications: true, skills: true, languages: true, interests: true },
      personal: { name: "", title: "", email: "", phone: "", location: "", website: "", summary: "" },
      experience: [], education: [], projects: [], certifications: [],
      customSections: [],
      skills: "", languages: "", interests: "",
    };
  }

  function defaultStore() {
    return { activeId: "r1", docs: { r1: defaultDoc("My Resume") } };
  }

  let store = loadStore();
  let zoom = 1;
  let isRestoring = false;
  const history = {}; // docId -> { stack: [json,...], index }
  const state = () => store.docs[store.activeId];

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return migrate(JSON.parse(raw));
      const v2 = localStorage.getItem("resumeforge.v2");
      if (v2) return migrate(JSON.parse(v2));
      const v1 = localStorage.getItem("resumeforge.v1");
      if (v1) {
        const doc = Object.assign(defaultDoc("My Resume"), JSON.parse(v1));
        return migrate({ activeId: "r1", docs: { r1: doc } });
      }
    } catch (_) {}
    return defaultStore();
  }

  function migrate(s) {
    for (const id of Object.keys(s.docs || {})) {
      const base = defaultDoc();
      s.docs[id] = Object.assign(base, s.docs[id]);
      const doc = s.docs[id];
      doc.show = Object.assign(base.show, doc.show || {});
      doc.personal = Object.assign(base.personal, doc.personal || {});
      doc.sectionOrder = Array.isArray(doc.sectionOrder) && doc.sectionOrder.length ? doc.sectionOrder : STD_SECTIONS.slice();
      if (!Array.isArray(doc.customSections)) doc.customSections = [];
      // Ensure any custom sections referenced still have an order entry.
      doc.customSections.forEach((cs) => {
        const key = "custom:" + cs.id;
        if (!doc.sectionOrder.includes(key)) doc.sectionOrder.push(key);
        if (typeof cs.show !== "boolean") cs.show = true;
        if (!Array.isArray(cs.items)) cs.items = [];
      });
      // Drop stale custom refs.
      doc.sectionOrder = doc.sectionOrder.filter((k) => !k.startsWith("custom:") || doc.customSections.some((cs) => "custom:" + cs.id === k));
      // Ensure every standard section is present in the order.
      STD_SECTIONS.forEach((k) => { if (!doc.sectionOrder.includes(k)) doc.sectionOrder.push(k); });
      ["experience", "education", "projects", "certifications"].forEach((k) => { if (!Array.isArray(doc[k])) doc[k] = []; });
    }
    if (!s.docs || !Object.keys(s.docs).length) return defaultStore();
    if (!s.activeId || !s.docs[s.activeId]) s.activeId = Object.keys(s.docs)[0];
    return s;
  }

  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); flashSaved(); } catch (_) {}
      if (!isRestoring) pushSnapshot(store.activeId);
    }, 300);
  }

  let flashTimer = null;
  function flashSaved() {
    const el = document.getElementById("save-status");
    el.textContent = "✓ Saved just now";
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => { el.textContent = "✓ Everything you type is saved automatically in your browser."; }, 2000);
  }

  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const splitList = (s) => String(s || "").split(",").map((x) => x.trim()).filter(Boolean);
  const splitLines = (s) => String(s || "").split("\n").map((x) => x.trim().replace(/^[-•*]\s*/, "")).filter(Boolean);

  /* ---------------- Undo / redo ---------------- */

  function ensureHistory(id) {
    if (!history[id]) history[id] = { stack: [JSON.stringify(store.docs[id])], index: 0 };
    return history[id];
  }

  function pushSnapshot(id) {
    const h = ensureHistory(id);
    const cur = JSON.stringify(store.docs[id]);
    if (cur === h.stack[h.index]) return;
    h.stack = h.stack.slice(0, h.index + 1);
    h.stack.push(cur);
    h.index++;
    if (h.stack.length > 40) { h.stack.shift(); h.index--; }
    updateUndoRedoButtons();
  }

  function restoreSnapshot(json) {
    isRestoring = true;
    store.docs[store.activeId] = JSON.parse(json);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch (_) {}
    reloadUI();
    isRestoring = false;
  }

  function undo() {
    const h = ensureHistory(store.activeId);
    if (h.index <= 0) return;
    h.index--;
    restoreSnapshot(h.stack[h.index]);
    updateUndoRedoButtons();
  }

  function redo() {
    const h = ensureHistory(store.activeId);
    if (h.index >= h.stack.length - 1) return;
    h.index++;
    restoreSnapshot(h.stack[h.index]);
    updateUndoRedoButtons();
  }

  function updateUndoRedoButtons() {
    const h = ensureHistory(store.activeId);
    document.getElementById("btn-undo").disabled = h.index <= 0;
    document.getElementById("btn-redo").disabled = h.index >= h.stack.length - 1;
  }

  /* ---------------- Theme (app UI, independent of resume) ---------------- */

  function applyTheme(mode) {
    if (mode === "dark") document.documentElement.dataset.theme = "dark";
    else if (mode === "light") document.documentElement.dataset.theme = "light";
    else delete document.documentElement.dataset.theme;
    document.getElementById("btn-theme").textContent = isDark() ? "☀️" : "🌙";
  }
  function isDark() {
    return document.documentElement.dataset.theme === "dark" ||
      (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
  }
  function bindTheme() {
    applyTheme(localStorage.getItem(THEME_KEY) || "");
    document.getElementById("btn-theme").addEventListener("click", () => {
      const next = isDark() ? "light" : "dark";
      localStorage.setItem(THEME_KEY, next);
      applyTheme(next);
    });
  }

  /* ---------------- Personal fields ---------------- */

  const PERSONAL_MAP = {
    "f-name": "name", "f-title": "title", "f-email": "email", "f-phone": "phone",
    "f-location": "location", "f-website": "website", "f-summary": "summary",
  };

  function bindPersonal() {
    for (const [id, key] of Object.entries(PERSONAL_MAP)) {
      const el = document.getElementById(id);
      el.addEventListener("input", () => { state().personal[key] = el.value; save(); renderPreview(); renderAts(); });
    }
    for (const [id, key] of [["f-skills", "skills"], ["f-languages", "languages"], ["f-interests", "interests"]]) {
      const el = document.getElementById(id);
      el.addEventListener("input", () => { state()[key] = el.value; save(); renderPreview(); renderAts(); });
    }
  }

  function refreshPersonalInputs() {
    const doc = state();
    for (const [id, key] of Object.entries(PERSONAL_MAP)) document.getElementById(id).value = doc.personal[key] || "";
    document.getElementById("f-skills").value = doc.skills || "";
    document.getElementById("f-languages").value = doc.languages || "";
    document.getElementById("f-interests").value = doc.interests || "";
  }

  /* ---------------- Repeatable sections (experience/education/projects/certs) ---------------- */

  function renderSection(section) {
    const cfg = SECTIONS[section];
    const doc = state();
    const list = document.getElementById("list-" + section);
    list.innerHTML = "";
    doc[section].forEach((entry, i) => {
      list.appendChild(buildEntryCard(cfg.fields, entry, cfg.title(entry), {
        canUp: i > 0, canDown: i < doc[section].length - 1,
        onUp: () => move(section, i, -1), onDown: () => move(section, i, 1),
        onDelete: () => { doc[section].splice(i, 1); save(); renderSection(section); renderPreview(); renderAts(); },
        onChange: (headEl) => { headEl.textContent = cfg.title(entry); save(); renderPreview(); renderAts(); },
      }));
    });
  }

  function buildEntryCard(fields, entry, titleText, handlers) {
    const card = document.createElement("div");
    card.className = "entry-card";
    const head = document.createElement("div");
    head.className = "entry-head";
    head.innerHTML = `<strong>${esc(titleText)}</strong>`;
    const actions = document.createElement("div");
    actions.className = "entry-actions";
    actions.innerHTML = `
      <button title="Move up" ${handlers.canUp ? "" : "disabled"}>↑</button>
      <button title="Move down" ${handlers.canDown ? "" : "disabled"}>↓</button>
      <button class="del" title="Delete">✕</button>`;
    const [up, down, del] = actions.querySelectorAll("button");
    up.onclick = handlers.onUp; down.onclick = handlers.onDown; del.onclick = handlers.onDelete;
    head.appendChild(actions);
    card.appendChild(head);

    const grid = document.createElement("div");
    grid.className = "grid-2";
    fields.forEach((f) => {
      const wrap = document.createElement("div");
      wrap.className = "field";
      if (f.w === 2) wrap.style.gridColumn = "1 / -1";
      const lab = document.createElement("label");
      lab.textContent = f.label;
      const input = document.createElement(f.type === "textarea" ? "textarea" : "input");
      if (f.type === "textarea") input.rows = 3;
      input.placeholder = f.ph || "";
      input.value = entry[f.key] || "";
      input.addEventListener("input", () => { entry[f.key] = input.value; handlers.onChange(head.querySelector("strong")); });
      wrap.append(lab, input);
      grid.appendChild(wrap);
    });
    card.appendChild(grid);
    return card;
  }

  function move(section, i, dir) {
    const arr = state()[section]; const j = i + dir;
    if (j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    save(); renderSection(section); renderPreview();
  }

  function bindAddButtons() {
    document.querySelectorAll("[data-add]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const section = btn.dataset.add;
        const blank = {};
        SECTIONS[section].fields.forEach((f) => (blank[f.key] = ""));
        state()[section].push(blank);
        save(); renderSection(section); renderPreview(); renderAts();
      });
    });
  }

  /* ---------------- Custom sections ---------------- */

  function renderCustomSectionsPanels() {
    const host = document.getElementById("custom-sections-host");
    host.innerHTML = "";
    state().customSections.forEach((cs) => {
      const panel = document.createElement("div");
      panel.className = "panel";
      panel.dataset.customPanel = cs.id;

      const titleRow = document.createElement("div");
      titleRow.className = "panel-title custom-section-title-row";
      const titleInput = document.createElement("input");
      titleInput.value = cs.title || "Custom section";
      titleInput.addEventListener("input", () => {
        cs.title = titleInput.value;
        save(); renderLayoutList(); renderPreview();
      });
      titleRow.append("✨", titleInput);
      panel.appendChild(titleRow);

      const list = document.createElement("div");
      list.className = "entry-list";
      const renderItems = () => {
        list.innerHTML = "";
        cs.items.forEach((item, i) => {
          list.appendChild(buildEntryCard(CUSTOM_FIELDS, item, item.heading || "New entry", {
            canUp: i > 0, canDown: i < cs.items.length - 1,
            onUp: () => { const a = cs.items; [a[i - 1], a[i]] = [a[i], a[i - 1]]; save(); renderItems(); renderPreview(); },
            onDown: () => { const a = cs.items; [a[i + 1], a[i]] = [a[i], a[i + 1]]; save(); renderItems(); renderPreview(); },
            onDelete: () => { cs.items.splice(i, 1); save(); renderItems(); renderPreview(); },
            onChange: (headEl) => { headEl.textContent = item.heading || "New entry"; save(); renderPreview(); },
          }));
        });
      };
      renderItems();
      panel.appendChild(list);

      const addBtn = document.createElement("button");
      addBtn.className = "btn add";
      addBtn.textContent = "+ Add entry";
      addBtn.onclick = () => {
        cs.items.push({ heading: "", sub: "", dates: "", desc: "" });
        save(); renderItems(); renderPreview();
      };
      panel.appendChild(addBtn);
      host.appendChild(panel);
    });
  }

  function addCustomSection() {
    const title = prompt("Name this section (e.g. Awards, Publications, Volunteer Work):", "Awards");
    if (!title || !title.trim()) return;
    const doc = state();
    const id = "c" + Date.now();
    doc.customSections.push({ id, title: title.trim(), show: true, items: [] });
    doc.sectionOrder.push("custom:" + id);
    save(); renderLayoutList(); renderCustomSectionsPanels(); renderPreview();
  }

  function deleteCustomSection(id) {
    const doc = state();
    if (!confirm("Delete this section and all its entries?")) return;
    doc.customSections = doc.customSections.filter((cs) => cs.id !== id);
    doc.sectionOrder = doc.sectionOrder.filter((k) => k !== "custom:" + id);
    save(); renderLayoutList(); renderCustomSectionsPanels(); renderPreview();
  }

  /* ---------------- Layout panel: order + show/hide ---------------- */

  function sectionLabel(key) {
    if (key.startsWith("custom:")) {
      const id = key.slice(7);
      const cs = state().customSections.find((c) => c.id === id);
      return cs ? cs.title : "Custom";
    }
    return SECTION_LABELS[key] || key;
  }

  function sectionShow(key) {
    if (key.startsWith("custom:")) {
      const cs = state().customSections.find((c) => "custom:" + c.id === key);
      return cs ? cs.show !== false : true;
    }
    return state().show[key] !== false;
  }

  function setSectionShow(key, val) {
    if (key.startsWith("custom:")) {
      const cs = state().customSections.find((c) => "custom:" + c.id === key);
      if (cs) cs.show = val;
    } else {
      state().show[key] = val;
    }
  }

  function renderLayoutList() {
    const doc = state();
    const wrap = document.getElementById("layout-list");
    wrap.innerHTML = "";
    doc.sectionOrder.forEach((key, i) => {
      const row = document.createElement("div");
      row.className = "layout-row" + (sectionShow(key) ? "" : " hidden-section");
      const isCustom = key.startsWith("custom:");
      row.innerHTML = `
        <input type="checkbox" ${sectionShow(key) ? "checked" : ""} title="Show in resume">
        <span class="name">${esc(sectionLabel(key))}</span>
        <div class="move-btns">
          <button title="Move up" ${i === 0 ? "disabled" : ""}>↑</button>
          <button title="Move down" ${i === doc.sectionOrder.length - 1 ? "disabled" : ""}>↓</button>
        </div>
        ${isCustom ? `<button class="del-custom" title="Delete section">🗑</button>` : ""}
      `;
      row.querySelector('input[type="checkbox"]').addEventListener("change", (e) => {
        setSectionShow(key, e.target.checked);
        row.classList.toggle("hidden-section", !e.target.checked);
        save(); renderPreview();
      });
      const [up, down] = row.querySelectorAll(".move-btns button");
      up.addEventListener("click", () => { moveSectionOrder(i, -1); });
      down.addEventListener("click", () => { moveSectionOrder(i, 1); });
      if (isCustom) row.querySelector(".del-custom").addEventListener("click", () => deleteCustomSection(key.slice(7)));
      wrap.appendChild(row);
    });
  }

  function moveSectionOrder(i, dir) {
    const doc = state(); const j = i + dir;
    if (j < 0 || j >= doc.sectionOrder.length) return;
    [doc.sectionOrder[i], doc.sectionOrder[j]] = [doc.sectionOrder[j], doc.sectionOrder[i]];
    save(); renderLayoutList(); renderPreview();
  }

  /* ---------------- Template & style pickers ---------------- */

  function renderTemplatePicker() {
    const grid = document.getElementById("template-grid");
    grid.innerHTML = "";
    TEMPLATES.forEach((t) => {
      const card = document.createElement("div");
      card.className = "template-card" + (state().template === t.id ? " active" : "");
      card.setAttribute("role", "button");
      card.tabIndex = 0;
      card.innerHTML = `<button type="button" class="preview-eye" title="Preview ${esc(t.name)}">🔍</button><div class="template-thumb thumb-${t.id}"></div>${t.name}`;
      const apply = () => { state().template = t.id; save(); renderTemplatePicker(); renderPreview(); };
      card.onclick = apply;
      card.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); apply(); } };
      card.querySelector(".preview-eye").addEventListener("click", (e) => { e.stopPropagation(); openTemplatePreview(t.id); });
      grid.appendChild(card);
    });
  }

  function renderSwatches() {
    const wrap = document.getElementById("swatches");
    wrap.innerHTML = "";
    ACCENTS.forEach((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "swatch" + (state().accent === c ? " active" : "");
      b.style.background = c; b.title = c;
      b.onclick = () => { state().accent = c; save(); renderSwatches(); renderPreview(); };
      wrap.appendChild(b);
    });
    document.getElementById("accent-custom").value = state().accent;
  }

  function bindStyleControls() {
    document.getElementById("accent-custom").addEventListener("input", (e) => {
      state().accent = e.target.value; save(); renderSwatches(); renderPreview();
    });
    document.getElementById("font-select").addEventListener("change", (e) => { state().font = e.target.value; save(); renderPreview(); });
    document.getElementById("size-select").addEventListener("change", (e) => { state().size = e.target.value; save(); renderPreview(); });
    document.getElementById("paper-select").addEventListener("change", (e) => { state().paperSize = e.target.value; save(); renderPreview(); });

    const showPhoto = document.getElementById("show-photo");
    const picker = document.getElementById("photo-picker");
    const clearBtn = document.getElementById("btn-photo-clear");
    const fileInput = document.getElementById("photo-file");
    document.getElementById("btn-photo-choose").addEventListener("click", () => fileInput.click());
    showPhoto.addEventListener("change", () => {
      picker.hidden = !showPhoto.checked;
      clearBtn.hidden = !showPhoto.checked || !state().photo;
      if (!showPhoto.checked) { state().photo = ""; save(); }
      renderPreview();
    });
    fileInput.addEventListener("change", async () => {
      const f = fileInput.files[0]; if (!f) return;
      if (f.size > 2 * 1024 * 1024) { alert("Please pick a photo under 2 MB."); return; }
      const reader = new FileReader();
      reader.onload = () => { state().photo = reader.result; clearBtn.hidden = false; save(); renderPreview(); };
      reader.readAsDataURL(f);
      fileInput.value = "";
    });
    clearBtn.addEventListener("click", () => { state().photo = ""; clearBtn.hidden = true; save(); renderPreview(); });
  }

  function refreshStyleControls() {
    const doc = state();
    document.getElementById("font-select").value = doc.font;
    document.getElementById("size-select").value = doc.size;
    document.getElementById("paper-select").value = doc.paperSize || "a4";
    const showPhoto = document.getElementById("show-photo");
    showPhoto.checked = !!doc.photo;
    document.getElementById("photo-picker").hidden = !showPhoto.checked;
    document.getElementById("btn-photo-clear").hidden = !doc.photo;
  }

  /* ---------------- Preview rendering ---------------- */

  function contactHTML(p) {
    const bits = [p.email, p.phone, p.location, p.website].filter(Boolean);
    return bits.length ? `<div class="r-contact">${bits.map((b) => `<span>${esc(b)}</span>`).join("")}</div>` : "";
  }
  function photoHTML(doc) {
    return doc.photo ? `<img class="r-photo" src="${esc(doc.photo)}" alt="">` : "";
  }
  function entryHTML(top, dates, sub, descLines) {
    let h = `<div class="r-entry"><div class="r-entry-top"><span class="r-role">${esc(top)}</span>`;
    if (dates) h += `<span class="r-dates">${esc(dates)}</span>`;
    h += `</div>`;
    if (sub) h += `<div class="r-sub">${esc(sub)}</div>`;
    if (descLines.length === 1) h += `<p class="r-desc-p">${esc(descLines[0])}</p>`;
    else if (descLines.length > 1) h += `<ul class="r-desc">${descLines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>`;
    h += `</div>`;
    return h;
  }
  function sectionHTML(title, inner) {
    return inner ? `<section class="r-section"><h3 class="r-h">${esc(title)}</h3>${inner}</section>` : "";
  }

  function buildSectionMap(doc) {
    const p = doc.personal; const s = {};

    s.summary = doc.show.summary && p.summary ? sectionHTML("Summary", `<p class="r-summary">${esc(p.summary)}</p>`) : "";

    s.experience = !doc.show.experience ? "" : sectionHTML("Experience",
      doc.experience.filter((e) => e.role || e.company)
        .map((e) => entryHTML(e.role || e.company, [e.start, e.end].filter(Boolean).join(" – "),
          [e.role ? e.company : "", e.location].filter(Boolean).join(" · "), splitLines(e.desc))).join("") || "");

    s.education = !doc.show.education ? "" : sectionHTML("Education",
      doc.education.filter((e) => e.degree || e.school)
        .map((e) => entryHTML(e.degree || e.school, [e.start, e.end].filter(Boolean).join(" – "),
          [e.degree ? e.school : "", e.location].filter(Boolean).join(" · "), splitLines(e.desc))).join("") || "");

    s.projects = !doc.show.projects ? "" : sectionHTML("Projects",
      doc.projects.filter((e) => e.name || e.desc)
        .map((e) => entryHTML(e.name || "Project", "", e.link || "", splitLines(e.desc))).join("") || "");

    s.certifications = !doc.show.certifications ? "" : sectionHTML("Certifications",
      doc.certifications.filter((e) => e.name)
        .map((e) => entryHTML(e.name, e.year || "", e.issuer || "", [])).join("") || "");

    const skills = splitList(doc.skills);
    s.skills = doc.show.skills && skills.length ? sectionHTML("Skills", `<ul class="r-chips">${skills.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`) : "";

    const langs = splitList(doc.languages);
    s.languages = doc.show.languages && langs.length ? sectionHTML("Languages", `<ul class="r-plainlist">${langs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`) : "";

    const interests = splitList(doc.interests);
    s.interests = doc.show.interests && interests.length ? sectionHTML("Interests", `<ul class="r-plainlist">${interests.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`) : "";

    doc.customSections.forEach((cs) => {
      if (!cs.show) { s["custom:" + cs.id] = ""; return; }
      const inner = cs.items.filter((it) => it.heading || it.desc)
        .map((it) => entryHTML(it.heading || "", it.dates || "", it.sub || "", splitLines(it.desc))).join("");
      s["custom:" + cs.id] = sectionHTML(cs.title || "Section", inner);
    });

    return s;
  }

  function assemble(s, keys) { return keys.map((k) => s[k] || "").join(""); }

  function docHasContent(doc) {
    const p = doc.personal;
    return !!(p.name || p.title || p.summary || doc.experience.length ||
      doc.education.length || doc.projects.length || doc.skills || doc.customSections.length);
  }

  // Pure: builds the sheet's inner HTML for any doc-shaped object. Used by both
  // the live preview and the template preview modal.
  function buildSheetHTML(doc) {
    const p = doc.personal;
    if (!docHasContent(doc)) {
      return `<div class="r-empty">Your resume preview will appear here.<br>Start on the left, or click <strong>Import</strong> to bring in an existing one. ✍️</div>`;
    }

    const s = buildSectionMap(doc);
    const isSidebar = doc.template === "sidebar";
    const isCompact = doc.template === "compact";
    const header = `
      <header class="r-header">
        ${photoHTML(doc)}
        <h1 class="r-name">${esc(p.name || "Your Name")}</h1>
        ${p.title ? `<p class="r-title">${esc(p.title)}</p>` : ""}
        ${isSidebar ? "" : contactHTML(p)}
      </header>`;

    let body;
    if (isSidebar) {
      const mainKeys = doc.sectionOrder.filter((k) => !SIDEBAR_SIDE_KEYS.includes(k));
      const contact = contactHTML(p) ? sectionHTML("Contact", contactHTML(p)) : "";
      const side = SIDEBAR_SIDE_KEYS.map((k) => s[k] || "").join("");
      body = `<div class="r-body"><aside class="r-side">${contact}${side}</aside><div class="r-main">${assemble(s, mainKeys)}</div></div>`;
    } else if (isCompact) {
      const mainKeys = doc.sectionOrder.filter((k) => !COMPACT_SIDE_KEYS.includes(k));
      const side = COMPACT_SIDE_KEYS.map((k) => s[k] || "").join("");
      body = `<div class="r-body"><div class="r-main">${assemble(s, mainKeys)}</div><div class="r-side">${side}</div></div>`;
    } else {
      body = `<div class="r-body">${assemble(s, doc.sectionOrder)}</div>`;
    }
    return header + body;
  }

  function applySheetClass(el, doc) {
    el.className = `sheet template-${doc.template} font-${doc.font} size-${doc.size}` + (doc.paperSize === "letter" ? " paper-letter" : "");
    el.style.setProperty("--accent", doc.accent);
  }

  function renderPreview() {
    const sheet = document.getElementById("resume-sheet");
    const doc = state();
    applySheetClass(sheet, doc);
    sheet.innerHTML = buildSheetHTML(doc);
    document.getElementById("preview-template-name").textContent =
      "Template: " + (TEMPLATES.find((t) => t.id === doc.template)?.name || doc.template);
  }

  /* ---------------- Sample data (used for template previews when the current resume is empty) ---------------- */

  const SAMPLE_DOC = Object.assign(defaultDoc("Sample"), {
    personal: {
      name: "Jordan Avery", title: "Senior Product Manager",
      email: "jordan.avery@example.com", phone: "+1 415 555 0134",
      location: "Austin, TX", website: "linkedin.com/in/jordanavery",
      summary: "Product leader with 8+ years turning ambiguous problems into shipped features. Skilled at cross-functional alignment, data-informed roadmaps, and mentoring PMs.",
    },
    experience: [
      { role: "Senior Product Manager", company: "Northwind Labs", location: "Austin, TX", start: "2021", end: "Present",
        desc: "Led the launch of a self-serve onboarding flow, cutting time-to-value by 35%\nGrew a 0→1 product line to $2M ARR in 18 months\nManaged a team of 3 PMs across two squads" },
      { role: "Product Manager", company: "Brightline", location: "Remote", start: "2018", end: "2021",
        desc: "Shipped 20+ releases with a 92% on-time delivery rate\nPartnered with design and engineering to reduce churn by 12%" },
    ],
    education: [{ degree: "B.S. Business Administration", school: "University of Texas at Austin", location: "", start: "2014", end: "2018", desc: "" }],
    projects: [{ name: "Roadmap Radar", link: "github.com/jordanavery/roadmap-radar", desc: "An open-source tool for visualizing product roadmaps across teams" }],
    certifications: [{ name: "Certified Scrum Product Owner", issuer: "Scrum Alliance", year: "2022" }],
    skills: "Product Strategy, Roadmapping, SQL, A/B Testing, Figma, Stakeholder Management, Agile",
    languages: "English (Native), French (Conversational)",
    interests: "Trail running, Woodworking",
  });

  /* ---------------- Template preview modal ---------------- */

  function openTemplatePreview(templateId) {
    const base = docHasContent(state()) ? state() : SAMPLE_DOC;
    const previewDoc = Object.assign({}, base, { template: templateId });
    const sheet = document.getElementById("template-preview-sheet");
    applySheetClass(sheet, previewDoc);
    sheet.innerHTML = buildSheetHTML(previewDoc);
    document.getElementById("template-preview-name").textContent =
      "Preview: " + (TEMPLATES.find((t) => t.id === templateId)?.name || templateId);
    document.getElementById("template-preview-note").textContent = base === SAMPLE_DOC
      ? "Showing sample content since your resume is still empty — fill it in and this preview will use your own data."
      : "Showing your current resume in this template.";
    document.getElementById("template-preview-modal").dataset.templateId = templateId;
    document.getElementById("template-preview-modal").hidden = false;
  }

  function closeTemplatePreview() { document.getElementById("template-preview-modal").hidden = true; }

  function bindTemplatePreview() {
    const modal = document.getElementById("template-preview-modal");
    document.getElementById("btn-template-preview-close").addEventListener("click", closeTemplatePreview);
    document.getElementById("btn-template-preview-cancel").addEventListener("click", closeTemplatePreview);
    modal.addEventListener("click", (e) => { if (e.target === modal) closeTemplatePreview(); });
    document.getElementById("btn-template-preview-use").addEventListener("click", () => {
      const id = modal.dataset.templateId;
      if (id) { state().template = id; save(); renderTemplatePicker(); renderPreview(); }
      closeTemplatePreview();
    });
  }

  /* ---------------- ATS check ---------------- */

  function runAts() {
    const doc = state(); const p = doc.personal;
    const checks = [];
    const c = (ok, level, text) => checks.push({ ok, level, text });

    c(!!p.name, "fail", p.name ? "Name is set" : "Add your full name");
    c(!!p.email, "fail", p.email ? "Email is set" : "Add an email address");
    c(!!p.phone, "warn", p.phone ? "Phone number is set" : "Add a phone number");
    c(!!p.location, "warn", p.location ? "Location is set" : "Add a location (city, country)");
    c((p.summary || "").length >= 80, "warn",
      (p.summary || "").length >= 80 ? "Summary is a solid length" : "Write a 2–4 sentence summary (80+ chars)");

    const skillCount = splitList(doc.skills).length;
    c(skillCount >= 6, "warn", skillCount >= 6 ? `${skillCount} skills listed` : `List at least 6 relevant skills (${skillCount} so far)`);

    const expFilled = doc.experience.filter((e) => e.role || e.company).length;
    c(expFilled > 0, "fail", expFilled > 0 ? "Experience section has entries" : "Add at least one experience entry");
    c(doc.experience.some((e) => splitLines(e.desc).length >= 2), "warn",
      doc.experience.some((e) => splitLines(e.desc).length >= 2) ? "Experience bullets look good" : "Add 2+ bullet points per experience");
    c(doc.experience.some((e) => /\d/.test(e.desc || "")), "warn",
      doc.experience.some((e) => /\d/.test(e.desc || "")) ? "Uses measurable results (numbers)" : "Quantify achievements (e.g. \"reduced X by 30%\")");
    c(doc.education.filter((e) => e.degree || e.school).length > 0, "warn",
      doc.education.filter((e) => e.degree || e.school).length > 0 ? "Education is filled in" : "Add your education");

    const contactBits = [p.email, p.phone, p.location, p.website].filter(Boolean).length;
    c(contactBits >= 3, "warn", contactBits >= 3 ? "Contact info is complete" : "Add more contact info (email + phone + location)");

    return checks;
  }

  function renderAts() {
    const checks = runAts();
    const passed = checks.filter((x) => x.ok).length;
    const pct = Math.round((passed / checks.length) * 100);
    const score = document.getElementById("ats-score");
    score.textContent = pct + "%";
    score.className = "ats-score " + (pct >= 80 ? "good" : pct >= 55 ? "ok" : "bad");
    document.getElementById("ats-list").innerHTML = checks.map((chk) => {
      const cls = chk.ok ? "pass" : chk.level;
      const icon = chk.ok ? "✓" : (chk.level === "fail" ? "✕" : "!");
      return `<li class="${cls}"><span>${icon}</span> ${esc(chk.text)}</li>`;
    }).join("");
  }

  /* ---------------- Resumes dropdown ---------------- */

  function renderResumesMenu() {
    document.getElementById("resume-current").textContent = state().name || "Untitled";
    const dd = document.getElementById("resumes-dropdown");
    const ids = Object.keys(store.docs);
    let html = "";
    ids.forEach((id) => {
      const doc = store.docs[id];
      const active = id === store.activeId;
      html += `<button class="dropdown-item ${active ? "active" : ""}" data-switch="${id}">
        <span>${esc(doc.name || "Untitled")}<br><small>${esc(doc.personal.name || "no name yet")}</small></span>
        <span class="item-actions">
          <button data-rename="${id}" title="Rename">✎</button>
          ${ids.length > 1 ? `<button data-delete="${id}" title="Delete">🗑</button>` : ""}
        </span>
      </button>`;
    });
    html += `<div class="dropdown-sep"></div>
      <button class="dropdown-item" data-new="1">➕ Add new resume</button>
      <button class="dropdown-item" data-duplicate="1">📄 Duplicate current</button>`;
    dd.innerHTML = html;

    dd.querySelectorAll("[data-switch]").forEach((btn) => btn.addEventListener("click", (e) => {
      if (e.target.closest("[data-rename], [data-delete]")) return;
      store.activeId = btn.dataset.switch;
      save(); ensureHistory(store.activeId); reloadUI(); dd.hidden = true;
    }));
    dd.querySelectorAll("[data-rename]").forEach((btn) => btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.dataset.rename;
      const nn = prompt("Rename resume:", store.docs[id].name);
      if (nn && nn.trim()) { store.docs[id].name = nn.trim(); save(); renderResumesMenu(); }
    }));
    dd.querySelectorAll("[data-delete]").forEach((btn) => btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.dataset.delete;
      if (!confirm(`Delete "${store.docs[id].name}"?`)) return;
      delete store.docs[id]; delete history[id];
      if (store.activeId === id) store.activeId = Object.keys(store.docs)[0];
      save(); reloadUI(); renderResumesMenu();
    }));
    dd.querySelector("[data-new]")?.addEventListener("click", () => {
      const id = "r" + Date.now();
      store.docs[id] = defaultDoc("Untitled Resume");
      store.activeId = id; save(); ensureHistory(id); reloadUI(); dd.hidden = true;
    });
    dd.querySelector("[data-duplicate]")?.addEventListener("click", () => {
      const id = "r" + Date.now();
      store.docs[id] = JSON.parse(JSON.stringify(state()));
      store.docs[id].name = (store.docs[id].name || "Resume") + " (copy)";
      store.activeId = id; save(); ensureHistory(id); reloadUI(); dd.hidden = true;
    });
  }

  function bindMenus() {
    const pairs = [["btn-resumes", "resumes-dropdown"], ["btn-more", "more-dropdown"], ["btn-download", "download-dropdown"]];
    pairs.forEach(([btnId, ddId]) => {
      const btn = document.getElementById(btnId), dd = document.getElementById(ddId);
      btn.addEventListener("click", () => {
        const willOpen = dd.hidden;
        pairs.forEach(([, id2]) => { document.getElementById(id2).hidden = true; });
        dd.hidden = !willOpen;
        if (!dd.hidden && ddId === "resumes-dropdown") renderResumesMenu();
      });
    });
    document.addEventListener("click", (e) => {
      pairs.forEach(([btnId, ddId]) => {
        if (!e.target.closest(`#${btnId}`) && !e.target.closest(`#${ddId}`)) document.getElementById(ddId).hidden = true;
      });
    });
  }

  /* ---------------- Import (PDF / DOCX / RTF / TXT / JSON), with a preview step ---------------- */

  let pendingImport = null; // { kind: "parsed"|"json", fileName, text?, parsed?, data? }

  function showUploadStage(stage) {
    document.getElementById("upload-body").hidden = stage !== "body";
    document.getElementById("upload-progress").hidden = stage !== "progress";
    document.getElementById("upload-review").hidden = stage !== "review";
  }

  function openUpload() { document.getElementById("upload-modal").hidden = false; showUploadStage("body"); }
  function closeUpload() {
    document.getElementById("upload-modal").hidden = true;
    pendingImport = null;
    showUploadStage("body");
  }

  function summaryRow(label, value, full) {
    if (!value) return "";
    return `<div class="${full ? "full" : ""}"><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`;
  }

  function renderImportReview() {
    const summaryEl = document.getElementById("upload-review-summary");
    const rawWrap = document.getElementById("upload-review-rawwrap");
    const rawEl = document.getElementById("upload-review-raw");
    const lead = document.getElementById("upload-review-lead");
    const applyBtn = document.getElementById("btn-review-apply");

    if (pendingImport.kind === "json") {
      const d = pendingImport.data;
      lead.textContent = `This looks like a ResumeForge backup: "${d.name || "Untitled"}"`;
      summaryEl.innerHTML = [
        summaryRow("Resume name", d.name),
        summaryRow("Person", d.personal && d.personal.name),
        summaryRow("Template", d.template),
        summaryRow("Experience entries", String((d.experience || []).length)),
        summaryRow("Education entries", String((d.education || []).length)),
        summaryRow("Projects", String((d.projects || []).length)),
      ].join("");
      rawWrap.hidden = true;
      applyBtn.textContent = "Restore this resume";
    } else {
      const p = pendingImport.parsed.personal;
      lead.textContent = `Here's what we found in "${pendingImport.fileName}":`;
      summaryEl.innerHTML = [
        summaryRow("Name", p.name),
        summaryRow("Title", p.title),
        summaryRow("Email", p.email),
        summaryRow("Phone", p.phone),
        summaryRow("Location", p.location),
        summaryRow("Website", p.website),
        summaryRow("Summary", p.summary, true),
        summaryRow("Experience entries", String(pendingImport.parsed.experience.length)),
        summaryRow("Education entries", String(pendingImport.parsed.education.length)),
        summaryRow("Projects", String(pendingImport.parsed.projects.length)),
        summaryRow("Certifications", String(pendingImport.parsed.certifications.length)),
        summaryRow("Skills", pendingImport.parsed.skills, true),
      ].join("");
      rawWrap.hidden = false;
      rawEl.textContent = pendingImport.text.trim().slice(0, 6000) || "(no text could be extracted)";
      applyBtn.textContent = "Import as new resume";
    }
    showUploadStage("review");
  }

  function applyPendingImport() {
    if (!pendingImport) return;
    const id = "r" + Date.now();
    if (pendingImport.kind === "json") {
      store.docs[id] = Object.assign(defaultDoc(pendingImport.data.name || "Imported"), pendingImport.data);
    } else {
      const parsed = pendingImport.parsed;
      const doc = defaultDoc(pendingImport.fileName.replace(/\.(pdf|docx|rtf|txt)$/i, "") || "Imported Resume");
      Object.assign(doc.personal, parsed.personal);
      doc.experience = parsed.experience || [];
      doc.education = parsed.education || [];
      doc.projects = parsed.projects || [];
      doc.certifications = parsed.certifications || [];
      doc.skills = parsed.skills || ""; doc.languages = parsed.languages || ""; doc.interests = parsed.interests || "";
      store.docs[id] = doc;
    }
    store.activeId = id;
    save(); ensureHistory(id); reloadUI();
    closeUpload();
  }

  async function handleUploadedFile(file) {
    if (!file) return;
    showUploadStage("progress");
    try {
      if (/\.json$/i.test(file.name)) {
        const data = JSON.parse(await file.text());
        pendingImport = { kind: "json", fileName: file.name, data };
      } else {
        const { text, parsed } = await window.ResumeParser.parseFile(file);
        pendingImport = { kind: "parsed", fileName: file.name, text, parsed };
      }
      renderImportReview();
    } catch (err) {
      console.error(err);
      alert("Could not read that file: " + err.message);
      showUploadStage("body");
    }
  }

  function bindUpload() {
    const modal = document.getElementById("upload-modal");
    const drop = document.getElementById("drop-zone");
    const fileInput = document.getElementById("upload-file");
    document.getElementById("btn-upload").addEventListener("click", openUpload);
    document.getElementById("btn-upload-close").addEventListener("click", closeUpload);
    modal.addEventListener("click", (e) => { if (e.target === modal) closeUpload(); });
    document.getElementById("btn-pick-file").addEventListener("click", (e) => { e.preventDefault(); fileInput.click(); });
    drop.addEventListener("click", () => fileInput.click());
    ["dragover", "dragenter"].forEach((evt) => drop.addEventListener(evt, (e) => { e.preventDefault(); drop.classList.add("dragging"); }));
    ["dragleave", "drop"].forEach((evt) => drop.addEventListener(evt, () => drop.classList.remove("dragging")));
    drop.addEventListener("drop", (e) => { e.preventDefault(); const file = e.dataTransfer.files[0]; if (file) handleUploadedFile(file); });
    fileInput.addEventListener("change", () => {
      const file = fileInput.files[0]; fileInput.value = "";
      if (file) handleUploadedFile(file);
    });
    document.getElementById("btn-review-cancel").addEventListener("click", () => { pendingImport = null; showUploadStage("body"); });
    document.getElementById("btn-review-apply").addEventListener("click", applyPendingImport);
  }

  /* ---------------- Zoom ---------------- */
  function applyZoom() {
    document.getElementById("resume-sheet").style.transform = zoom === 1 ? "" : `scale(${zoom})`;
    document.getElementById("zoom-label").textContent = Math.round(zoom * 100) + "%";
  }

  /* ---------------- Toolbar ---------------- */

  function bindToolbar() {
    document.getElementById("btn-pdf").addEventListener("click", () => { document.getElementById("download-dropdown").hidden = true; window.print(); });

    document.getElementById("btn-docx").addEventListener("click", async () => {
      document.getElementById("download-dropdown").hidden = true;
      const btn = document.getElementById("btn-docx");
      const old = btn.textContent; btn.textContent = "Building…"; btn.disabled = true;
      try { await window.ResumeDocx.download(state()); }
      catch (err) { console.error(err); alert("DOCX export failed: " + err.message); }
      finally { btn.textContent = old; btn.disabled = false; }
    });

    document.getElementById("btn-export-json").addEventListener("click", () => {
      document.getElementById("more-dropdown").hidden = true;
      const doc = state();
      const blob = new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = (doc.personal.name || "resume").replace(/\s+/g, "-").toLowerCase() + "-resumeforge.json";
      a.click(); URL.revokeObjectURL(a.href);
    });

    document.getElementById("btn-clear").addEventListener("click", () => {
      document.getElementById("more-dropdown").hidden = true;
      if (!confirm(`Erase the current resume "${state().name}"? This cannot be undone.`)) return;
      const id = store.activeId;
      store.docs[id] = defaultDoc(state().name);
      save(); reloadUI();
    });

    document.getElementById("btn-zoom-in").addEventListener("click", () => { zoom = Math.min(1.5, zoom + 0.1); applyZoom(); });
    document.getElementById("btn-zoom-out").addEventListener("click", () => { zoom = Math.max(0.4, zoom - 0.1); applyZoom(); });

    document.getElementById("btn-undo").addEventListener("click", undo);
    document.getElementById("btn-redo").addEventListener("click", redo);
    document.addEventListener("keydown", (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    });

    document.getElementById("btn-add-custom-section").addEventListener("click", addCustomSection);
  }

  /* ---------------- Reload UI from state ---------------- */

  function reloadUI() {
    refreshPersonalInputs();
    Object.keys(SECTIONS).forEach(renderSection);
    renderCustomSectionsPanels();
    renderLayoutList();
    renderTemplatePicker();
    renderSwatches();
    refreshStyleControls();
    renderPreview();
    renderAts();
    renderResumesMenu();
    updateUndoRedoButtons();
  }

  window.addEventListener("pagehide", () => {
    if (!saveTimer) return;
    clearTimeout(saveTimer);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch (_) {}
  });

  bindTheme();
  bindPersonal();
  bindAddButtons();
  bindStyleControls();
  bindToolbar();
  bindMenus();
  bindUpload();
  bindTemplatePreview();
  ensureHistory(store.activeId);
  reloadUI();
})();
