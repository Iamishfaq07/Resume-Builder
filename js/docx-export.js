/* ===== ResumeForge — DOCX export (uses the `docx` UMD library) ===== */
(function () {
  "use strict";

  const splitList = (s) => String(s || "").split(",").map((x) => x.trim()).filter(Boolean);
  const splitLines = (s) => String(s || "").split("\n").map((x) => x.trim().replace(/^[-•*]\s*/, "")).filter(Boolean);

  function hexColor(accent) {
    const m = /^#?([0-9a-f]{6})$/i.exec(accent || "");
    return m ? m[1].toUpperCase() : "4F46E5";
  }

  // Page sizes in twips (1/1440 inch), portrait, 1" margins.
  const PAGE_SIZES = {
    a4: { width: 11906, height: 16838 },
    letter: { width: 12240, height: 15840 },
  };

  async function download(state) {
    if (!window.docx) throw new Error("DOCX library not loaded.");
    const {
      Document, Packer, Paragraph, TextRun, TabStopType, AlignmentType, BorderStyle,
    } = window.docx;

    const accent = hexColor(state.accent);
    const p = state.personal;
    const children = [];
    const page = PAGE_SIZES[state.paperSize] || PAGE_SIZES.a4;
    const PAGE_WIDTH_TWIP = page.width - 1800; // usable width for right-aligned tab stop, minus 1" margins

    const sectionHeading = (text) =>
      new Paragraph({
        spacing: { before: 240, after: 100 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: accent } },
        children: [new TextRun({ text: text.toUpperCase(), bold: true, color: accent, size: 22 })],
      });

    const entryTop = (left, right) =>
      new Paragraph({
        spacing: { before: 120 },
        tabStops: [{ type: TabStopType.RIGHT, position: PAGE_WIDTH_TWIP }],
        children: [
          new TextRun({ text: left, bold: true, size: 22 }),
          ...(right ? [new TextRun({ text: "\t" + right, color: "666666", size: 20 })] : []),
        ],
      });

    const subLine = (text) =>
      new Paragraph({ children: [new TextRun({ text, italics: true, color: "666666", size: 20 })] });

    const bullets = (lines) =>
      lines.map((l) => new Paragraph({ text: l, bullet: { level: 0 }, spacing: { after: 40 } }));

    const bodyText = (text) => new Paragraph({ children: [new TextRun({ text, size: 21 })] });

    /* --- Header --- */
    children.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: p.name || "Your Name", bold: true, size: 52 })],
    }));
    if (p.title) {
      children.push(new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: p.title, color: accent, size: 26 })],
      }));
    }
    const contact = [p.email, p.phone, p.location, p.website].filter(Boolean).join("   |   ");
    if (contact) {
      children.push(new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 120 },
        children: [new TextRun({ text: contact, color: "666666", size: 19 })],
      }));
    }

    const show = state.show || {};

    /* --- Section builders, keyed to match state.sectionOrder ids --- */
    const builders = {
      summary: () => { if (show.summary !== false && p.summary) { children.push(sectionHeading("Summary"), bodyText(p.summary)); } },
      experience: () => {
        if (show.experience === false) return;
        const exp = state.experience.filter((e) => e.role || e.company);
        if (!exp.length) return;
        children.push(sectionHeading("Experience"));
        exp.forEach((e) => {
          children.push(entryTop(e.role || e.company, [e.start, e.end].filter(Boolean).join(" – ")));
          const sub = [e.role ? e.company : "", e.location].filter(Boolean).join(" · ");
          if (sub) children.push(subLine(sub));
          children.push(...bullets(splitLines(e.desc)));
        });
      },
      education: () => {
        if (show.education === false) return;
        const edu = state.education.filter((e) => e.degree || e.school);
        if (!edu.length) return;
        children.push(sectionHeading("Education"));
        edu.forEach((e) => {
          children.push(entryTop(e.degree || e.school, [e.start, e.end].filter(Boolean).join(" – ")));
          const sub = [e.degree ? e.school : "", e.location].filter(Boolean).join(" · ");
          if (sub) children.push(subLine(sub));
          children.push(...bullets(splitLines(e.desc)));
        });
      },
      projects: () => {
        if (show.projects === false) return;
        const projects = state.projects.filter((e) => e.name || e.desc);
        if (!projects.length) return;
        children.push(sectionHeading("Projects"));
        projects.forEach((e) => {
          children.push(entryTop(e.name || "Project", ""));
          if (e.link) children.push(subLine(e.link));
          children.push(...bullets(splitLines(e.desc)));
        });
      },
      skills: () => {
        if (show.skills === false) return;
        const skills = splitList(state.skills);
        if (skills.length) children.push(sectionHeading("Skills"), bodyText(skills.join("  •  ")));
      },
      certifications: () => {
        if (show.certifications === false) return;
        const certs = state.certifications.filter((e) => e.name);
        if (!certs.length) return;
        children.push(sectionHeading("Certifications"));
        certs.forEach((e) => {
          children.push(entryTop(e.name, e.year || ""));
          if (e.issuer) children.push(subLine(e.issuer));
        });
      },
      languages: () => {
        if (show.languages === false) return;
        const langs = splitList(state.languages);
        if (langs.length) children.push(sectionHeading("Languages"), bodyText(langs.join("  •  ")));
      },
      interests: () => {
        if (show.interests === false) return;
        const interests = splitList(state.interests);
        if (interests.length) children.push(sectionHeading("Interests"), bodyText(interests.join("  •  ")));
      },
    };

    (state.customSections || []).forEach((cs) => {
      builders["custom:" + cs.id] = () => {
        if (cs.show === false) return;
        const items = (cs.items || []).filter((it) => it.heading || it.desc);
        if (!items.length) return;
        children.push(sectionHeading(cs.title || "Section"));
        items.forEach((it) => {
          children.push(entryTop(it.heading || "", it.dates || ""));
          if (it.sub) children.push(subLine(it.sub));
          children.push(...bullets(splitLines(it.desc)));
        });
      };
    });

    const order = Array.isArray(state.sectionOrder) && state.sectionOrder.length
      ? state.sectionOrder
      : ["summary", "experience", "education", "projects", "certifications", "skills", "languages", "interests"];
    order.forEach((key) => { if (builders[key]) builders[key](); });

    const doc = new Document({
      styles: {
        default: {
          document: { run: { font: "Calibri", size: 21 }, paragraph: { spacing: { line: 276 } } },
        },
      },
      sections: [{
        properties: {
          page: {
            size: { width: page.width, height: page.height },
            margin: { top: 720, bottom: 720, left: 900, right: 900 },
          },
        },
        children,
      }],
    });

    const blob = await Packer.toBlob(doc);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = (p.name || "resume").replace(/\s+/g, "-").toLowerCase() + "-resume.docx";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  window.ResumeDocx = { download };
})();
