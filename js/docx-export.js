/* ===== ResumeForge — DOCX export (uses the `docx` UMD library) ===== */
(function () {
  "use strict";

  const splitList = (s) => String(s || "").split(",").map((x) => x.trim()).filter(Boolean);
  const splitLines = (s) => String(s || "").split("\n").map((x) => x.trim().replace(/^[-•*]\s*/, "")).filter(Boolean);

  function hexColor(accent) {
    const m = /^#?([0-9a-f]{6})$/i.exec(accent || "");
    return m ? m[1].toUpperCase() : "2563EB";
  }

  async function download(state) {
    if (!window.docx) throw new Error("DOCX library not loaded.");
    const {
      Document, Packer, Paragraph, TextRun, TabStopType, AlignmentType, BorderStyle,
    } = window.docx;

    const accent = hexColor(state.accent);
    const p = state.personal;
    const children = [];
    const PAGE_WIDTH_TWIP = 9360; // usable width for right-aligned tab stop (letter, 1" margins)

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

    /* --- Summary --- */
    if (p.summary) {
      children.push(sectionHeading("Summary"), bodyText(p.summary));
    }

    /* --- Experience --- */
    const exp = state.experience.filter((e) => e.role || e.company);
    if (exp.length) {
      children.push(sectionHeading("Experience"));
      exp.forEach((e) => {
        children.push(entryTop(e.role || e.company, [e.start, e.end].filter(Boolean).join(" – ")));
        const sub = [e.role ? e.company : "", e.location].filter(Boolean).join(" · ");
        if (sub) children.push(subLine(sub));
        children.push(...bullets(splitLines(e.desc)));
      });
    }

    /* --- Education --- */
    const edu = state.education.filter((e) => e.degree || e.school);
    if (edu.length) {
      children.push(sectionHeading("Education"));
      edu.forEach((e) => {
        children.push(entryTop(e.degree || e.school, [e.start, e.end].filter(Boolean).join(" – ")));
        const sub = [e.degree ? e.school : "", e.location].filter(Boolean).join(" · ");
        if (sub) children.push(subLine(sub));
        children.push(...bullets(splitLines(e.desc)));
      });
    }

    /* --- Projects --- */
    const projects = state.projects.filter((e) => e.name || e.desc);
    if (projects.length) {
      children.push(sectionHeading("Projects"));
      projects.forEach((e) => {
        children.push(entryTop(e.name || "Project", ""));
        if (e.link) children.push(subLine(e.link));
        children.push(...bullets(splitLines(e.desc)));
      });
    }

    /* --- Skills --- */
    const skills = splitList(state.skills);
    if (skills.length) {
      children.push(sectionHeading("Skills"), bodyText(skills.join("  •  ")));
    }

    /* --- Certifications --- */
    const certs = state.certifications.filter((e) => e.name);
    if (certs.length) {
      children.push(sectionHeading("Certifications"));
      certs.forEach((e) => {
        children.push(entryTop(e.name, e.year || ""));
        if (e.issuer) children.push(subLine(e.issuer));
      });
    }

    /* --- Languages & Interests --- */
    const langs = splitList(state.languages);
    if (langs.length) children.push(sectionHeading("Languages"), bodyText(langs.join("  •  ")));
    const interests = splitList(state.interests);
    if (interests.length) children.push(sectionHeading("Interests"), bodyText(interests.join("  •  ")));

    const doc = new Document({
      styles: {
        default: {
          document: { run: { font: "Calibri", size: 21 }, paragraph: { spacing: { line: 276 } } },
        },
      },
      sections: [{
        properties: {
          page: { margin: { top: 720, bottom: 720, left: 900, right: 900 } },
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
