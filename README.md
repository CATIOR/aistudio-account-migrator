**☕ English** | [🐻 Русский](README.ru.md)

<img width="431" height="359" alt="mitigator" src="https://github.com/user-attachments/assets/921f1169-3169-4b9c-ac1c-04736d158900" />

# Google AI Studio Account Migrator

Userscript for moving Google AI Studio prompts and attached media from one `@gmail.com` account to another inside Google Drive.

## Why not just download and re-upload?

- Re-uploading prompts turns them into plain `Binary` (`application/octet-stream`) files — AI Studio won't open them.
- Re-uploading changes every File ID, which breaks images and media attached inside chats.
- Sharing the `Google AI Studio` folder in Drive doesn't transfer ownership of the files inside.
- Transferring ownership resets the `Updated` date on every prompt to today.

This script transfers ownership of each file directly through Google Drive's API, keeps original File IDs and MIME types intact, moves everything into the new account's `Google AI Studio` folder, and restores the original modification dates.

## Install

1. Install [Violentmonkey](https://violentmonkey.github.io/) or [Tampermonkey](https://www.tampermonkey.net/).
2. Install the script from [GitHub (raw)](https://raw.githubusercontent.com/CATIOR/aistudio-account-migrator/main/aistudio-drive-migrator.user.js) or [GreasyFork](https://greasyfork.org/en/scripts/608949-google-ai-studio-1-click-account-migrator).

## How to use

1. Open [Google Drive](https://drive.google.com/) on your **old** account.
2. Click **⚡ AI Studio Migrator** in the bottom-right corner.
3. Enter your **new** account email and click **1. Send All →**. Wait until it finishes.
4. Open Google Drive on your **new** account.
   - Check **Spam** in the left sidebar — Google often puts newly shared folders there. If `Google AI Studio` is in Spam, click **Not spam**.
5. Open the widget (the old email auto-fills if both accounts are in the same browser) and click **2. Receive + Dates ←**.
6. Once done, open [Google AI Studio](https://aistudio.google.com/) on the new account.
7. *(Optional)* Click **🔓 Remove Old Access** to revoke the old account's access to the migrated files.

## Buttons

| Button | What it does |
| :--- | :--- |
| **1. Send All →** | Merges duplicate `Google AI Studio` folders in My Drive root, shares the folder, and invites the new account as pending owner on every prompt and attachment. |
| **2. Receive + Dates ←** | Accepts ownership, moves files into the new account's `Google AI Studio` folder, restores original `Updated` timestamps, and removes the empty old shared folder from *Shared with me*. |
| **⏳ Restore Dates** | Reads each file's last revision timestamp and restores its `Updated` date. Useful if dates were already reset earlier. |
| **🧹 Dedupe + Binary** | Merges all duplicate `Google AI Studio` folders (including nested ones) and moves broken `Binary` (`application/octet-stream`) duplicates to Trash — only if a working file with the same name exists in the same folder. |
| **🔓 Remove Old Access** | Removes the old account from the migrated files' sharing list without changing their `Updated` dates. |

The UI switches between English and Russian via the `EN` / `RU` button in the widget header.

## Notes

- **Personal `@gmail.com` accounts only.** Google does not allow ownership transfer between different Google Workspace domains.
- **Session reset (HTTP 401 / QR check):** By default, the script runs at 3 threads with random delays to avoid triggering Google's security checks. If Google still logs you out, the script stops after 3 consecutive `401` errors — sign back in, press `F5`, and click the button again to resume where it left off. Fast mode (6–8 threads) is optional and meant for small batches.
- **Privacy:** Runs locally in your browser with `@grant none`. No external servers, no telemetry — requests only go to `clients6.google.com` using your active Google Drive session.
- **Safe cleanup:** Duplicate folders and broken `Binary` duplicates are moved to Google Drive Trash, not permanently deleted.
