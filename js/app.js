/* ===== ResumeForge — app logic ===== */
(function () {
  "use strict";

  const STORAGE_KEY = "resumeforge.v1";

  /* ---------------- Templates & style options ---------------- */

  const TEMPLATES = [
    { id: "modern", name: "Modern" },
    { id: "classic", name: "Classic" },
    { id: "sidebar", name: "Sidebar" },
    { id: "minimal", name: "Minimal" },
    { id: "elegant", name: "Elegant" },
    { id: "bold", name: "Bold" },
  ];

  const ACCENTS = ["#2563eb", "#0d9488", "#7c3aed", "#dc2626", "#d97706", "#0f172a"];

  /* Field definitions for repeatable sections */
  const SECTIONS = {
    experience: {
      label: "Experience",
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
      label: "Education",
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
      label: "Project",
      fields: [
        { key: "name", label: "Project name", ph: "Open Source CRM", w: 1 },
        { key: "link", label: "Link (optional)", ph: "github.com/me/project", w: 1 },
        { key: "desc", label: "Description (one bullet per line)", ph: "What it does and what you used", w: 2, type: "textarea" },
      ],
      title: (e) => e.name || "New project",
    },
    certifications: {
      label: "Certification",
      fields: [
        { key: "name", label: "Certification", ph: "AWS Solutions Architect", w: 2 },
        { key: "issuer", label: "Issuer", ph: "Amazon", w: 1 },
        { key: "year", label: "Year", ph: "2024", w: 1 },
      ],
      title: (e) => e.name || "New certification",
    },
  };

  /* ---------------- State ---------------- */

  function defaultState() {
    return {
      template: "modern",
      accent: "#2563eb",
      font: "sans",
      size: "normal",
      personal: { name: "", title: "", email: "", phone: "", location: "", website: "", summary: "" },
      experience: [],
      education: [],
      projects: [],
      certifications: [],
      skills: "",
      languages: "",
      interests: "",
    };
  }

  let state = loadState();
  let zoom = 1;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return Object.assign(defaultState(), JSON.parse(raw));
    } catch (_) {
      return defaultState();
    }
  }

  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        flashSaved();
      } catch (_) { /* storage full / private mode — ignore */ }
    }, 300);
  }

  let flashTimer = null;
  function flashSaved() {
    const el = document.getElementById("save-status");
    el.textContent = "✓ Saved just now";
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      el.textContent = "✓ Everything you type is saved automatically in your browser.";
    }, 2000);
  }

  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const splitList = (s) => String(s || "").split(",").map((x) => x.trim()).filter(Boolean);
  const splitLines = (s) => String(s || "").split("\n").map((x) => x.trim().replace(/^[-•*]\s*/, "")).filter(Boolean);

  /* ---------------- Editor: personal fields ---------------- */

  const PERSONAL_MAP = {
    "f-name": "name", "f-title": "title", "f-email": "email", "f-phone": "phone",
    "f-location": "location", "f-website": "website", "f-summary": "summary",
  };

  function bindPersonal() {
    for (const [id, key] of Object.entries(PERSONAL_MAP)) {
      const el = document.getElementById(id);
      el.value = state.personal[key] || "";
      el.addEventListener("input", () => {
        state.personal[key] = el.value;
        save(); renderPreview();
      });
    }
    for (const [id, key] of [["f-skills", "skills"], ["f-languages", "languages"], ["f-interests", "interests"]]) {
      const el = document.getElementById(id);
      el.value = state[key] || "";
      el.addEventListener("input", () => { state[key] = el.value; save(); renderPreview(); });
    }
  }

  /* ---------------- Editor: repeatable sections ---------------- */

  function renderSection(section) {
    const cfg = SECTIONS[section];
    const list = document.getElementById("list-" + section);
    list.innerHTML = "";
    state[section].forEach((entry, i) => {
      const card = document.createElement("div");
      card.className = "entry-card";

      const head = document.createElement("div");
      head.className = "entry-head";
      head.innerHTML = `<strong>${esc(cfg.title(entry))}</strong>`;
      const actions = document.createElement("div");
      actions.className = "entry-actions";
      actions.innerHTML = `
        <button title="Move up" ${i === 0 ? "disabled" : ""}>↑</button>
        <button title="Move down" ${i === state[section].length - 1 ? "disabled" : ""}>↓</button>
        <button class="del" title="Delete">✕</button>`;
      const [up, down, del] = actions.querySelectorAll("button");
      up.onclick = () => { move(section, i, -1); };
      down.onclick = () => { move(section, i, 1); };
      del.onclick = () => { state[section].splice(i, 1); save(); renderSection(section); renderPreview(); };
      head.appendChild(actions);
      card.appendChild(head);

      const grid = document.createElement("div");
      grid.className = "grid-2";
      cfg.fields.forEach((f) => {
        const wrap = document.createElement("div");
        wrap.className = "field";
        if (f.w === 2) wrap.style.gridColumn = "1 / -1";
        const lab = document.createElement("label");
        lab.textContent = f.label;
        const input = document.createElement(f.type === "textarea" ? "textarea" : "input");
        if (f.type === "textarea") input.rows = 3;
        input.placeholder = f.ph || "";
        input.value = entry[f.key] || "";
        input.addEventListener("input", () => {
          entry[f.key] = input.value;
          head.querySelector("strong").textContent = cfg.title(entry);
          save(); renderPreview();
        });
        wrap.append(lab, input);
        grid.appendChild(wrap);
      });
      card.appendChild(grid);
      list.appendChild(card);
    });
  }

  function move(section, i, dir) {
    const arr = state[section];
    const j = i + dir;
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
        state[section].push(blank);
        save(); renderSection(section); renderPreview();
      });
    });
  }

  /* ---------------- Template & style pickers ---------------- */

  function renderTemplatePicker() {
    const grid = document.getElementById("template-grid");
    grid.innerHTML = "";
    TEMPLATES.forEach((t) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "template-card" + (state.template === t.id ? " active" : "");
      card.innerHTML = `<div class="template-thumb thumb-${t.id}"></div>${t.name}`;
      card.onclick = () => { state.template = t.id; save(); renderTemplatePicker(); renderPreview(); };
      grid.appendChild(card);
    });
  }

  function renderSwatches() {
    const wrap = document.getElementById("swatches");
    wrap.innerHTML = "";
    ACCENTS.forEach((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "swatch" + (state.accent === c ? " active" : "");
      b.style.background = c;
      b.title = c;
      b.onclick = () => { state.accent = c; save(); renderSwatches(); renderPreview(); };
      wrap.appendChild(b);
    });
    document.getElementById("accent-custom").value = state.accent;
  }

  function bindStyleControls() {
    const custom = document.getElementById("accent-custom");
    custom.addEventListener("input", () => {
      state.accent = custom.value; save(); renderSwatches(); renderPreview();
    });
    const font = document.getElementById("font-select");
    font.value = state.font;
    font.addEventListener("change", () => { state.font = font.value; save(); renderPreview(); });
    const size = document.getElementById("size-select");
    size.value = state.size;
    size.addEventListener("change", () => { state.size = size.value; save(); renderPreview(); });
  }

  /* ---------------- Resume preview rendering ---------------- */

  function contactHTML(p) {
    const bits = [p.email, p.phone, p.location, p.website].filter(Boolean);
    if (!bits.length) return "";
    return `<div class="r-contact">${bits.map((b) => `<span>${esc(b)}</span>`).join("")}</div>`;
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
    return inner ? `<section class="r-section"><h3 class="r-h">${title}</h3>${inner}</section>` : "";
  }

  function buildSections() {
    const p = state.personal;
    const s = {};

    s.summary = p.summary ? sectionHTML("Summary", `<p class="r-summary">${esc(p.summary)}</p>`) : "";

    s.experience = sectionHTML("Experience",
      state.experience.filter((e) => e.role || e.company)
        .map((e) => entryHTML(e.role || e.company, [e.start, e.end].filter(Boolean).join(" – "),
          [e.role ? e.company : "", e.location].filter(Boolean).join(" · "), splitLines(e.desc))).join("") || "");

    s.education = sectionHTML("Education",
      state.education.filter((e) => e.degree || e.school)
        .map((e) => entryHTML(e.degree || e.school, [e.start, e.end].filter(Boolean).join(" – "),
          [e.degree ? e.school : "", e.location].filter(Boolean).join(" · "), splitLines(e.desc))).join("") || "");

    s.projects = sectionHTML("Projects",
      state.projects.filter((e) => e.name || e.desc)
        .map((e) => entryHTML(e.name || "Project", "", e.link || "", splitLines(e.desc))).join("") || "");

    s.certifications = sectionHTML("Certifications",
      state.certifications.filter((e) => e.name)
        .map((e) => entryHTML(e.name, e.year || "", e.issuer || "", [])).join("") || "");

    const skills = splitList(state.skills);
    s.skills = skills.length ? sectionHTML("Skills", `<ul class="r-chips">${skills.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`) : "";

    const langs = splitList(state.languages);
    s.languages = langs.length ? sectionHTML("Languages", `<ul class="r-plainlist">${langs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`) : "";

    const interests = splitList(state.interests);
    s.interests = interests.length ? sectionHTML("Interests", `<ul class="r-plainlist">${interests.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`) : "";

    return s;
  }

  function renderPreview() {
    const sheet = document.getElementById("resume-sheet");
    const p = state.personal;
    sheet.className = `sheet template-${state.template} font-${state.font} size-${state.size}`;
    sheet.style.setProperty("--accent", state.accent);

    const hasContent = p.name || p.title || p.summary || state.experience.length ||
      state.education.length || state.projects.length || state.skills;

    if (!hasContent) {
      sheet.innerHTML = `<div class="r-empty">Your resume preview will appear here.<br>Start by filling in your name on the left. ✍️</div>`;
      return;
    }

    const s = buildSections();
    const isSidebar = state.template === "sidebar";

    const header = `
      <header class="r-header">
        <h1 class="r-name">${esc(p.name || "Your Name")}</h1>
        ${p.title ? `<p class="r-title">${esc(p.title)}</p>` : ""}
        ${isSidebar ? "" : contactHTML(p)}
      </header>`;

    let body;
    if (isSidebar) {
      const contact = contactHTML(p) ? sectionHTML("Contact", contactHTML(p)) : "";
      body = `
        <div class="r-body">
          <aside class="r-side">${contact}${s.skills}${s.languages}${s.certifications}${s.interests}</aside>
          <div class="r-main">${s.summary}${s.experience}${s.education}${s.projects}</div>
        </div>`;
    } else {
      body = `<div class="r-body">${s.summary}${s.experience}${s.education}${s.projects}${s.skills}${s.certifications}${s.languages}${s.interests}</div>`;
    }

    sheet.innerHTML = header + body;

    document.getElementById("preview-template-name").textContent =
      "Template: " + (TEMPLATES.find((t) => t.id === state.template)?.name || state.template);
  }

  /* ---------------- Zoom ---------------- */

  function applyZoom() {
    const sheet = document.getElementById("resume-sheet");
    sheet.style.transform = zoom === 1 ? "" : `scale(${zoom})`;
    document.getElementById("zoom-label").textContent = Math.round(zoom * 100) + "%";
  }

  /* ---------------- Toolbar actions ---------------- */

  function bindToolbar() {
    document.getElementById("btn-pdf").addEventListener("click", () => {
      // Browser print-to-PDF gives a pixel-perfect copy of the preview.
      window.print();
    });

    document.getElementById("btn-docx").addEventListener("click", async () => {
      const btn = document.getElementById("btn-docx");
      const old = btn.textContent;
      btn.textContent = "Building…"; btn.disabled = true;
      try {
        await window.ResumeDocx.download(state);
      } catch (err) {
        console.error(err);
        alert("Sorry, DOCX export failed: " + err.message);
      } finally {
        btn.textContent = old; btn.disabled = false;
      }
    });

    document.getElementById("btn-export-json").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = (state.personal.name || "resume").replace(/\s+/g, "-").toLowerCase() + "-resumeforge.json";
      a.click();
      URL.revokeObjectURL(a.href);
    });

    const fileInput = document.getElementById("import-file");
    document.getElementById("btn-import").addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", async () => {
      const file = fileInput.files[0];
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        state = Object.assign(defaultState(), data);
        save(); initFromState();
      } catch (_) {
        alert("That file doesn't look like a ResumeForge backup (.json).");
      }
      fileInput.value = "";
    });

    document.getElementById("btn-clear").addEventListener("click", () => {
      if (!confirm("Erase ALL resume data? This cannot be undone.\n(Tip: use Backup first to keep a copy.)")) return;
      state = defaultState();
      localStorage.removeItem(STORAGE_KEY);
      initFromState();
    });

    document.getElementById("btn-zoom-in").addEventListener("click", () => { zoom = Math.min(1.5, zoom + 0.1); applyZoom(); });
    document.getElementById("btn-zoom-out").addEventListener("click", () => { zoom = Math.max(0.4, zoom - 0.1); applyZoom(); });
  }

  /* ---------------- Init ---------------- */

  function initFromState() {
    bindPersonalValues();
    Object.keys(SECTIONS).forEach(renderSection);
    renderTemplatePicker();
    renderSwatches();
    document.getElementById("font-select").value = state.font;
    document.getElementById("size-select").value = state.size;
    renderPreview();
  }

  function bindPersonalValues() {
    for (const [id, key] of Object.entries(PERSONAL_MAP)) {
      document.getElementById(id).value = state.personal[key] || "";
    }
    document.getElementById("f-skills").value = state.skills || "";
    document.getElementById("f-languages").value = state.languages || "";
    document.getElementById("f-interests").value = state.interests || "";
  }

  // Flush any pending debounced save before the tab is closed or hidden.
  window.addEventListener("pagehide", () => {
    if (!saveTimer) return;
    clearTimeout(saveTimer);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
  });

  bindPersonal();
  bindAddButtons();
  bindStyleControls();
  bindToolbar();
  initFromState();
})();
