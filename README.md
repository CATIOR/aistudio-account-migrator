# ⚗️ Google AI Studio Account Migrator & Folder Deduplicator

Bulk-migrate **hundreds of Google AI Studio prompts (chats) + attached media** between personal `@gmail.com` accounts in seconds — **preserving native metadata, inline image links (`driveImage`), and original `Updated` timestamps**.

Also fixes the infamous **"AI Studio keeps creating duplicate `Google AI Studio` folders in Google Drive"** bug.

---

## ❌ Why Drag-and-Drop / Download-Upload Fails

If you download your prompts from your old Google Drive and upload them to a new account's `Google AI Studio` folder, **AI Studio will completely ignore them** (`You don't have any prompts yet`):

1. **Corrupted MIME Type (`Binary` trap):** AI Studio prompts are extensionless JSON files with the internal MIME type `application/vnd.google-makersuite.prompt`. Manually uploading them via Drive Web UI strips this metadata and marks them as generic `application/octet-stream` (`Binary`).
2. **OAuth App Scope Isolation:** AI Studio only indexes files created by its own backend or explicitly owned with native `makersuite` metadata.
3. **Broken Media Attachments (`Failed to generate content`):** Prompt JSON files reference uploaded images/videos by their **Google Drive File ID**. Re-uploading generates new File IDs, breaking every old chat that contains images.
4. **Non-Recursive Folder Ownership & Ruined Timestamps:** Transferring ownership of the `Google AI Studio` folder in Drive **does not** transfer ownership of the files inside it. Worse, any permission/folder move overwrites `modifiedTime`, making all your migrated chats show up as updated at the exact same minute.

---

## ✨ What This Toolkit Does

- **100% Native Migration (Zero JSON Corruption):** Automates Google Drive API v3 two-step consumer ownership transfer (`pendingOwner` -> `transferOwnership`) across all files inside your `Google AI Studio` folder(s).
- **Keeps All Media Links Alive:** Retains the exact same `File ID` for every prompt and every `image.png` / `.mp4` attachment.
- **⏳ Time Machine (Restores Original Timestamps):** Extracts the true last-edited content timestamp directly from `revisions/{headRevisionId}` (or `appProperties` / `createdTime`) and writes it back into `modifiedTime` via Drive API v3 `PATCH` — so your AI Studio `History` stays in its exact chronological order.
- **⚡ Turbo Parallel Engine (`UrlFetchApp.fetchAll`):** Processes **15–20 files simultaneously** (~10–15 files/sec) with smart exponential backoff (`429 / userRateLimitExceeded` auto-retry) and automatic workaround for inherited folder permission bugs (`pendingOwnerWriterRequired`).
- **🧹 Auto-Deduplicates `Google AI Studio` Folders:** Automatically finds all duplicate `Google AI Studio` folders on both accounts, merges their contents (including subfolders) into the active root folder without altering file dates, and trashes empty duplicates.
- **🛡️ Edge-Case Hardened (v4):**
  - Checks free Drive storage quota and migrates lightweight text prompts **before** heavy media (`PROMPTS_FIRST: true`).
  - Sweeps loose/individually shared prompts outside the main folder (`SWEEP_LOOSE_PROMPTS: true`).
  - Cleans up dead `application/octet-stream` (`Binary`) duplicates left over from manual upload attempts (`cleanDeadBinaryDuplicates()`).
  - Auto-unmounts the empty old shared folder from `Shared with me` once migration finishes.
  - Optional background auto-resume trigger for massive libraries (1,000+ files) that exceed Apps Script's 6-minute execution limit.

---

## 🚀 60-Second Quick Start (Live Account -> New Account)

No manual Folder IDs required. Both scripts find and merge your `Google AI Studio` folders automatically.

### Step 1 — On your **OLD** Google Account
1. Open [script.google.com](https://script.google.com/) -> **New Project**.
2. In the left sidebar, click **Services (`+`)** -> select **Drive API** -> choose version **`v3`** -> click **Add**.
3. Paste [`src/1_old_account_sender.gs`](src/1_old_account_sender.gs).
4. Set `NEW_OWNER_EMAIL: 'your.new.account@gmail.com'` at the top.
5. Select **`mergeAndSendAllV4`** in the toolbar dropdown and click **Run** (approve Drive permissions on first run).

### Step 2 — On your **NEW** Google Account
1. Open [script.google.com](https://script.google.com/) under your **new** account -> **New Project**.
2. Add **Services (`+`) -> Drive API (`v3`)**.
3. Paste [`src/2_new_account_receiver.gs`](src/2_new_account_receiver.gs).
4. Set `OLD_OWNER_EMAIL: 'your.old.account@gmail.com'`.
5. Select **`acceptAndOrganizeAllV4`** and click **Run**.
6. Refresh [aistudio.google.com](https://aistudio.google.com/) -> **History -> My files**. All your chats are there with their original dates and working attachments!

---

## 🛠️ Extra Utilities (in `2_new_account_receiver.gs`)

| Function | Description |
| :--- | :--- |
| `restoreDatesInMyFolder()` | **Time Machine only:** Fixes `Updated` timestamps on already-migrated prompts by reading `revisions/{headRevisionId}.modifiedTime`. |
| `auditMyFolder()` | Prints a quick health report: native prompts count, media count, dead `Binary` duplicates, and remaining old-account permissions. |
| `cleanDeadBinaryDuplicates()` | Trashes broken `application/octet-stream` (`Binary`) files from manual uploads if a working native prompt with the same name exists. |
| `detachOldOwnerSafely()` | Removes old account editor access from all migrated files while preserving their original `modifiedTime`. |
| `installWeeklyDedupeTrigger()` | Installs a weekly background trigger that merges duplicate `Google AI Studio` folders automatically. |

---

## 🛟 Offline Fallback (When the Old Account is Already Gone)

If you no longer have access to the old account and only have raw downloaded prompt files on your PC, use [`src/3_offline_shell_cloner.user.js`](src/3_offline_shell_cloner.user.js) (Violentmonkey userscript). It intercepts a single native `MakerSuiteService/CreatePrompt` request in AI Studio, clones `N` valid native shell files in seconds, and lets you batch-inject your backed-up JSON payloads into them via Drive API v3.

---

## 📄 License
MIT License.
