# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Notionary is a Chrome MV3 extension: look up an English word (definition, IPA, examples, synonyms/antonyms) and save it to the user's Notion database. Login and Notion setup happen on a separate web app, the **notionary-netlify** repo (`~/Documents/notionary-netlify`, deployed at `https://dazzling-madeleine-81d74c.netlify.app`). The Supabase Edge Functions that do the real work (`/gemini`, `/notion`) are not in this repo either.

## Commands

- `npm run build` - `tsc -b && vite build` → outputs to `dist/`
- `npm run lint` - ESLint
- `npm run dev` / `npm run preview` - Vite server. Mostly not useful here because `chrome.*` APIs don't exist outside the extension.

There are no tests. To try a change, run `npm run build`, open `chrome://extensions` with Developer mode on, and choose "Load unpacked" → `dist/` (after a rebuild, click reload on the extension card). The service worker and popup each have their own DevTools console, found via the extensions page.

## Architecture

### Build entry points (`vite.config.ts`)
Three Rollup inputs, with output names fixed to match `public/manifest.json`:
- `index.html` → popup React app (`src/main.tsx` → `src/App.tsx`), emitted to `assets/`
- `src/background.ts` → `background.js` (module service worker)
- `src/content.ts` → `content.js` (injected into `<all_urls>` at `document_start`)

If you rename an entry, update the `entryFileNames` mapping and the manifest together.

### Popup gating (background.ts)
The manifest has `"action": {}` with **no default popup**. `chrome.action.onClicked` only fires while no popup is set, and it routes on `chrome.storage.local` state:
- no `session` → open the Netlify site `/?from=extension`
- `session` but `notionSetup` is not true → open `/main?from=extension`
- both set → `chrome.action.setPopup({ popup: "index.html" })` and open it

Once the popup is set, clicks open it directly and skip this logic. Logout in `App.tsx` clears `session`/`notionSetup` and calls `setPopup({ popup: "" })` to bring back the gated flow.

### Auth handoff (web app → content script → background)
1. The Netlify site calls `window.postMessage({ type: "NOTIONARY_AUTH_SUCCESS", session, hasNotionSetup })`.
2. `content.ts` accepts only same-origin messages and forwards them as `chrome.runtime.sendMessage({ type: "AUTH_SUCCESS", ... })`.
3. `background.ts` stores `session` and `notionSetup` in `chrome.storage.local`, and enables the popup if `hasNotionSetup === true`.

`content.ts` also marks the page with `data-from-extension="true"` on `<body>` when the URL contains `from=extension`. It forwards `NOTIONARY_NOTION_SETUP_COMPLETE` as `NOTION_SETUP_COMPLETE`, but the background handler for that message is currently commented out, so `notionSetup` is only set through `AUTH_SUCCESS`. Any change to these message type strings has to be made in notionary-netlify too.

### Context menu search
`background.ts` registers the `reactContextMenu` item on text selection. On click it runs the same session/setup checks, writes `searchWord` to `chrome.storage.local`, and opens `index.html` in a new tab. `App.tsx` reads `searchWord` once the user is loaded, removes it, and runs the search automatically.

### Popup app (`App.tsx`, `api.ts`)
- On mount, the session from `chrome.storage.local` is passed to `supabase.auth.setSession`. `chrome.storage` is the source of truth, not Supabase's own storage.
- The UI is a single `status` state machine: `idle | loading | success | error | saving | saved`.
- `getDefinition` POSTs `{ word }` to `<functions>/gemini` and expects `{ data: Result }`. `saveToNotion` POSTs `{ data: Result, userId }` to `<functions>/notion` and returns `response.data.data.url`. The `Result` shape is in `src/interface.ts` and must match what the edge functions return.
- Styles are styled-components, imported as `* as S` from `App.styles.ts`.

### Config gotchas
- The Supabase URL and anon keys are hardcoded (no env vars). The functions base URL is in `api.ts`, with a commented-out local `127.0.0.1:54321` alternative. `supabaseClient.ts` creates the client.
- The bearer key sent by `saveToNotion` in `api.ts` is a different JWT from the one in `supabaseClient.ts`; it looks like the local Supabase demo key. Check this before debugging Notion save auth failures.
- The README says OpenAI, but the code calls the Gemini function.
- Code comments and log messages are in Korean. Logs use `[BACKGROUND]`, `[CONTENT]`, etc. prefixes.
- The root `popup.js` and `src/test.html` are leftover stubs and are not part of the build.
