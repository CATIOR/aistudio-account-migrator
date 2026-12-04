# ⚡ Google AI Studio — 1-Click Account Migrator

> **[ ☕ English](README.md) | [ 🐻 Русский](README.ru.md)**

> [!TIP]
> You can download latest release on [Github](https://github.com/CATIOR/aistudio-account-migrator/releases/download/release/aistudio-drive-migrator.user.js) or on [GreasyFork](https://greasyfork.org/scripts/608949/).

Migrate hundreds of **Google AI Studio prompts (chats) + attached media + original `Updated` timestamps** to a new Google account in **2 clicks directly inside Google Drive** — no Google Cloud project, no OAuth setup, and no manual Folder IDs.

Also merges duplicate `Google AI Studio` folders in Google Drive and cleans up broken `Binary` manual uploads.

---

## ❌ Why Manual Upload / Folder Transfer Fails

1. **The `Binary` MIME Trap:** AI Studio prompts are extensionless JSON files with internal metadata. Downloading and uploading them manually causes Drive to mark them as generic `application/octet-stream` (`Binary`), which AI Studio completely ignores (`You don't have any prompts yet`).
2. **Broken Media Attachments (`Failed to generate content`):** Prompt JSONs reference attached images/videos by their original **Google Drive File ID**. Re-uploading generates new File IDs and breaks every chat containing media.
3. **Non-Recursive Folder Ownership:** Transferring ownership of the `Google AI Studio` folder in Drive only transfers the empty folder shell — all files inside remain owned by the old account.
4. **Lost `Updated` Timestamps:** Permission and folder operations overwrite `modifiedDate`, making all your migrated prompts appear as updated at the exact same minute.

---

## ✨ Features

- **🖱️ True 1-Click Workflow inside `drive.google.com`:** Works as a lightweight Violentmonkey/Tampermonkey userscript using your active Google Drive tab session (no third-party servers, no OAuth verification screens, no 6-minute Apps Script timeout).
- **⏳ Time Machine (Restores Original `Updated` Dates):** Extracts each prompt's true last-edited content timestamp from `revisions/{headRevisionId}` and writes it back with `setModifiedDate=true`.
- **🖼️ Preserves 100% of Inline Images & Attachments:** Retains original Drive File IDs for every prompt and media file.
- **🛡️ Anti-Abuse Safe Mode & 401 Circuit Breaker:** Defaults to a gentle 3-thread pool with random jitter so Google's Risk Engine doesn't trigger a phone/QR re-login challenge, plus transactional crash recovery (`inflight` journal) if a session ever resets mid-run.
- **🧹 Auto-Deduplicates `Google AI Studio` Folders:** Merges multiple `Google AI Studio` folders into one root folder without altering file timestamps and trashes dead `Binary` duplicates.
- **🌐 Bilingual UI (`EN / RU`):** Auto-detects browser language with an instant `EN | RU` toggle in the widget header.

---

## 🚀 Usage (60 Seconds)

1. Install [Violentmonkey](https://violentmonkey.github.io/) or Tampermonkey and add **[`aistudio-drive-migrator.user.js`](https://github.com/CATIOR/aistudio-account-migrator/releases/download/release/aistudio-drive-migrator.user.js)**.
2. **On your OLD Google Drive (`drive.google.com`):**
   - Click the **`⚡ AI Studio Migrator`** button in the bottom-right corner.
   - Enter your **NEW** `@gmail.com` address and click **`1. Send All →`**.
3. **On your NEW Google Drive (`drive.google.com`):**
   - *(Tip)* Check the **Spam** tab in the left sidebar of Google Drive first — if Google's bulk-share filter placed the incoming `Google AI Studio` folder there, select it and click **"Not spam"**.
   - Open **`⚡ AI Studio Migrator`** (your old email is auto-filled if both accounts are in the same browser) and click **`2. Receive + Dates ←`**.
4. Open [aistudio.google.com](https://aistudio.google.com/) -> **History -> My files**. All your prompts, images, and original dates are in place!

---

## 📄 License
MIT License.
