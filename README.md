# 📄 ResumeForge — Free Resume Builder

A completely free, no-sign-up resume builder that runs entirely in your browser.
No server, no accounts, no watermarks — your data never leaves your computer.

## ✨ Features

- **6 professional templates** — Modern, Classic, Sidebar, Minimal, Elegant, Bold
- **Live preview** — see your resume update as you type, with zoom controls
- **Customizable style** — accent colors (6 presets + custom picker), 3 font styles, 3 text sizes
- **All the sections you need** — personal info, summary, work experience, education,
  projects, certifications, skills, languages, interests
- **Reorder & manage entries** — move experience/education items up and down, delete with one click
- **Auto-save** — everything is stored in your browser (localStorage) as you type
- **Backup / Import** — export your data as a `.json` file and re-import it later or on another device
- **Download as PDF** — pixel-perfect via the browser's print-to-PDF
- **Download as DOCX** — a real, editable Word document generated in the browser

## 🚀 Getting started

It's a static site — no build step, no dependencies to install.

**Option 1: just open it**

Open `index.html` in your browser. Everything (including DOCX export) works fully offline.

**Option 2: serve it locally**

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

**Option 3: host it for free on GitHub Pages**

1. Go to your repository **Settings → Pages**
2. Under "Build and deployment", select **Deploy from a branch**
3. Choose your branch and `/ (root)`, then save
4. Your resume builder will be live at `https://<username>.github.io/Resume-Builder/`

## 📥 Downloading your resume

- **PDF** — click **⬇ PDF**; the browser print dialog opens with only the resume visible.
  Choose *"Save as PDF"* as the destination. (For best results, set margins to "None" —
  the templates include their own margins.)
- **DOCX** — click **⬇ DOCX** to download an editable Word document.

## 🔒 Privacy

There is no backend. Your resume data is saved only in your own browser's
localStorage and in any backup files you choose to download. Nothing is uploaded anywhere.

## 🗂 Project structure

```
index.html          — app shell (editor + preview)
css/app.css         — editor UI styles + print rules
css/templates.css   — the 6 resume template styles
js/app.js           — state, autosave, editor & live preview logic
js/docx-export.js   — Word document generation
vendor/docx.umd.js  — bundled docx.js library (v8.5.0), so the app works offline
```

## License

Apache-2.0 — see [LICENSE](LICENSE).
