# 📄 ResumeForge — Free Resume Builder

A completely free, no-sign-up resume builder that runs entirely in your browser.
No server, no accounts, no watermarks — your data never leaves your computer.

**👉 Live site:** https://iamishfaq07.github.io/Resume-Builder/  *(enable Pages once — see below)*

## ✨ Features

- **Modern, elegant UI** — glass topbar, light/dark app theme (☀️/🌙, independent of
  the resume's own template colors), smooth transitions
- **12 professional templates** — Modern, **FAANG** (Deedy-style, ATS-friendly), Classic,
  Sidebar, Minimal, Elegant, Bold, **Executive**, **Creative**, **Tech (Dark)**,
  **Compact** (two-column), **Academic** (CV-style)
- **⬇ One Download control** — a single button offers exactly two outputs: **PDF** and
  **Word (.docx)**. Nothing else clutters it.
- **📤 One Import control for everything** — drop in a **PDF, DOCX, RTF, or TXT**
  resume and it's parsed (name, contact info, summary, experience, education,
  projects, certifications, skills, languages) entirely in the browser; drop in a
  ResumeForge **.json** backup and it's restored as-is. Either way, you get a
  **preview of exactly what was found** — extracted fields plus the raw text read
  from the file — before anything is applied, with Cancel always available.
- **🔍 Preview every template** — hover any template card and click the magnifier to
  see a full-size rendering before switching, using your own resume if you've
  started one, or nicely-filled sample content if it's still empty
- **📐 Layout panel** — reorder every section (drag-free, just ↑/↓) and show/hide any
  of them, including your own custom sections
- **✨ Custom sections** — add sections like Awards, Publications, or Volunteer Work,
  each with its own entries, reorderable alongside the built-in ones
- **↶ Undo / redo** — Ctrl+Z / Ctrl+Shift+Z, plus toolbar buttons, per resume
- **📄 Paper size** — A4 or US Letter, reflected in both the live preview and the DOCX
- **✅ Live ATS check** — a real-time score with actionable checks (contact info,
  quantifiable bullets, skill count, and more)
- **📚 Multiple resumes** — save, name, duplicate, and switch between as many resumes
  as you want (great for tailoring one per job application)
- **🖼 Optional profile photo** — for templates that use it
- **Live preview** — pixel-accurate preview with zoom that updates as you type
- **Customizable style** — 6 preset accents + custom color picker, 3 font styles, 3 sizes
- **Reorder & manage entries** — move any entry up/down or delete
- **Auto-save** — everything is stored in your browser (localStorage) as you type
- **Backup** — export the current resume as `.json` from the "⋯ More" menu (separate
  from the Download control); bring it back in anytime via the same Import button
- **✉️ Matching cover letter** — a second document per resume (company, recipient,
  greeting, body, closing) that reuses your accent color and font, with its own
  "Resume / Cover Letter" tab in the preview and its own PDF/Word download
- **🎯 Job-match keyword check** — paste a job description and see a live score plus
  which of its top keywords are already covered by your resume and which aren't
- **💡 Wording tips** — flags vague phrasing ("responsible for", "helped with", …) in
  your bullets with a suggestion to swap in a stronger action verb
- **📊 Approximate years of experience** — computed automatically from your listed
  date ranges and shown in the ATS panel
- **⚠ One-page overflow warning** — a banner appears if your resume runs past one
  page for the selected paper size, with a suggestion on how to trim it
- **📌 Named version snapshots** — save checkpoints of a resume ("Before applying to
  Acme") and restore or delete them later, independent of undo/redo
- **⚖ Compare resumes** — view two saved resumes side by side with a skills diff
  (unique to each, plus what's shared)
- **🖼 Photo crop & reposition** — drag to reposition and a slider to zoom before
  saving a profile photo, instead of a plain auto-crop; the photo is also embedded
  in the DOCX export
- **🔗 Shareable link** — copy a link that carries your resume's data compressed
  into the URL itself; opening it (even in a different browser) offers to import
  a copy, with no server involved
- **📱 QR code** — an optional QR code linking to your website/LinkedIn, generated
  entirely client-side and placed in the resume header
- **📎 References preset** — one click adds a ready-made References section
- **🔒 Encrypted backup** — password-protect a `.json` backup (PBKDF2 + AES-GCM via
  the browser's Web Crypto API); importing it later asks for the password
- **Toast notifications, an animated ATS score ring, drag-and-drop reordering,
  and crossfade transitions** on template/theme switches — small motion details
  instead of native alert boxes and instant snaps
- **📏 Shrink to fit one page** — automatically reduces the font size step by step
  until your resume fits a single page, working alongside the overflow warning
- **⧉ Duplicate entry** — clone any experience/education/project/certification/
  custom-section entry in one click instead of retyping it
- **⭐ Skill proficiency levels** — optional 5-dot rating per skill, shown as dots
  next to the skill in both the live preview and the DOCX export
- **⌨ Keyboard shortcuts help** — press `?` (or the toolbar button) to see every
  shortcut in one place
- **🏆 Custom section icons** — pick an emoji for each custom section from a
  quick picker, shown in the editor, the Layout panel, and the resume itself
- **100% offline-capable** — every library (pdf.js, mammoth, docx.js, qrcode.js,
  lz-string) is vendored; no CDN, no tracking, no account, no upload

## 🚀 Getting started

It's a static site — no build step.

### Option 1: Deploy to GitHub Pages (free live website)

A workflow is already included at `.github/workflows/pages.yml`. To turn it on:

1. In your repo, go to **Settings → Pages**
2. Under "Build and deployment", **Source** → select **GitHub Actions**
3. Push to `main` (or trigger the workflow manually)
4. Your site will be live at `https://<username>.github.io/Resume-Builder/`

### Option 2: Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

### Option 3: Just open the file

Open `index.html` directly in your browser — everything works offline.

## 📥 Downloading your resume

Click **⬇ Download** in the top bar and pick one:

- **PDF** — browser print dialog opens with only the resume; choose *"Save as PDF"*.
  Set margins to "None" for best results.
- **Word (.docx)** — a fully editable Word document, generated in the browser.

## 🔒 Privacy

There is no backend. Uploaded resumes are parsed in your own browser and never leave
your machine. All saved data lives in your browser's localStorage.

## 🗂 Project structure

```
index.html                    — app shell (editor + preview + modal)
css/app.css                   — editor UI styles + print rules
css/templates.css             — all 12 resume template styles
js/app.js                     — state, autosave, editor & live preview
js/resume-parser.js           — PDF/DOCX/RTF/TXT text extraction + heuristic parsing
js/docx-export.js             — Word document generation
vendor/pdf.min.js             — pdf.js (Mozilla) for PDF text extraction
vendor/pdf.worker.min.js      — pdf.js worker
vendor/mammoth.browser.min.js — mammoth.js for DOCX text extraction
vendor/docx.umd.js            — docx.js for DOCX generation
vendor/qrcode.js               — QR code generation
vendor/lz-string.min.js        — compression for the shareable link
.github/workflows/pages.yml   — GitHub Actions workflow that deploys to Pages
```

## License

Apache-2.0 — see [LICENSE](LICENSE).
