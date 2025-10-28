# UDBHAV MOTORS — Billing (React + Vite + Tailwind)

A simple billing template that matches your layout and exports to PDF.  
Includes optional direct save to a chosen folder using the File System Access API (Chromium-only).

## Quick Start

1. Install Node.js (18+). Verify with `node -v` and `npm -v`.
2. Unzip this project.
3. Open the folder in VS Code.
4. Run:  
   ```bash
   npm install
   npm run dev
   ```
5. Open the shown local URL. Fill the form, then click **Download PDF**.  
   To auto-save into a specific folder (no download dialog), click **Choose Output Folder** first (Chrome/Edge on HTTPS or `localhost`).

## Build for Production

```bash
npm run build
npm run preview
```

## Notes

- The File System Access API requires a user gesture the first time you pick a folder. After that, the app can save files into that folder without prompting (session-limited).  
- If your requirement is to *silently* save into a specific Windows directory with no prompts at all, wrap this app in **Electron** and write the file from the main process using `fs`. (See comments in the code.)
