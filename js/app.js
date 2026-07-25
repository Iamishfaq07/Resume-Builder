/* ===== ResumeForge — app logic ===== */
(function () {
  "use strict";

  const STORAGE_KEY = "resumeforge.v3";
  const THEME_KEY = "resumeforge.theme";

  const TEMPLATES = [
    { id: "modern",    name: "Modern",     tags: ["ats", "simple"] },
    { id: "faang",     name: "FAANG",      tags: ["ats", "simple"] },
    { id: "classic",   name: "Classic",    tags: ["ats", "traditional"] },
    { id: "sidebar",   name: "Sidebar",    tags: ["two-column"] },
    { id: "minimal",   name: "Minimal",    tags: ["ats", "simple"] },
    { id: "elegant",   name: "Elegant",    tags: ["traditional"] },
    { id: "bold",      name: "Bold",       tags: ["creative"] },
    { id: "executive", name: "Executive",  tags: ["traditional"] },
    { id: "creative",  name: "Creative",   tags: ["creative"] },
    { id: "tech",      name: "Tech (Dark)", tags: ["dark", "creative"] },
    { id: "compact",   name: "Compact",    tags: ["two-column", "ats"] },
    { id: "academic",  name: "Academic",   tags: ["traditional", "ats"] },
  ];
  const TEMPLATE_TAG_LABELS = {
    ats: "ATS-friendly", simple: "Simple", traditional: "Traditional",
    creative: "Creative", "two-column": "Two-column", dark: "Dark",
  };
  let templateFilter = "all";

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
      showQR: false,
      autoShrink: false,
      sectionOrder: STD_SECTIONS.slice(),
      show: { summary: true, experience: true, education: true, projects: true, certifications: true, skills: true, languages: true, interests: true },
      personal: { name: "", title: "", email: "", phone: "", location: "", website: "", summary: "" },
      experience: [], education: [], projects: [], certifications: [],
      customSections: [],
      skills: "", languages: "", interests: "",
      showSkillLevels: false,
      skillLevels: {},
      jobDescription: "",
      versions: [],
      coverLetter: { recipient: "", company: "", greeting: "Dear Hiring Manager,", body: "", closing: "Sincerely," },
    };
  }

  function defaultStore() {
    return { activeId: "r1", docs: { r1: defaultDoc("My Resume") } };
  }

  let store = loadStore();
  let zoom = 1;
  let previewTab = "resume"; // "resume" | "cover"
  let wizardStep = 1;
  const WIZARD_STEP_COUNT = 7;
  let isRestoring = false;
  const undoHistory = {}; // docId -> { stack: [json,...], index } — named to avoid shadowing window.history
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
        if (!cs.icon) cs.icon = "✨";
      });
      // Drop stale custom refs.
      doc.sectionOrder = doc.sectionOrder.filter((k) => !k.startsWith("custom:") || doc.customSections.some((cs) => "custom:" + cs.id === k));
      // Ensure every standard section is present in the order.
      STD_SECTIONS.forEach((k) => { if (!doc.sectionOrder.includes(k)) doc.sectionOrder.push(k); });
      ["experience", "education", "projects", "certifications"].forEach((k) => { if (!Array.isArray(doc[k])) doc[k] = []; });
      if (typeof doc.jobDescription !== "string") doc.jobDescription = "";
      if (!doc.skillLevels || typeof doc.skillLevels !== "object") doc.skillLevels = {};
      if (!Array.isArray(doc.versions)) doc.versions = [];
      doc.coverLetter = Object.assign(
        { recipient: "", company: "", greeting: "Dear Hiring Manager,", body: "", closing: "Sincerely," },
        doc.coverLetter || {}
      );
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

  /* ---------------- Toast notifications ---------------- */

  function showToast(message, type) {
    const host = document.getElementById("toast-host");
    if (!host) { console.log("[toast]", message); return; }
    const toast = document.createElement("div");
    toast.className = "toast" + (type ? " toast-" + type : "");
    toast.setAttribute("role", "status");
    const icon = type === "error" ? "✕" : type === "success" ? "✓" : "ℹ";
    toast.innerHTML = `<span class="toast-icon">${icon}</span><span class="toast-msg"></span>`;
    toast.querySelector(".toast-msg").textContent = message;
    host.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("show"));
    const remove = () => {
      toast.classList.remove("show");
      setTimeout(() => toast.remove(), 250);
    };
    const timer = setTimeout(remove, type === "error" ? 5000 : 3200);
    toast.addEventListener("click", () => { clearTimeout(timer); remove(); });
  }

  /* ---------------- Undo / redo ---------------- */

  function ensureHistory(id) {
    if (!undoHistory[id]) undoHistory[id] = { stack: [JSON.stringify(store.docs[id])], index: 0 };
    return undoHistory[id];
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
    document.documentElement.classList.add("theme-transitioning");
    if (mode === "dark") document.documentElement.dataset.theme = "dark";
    else if (mode === "light") document.documentElement.dataset.theme = "light";
    else delete document.documentElement.dataset.theme;
    document.getElementById("btn-theme").textContent = isDark() ? "☀️" : "🌙";
    setTimeout(() => document.documentElement.classList.remove("theme-transitioning"), 300);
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

  /* ---------------- Keyboard shortcuts help ---------------- */

  function openShortcutsHelp() { document.getElementById("shortcuts-modal").hidden = false; }
  function closeShortcutsHelp() { document.getElementById("shortcuts-modal").hidden = true; }

  // Bound once: closes any open custom-section icon popover on an outside click.
  function bindIconPopoverDismiss() {
    document.addEventListener("click", (e) => {
      if (e.target.closest(".icon-picker-wrap")) return;
      document.querySelectorAll(".icon-popover").forEach((p) => { p.hidden = true; });
    });
  }

  function bindShortcutsHelp() {
    document.getElementById("btn-shortcuts").addEventListener("click", openShortcutsHelp);
    document.getElementById("btn-shortcuts-close").addEventListener("click", closeShortcutsHelp);
    document.getElementById("shortcuts-modal").addEventListener("click", (e) => {
      if (e.target.id === "shortcuts-modal") closeShortcutsHelp();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key !== "?") return;
      const tag = (document.activeElement && document.activeElement.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || document.activeElement?.isContentEditable) return;
      e.preventDefault();
      openShortcutsHelp();
    });
  }

  /* ---------------- Wizard step flow ---------------- */

  const WIZARD_STEP_LABELS = {
    1: "Template", 2: "About You", 3: "Experience", 4: "Education",
    5: "Skills", 6: "Extras", 7: "Finish",
  };

  function setWizardStep(n) {
    wizardStep = Math.max(1, Math.min(WIZARD_STEP_COUNT, n));

    document.querySelectorAll("#editor [data-step]").forEach((el) => {
      el.hidden = Number(el.dataset.step) !== wizardStep;
    });

    document.querySelectorAll(".wizard-step-btn").forEach((btn) => {
      const step = Number(btn.dataset.gotoStep);
      btn.classList.toggle("active", step === wizardStep);
      btn.classList.toggle("done", step < wizardStep);
    });

    document.getElementById("workspace").classList.toggle("step-template", wizardStep === 1);
    document.getElementById("wizard-back").disabled = wizardStep === 1;
    document.getElementById("wizard-next").hidden = wizardStep === WIZARD_STEP_COUNT;
    document.getElementById("wizard-progress-text").textContent =
      `Step ${wizardStep} of ${WIZARD_STEP_COUNT} — ${WIZARD_STEP_LABELS[wizardStep]}`;

    const editorEl = document.getElementById("editor");
    if (editorEl) editorEl.scrollTop = 0;
  }

  function bindWizard() {
    document.querySelectorAll(".wizard-step-btn").forEach((btn) => {
      btn.addEventListener("click", () => setWizardStep(Number(btn.dataset.gotoStep)));
    });
    document.getElementById("wizard-back").addEventListener("click", () => setWizardStep(wizardStep - 1));
    document.getElementById("wizard-next").addEventListener("click", () => setWizardStep(wizardStep + 1));
  }

  /* ---------------- Personal fields ---------------- */

  const PERSONAL_MAP = {
    "f-name": "name", "f-title": "title", "f-email": "email", "f-phone": "phone",
    "f-location": "location", "f-website": "website", "f-summary": "summary",
  };

  function bindPersonal() {
    for (const [id, key] of Object.entries(PERSONAL_MAP)) {
      const el = document.getElementById(id);
      el.addEventListener("input", () => { state().personal[key] = el.value; save(); renderPreview(); renderAts(); renderJobMatch(); });
    }
    for (const [id, key] of [["f-skills", "skills"], ["f-languages", "languages"], ["f-interests", "interests"]]) {
      const el = document.getElementById(id);
      el.addEventListener("input", () => {
        state()[key] = el.value; save(); renderPreview(); renderAts(); renderJobMatch();
        if (key === "skills") renderSkillLevels();
      });
    }
  }

  function refreshPersonalInputs() {
    const doc = state();
    for (const [id, key] of Object.entries(PERSONAL_MAP)) document.getElementById(id).value = doc.personal[key] || "";
    document.getElementById("f-skills").value = doc.skills || "";
    document.getElementById("f-languages").value = doc.languages || "";
    document.getElementById("f-interests").value = doc.interests || "";
  }

  /* ---------------- Skill proficiency levels ---------------- */

  function renderSkillLevels() {
    const doc = state();
    const checkbox = document.getElementById("show-skill-levels");
    checkbox.checked = !!doc.showSkillLevels;
    const host = document.getElementById("skill-levels-list");
    host.hidden = !doc.showSkillLevels;
    if (!doc.showSkillLevels) return;

    const skills = splitList(doc.skills);
    host.innerHTML = skills.map((name) => {
      const key = name.toLowerCase();
      const level = doc.skillLevels[key] || 0;
      const dots = [1, 2, 3, 4, 5].map((n) =>
        `<button type="button" class="skill-dot ${n <= level ? "filled" : ""}" data-skill="${esc(key)}" data-level="${n}" aria-label="Set ${esc(name)} to level ${n} of 5"></button>`
      ).join("");
      return `<div class="skill-level-row"><span class="skill-level-name">${esc(name)}</span><span class="skill-dots">${dots}</span></div>`;
    }).join("") || `<p class="muted small-inline">Add some skills above first.</p>`;

    host.querySelectorAll(".skill-dot").forEach((dot) => {
      dot.addEventListener("click", () => {
        const key = dot.dataset.skill;
        const n = parseInt(dot.dataset.level, 10);
        // Clicking the dot matching the current rating again clears it.
        const cleared = (doc.skillLevels[key] || 0) === n;
        if (cleared) delete doc.skillLevels[key];
        else doc.skillLevels[key] = n;
        save(); renderSkillLevels(); renderPreview();
      });
    });
  }

  function bindSkillLevels() {
    document.getElementById("show-skill-levels").addEventListener("change", (e) => {
      state().showSkillLevels = e.target.checked;
      save(); renderSkillLevels(); renderPreview();
    });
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
        onDuplicate: () => {
          doc[section].splice(i + 1, 0, JSON.parse(JSON.stringify(entry)));
          save(); renderSection(section); renderPreview(); renderAts(); renderJobMatch();
        },
        onDelete: () => { doc[section].splice(i, 1); save(); renderSection(section); renderPreview(); renderAts(); renderJobMatch(); },
        onChange: (headEl) => { headEl.textContent = cfg.title(entry); save(); renderPreview(); renderAts(); renderJobMatch(); },
      }));
    });
    enableDragReorder(list, (from, to) => {
      reorderArray(doc[section], from, to);
      save(); renderSection(section); renderPreview(); renderAts(); renderJobMatch();
    });
  }

  function buildEntryCard(fields, entry, titleText, handlers) {
    const card = document.createElement("div");
    card.className = "entry-card";
    card.dataset.dragItem = "1";
    const head = document.createElement("div");
    head.className = "entry-head";
    head.innerHTML = `<span class="entry-head-left"><span class="drag-handle" draggable="true" title="Drag to reorder" aria-hidden="true">⠿</span><strong>${esc(titleText)}</strong></span>`;
    const actions = document.createElement("div");
    actions.className = "entry-actions";
    actions.innerHTML = `
      <button title="Move up" aria-label="Move up" ${handlers.canUp ? "" : "disabled"}>↑</button>
      <button title="Move down" aria-label="Move down" ${handlers.canDown ? "" : "disabled"}>↓</button>
      <button class="dup" title="Duplicate" aria-label="Duplicate">⧉</button>
      <button class="del" title="Delete" aria-label="Delete">✕</button>`;
    const [up, down, dup, del] = actions.querySelectorAll("button");
    up.onclick = handlers.onUp; down.onclick = handlers.onDown;
    dup.onclick = handlers.onDuplicate; del.onclick = handlers.onDelete;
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

  function reorderArray(arr, from, to) {
    const [item] = arr.splice(from, 1);
    arr.splice(to, 0, item);
  }

  // Delegated native drag-and-drop for any list whose direct children carry
  // data-drag-item and a .drag-handle. Bound once per container (re-renders
  // replace children, not the container), so guard with a dataset flag.
  function enableDragReorder(listEl, onReorder) {
    if (listEl.dataset.dragBound) return;
    listEl.dataset.dragBound = "1";
    let dragIndex = null;

    listEl.addEventListener("dragstart", (e) => {
      const handle = e.target.closest(".drag-handle");
      const item = e.target.closest("[data-drag-item]");
      if (!handle || !item || !listEl.contains(item)) { e.preventDefault(); return; }
      dragIndex = Array.prototype.indexOf.call(listEl.children, item);
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", String(dragIndex));
      try { e.dataTransfer.setDragImage(item, 16, 16); } catch (_) {}
      requestAnimationFrame(() => item.classList.add("dragging"));
    });
    listEl.addEventListener("dragend", () => {
      listEl.querySelectorAll(".dragging").forEach((el) => el.classList.remove("dragging"));
      listEl.querySelectorAll(".drag-over").forEach((el) => el.classList.remove("drag-over"));
      dragIndex = null;
    });
    listEl.addEventListener("dragover", (e) => {
      if (dragIndex == null) return;
      e.preventDefault();
      const item = e.target.closest("[data-drag-item]");
      if (!item || !listEl.contains(item)) return;
      listEl.querySelectorAll(".drag-over").forEach((el) => el.classList.remove("drag-over"));
      item.classList.add("drag-over");
    });
    listEl.addEventListener("drop", (e) => {
      e.preventDefault();
      const item = e.target.closest("[data-drag-item]");
      listEl.querySelectorAll(".drag-over").forEach((el) => el.classList.remove("drag-over"));
      if (!item || dragIndex == null) return;
      const dropIndex = Array.prototype.indexOf.call(listEl.children, item);
      if (dropIndex !== dragIndex) onReorder(dragIndex, dropIndex);
      dragIndex = null;
    });
  }

  function bindAddButtons() {
    document.querySelectorAll("[data-add]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const section = btn.dataset.add;
        const blank = {};
        SECTIONS[section].fields.forEach((f) => (blank[f.key] = ""));
        state()[section].push(blank);
        save(); renderSection(section); renderPreview(); renderAts(); renderJobMatch();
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

      const iconBtn = document.createElement("button");
      iconBtn.type = "button";
      iconBtn.className = "icon-picker-btn";
      iconBtn.title = "Change icon";
      iconBtn.textContent = cs.icon || "✨";

      const iconPopover = document.createElement("div");
      iconPopover.className = "icon-popover";
      iconPopover.hidden = true;
      iconPopover.innerHTML = SECTION_ICON_CHOICES.map((ic) =>
        `<button type="button" class="icon-choice" data-icon="${ic}">${ic}</button>`
      ).join("");
      iconPopover.querySelectorAll(".icon-choice").forEach((btn) => {
        btn.addEventListener("click", () => {
          cs.icon = btn.dataset.icon;
          iconBtn.textContent = cs.icon;
          iconPopover.hidden = true;
          save(); renderPreview(); renderLayoutList();
        });
      });
      iconBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        document.querySelectorAll(".icon-popover").forEach((p) => { if (p !== iconPopover) p.hidden = true; });
        iconPopover.hidden = !iconPopover.hidden;
      });

      const titleInput = document.createElement("input");
      titleInput.value = cs.title || "Custom section";
      titleInput.addEventListener("input", () => {
        cs.title = titleInput.value;
        save(); renderLayoutList(); renderPreview();
      });
      const iconWrap = document.createElement("span");
      iconWrap.className = "icon-picker-wrap";
      iconWrap.append(iconBtn, iconPopover);
      titleRow.append(iconWrap, titleInput);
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
            onDuplicate: () => { cs.items.splice(i + 1, 0, JSON.parse(JSON.stringify(item))); save(); renderItems(); renderPreview(); },
            onDelete: () => { cs.items.splice(i, 1); save(); renderItems(); renderPreview(); },
            onChange: (headEl) => { headEl.textContent = item.heading || "New entry"; save(); renderPreview(); },
          }));
        });
        enableDragReorder(list, (from, to) => {
          reorderArray(cs.items, from, to);
          save(); renderItems(); renderPreview();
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

  const SECTION_ICON_CHOICES = ["✨", "🏆", "📚", "🎖", "🎓", "🌟", "🔬", "🎨", "🎵", "⚽", "🌐", "🧩", "🛠", "📌", "🎯", "💡", "🌱", "📎"];

  function addCustomSection() {
    const title = prompt("Name this section (e.g. Awards, Publications, Volunteer Work):", "Awards");
    if (!title || !title.trim()) return;
    const doc = state();
    const id = "c" + Date.now();
    doc.customSections.push({ id, title: title.trim(), icon: "✨", show: true, items: [] });
    doc.sectionOrder.push("custom:" + id);
    save(); renderLayoutList(); renderCustomSectionsPanels(); renderPreview();
  }

  function addReferencesPreset() {
    const doc = state();
    if (doc.customSections.some((cs) => cs.title.trim().toLowerCase() === "references")) {
      showToast("You already have a References section.", "error");
      return;
    }
    const id = "c" + Date.now();
    doc.customSections.push({
      id, title: "References", icon: "📎", show: true,
      items: [{ heading: "Available upon request", sub: "", dates: "", desc: "" }],
    });
    doc.sectionOrder.push("custom:" + id);
    save(); renderLayoutList(); renderCustomSectionsPanels(); renderPreview();
    showToast("References section added — edit or expand it below.", "success");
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
      return cs ? [cs.icon, cs.title].filter(Boolean).join(" ") : "Custom";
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
      row.dataset.dragItem = "1";
      const isCustom = key.startsWith("custom:");
      row.innerHTML = `
        <span class="drag-handle" draggable="true" title="Drag to reorder" aria-hidden="true">⠿</span>
        <input type="checkbox" ${sectionShow(key) ? "checked" : ""} title="Show in resume">
        <span class="name">${esc(sectionLabel(key))}</span>
        <div class="move-btns">
          <button title="Move up" aria-label="Move up" ${i === 0 ? "disabled" : ""}>↑</button>
          <button title="Move down" aria-label="Move down" ${i === doc.sectionOrder.length - 1 ? "disabled" : ""}>↓</button>
        </div>
        ${isCustom ? `<button class="del-custom" title="Delete section" aria-label="Delete section">🗑</button>` : ""}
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
    enableDragReorder(wrap, (from, to) => {
      reorderArray(doc.sectionOrder, from, to);
      save(); renderLayoutList(); renderPreview();
    });
  }

  function moveSectionOrder(i, dir) {
    const doc = state(); const j = i + dir;
    if (j < 0 || j >= doc.sectionOrder.length) return;
    [doc.sectionOrder[i], doc.sectionOrder[j]] = [doc.sectionOrder[j], doc.sectionOrder[i]];
    save(); renderLayoutList(); renderPreview();
  }

  /* ---------------- Template & style pickers ---------------- */

  function renderTemplateFilters() {
    const bar = document.getElementById("template-filter-bar");
    if (!bar) return;
    const tags = ["all", ...Object.keys(TEMPLATE_TAG_LABELS)];
    bar.innerHTML = tags.map((tag) => {
      const label = tag === "all" ? "All" : TEMPLATE_TAG_LABELS[tag];
      return `<button type="button" class="tpl-filter-chip${tag === templateFilter ? " active" : ""}" data-filter="${tag}">${esc(label)}</button>`;
    }).join("");
    bar.querySelectorAll(".tpl-filter-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        templateFilter = btn.dataset.filter;
        renderTemplateFilters();
        renderTemplatePicker();
      });
    });
  }

  function renderTemplatePicker() {
    const grid = document.getElementById("template-grid");
    grid.innerHTML = "";
    const visible = templateFilter === "all" ? TEMPLATES : TEMPLATES.filter((t) => t.tags.includes(templateFilter));
    if (!visible.length) {
      grid.innerHTML = `<div class="dropdown-empty">No templates match this filter.</div>`;
      return;
    }
    visible.forEach((t) => {
      const card = document.createElement("div");
      card.className = "template-card" + (state().template === t.id ? " active" : "");
      card.setAttribute("role", "button");
      card.tabIndex = 0;
      card.innerHTML = `<button type="button" class="preview-eye" title="Preview ${esc(t.name)}" aria-label="Preview ${esc(t.name)}">🔍</button><div class="template-thumb thumb-${t.id}"></div>${t.name}`;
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
      if (f.size > 8 * 1024 * 1024) { showToast("Please pick a photo under 8 MB.", "error"); return; }
      const reader = new FileReader();
      reader.onload = () => openPhotoCrop(reader.result);
      reader.readAsDataURL(f);
      fileInput.value = "";
    });
    clearBtn.addEventListener("click", () => { state().photo = ""; clearBtn.hidden = true; save(); renderPreview(); });

    document.getElementById("show-qr").addEventListener("change", (e) => {
      state().showQR = e.target.checked;
      if (e.target.checked && !(state().personal.website || state().personal.email)) {
        showToast("Add a website/LinkedIn or email first — the QR code needs something to link to.", "error");
      }
      save(); renderPreview();
    });

    document.getElementById("auto-shrink").addEventListener("change", (e) => {
      state().autoShrink = e.target.checked;
      save(); renderPreview();
    });
  }

  /* ---------------- Photo crop / reposition ---------------- */

  const CROP_SIZE = 280;   // on-screen viewport, square, px
  const CROP_OUTPUT = 480; // exported square image size, px
  let cropState = null; // { img, baseScale, zoom, x, y, dragging, startX, startY, startPX, startPY }

  function cropClamp() {
    const s = cropState;
    const scale = s.baseScale * s.zoom;
    const w = s.img.naturalWidth * scale, h = s.img.naturalHeight * scale;
    s.x = Math.min(0, Math.max(CROP_SIZE - w, s.x));
    s.y = Math.min(0, Math.max(CROP_SIZE - h, s.y));
  }

  function cropApplyTransform() {
    const s = cropState;
    const scale = s.baseScale * s.zoom;
    const el = document.getElementById("crop-img");
    el.style.width = (s.img.naturalWidth * scale) + "px";
    el.style.height = (s.img.naturalHeight * scale) + "px";
    el.style.transform = `translate(${s.x}px, ${s.y}px)`;
  }

  function openPhotoCrop(dataURL) {
    const img = new Image();
    img.onload = () => {
      const baseScale = Math.max(CROP_SIZE / img.naturalWidth, CROP_SIZE / img.naturalHeight);
      cropState = { img, baseScale, zoom: 1, x: (CROP_SIZE - img.naturalWidth * baseScale) / 2, y: (CROP_SIZE - img.naturalHeight * baseScale) / 2 };
      const el = document.getElementById("crop-img");
      el.src = dataURL;
      document.getElementById("crop-zoom").value = 1;
      cropApplyTransform();
      document.getElementById("photo-crop-modal").hidden = false;
    };
    img.src = dataURL;
  }

  function closePhotoCrop() { document.getElementById("photo-crop-modal").hidden = true; cropState = null; }

  function savePhotoCrop() {
    if (!cropState) return;
    const s = cropState;
    const scale = s.baseScale * s.zoom;
    const sx = -s.x / scale, sy = -s.y / scale;
    const sSize = CROP_SIZE / scale;
    const canvas = document.createElement("canvas");
    canvas.width = CROP_OUTPUT; canvas.height = CROP_OUTPUT;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(s.img, sx, sy, sSize, sSize, 0, 0, CROP_OUTPUT, CROP_OUTPUT);
    state().photo = canvas.toDataURL("image/png");
    document.getElementById("btn-photo-clear").hidden = false;
    save(); renderPreview();
    closePhotoCrop();
  }

  function bindPhotoCrop() {
    const viewport = document.getElementById("crop-viewport");
    const zoomSlider = document.getElementById("crop-zoom");
    let dragging = false, startPX = 0, startPY = 0, startX = 0, startY = 0;

    const onPointerDown = (e) => {
      if (!cropState) return;
      dragging = true;
      const pt = e.touches ? e.touches[0] : e;
      startPX = pt.clientX; startPY = pt.clientY;
      startX = cropState.x; startY = cropState.y;
      e.preventDefault();
    };
    const onPointerMove = (e) => {
      if (!dragging || !cropState) return;
      const pt = e.touches ? e.touches[0] : e;
      cropState.x = startX + (pt.clientX - startPX);
      cropState.y = startY + (pt.clientY - startPY);
      cropClamp(); cropApplyTransform();
    };
    const onPointerUp = () => { dragging = false; };

    viewport.addEventListener("mousedown", onPointerDown);
    window.addEventListener("mousemove", onPointerMove);
    window.addEventListener("mouseup", onPointerUp);
    viewport.addEventListener("touchstart", onPointerDown, { passive: false });
    window.addEventListener("touchmove", onPointerMove, { passive: false });
    window.addEventListener("touchend", onPointerUp);

    zoomSlider.addEventListener("input", () => {
      if (!cropState) return;
      cropState.zoom = parseFloat(zoomSlider.value);
      cropClamp(); cropApplyTransform();
    });

    document.getElementById("btn-crop-cancel").addEventListener("click", closePhotoCrop);
    document.getElementById("btn-crop-close").addEventListener("click", closePhotoCrop);
    document.getElementById("btn-crop-save").addEventListener("click", savePhotoCrop);
    document.getElementById("photo-crop-modal").addEventListener("click", (e) => { if (e.target.id === "photo-crop-modal") closePhotoCrop(); });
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
    document.getElementById("show-qr").checked = !!doc.showQR;
    document.getElementById("auto-shrink").checked = !!doc.autoShrink;
  }

  /* ---------------- Preview rendering ---------------- */

  function contactHTML(p) {
    const bits = [p.email, p.phone, p.location, p.website].filter(Boolean);
    return bits.length ? `<div class="r-contact">${bits.map((b) => `<span>${esc(b)}</span>`).join("")}</div>` : "";
  }
  const qrCache = new Map();
  function getQRDataURL(text) {
    if (qrCache.has(text)) return qrCache.get(text);
    let url = "";
    if (window.qrcode) {
      try {
        const q = window.qrcode(0, "M");
        q.addData(text);
        q.make();
        url = q.createDataURL(4, 2);
      } catch (_) { url = ""; }
    }
    qrCache.set(text, url);
    return url;
  }

  function headerExtrasHTML(doc) {
    const bits = [];
    if (doc.photo) bits.push(`<img class="r-photo" src="${esc(doc.photo)}" alt="">`);
    if (doc.showQR) {
      const text = doc.personal.website || doc.personal.email;
      const url = text ? getQRDataURL(text) : "";
      if (url) bits.push(`<img class="r-qr" src="${url}" alt="QR code linking to ${esc(text)}">`);
    }
    return bits.length ? `<div class="r-header-extras">${bits.join("")}</div>` : "";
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
    const skillChip = (x) => {
      const level = doc.showSkillLevels ? (doc.skillLevels[x.toLowerCase()] || 0) : 0;
      const dots = level ? `<span class="r-skill-dots">${"●".repeat(level)}${"○".repeat(5 - level)}</span>` : "";
      return `<li>${esc(x)}${dots}</li>`;
    };
    s.skills = doc.show.skills && skills.length ? sectionHTML("Skills", `<ul class="r-chips">${skills.map(skillChip).join("")}</ul>`) : "";

    const langs = splitList(doc.languages);
    s.languages = doc.show.languages && langs.length ? sectionHTML("Languages", `<ul class="r-plainlist">${langs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`) : "";

    const interests = splitList(doc.interests);
    s.interests = doc.show.interests && interests.length ? sectionHTML("Interests", `<ul class="r-plainlist">${interests.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`) : "";

    doc.customSections.forEach((cs) => {
      if (!cs.show) { s["custom:" + cs.id] = ""; return; }
      const inner = cs.items.filter((it) => it.heading || it.desc)
        .map((it) => entryHTML(it.heading || "", it.dates || "", it.sub || "", splitLines(it.desc))).join("");
      const heading = [cs.icon, cs.title || "Section"].filter(Boolean).join(" ");
      s["custom:" + cs.id] = sectionHTML(heading, inner);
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
        ${headerExtrasHTML(doc)}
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

  /* ---------------- Cover letter ---------------- */

  function buildCoverLetterHTML(doc) {
    const p = doc.personal; const cl = doc.coverLetter || {};
    const hasContent = p.name || cl.company || cl.recipient || (cl.body || "").trim();
    if (!hasContent) {
      return `<div class="r-empty">Your cover letter preview will appear here.<br>Fill in the Cover Letter panel on the left to get started. ✉️</div>`;
    }
    const today = new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
    const paragraphs = String(cl.body || "").split(/\n{2,}/).map((s) => s.trim()).filter(Boolean);
    return `
      <div class="letter">
        <div class="letter-sender">
          <div class="letter-name">${esc(p.name || "Your Name")}</div>
          ${contactHTML(p)}
        </div>
        <div class="letter-date">${esc(today)}</div>
        ${(cl.recipient || cl.company) ? `<div class="letter-recipient">${cl.recipient ? esc(cl.recipient) + "<br>" : ""}${cl.company ? esc(cl.company) : ""}</div>` : ""}
        <div class="letter-greeting">${esc(cl.greeting || "Dear Hiring Manager,")}</div>
        <div class="letter-body">${paragraphs.length ? paragraphs.map((pp) => `<p>${esc(pp)}</p>`).join("") : `<p class="muted">(Write your cover letter body in the panel on the left — separate paragraphs with a blank line.)</p>`}</div>
        <div class="letter-closing">${esc(cl.closing || "Sincerely,")}<br><br>${esc(p.name || "")}</div>
      </div>`;
  }

  const COVER_MAP = { "cl-recipient": "recipient", "cl-company": "company", "cl-greeting": "greeting", "cl-body": "body", "cl-closing": "closing" };

  function bindCoverLetter() {
    for (const [id, key] of Object.entries(COVER_MAP)) {
      const el = document.getElementById(id);
      el.addEventListener("input", () => { state().coverLetter[key] = el.value; save(); if (previewTab === "cover") renderPreview(); });
    }
  }

  function refreshCoverLetterInputs() {
    const cl = state().coverLetter || {};
    for (const [id, key] of Object.entries(COVER_MAP)) document.getElementById(id).value = cl[key] || "";
  }

  function setPreviewTab(tab) {
    previewTab = tab;
    document.getElementById("tab-resume").classList.toggle("active", tab === "resume");
    document.getElementById("tab-cover").classList.toggle("active", tab === "cover");
    const docxLabel = tab === "cover" ? "📝 Cover letter (.docx)" : "📝 Word (.docx)";
    document.getElementById("btn-docx").innerHTML = docxLabel;
    renderPreview();
  }

  function bindPreviewTabs() {
    document.getElementById("tab-resume").addEventListener("click", () => setPreviewTab("resume"));
    document.getElementById("tab-cover").addEventListener("click", () => setPreviewTab("cover"));
  }

  const BASE_FONT_PT = { small: 9.5, normal: 10.5, large: 11.5 };
  const SHRINK_MIN_PT = 7.5;

  function applyShrinkToFit(doc) {
    const sheet = document.getElementById("resume-sheet");
    if (!doc.autoShrink) { sheet.style.removeProperty("--r-fs"); return false; }
    const pageHeightPx = doc.paperSize === "letter" ? 11 * 96 : (297 / 25.4) * 96;
    let fs = BASE_FONT_PT[doc.size] || 10.5;
    sheet.style.setProperty("--r-fs", fs + "pt");
    let guard = 0;
    while (sheet.scrollHeight > pageHeightPx * 1.02 && fs > SHRINK_MIN_PT && guard < 24) {
      fs -= 0.25;
      sheet.style.setProperty("--r-fs", fs + "pt");
      guard++;
    }
    return fs < (BASE_FONT_PT[doc.size] || 10.5);
  }

  function checkPageOverflow(doc) {
    const banner = document.getElementById("page-warning");
    if (previewTab !== "resume") { banner.hidden = true; return; }
    const sheet = document.getElementById("resume-sheet");
    const shrunk = applyShrinkToFit(doc);
    const pageHeightPx = doc.paperSize === "letter" ? 11 * 96 : (297 / 25.4) * 96;
    const h = sheet.scrollHeight;
    const overflowing = h > pageHeightPx * 1.03;

    banner.classList.toggle("page-warning-ok", !overflowing && shrunk);
    if (overflowing) {
      const pages = Math.ceil(h / pageHeightPx);
      banner.hidden = false;
      banner.textContent = shrunk
        ? `⚠ Even with Shrink to fit, this resume runs about ${pages} pages. Consider hiding a section in Layout or trying the Compact template.`
        : `⚠ This resume runs about ${pages} pages. Try "Shrink to fit", shortening bullets, hiding a section in Layout, or the Compact template.`;
    } else if (shrunk) {
      banner.hidden = false;
      banner.textContent = "✓ Shrunk to fit one page.";
    } else {
      banner.hidden = true;
    }
  }

  function renderPageBreaks(doc) {
    const sheet = document.getElementById("resume-sheet");
    sheet.querySelectorAll(".page-break-marker").forEach((el) => el.remove());
    if (previewTab !== "resume") return;
    const pageHeightPx = doc.paperSize === "letter" ? 11 * 96 : (297 / 25.4) * 96;
    const totalPages = Math.max(1, Math.ceil(sheet.scrollHeight / pageHeightPx));
    for (let i = 1; i < totalPages; i++) {
      const marker = document.createElement("div");
      marker.className = "page-break-marker";
      marker.style.top = (pageHeightPx * i) + "px";
      marker.innerHTML = `<span>Page ${i + 1}</span>`;
      sheet.appendChild(marker);
    }
  }

  function renderResumeStats(doc) {
    const row = document.getElementById("resume-stats-row");
    if (!row) return;
    if (previewTab !== "resume") { row.innerHTML = ""; return; }
    const sheet = document.getElementById("resume-sheet");
    const text = (sheet.textContent || "").trim();
    const words = text ? text.split(/\s+/).length : 0;
    const readMins = Math.max(1, Math.round(words / 200));
    const pageHeightPx = doc.paperSize === "letter" ? 11 * 96 : (297 / 25.4) * 96;
    const pages = Math.max(1, Math.ceil(sheet.scrollHeight / pageHeightPx));
    row.innerHTML = `
      <div class="stat-badge"><strong>${words}</strong><span>words</span></div>
      <div class="stat-badge"><strong>${readMins}</strong><span>min read</span></div>
      <div class="stat-badge"><strong>${pages}</strong><span>page${pages === 1 ? "" : "s"}</span></div>
    `;
  }

  function renderPreview() {
    const sheet = document.getElementById("resume-sheet");
    const doc = state();

    // Crossfade only when the visual "look" actually changes (template, paper
    // size, or the resume/cover-letter tab) — not on every keystroke.
    const lookKey = previewTab + "|" + doc.template + "|" + doc.paperSize;
    const changed = sheet.dataset.lookKey && sheet.dataset.lookKey !== lookKey;
    sheet.dataset.lookKey = lookKey;
    if (changed) sheet.style.opacity = "0";

    if (previewTab === "cover") {
      applySheetClass(sheet, doc);
      sheet.classList.add("template-letter");
      sheet.innerHTML = buildCoverLetterHTML(doc);
      document.getElementById("preview-template-name").textContent = "Cover Letter";
      document.getElementById("page-warning").hidden = true;
    } else {
      applySheetClass(sheet, doc);
      sheet.innerHTML = buildSheetHTML(doc);
      document.getElementById("preview-template-name").textContent =
        "Template: " + (TEMPLATES.find((t) => t.id === doc.template)?.name || doc.template);
      checkPageOverflow(doc);
      renderPageBreaks(doc);
      renderResumeStats(doc);
    }

    if (changed) {
      requestAnimationFrame(() => {
        sheet.style.transition = "opacity .22s ease";
        sheet.style.opacity = "1";
        setTimeout(() => { sheet.style.transition = ""; }, 260);
      });
    } else {
      sheet.style.opacity = "";
    }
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

  /* ---------------- Experience duration (approximate) ---------------- */

  const MONTH_INDEX = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

  function parseApproxMonth(str) {
    if (!str) return null;
    const s = String(str).trim();
    if (/present|current|now/i.test(s)) { const d = new Date(); return d.getFullYear() * 12 + d.getMonth(); }
    const named = s.match(/([A-Za-z]{3,9})\.?\s+(\d{4})/);
    if (named) {
      const mon = MONTH_INDEX[named[1].slice(0, 3).toLowerCase()];
      if (mon != null) return parseInt(named[2], 10) * 12 + mon;
    }
    const year = s.match(/(\d{4})/);
    if (year) return parseInt(year[1], 10) * 12;
    return null;
  }

  function computeExperienceMonths(doc) {
    let total = 0;
    doc.experience.forEach((e) => {
      const s = parseApproxMonth(e.start), en = parseApproxMonth(e.end);
      if (s != null && en != null && en >= s) total += (en - s);
    });
    return total;
  }

  function formatDuration(months) {
    const y = Math.floor(months / 12), m = months % 12;
    const parts = [];
    if (y) parts.push(`${y} yr${y === 1 ? "" : "s"}`);
    if (m || !y) parts.push(`${m} mo${m === 1 ? "" : "s"}`);
    return parts.join(" ");
  }

  /* ---------------- Weak phrasing / action-verb helper ---------------- */

  const WEAK_PHRASES = [
    { re: /\bresponsible for\b/i, tip: "try a strong action verb instead, e.g. \"Led\", \"Owned\", \"Managed\"" },
    { re: /\bduties included\b/i, tip: "rewrite as a direct accomplishment starting with a verb" },
    { re: /\bhelped (with|to)\b/i, tip: "be specific about your role, e.g. \"Built\", \"Drove\", \"Implemented\"" },
    { re: /\bworked on\b/i, tip: "name the outcome instead, e.g. \"Shipped\", \"Delivered\", \"Launched\"" },
    { re: /\bin charge of\b/i, tip: "try \"Led\" or \"Directed\"" },
    { re: /\btasked with\b/i, tip: "lead with the verb and the result instead" },
    { re: /\bvarious\b/i, tip: "replace vague words like \"various\" with specifics" },
    { re: /\bteam player\b/i, tip: "show it with an example instead of stating the trait" },
    { re: /\bhard[- ]?working\b/i, tip: "show it with a measurable result instead of stating the trait" },
  ];

  function snippet(text, max) {
    max = max || 46;
    return text.length > max ? text.slice(0, max).trim() + "…" : text;
  }

  function findWeakPhrasing(doc) {
    const hits = [];
    const scan = (lines, label) => {
      lines.forEach((line) => {
        if (hits.length >= 6) return;
        const trimmed = line.trim();
        if (!trimmed) return;
        let matched = false;
        WEAK_PHRASES.forEach((w) => {
          if (hits.length >= 6 || matched) return;
          if (w.re.test(trimmed) && !hits.some((h) => h.tip === w.tip && h.label === label)) {
            hits.push({ label, quote: snippet(trimmed), tip: w.tip });
            matched = true;
          }
        });
        if (!matched && hits.length < 6 && trimmed.length >= 25 && !/\d|%|\$/.test(trimmed)) {
          hits.push({
            label, quote: snippet(trimmed),
            tip: "no number here — add a metric to show impact, e.g. \"...by 30%\", \"$2M\", \"12 releases\"",
          });
        }
      });
    };
    doc.experience.forEach((e, i) => scan(splitLines(e.desc), `Experience #${i + 1}`));
    doc.projects.forEach((e, i) => scan(splitLines(e.desc), `Project #${i + 1}`));
    doc.customSections.forEach((cs) => cs.items.forEach((it, i) => scan(splitLines(it.desc), `${cs.title || "Section"} #${i + 1}`)));
    return hits;
  }

  /* ---------------- Animated score ring ---------------- */

  const RING_R = 15;
  const RING_CIRCUMFERENCE = 2 * Math.PI * RING_R;

  function ensureRing(hostId) {
    const host = document.getElementById(hostId);
    if (!host.dataset.ringInit) {
      host.dataset.ringInit = "1";
      host.innerHTML = `
        <svg width="34" height="34" viewBox="0 0 36 36" class="score-ring-svg">
          <circle cx="18" cy="18" r="${RING_R}" class="score-ring-track" stroke-width="3.5" fill="none"></circle>
          <circle cx="18" cy="18" r="${RING_R}" class="score-ring-fill" stroke-width="3.5" fill="none"
            stroke-dasharray="${RING_CIRCUMFERENCE}" stroke-dashoffset="${RING_CIRCUMFERENCE}"
            transform="rotate(-90 18 18)"></circle>
        </svg>
        <span class="score-ring-text">—</span>`;
    }
    return host;
  }

  function setRing(hostId, pct, level) {
    const host = ensureRing(hostId);
    const circle = host.querySelector(".score-ring-fill");
    const clamped = Math.max(0, Math.min(100, pct));
    circle.style.strokeDashoffset = RING_CIRCUMFERENCE - (clamped / 100) * RING_CIRCUMFERENCE;
    host.querySelector(".score-ring-text").textContent = pct + "%";
    host.classList.remove("good", "ok", "bad", "empty");
    host.classList.add(level);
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
    const doc = state();
    const checks = runAts();
    const passed = checks.filter((x) => x.ok).length;
    const pct = Math.round((passed / checks.length) * 100);
    setRing("ats-score", pct, pct >= 80 ? "good" : pct >= 55 ? "ok" : "bad");
    document.getElementById("ats-list").innerHTML = checks.map((chk) => {
      const cls = chk.ok ? "pass" : chk.level;
      const icon = chk.ok ? "✓" : (chk.level === "fail" ? "✕" : "!");
      return `<li class="${cls}"><span>${icon}</span> ${esc(chk.text)}</li>`;
    }).join("");

    const months = computeExperienceMonths(doc);
    const expInfo = document.getElementById("ats-experience");
    expInfo.textContent = months > 0
      ? `📊 Total experience (approx, from listed dates): ${formatDuration(months)}`
      : "";
    expInfo.hidden = months <= 0;

    const tips = findWeakPhrasing(doc);
    const tipsEl = document.getElementById("ats-tips");
    if (tips.length) {
      tipsEl.hidden = false;
      tipsEl.innerHTML = `<div class="ats-tips-lead">💡 Wording tips</div>` +
        tips.map((t) => `<div class="ats-tip"><strong>${esc(t.label)}</strong> — "${esc(t.quote)}"<br>${esc(t.tip)}</div>`).join("");
    } else {
      tipsEl.hidden = true;
      tipsEl.innerHTML = "";
    }
  }

  /* ---------------- Job description keyword matcher ---------------- */

  const STOPWORDS = new Set(("the a an and or but if of to in on for with at by from as is are was were be been being " +
    "this that these those it its into over under again further then once here there all any both each few more most " +
    "other some such no nor not only own same so than too very can will just don should now you your our their his her " +
    "we they i he she them us who whom which what when where why how not have has had do does did having " +
    "job role team work experience years required requirements preferred plus must ability etc using across including " +
    "responsibilities responsible skills strong excellent looking join company we're re ll ve").split(/\s+/));

  function extractTopKeywords(jdText, limit) {
    const tokens = (jdText.toLowerCase().match(/[a-z][a-z0-9+.#-]{1,}/g) || []);
    const freq = {};
    tokens.forEach((t) => {
      const w = t.replace(/^[.#-]+|[.#-]+$/g, "");
      if (w.length < 3 || STOPWORDS.has(w)) return;
      freq[w] = (freq[w] || 0) + 1;
    });
    return Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, limit || 25).map(([w]) => w);
  }

  function resumeCorpus(doc) {
    const bits = [
      doc.personal.title, doc.personal.summary, doc.skills, doc.languages, doc.interests,
      ...doc.experience.flatMap((e) => [e.role, e.company, e.desc]),
      ...doc.education.flatMap((e) => [e.degree, e.school, e.desc]),
      ...doc.projects.flatMap((e) => [e.name, e.desc]),
      ...doc.certifications.flatMap((e) => [e.name, e.issuer]),
      ...doc.customSections.flatMap((cs) => cs.items.flatMap((it) => [it.heading, it.sub, it.desc])),
    ];
    return bits.filter(Boolean).join(" \n ").toLowerCase();
  }

  function renderJobMatch() {
    const doc = state();
    const jd = doc.jobDescription || "";
    const results = document.getElementById("jd-results");
    const hint = document.getElementById("jd-hint");

    if (!jd.trim()) {
      results.hidden = true; hint.hidden = false;
      const host = ensureRing("jd-score");
      host.querySelector(".score-ring-text").textContent = "—";
      host.classList.remove("good", "ok", "bad");
      return;
    }
    hint.hidden = true; results.hidden = false;

    const keywords = extractTopKeywords(jd, 25);
    const corpus = resumeCorpus(doc);
    const matched = [], missing = [];
    keywords.forEach((k) => {
      const re = new RegExp("\\b" + k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i");
      (re.test(corpus) ? matched : missing).push(k);
    });
    const pct = keywords.length ? Math.round((matched.length / keywords.length) * 100) : 0;
    setRing("jd-score", pct, pct >= 70 ? "good" : pct >= 40 ? "ok" : "bad");

    const chip = (w, cls) => `<li class="jd-chip ${cls}">${esc(w)}</li>`;
    document.getElementById("jd-matched").innerHTML = matched.length
      ? matched.map((w) => chip(w, "matched")).join("") : `<span class="muted small-inline">None yet</span>`;
    document.getElementById("jd-missing").innerHTML = missing.length
      ? missing.map((w) => chip(w, "missing")).join("") : `<span class="muted small-inline">Great — nothing obvious missing</span>`;
  }

  function bindJobMatch() {
    const el = document.getElementById("jd-text");
    el.addEventListener("input", () => {
      state().jobDescription = el.value;
      save(); renderJobMatch();
    });
  }

  function refreshJobMatch() {
    document.getElementById("jd-text").value = state().jobDescription || "";
    renderJobMatch();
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
      html += `<div class="dropdown-item ${active ? "active" : ""}" data-switch="${id}" role="button" tabindex="0">
        <span>${esc(doc.name || "Untitled")}<br><small>${esc(doc.personal.name || "no name yet")}</small></span>
        <span class="item-actions">
          <button data-rename="${id}" title="Rename" aria-label="Rename">✎</button>
          ${ids.length > 1 ? `<button data-delete="${id}" title="Delete" aria-label="Delete">🗑</button>` : ""}
        </span>
      </div>`;
    });
    html += `<div class="dropdown-sep"></div>
      <button class="dropdown-item" data-new="1">➕ Add new resume</button>
      <button class="dropdown-item" data-duplicate="1">📄 Duplicate current</button>
      ${ids.length > 1 ? `<button class="dropdown-item" data-compare="1">⚖ Compare resumes</button>` : ""}`;
    dd.innerHTML = html;

    dd.querySelectorAll("[data-switch]").forEach((btn) => {
      const activate = () => {
        store.activeId = btn.dataset.switch;
        save(); ensureHistory(store.activeId); reloadUI(); dd.hidden = true;
      };
      btn.addEventListener("click", (e) => { if (!e.target.closest("[data-rename], [data-delete]")) activate(); });
      btn.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(); } });
    });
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
      delete store.docs[id]; delete undoHistory[id];
      if (store.activeId === id) store.activeId = Object.keys(store.docs)[0];
      save(); reloadUI(); renderResumesMenu();
    }));
    dd.querySelector("[data-new]")?.addEventListener("click", () => {
      const id = "r" + Date.now();
      store.docs[id] = defaultDoc("Untitled Resume");
      store.activeId = id; save(); ensureHistory(id); reloadUI(); dd.hidden = true;
      setWizardStep(1);
    });
    dd.querySelector("[data-duplicate]")?.addEventListener("click", () => {
      const id = "r" + Date.now();
      store.docs[id] = JSON.parse(JSON.stringify(state()));
      store.docs[id].name = (store.docs[id].name || "Resume") + " (copy)";
      store.activeId = id; save(); ensureHistory(id); reloadUI(); dd.hidden = true;
    });
    dd.querySelector("[data-compare]")?.addEventListener("click", () => { openCompare(); dd.hidden = true; });
  }

  /* ---------------- Resume comparison view ---------------- */

  function openCompare() {
    const ids = Object.keys(store.docs);
    const selA = document.getElementById("compare-select-a");
    const selB = document.getElementById("compare-select-b");
    const opts = ids.map((id) => `<option value="${id}">${esc(store.docs[id].name || "Untitled")}</option>`).join("");
    selA.innerHTML = opts; selB.innerHTML = opts;
    selA.value = store.activeId;
    selB.value = ids.find((id) => id !== store.activeId) || ids[0];
    renderCompare();
    document.getElementById("compare-modal").hidden = false;
  }

  function closeCompare() {
    const modal = document.getElementById("compare-modal");
    if (modal) modal.hidden = true;
  }

  function skillsDiff(docA, docB) {
    const rawA = splitList(docA.skills), rawB = splitList(docB.skills);
    const lowerB = new Set(rawB.map((s) => s.toLowerCase()));
    const lowerA = new Set(rawA.map((s) => s.toLowerCase()));
    const onlyA = rawA.filter((s) => !lowerB.has(s.toLowerCase()));
    const onlyB = rawB.filter((s) => !lowerA.has(s.toLowerCase()));
    const common = rawA.filter((s) => lowerB.has(s.toLowerCase()));
    return { onlyA, onlyB, common };
  }

  function renderCompare() {
    const idA = document.getElementById("compare-select-a").value;
    const idB = document.getElementById("compare-select-b").value;
    const docA = store.docs[idA], docB = store.docs[idB];
    if (!docA || !docB) return;

    const sheetA = document.getElementById("compare-sheet-a");
    const sheetB = document.getElementById("compare-sheet-b");
    applySheetClass(sheetA, docA); sheetA.innerHTML = buildSheetHTML(docA);
    applySheetClass(sheetB, docB); sheetB.innerHTML = buildSheetHTML(docB);

    const diff = skillsDiff(docA, docB);
    const chipList = (arr, cls) => arr.length
      ? `<ul class="jd-chips">${arr.map((s) => `<li class="jd-chip ${cls}">${esc(s)}</li>`).join("")}</ul>`
      : `<span class="muted small-inline">None</span>`;
    document.getElementById("compare-diff").innerHTML = `
      <div><dt>Only in "${esc(docA.name)}"</dt><dd>${chipList(diff.onlyA, "missing")}</dd></div>
      <div><dt>Only in "${esc(docB.name)}"</dt><dd>${chipList(diff.onlyB, "missing")}</dd></div>
      <div class="full"><dt>Shared skills</dt><dd>${chipList(diff.common, "matched")}</dd></div>
    `;
  }

  function bindCompare() {
    document.getElementById("btn-compare-close").addEventListener("click", closeCompare);
    document.getElementById("compare-modal").addEventListener("click", (e) => { if (e.target.id === "compare-modal") closeCompare(); });
    document.getElementById("compare-select-a").addEventListener("change", renderCompare);
    document.getElementById("compare-select-b").addEventListener("change", renderCompare);
  }

  function bindMenus() {
    const pairs = [
      ["btn-resumes", "resumes-dropdown"], ["btn-versions", "versions-dropdown"],
      ["btn-more", "more-dropdown"], ["btn-download", "download-dropdown"],
    ];
    pairs.forEach(([btnId, ddId]) => {
      const btn = document.getElementById(btnId), dd = document.getElementById(ddId);
      btn.addEventListener("click", () => {
        const willOpen = dd.hidden;
        pairs.forEach(([, id2]) => { document.getElementById(id2).hidden = true; });
        dd.hidden = !willOpen;
        if (!dd.hidden && ddId === "resumes-dropdown") renderResumesMenu();
        if (!dd.hidden && ddId === "versions-dropdown") renderVersionsMenu();
      });
    });
    document.addEventListener("click", (e) => {
      pairs.forEach(([btnId, ddId]) => {
        if (!e.target.closest(`#${btnId}`) && !e.target.closest(`#${ddId}`)) document.getElementById(ddId).hidden = true;
      });
    });
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      pairs.forEach(([, ddId]) => { document.getElementById(ddId).hidden = true; });
      closeUpload();
      closeTemplatePreview();
      closeCompare();
      closePhotoCrop();
      closeShortcutsHelp();
    });
  }

  /* ---------------- Named version snapshots ---------------- */

  function saveVersion() {
    const doc = state();
    const name = prompt("Name this version (e.g. \"Before applying to Acme\"):", "");
    if (!name || !name.trim()) return;
    const snapshot = JSON.parse(JSON.stringify(doc));
    delete snapshot.versions;
    doc.versions.push({ id: "v" + Date.now(), name: name.trim(), savedAt: new Date().toISOString(), data: snapshot });
    save(); renderVersionsMenu();
  }

  function restoreVersion(versionId) {
    const doc = state();
    const v = doc.versions.find((x) => x.id === versionId);
    if (!v) return;
    if (!confirm(`Restore version "${v.name}"? Your current state will still be reachable via Undo.`)) return;
    const versions = doc.versions;
    const restored = Object.assign(defaultDoc(doc.name), JSON.parse(JSON.stringify(v.data)));
    restored.versions = versions;
    store.docs[store.activeId] = restored;
    save(); reloadUI();
  }

  function deleteVersion(versionId) {
    const doc = state();
    doc.versions = doc.versions.filter((v) => v.id !== versionId);
    save(); renderVersionsMenu();
  }

  function renderVersionsMenu() {
    const doc = state();
    const dd = document.getElementById("versions-dropdown");
    let html = "";
    if (doc.versions.length) {
      doc.versions.slice().reverse().forEach((v) => {
        const when = new Date(v.savedAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
        html += `<div class="dropdown-item" data-restore="${v.id}" role="button" tabindex="0">
          <span>${esc(v.name)}<br><small>${esc(when)}</small></span>
          <span class="item-actions"><button data-del-version="${v.id}" title="Delete" aria-label="Delete version">🗑</button></span>
        </div>`;
      });
      html += `<div class="dropdown-sep"></div>`;
    } else {
      html += `<div class="dropdown-empty">No saved versions yet.</div>`;
    }
    html += `<button class="dropdown-item" data-save-version="1">📌 Save current as version</button>`;
    dd.innerHTML = html;

    dd.querySelectorAll("[data-restore]").forEach((btn) => {
      const activate = () => { restoreVersion(btn.dataset.restore); dd.hidden = true; };
      btn.addEventListener("click", (e) => { if (!e.target.closest("[data-del-version]")) activate(); });
      btn.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(); } });
    });
    dd.querySelectorAll("[data-del-version]").forEach((btn) => btn.addEventListener("click", (e) => {
      e.stopPropagation();
      deleteVersion(btn.dataset.delVersion);
    }));
    dd.querySelector("[data-save-version]")?.addEventListener("click", () => { saveVersion(); dd.hidden = true; });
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
    const wasJson = pendingImport.kind === "json";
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
    setWizardStep(7);
    showToast(wasJson ? "Resume restored from backup." : "Imported! Review the parsed sections below.", "success");
  }

  /* ---------------- Password-protected backup (Web Crypto: PBKDF2 + AES-GCM) ---------------- */

  function bytesToB64(bytes) {
    let bin = "";
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin);
  }
  function b64ToBytes(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  async function deriveAesKey(password, salt) {
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations: 150000, hash: "SHA-256" },
      keyMaterial, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
    );
  }

  async function encryptDocForBackup(doc, password) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveAesKey(password, salt);
    const plain = new TextEncoder().encode(JSON.stringify(doc));
    const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain);
    return {
      resumeforgeEncrypted: true,
      salt: bytesToB64(salt), iv: bytesToB64(iv), data: bytesToB64(new Uint8Array(cipher)),
    };
  }

  async function decryptBackupEnvelope(envelope, password) {
    const salt = b64ToBytes(envelope.salt), iv = b64ToBytes(envelope.iv), data = b64ToBytes(envelope.data);
    const key = await deriveAesKey(password, salt);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data); // throws if password is wrong
    return JSON.parse(new TextDecoder().decode(plain));
  }

  async function handleUploadedFile(file) {
    if (!file) return;
    showUploadStage("progress");
    try {
      if (/\.json$/i.test(file.name)) {
        let data = JSON.parse(await file.text());
        if (data && data.resumeforgeEncrypted) {
          const password = prompt("This backup is password-protected. Enter the password:");
          if (!password) { showUploadStage("body"); return; }
          try {
            data = await decryptBackupEnvelope(data, password);
          } catch (_) {
            showToast("Incorrect password, or the file is corrupted.", "error");
            showUploadStage("body");
            return;
          }
        }
        pendingImport = { kind: "json", fileName: file.name, data };
      } else {
        const { text, parsed } = await window.ResumeParser.parseFile(file);
        pendingImport = { kind: "parsed", fileName: file.name, text, parsed };
      }
      renderImportReview();
    } catch (err) {
      console.error(err);
      showToast("Could not read that file: " + err.message, "error");
      showUploadStage("body");
    }
  }

  /* ---------------- Shareable link (client-side, no server) ---------------- */

  function buildShareLink(doc) {
    if (!window.LZString) return "";
    try {
      const compressed = window.LZString.compressToEncodedURIComponent(JSON.stringify(doc));
      return location.origin + location.pathname + "#share=" + compressed;
    } catch (_) {
      return "";
    }
  }

  function checkSharedLinkOnLoad() {
    const hash = location.hash;
    if (!hash.startsWith("#share=") || !window.LZString) return;
    const compressed = hash.slice("#share=".length);
    history.replaceState(null, "", location.pathname + location.search); // don't re-trigger on refresh
    try {
      const json = window.LZString.decompressFromEncodedURIComponent(compressed);
      if (!json) throw new Error("empty");
      const data = JSON.parse(json);
      pendingImport = { kind: "json", fileName: "Shared link", data };
      openUpload();
      renderImportReview();
    } catch (_) {
      showToast("That share link looks broken or incomplete.", "error");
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
      const old = btn.innerHTML; btn.textContent = "Building…"; btn.disabled = true;
      try {
        if (previewTab === "cover") await window.ResumeDocx.downloadCoverLetter(state());
        else await window.ResumeDocx.download(state());
      }
      catch (err) { console.error(err); showToast("DOCX export failed: " + err.message, "error"); }
      finally { btn.innerHTML = old; btn.disabled = false; }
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

    document.getElementById("btn-export-encrypted").addEventListener("click", async () => {
      document.getElementById("more-dropdown").hidden = true;
      const password = prompt("Choose a password to protect this backup. You'll need it to import the file later.");
      if (!password) return;
      if (password.length < 4) { showToast("Use at least 4 characters for the password.", "error"); return; }
      try {
        const doc = state();
        const envelope = await encryptDocForBackup(doc, password);
        const blob = new Blob([JSON.stringify(envelope)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = (doc.personal.name || "resume").replace(/\s+/g, "-").toLowerCase() + "-encrypted.json";
        a.click(); URL.revokeObjectURL(a.href);
        showToast("Encrypted backup downloaded. Keep the password safe — it can't be recovered.", "success");
      } catch (err) {
        console.error(err);
        showToast("Encryption failed: " + err.message, "error");
      }
    });

    document.getElementById("btn-share-link").addEventListener("click", async () => {
      document.getElementById("more-dropdown").hidden = true;
      const link = buildShareLink(state());
      if (!link) { showToast("Couldn't build a share link right now.", "error"); return; }
      try {
        await navigator.clipboard.writeText(link);
        showToast(link.length > 6000
          ? "Link copied! It's long since this resume has a lot of content — if a coworker's browser rejects it, use Backup (.json) instead."
          : "Share link copied! Anyone who opens it can import a copy of this resume.", "success");
      } catch (_) {
        prompt("Copy this link:", link);
      }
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
    document.getElementById("btn-add-references").addEventListener("click", addReferencesPreset);
  }

  /* ---------------- Reload UI from state ---------------- */

  function reloadUI() {
    refreshPersonalInputs();
    Object.keys(SECTIONS).forEach(renderSection);
    renderCustomSectionsPanels();
    renderLayoutList();
    renderTemplateFilters();
    renderTemplatePicker();
    renderSwatches();
    refreshStyleControls();
    refreshCoverLetterInputs();
    renderSkillLevels();
    renderPreview();
    renderAts();
    refreshJobMatch();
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
  bindJobMatch();
  bindCompare();
  bindPhotoCrop();
  bindCoverLetter();
  bindPreviewTabs();
  bindSkillLevels();
  bindShortcutsHelp();
  bindIconPopoverDismiss();
  bindWizard();
  ensureHistory(store.activeId);
  reloadUI();
  setWizardStep(1);
  checkSharedLinkOnLoad();
  window.addEventListener("hashchange", checkSharedLinkOnLoad);
})();
