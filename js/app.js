/* ===== ResumeForge — app logic ===== */
(function () {
  "use strict";

  const STORAGE_KEY = "resumeforge.v2";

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

  const ACCENTS = ["#2563eb", "#0d9488", "#7c3aed", "#dc2626", "#d97706", "#0f172a"];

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

  /* ---------------- State: doc (single resume) + store (list of docs) ---------------- */

  function defaultDoc(name) {
    return {
      name: name || "My Resume",
      template: "modern",
      accent: "#2563eb",
      font: "sans",
      size: "normal",
      photo: "",
      show: { experience: true, education: true, projects: true, certifications: true },
      personal: { name: "", title: "", email: "", phone: "", location: "", website: "", summary: "" },
      experience: [], education: [], projects: [], certifications: [],
      skills: "", languages: "", interests: "",
    };
  }

  function defaultStore() {
    return { activeId: "r1", docs: { r1: defaultDoc("My Resume") } };
  }

  let store = loadStore();
  let zoom = 1;
  const state = () => store.docs[store.activeId];

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return migrate(JSON.parse(raw));
      // Try to migrate v1 (single-doc format).
      const v1 = localStorage.getItem("resumeforge.v1");
      if (v1) {
        const doc = Object.assign(defaultDoc("My Resume"), JSON.parse(v1));
        return { activeId: "r1", docs: { r1: doc } };
      }
    } catch (_) {}
    return defaultStore();
  }

  function migrate(s) {
    // Ensure all docs have every field.
    for (const id of Object.keys(s.docs || {})) {
      s.docs[id] = Object.assign(defaultDoc(), s.docs[id]);
      const doc = s.docs[id];
      doc.show = Object.assign({ experience: true, education: true, projects: true, certifications: true }, doc.show || {});
      doc.personal = Object.assign({ name: "", title: "", email: "", phone: "", location: "", website: "", summary: "" }, doc.personal || {});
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
    for (const [id, key] of Object.entries(PERSONAL_MAP)) {
      document.getElementById(id).value = doc.personal[key] || "";
    }
    document.getElementById("f-skills").value = doc.skills || "";
    document.getElementById("f-languages").value = doc.languages || "";
    document.getElementById("f-interests").value = doc.interests || "";
  }

  /* ---------------- Repeatable sections ---------------- */

  function renderSection(section) {
    const cfg = SECTIONS[section];
    const doc = state();
    const list = document.getElementById("list-" + section);
    list.innerHTML = "";
    doc[section].forEach((entry, i) => {
      const card = document.createElement("div");
      card.className = "entry-card";
      const head = document.createElement("div");
      head.className = "entry-head";
      head.innerHTML = `<strong>${esc(cfg.title(entry))}</strong>`;
      const actions = document.createElement("div");
      actions.className = "entry-actions";
      actions.innerHTML = `
        <button title="Move up" ${i === 0 ? "disabled" : ""}>↑</button>
        <button title="Move down" ${i === doc[section].length - 1 ? "disabled" : ""}>↓</button>
        <button class="del" title="Delete">✕</button>`;
      const [up, down, del] = actions.querySelectorAll("button");
      up.onclick = () => move(section, i, -1);
      down.onclick = () => move(section, i, 1);
      del.onclick = () => { doc[section].splice(i, 1); save(); renderSection(section); renderPreview(); renderAts(); };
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
          save(); renderPreview(); renderAts();
        });
        wrap.append(lab, input);
        grid.appendChild(wrap);
      });
      card.appendChild(grid);
      list.appendChild(card);
    });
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

  function bindSectionToggles() {
    document.querySelectorAll("[data-hide]").forEach((cb) => {
      cb.addEventListener("change", () => {
        state().show[cb.dataset.hide] = cb.checked;
        save(); renderPreview();
      });
    });
  }

  function refreshSectionToggles() {
    document.querySelectorAll("[data-hide]").forEach((cb) => {
      cb.checked = state().show[cb.dataset.hide] !== false;
    });
  }

  /* ---------------- Template & style pickers ---------------- */

  function renderTemplatePicker() {
    const grid = document.getElementById("template-grid");
    grid.innerHTML = "";
    TEMPLATES.forEach((t) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "template-card" + (state().template === t.id ? " active" : "");
      card.innerHTML = `<div class="template-thumb thumb-${t.id}"></div>${t.name}`;
      card.onclick = () => { state().template = t.id; save(); renderTemplatePicker(); renderPreview(); };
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
    document.getElementById("font-select").addEventListener("change", (e) => {
      state().font = e.target.value; save(); renderPreview();
    });
    document.getElementById("size-select").addEventListener("change", (e) => {
      state().size = e.target.value; save(); renderPreview();
    });

    /* Photo */
    const showPhoto = document.getElementById("show-photo");
    const picker = document.getElementById("photo-picker");
    const clearBtn = document.getElementById("btn-photo-clear");
    const fileInput = document.getElementById("photo-file");
    document.getElementById("btn-photo-choose").addEventListener("click", () => fileInput.click());
    showPhoto.addEventListener("change", () => {
      picker.hidden = !showPhoto.checked;
      clearBtn.hidden = !showPhoto.checked || !state().photo;
      renderPreview();
    });
    fileInput.addEventListener("change", async () => {
      const f = fileInput.files[0]; if (!f) return;
      if (f.size > 2 * 1024 * 1024) { alert("Please pick a photo under 2 MB."); return; }
      const reader = new FileReader();
      reader.onload = () => {
        state().photo = reader.result;
        clearBtn.hidden = false;
        save(); renderPreview();
      };
      reader.readAsDataURL(f);
      fileInput.value = "";
    });
    clearBtn.addEventListener("click", () => {
      state().photo = "";
      clearBtn.hidden = true;
      save(); renderPreview();
    });
  }

  function refreshStyleControls() {
    document.getElementById("font-select").value = state().font;
    document.getElementById("size-select").value = state().size;
    const doc = state();
    const showPhoto = document.getElementById("show-photo");
    showPhoto.checked = !!doc.photo;
    document.getElementById("photo-picker").hidden = !showPhoto.checked;
    document.getElementById("btn-photo-clear").hidden = !doc.photo;
  }

  /* ---------------- Preview rendering ---------------- */

  function contactHTML(p) {
    const bits = [p.email, p.phone, p.location, p.website].filter(Boolean);
    if (!bits.length) return "";
    return `<div class="r-contact">${bits.map((b) => `<span>${esc(b)}</span>`).join("")}</div>`;
  }

  function photoHTML() {
    const doc = state();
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
    return inner ? `<section class="r-section"><h3 class="r-h">${title}</h3>${inner}</section>` : "";
  }

  function buildSections() {
    const doc = state(); const p = doc.personal; const s = {};

    s.summary = p.summary ? sectionHTML("Summary", `<p class="r-summary">${esc(p.summary)}</p>`) : "";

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
    s.skills = skills.length ? sectionHTML("Skills", `<ul class="r-chips">${skills.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`) : "";

    const langs = splitList(doc.languages);
    s.languages = langs.length ? sectionHTML("Languages", `<ul class="r-plainlist">${langs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`) : "";

    const interests = splitList(doc.interests);
    s.interests = interests.length ? sectionHTML("Interests", `<ul class="r-plainlist">${interests.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`) : "";

    return s;
  }

  function renderPreview() {
    const sheet = document.getElementById("resume-sheet");
    const doc = state(); const p = doc.personal;
    sheet.className = `sheet template-${doc.template} font-${doc.font} size-${doc.size}`;
    sheet.style.setProperty("--accent", doc.accent);

    const hasContent = p.name || p.title || p.summary || doc.experience.length ||
      doc.education.length || doc.projects.length || doc.skills;

    if (!hasContent) {
      sheet.innerHTML = `<div class="r-empty">Your resume preview will appear here.<br>Start on the left, or click <strong>Upload resume</strong> to import an existing one. ✍️</div>`;
      return;
    }

    const s = buildSections();
    const isSidebar = doc.template === "sidebar";
    const header = `
      <header class="r-header">
        ${photoHTML()}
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
    } else if (doc.template === "compact") {
      body = `<div class="r-body">
        <div class="r-main">${s.summary}${s.experience}${s.projects}</div>
        <div class="r-side">${s.skills}${s.education}${s.certifications}${s.languages}${s.interests}</div>
      </div>`;
    } else {
      body = `<div class="r-body">${s.summary}${s.experience}${s.education}${s.projects}${s.skills}${s.certifications}${s.languages}${s.interests}</div>`;
    }
    sheet.innerHTML = header + body;

    document.getElementById("preview-template-name").textContent =
      "Template: " + (TEMPLATES.find((t) => t.id === doc.template)?.name || doc.template);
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

    c(doc.experience.filter((e) => e.role || e.company).length > 0, "fail",
      doc.experience.filter((e) => e.role || e.company).length > 0 ? "Experience section has entries" : "Add at least one experience entry");

    const bulletsOk = doc.experience.some((e) => splitLines(e.desc).length >= 2);
    c(bulletsOk, "warn", bulletsOk ? "Experience bullets look good" : "Add 2+ bullet points per experience");

    const hasNumbers = doc.experience.some((e) => /\d/.test(e.desc || ""));
    c(hasNumbers, "warn", hasNumbers ? "Uses measurable results (numbers)" : "Quantify achievements (e.g. \"reduced X by 30%\")");

    c(doc.education.filter((e) => e.degree || e.school).length > 0, "warn",
      doc.education.filter((e) => e.degree || e.school).length > 0 ? "Education is filled in" : "Add your education");

    const contactBits = [p.email, p.phone, p.location, p.website].filter(Boolean).length;
    c(contactBits >= 3, "warn", contactBits >= 3 ? "Contact info is complete" : "Add more contact info (email + phone + location)");

    return checks;
  }

  function renderAts() {
    const checks = runAts();
    const passed = checks.filter((x) => x.ok).length;
    const total = checks.length;
    const pct = Math.round((passed / total) * 100);

    const score = document.getElementById("ats-score");
    score.textContent = pct + "%";
    score.className = "ats-score " + (pct >= 80 ? "good" : pct >= 55 ? "ok" : "bad");

    const list = document.getElementById("ats-list");
    list.innerHTML = checks.map((chk) => {
      const cls = chk.ok ? "pass" : chk.level;
      const icon = chk.ok ? "✓" : (chk.level === "fail" ? "✕" : "!");
      return `<li class="${cls}"><span>${icon}</span> ${esc(chk.text)}</li>`;
    }).join("");
  }

  /* ---------------- Resumes dropdown (multiple docs) ---------------- */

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
      save(); reloadUI(); dd.hidden = true;
    }));
    dd.querySelectorAll("[data-rename]").forEach((btn) => btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.dataset.rename;
      const cur = store.docs[id].name;
      const nn = prompt("Rename resume:", cur);
      if (nn && nn.trim()) { store.docs[id].name = nn.trim(); save(); renderResumesMenu(); }
    }));
    dd.querySelectorAll("[data-delete]").forEach((btn) => btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.dataset.delete;
      if (!confirm(`Delete "${store.docs[id].name}"?`)) return;
      delete store.docs[id];
      if (store.activeId === id) store.activeId = Object.keys(store.docs)[0];
      save(); reloadUI(); renderResumesMenu();
    }));
    dd.querySelector("[data-new]")?.addEventListener("click", () => {
      const id = "r" + Date.now();
      store.docs[id] = defaultDoc("Untitled Resume");
      store.activeId = id; save(); reloadUI(); dd.hidden = true;
    });
    dd.querySelector("[data-duplicate]")?.addEventListener("click", () => {
      const id = "r" + Date.now();
      store.docs[id] = JSON.parse(JSON.stringify(state()));
      store.docs[id].name = (store.docs[id].name || "Resume") + " (copy)";
      store.activeId = id; save(); reloadUI(); dd.hidden = true;
    });
  }

  function bindResumesMenu() {
    const btn = document.getElementById("btn-resumes");
    const dd = document.getElementById("resumes-dropdown");
    btn.addEventListener("click", () => { dd.hidden = !dd.hidden; if (!dd.hidden) renderResumesMenu(); });
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".resumes-menu")) dd.hidden = true;
    });
  }

  /* ---------------- Upload / auto-fill ---------------- */

  function openUpload() { document.getElementById("upload-modal").hidden = false; }
  function closeUpload() {
    document.getElementById("upload-modal").hidden = true;
    document.getElementById("upload-body").hidden = false;
    document.getElementById("upload-progress").hidden = true;
  }

  async function handleUploadedFile(file) {
    if (!file) return;
    document.getElementById("upload-body").hidden = true;
    document.getElementById("upload-progress").hidden = false;
    try {
      const { parsed } = await window.ResumeParser.parseFile(file);
      // Merge into a NEW doc so we don't clobber current work.
      const id = "r" + Date.now();
      const doc = defaultDoc(file.name.replace(/\.(pdf|docx|txt)$/i, "") || "Imported Resume");
      Object.assign(doc.personal, parsed.personal);
      doc.experience = parsed.experience || [];
      doc.education = parsed.education || [];
      doc.projects = parsed.projects || [];
      doc.certifications = parsed.certifications || [];
      doc.skills = parsed.skills || ""; doc.languages = parsed.languages || ""; doc.interests = parsed.interests || "";
      store.docs[id] = doc; store.activeId = id;
      save(); reloadUI();
      closeUpload();
      alert("✅ Imported! Please review the parsed sections — automatic parsing isn't perfect.");
    } catch (err) {
      console.error(err);
      alert("Could not read that file: " + err.message);
      closeUpload();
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
    drop.addEventListener("drop", (e) => {
      e.preventDefault();
      const file = e.dataTransfer.files[0];
      if (file) handleUploadedFile(file);
    });
    fileInput.addEventListener("change", () => {
      const file = fileInput.files[0];
      fileInput.value = "";
      if (file) handleUploadedFile(file);
    });
  }

  /* ---------------- Zoom ---------------- */
  function applyZoom() {
    document.getElementById("resume-sheet").style.transform = zoom === 1 ? "" : `scale(${zoom})`;
    document.getElementById("zoom-label").textContent = Math.round(zoom * 100) + "%";
  }

  /* ---------------- Toolbar ---------------- */

  function bindToolbar() {
    document.getElementById("btn-pdf").addEventListener("click", () => window.print());

    document.getElementById("btn-docx").addEventListener("click", async () => {
      const btn = document.getElementById("btn-docx");
      const old = btn.textContent; btn.textContent = "Building…"; btn.disabled = true;
      try { await window.ResumeDocx.download(state()); }
      catch (err) { console.error(err); alert("DOCX export failed: " + err.message); }
      finally { btn.textContent = old; btn.disabled = false; }
    });

    document.getElementById("btn-export-json").addEventListener("click", () => {
      const doc = state();
      const blob = new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = (doc.personal.name || "resume").replace(/\s+/g, "-").toLowerCase() + "-resumeforge.json";
      a.click(); URL.revokeObjectURL(a.href);
    });

    const fileInput = document.getElementById("import-file");
    document.getElementById("btn-import").addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", async () => {
      const file = fileInput.files[0]; if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        const id = "r" + Date.now();
        store.docs[id] = Object.assign(defaultDoc(data.name || "Imported"), data);
        store.activeId = id; save(); reloadUI();
      } catch (_) { alert("That file doesn't look like a ResumeForge backup (.json)."); }
      fileInput.value = "";
    });

    document.getElementById("btn-clear").addEventListener("click", () => {
      if (!confirm(`Erase the current resume "${state().name}"? This cannot be undone.`)) return;
      const id = store.activeId;
      store.docs[id] = defaultDoc(state().name);
      save(); reloadUI();
    });

    document.getElementById("btn-zoom-in").addEventListener("click", () => { zoom = Math.min(1.5, zoom + 0.1); applyZoom(); });
    document.getElementById("btn-zoom-out").addEventListener("click", () => { zoom = Math.max(0.4, zoom - 0.1); applyZoom(); });
  }

  /* ---------------- Reload UI from state ---------------- */

  function reloadUI() {
    refreshPersonalInputs();
    Object.keys(SECTIONS).forEach(renderSection);
    refreshSectionToggles();
    renderTemplatePicker();
    renderSwatches();
    refreshStyleControls();
    renderPreview();
    renderAts();
    renderResumesMenu();
  }

  /* Flush pending save before tab is closed. */
  window.addEventListener("pagehide", () => {
    if (!saveTimer) return;
    clearTimeout(saveTimer);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch (_) {}
  });

  bindPersonal();
  bindAddButtons();
  bindSectionToggles();
  bindStyleControls();
  bindToolbar();
  bindResumesMenu();
  bindUpload();
  reloadUI();
})();
