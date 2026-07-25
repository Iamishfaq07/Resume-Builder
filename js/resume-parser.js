/* ===== ResumeForge — resume upload & parser =====
   Extracts text from PDF / DOCX / TXT, then heuristically fills the state.
   Everything runs client-side. pdfjs and mammoth are vendored in /vendor.
*/
(function () {
  "use strict";

  /* ---------- Text extraction ---------- */

  async function pdfToText(file) {
    if (!window.pdfjsLib) throw new Error("PDF library did not load.");
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = "vendor/pdf.worker.min.js";
    const buf = await file.arrayBuffer();
    const pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
    let out = "";
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      // Group items into lines by Y position.
      const lines = new Map();
      content.items.forEach((it) => {
        const y = Math.round(it.transform[5]);
        if (!lines.has(y)) lines.set(y, []);
        lines.get(y).push({ x: it.transform[4], s: it.str });
      });
      const sortedY = [...lines.keys()].sort((a, b) => b - a);
      sortedY.forEach((y) => {
        const row = lines.get(y).sort((a, b) => a.x - b.x).map((r) => r.s).join(" ");
        out += row + "\n";
      });
      out += "\n";
    }
    return out;
  }

  async function docxToText(file) {
    if (!window.mammoth) throw new Error("DOCX library did not load.");
    const buf = await file.arrayBuffer();
    const res = await window.mammoth.extractRawText({ arrayBuffer: buf });
    return res.value || "";
  }

  async function txtToText(file) { return await file.text(); }

  // Minimal RTF stripper: good enough for the plain-text resumes most RTF
  // exporters produce (no embedded images/objects).
  function rtfToText(raw) {
    let text = raw;
    text = text.replace(/\{\\\*[^{}]*\}/g, ""); // drop \*-marked destination groups
    text = text.replace(/\{\\(fonttbl|colortbl|stylesheet|info|generator)[^{}]*(\{[^{}]*\}[^{}]*)*\}/gi, "");
    text = text.replace(/\\par[d]?\b ?/g, "\n");
    text = text.replace(/\\tab\b ?/g, "\t");
    text = text.replace(/\\'([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
    text = text.replace(/\\u(-?\d+)\d*\??/g, (_, code) => String.fromCharCode(((parseInt(code, 10) + 65536) % 65536)));
    text = text.replace(/\\[a-zA-Z]+-?\d* ?/g, "");
    text = text.replace(/[{}]/g, "");
    text = text.replace(/\\\\/g, "\\");
    return text.replace(/\r/g, "").replace(/\n{3,}/g, "\n\n");
  }
  async function rtfFileToText(file) { return rtfToText(await file.text()); }

  async function extractText(file) {
    const name = file.name.toLowerCase();
    if (name.endsWith(".pdf")) return pdfToText(file);
    if (name.endsWith(".docx")) return docxToText(file);
    if (name.endsWith(".rtf")) return rtfFileToText(file);
    if (name.endsWith(".txt")) return txtToText(file);
    // Sniff by content when the extension is missing or wrong.
    const head = await file.slice(0, 8).text().catch(() => "");
    if (head.startsWith("{\\rtf")) return rtfFileToText(file);
    const first = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    if (first[0] === 0x50 && first[1] === 0x4b) return docxToText(file);
    if (first[0] === 0x25 && first[1] === 0x50) return pdfToText(file);
    return txtToText(file);
  }

  /* ---------- Parsing helpers ---------- */

  const HEADINGS = {
    summary: /^(summary|profile|objective|about( me)?)\s*:?$/i,
    experience: /^(experience|work experience|professional experience|employment( history)?|work history|career)\s*:?$/i,
    education: /^(education|academic background|academics|qualifications)\s*:?$/i,
    projects: /^(projects|personal projects|selected projects|side projects)\s*:?$/i,
    certifications: /^(certifications?|licenses?|courses)\s*:?$/i,
    skills: /^(skills|technical skills|core competencies|technologies|tech stack)\s*:?$/i,
    languages: /^(languages?)\s*:?$/i,
    interests: /^(interests?|hobbies)\s*:?$/i,
    awards: /^(awards|honou?rs|achievements|accomplishments)\s*:?$/i,
    references: /^references\s*:?$/i,
  };

  const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
  const PHONE_RE = /(?:\+?\d[\d\s().-]{7,}\d)/;
  const URL_RE = /(https?:\/\/[^\s,;]+|(?:www\.|linkedin\.com|github\.com|gitlab\.com)[^\s,;]+)/i;
  const DATE_TOKEN = /(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t)?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)/i;
  const DATE_RANGE_RE = new RegExp(
    "(" + DATE_TOKEN.source + "\\.?\\s*\\d{4}|\\d{4}|\\d{1,2}/\\d{4})\\s*[–\\-—to]+\\s*" +
    "(Present|Current|Now|" + DATE_TOKEN.source + "\\.?\\s*\\d{4}|\\d{4}|\\d{1,2}/\\d{4})",
    "i"
  );
  const YEAR_RANGE_RE = /\b(19|20)\d{2}\s*[–\-—to]+\s*(Present|Current|Now|(?:19|20)\d{2})/i;

  function cleanLine(s) {
    return s.replace(/[•●‣◦⁃▪●■◦]/g, "").replace(/\s+/g, " ").trim();
  }

  function classifyHeading(line) {
    const s = line.trim();
    if (s.length > 40 || !s) return null;
    for (const [key, re] of Object.entries(HEADINGS)) {
      if (re.test(s)) return key;
    }
    return null;
  }

  /* Split full text into sections keyed by our known section names. */
  function splitSections(text) {
    const rawLines = text.split(/\r?\n/);
    const sections = { header: [] };
    let current = "header";
    for (const raw of rawLines) {
      const line = cleanLine(raw);
      if (!line) { sections[current].push(""); continue; }
      const heading = classifyHeading(line);
      if (heading) {
        current = heading;
        sections[current] = sections[current] || [];
      } else {
        sections[current].push(line);
      }
    }
    // Trim leading/trailing empties.
    for (const k of Object.keys(sections)) {
      while (sections[k].length && !sections[k][0]) sections[k].shift();
      while (sections[k].length && !sections[k][sections[k].length - 1]) sections[k].pop();
    }
    return sections;
  }

  /* ---------- Header (name / contact) ---------- */

  function parseHeader(headerLines) {
    const joined = headerLines.join(" \n ");
    const email = (joined.match(EMAIL_RE) || [""])[0];
    const phone = (joined.match(PHONE_RE) || [""])[0].trim();
    const url = (joined.match(URL_RE) || [""])[0];

    // Name: first line that looks like a name (2–4 capitalized words, no @ or digits).
    let name = "";
    for (const l of headerLines.slice(0, 6)) {
      if (!l) continue;
      if (EMAIL_RE.test(l) || PHONE_RE.test(l) || URL_RE.test(l)) continue;
      const words = l.split(/\s+/).filter(Boolean);
      if (words.length < 2 || words.length > 5) continue;
      if (words.every((w) => /^[A-Z][A-Za-z'’.-]*$/.test(w) || /^[A-Z]+$/.test(w))) {
        name = words.map((w) => w[0] + w.slice(1).toLowerCase()).join(" ");
        break;
      }
    }

    // Title: line right after the name that isn't contact info.
    let title = "";
    let saw = false;
    for (const l of headerLines.slice(0, 8)) {
      if (!l) continue;
      if (!saw) { if (l.toLowerCase().includes(name.toLowerCase()) && name) saw = true; continue; }
      if (EMAIL_RE.test(l) || PHONE_RE.test(l) || URL_RE.test(l)) continue;
      if (l.length > 60) continue;
      title = l; break;
    }

    // Location: line containing a comma with short tokens, no email/url/phone.
    let location = "";
    for (const l of headerLines) {
      if (EMAIL_RE.test(l) || PHONE_RE.test(l) || URL_RE.test(l)) continue;
      if (/,/.test(l) && l.length < 60 && /[A-Za-z]/.test(l) && l !== name && l !== title) {
        location = l; break;
      }
    }

    return { name, title, email, phone, location, website: url };
  }

  /* ---------- Entries with date ranges ---------- */

  function parseDatedEntries(lines) {
    // Group lines into entries: an entry starts on a "header line" (contains dates or looks like a title).
    // Approach: find date ranges; the line containing (or immediately near) the range is the header.
    const entries = [];
    let cur = null;
    const isBullet = (l) => /^[-•*·▪●◦]|^\d+\./.test(l);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;
      const dateMatch = line.match(DATE_RANGE_RE) || line.match(YEAR_RANGE_RE);
      const looksHeader = !!dateMatch && !isBullet(line);
      if (looksHeader) {
        if (cur) entries.push(cur);
        cur = { headerLines: [line], bullets: [] };
        // The subline might be under it (company / school).
        const nxt = lines[i + 1];
        if (nxt && !isBullet(nxt) && !DATE_RANGE_RE.test(nxt) && !YEAR_RANGE_RE.test(nxt) && nxt.length < 100) {
          cur.headerLines.push(nxt); i++;
        }
      } else if (cur) {
        cur.bullets.push(line.replace(/^[-•*·▪●◦]\s*/, ""));
      } else {
        // No date yet — treat as a possible header entry (some resumes omit dates).
        cur = { headerLines: [line], bullets: [] };
      }
    }
    if (cur) entries.push(cur);
    return entries;
  }

  function extractDatesFromHeader(headerText) {
    let m = headerText.match(DATE_RANGE_RE);
    if (!m) m = headerText.match(YEAR_RANGE_RE);
    if (!m) return { start: "", end: "", remainder: headerText };
    const start = m[1];
    const end = m[2];
    const remainder = headerText.replace(m[0], "").replace(/\s{2,}/g, " ").replace(/[,;|]\s*$/, "").trim();
    return { start, end, remainder };
  }

  function splitTitleCompany(text) {
    // "Role at Company" / "Role – Company" / "Role, Company" / "Role | Company"
    const seps = [/\s+at\s+/i, /\s+[–—-]\s+/, /\s*\|\s*/, /,\s+/];
    for (const sep of seps) {
      const parts = text.split(sep);
      if (parts.length === 2 && parts[0].length < 80 && parts[1].length < 80) {
        return { role: parts[0].trim(), company: parts[1].trim() };
      }
    }
    return { role: text.trim(), company: "" };
  }

  function parseExperience(lines) {
    return parseDatedEntries(lines).map((e) => {
      const first = e.headerLines[0] || "";
      const { start, end, remainder } = extractDatesFromHeader(first);
      let role = "", company = "", location = "";
      const rc = splitTitleCompany(remainder);
      role = rc.role; company = rc.company;
      if (e.headerLines[1]) {
        // Second line: could be "Company, Location" or "Location"
        const parts = e.headerLines[1].split(/\s*[,|]\s*|\s+[–—-]\s+/);
        if (!company && parts[0]) company = parts[0];
        if (parts[1]) location = parts.slice(1).join(", ");
      }
      return { role, company, location, start, end, desc: e.bullets.join("\n") };
    }).filter((x) => x.role || x.company);
  }

  function parseEducation(lines) {
    return parseDatedEntries(lines).map((e) => {
      const first = e.headerLines[0] || "";
      const { start, end, remainder } = extractDatesFromHeader(first);
      const rc = splitTitleCompany(remainder);
      return {
        degree: rc.role, school: rc.company || (e.headerLines[1] || ""),
        location: "", start, end, desc: e.bullets.join("\n"),
      };
    }).filter((x) => x.degree || x.school);
  }

  function parseProjects(lines) {
    return parseDatedEntries(lines).map((e) => {
      const first = e.headerLines[0] || "";
      const { remainder } = extractDatesFromHeader(first);
      const url = (remainder.match(URL_RE) || [""])[0];
      const name = remainder.replace(url, "").replace(/\s+[–—-]\s+$/, "").trim();
      return { name, link: url, desc: e.bullets.join("\n") };
    }).filter((x) => x.name || x.desc);
  }

  function parseCertifications(lines) {
    return lines.filter(Boolean).map((line) => {
      const yearMatch = line.match(/\b(19|20)\d{2}\b/);
      const year = yearMatch ? yearMatch[0] : "";
      let rest = line.replace(year, "").replace(/[()]/g, "").trim();
      // "Name — Issuer" or "Name, Issuer"
      const parts = rest.split(/\s+[–—-]\s+|\s*,\s+/);
      return { name: parts[0] || rest, issuer: parts.slice(1).join(", ") || "", year };
    }).filter((c) => c.name);
  }

  function parseSkills(lines) {
    const joined = lines.join(", ");
    return joined
      .split(/[,;•·|/\n]+/)
      .map((s) => s.replace(/^[-–—•·]\s*/, "").trim())
      .filter((s) => s && s.length < 40 && !/^(and|or|etc\.?)$/i.test(s))
      .join(", ");
  }

  function parseCsvish(lines) {
    return lines.join(", ").split(/[,;•·|\n]+/).map((s) => s.trim()).filter(Boolean).join(", ");
  }

  /* ---------- Full parse ---------- */

  function parseResumeText(text) {
    const sections = splitSections(text);
    const header = parseHeader(sections.header || []);
    const state = {
      personal: {
        name: header.name || "",
        title: header.title || "",
        email: header.email || "",
        phone: header.phone || "",
        location: header.location || "",
        website: header.website || "",
        summary: (sections.summary || []).filter(Boolean).join(" "),
      },
      experience: parseExperience(sections.experience || []),
      education: parseEducation(sections.education || []),
      projects: parseProjects(sections.projects || []),
      certifications: parseCertifications(sections.certifications || []),
      skills: parseSkills(sections.skills || []),
      languages: parseCsvish(sections.languages || []),
      interests: parseCsvish(sections.interests || []),
    };
    return state;
  }

  async function parseFile(file) {
    const text = await extractText(file);
    const parsed = parseResumeText(text);
    return { text, parsed };
  }

  window.ResumeParser = { parseFile, parseResumeText, extractText };
})();
