# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Notionary is a Chrome MV3 extension: look up an English word (definition, IPA, examples, synonyms/antonyms) and save it to the user's Notion database. Login and Notion setup happen on a separate web app, the **notionary-netlify** repo (`~/Documents/notionary-netlify`, deployed at `https://dazzling-madeleine-81d74c.netlify.app`). The Supabase Edge Functions that do the real work (`/gemini`, `/notion`) live in a third repo, **notionary-server** (`~/Documents/notionary-server`); see "Edge Functions" below.

## Commands

- `npm run build` - `tsc -b`, two Vite builds (popup + worker, then `content.ts` alone), then `scripts/check-dist.mjs` → outputs to `dist/`
- `npm run lint` - ESLint with type information
- `npm test` - vitest (message guards, popup gating, result parsing, API errors)
- `npm run dev` / `npm run preview` - Vite server. Mostly not useful here because `chrome.*` APIs don't exist outside the extension.

Tests cover pure functions only. To try a change, run `npm run build`, open `chrome://extensions` with Developer mode on, and choose "Load unpacked" → `dist/` (after a rebuild, click reload on the extension card). The service worker and popup each have their own DevTools console, found via the extensions page.

## Workflow & Guardrails

- After editing, check what you touched once: `npx tsc -b` (typecheck only, no output to `dist/`) for TypeScript, `npx eslint <files>` for lint. Docs-only edits need no checks.
- Run the full set once, at the end: `npm run lint`, `npm test`, then `npm run build` (which already includes the typecheck). The tests don't cover the UI or Chrome APIs, so say what still needs a manual check in Chrome.
- Don't rerun a check that already passed unless the code it covers has changed since, and don't run benchmarks nobody asked for.
- Change only what was requested. List other issues or refactoring opportunities at the end, without editing them.
- Treat warnings and notes from other agents or docs (including `docs/`) as claims to verify against the current code, not as hard rules.

## Architecture

### Build entry points
- `vite.config.ts`: `index.html` → popup React app (`src/popup/main.tsx`), emitted to `assets/`; `src/background.ts` → `background.js` (module service worker).
- `vite.content.config.ts`: `src/content.ts` → `content.js` as a self-contained IIFE. Content scripts are classic scripts, so it must never contain a top-level `import`.
- `scripts/check-dist.mjs` runs after both and fails the build if `content.js` is not a classic script, if `background.js` can't load without `window`/`document`/`require`, if a file named in the manifest is missing, or if the versions in `package.json` and the manifest differ.

If you rename an entry, update `entryFileNames` and the manifest together.

### Source layout
- `config.ts` (URLs, anon key, storage key), `types.ts` (`Result`, `parseResult`, `AppError`), `messages.ts` (message types and guards), `gate.ts`
- `lib/supabase.ts` (auth and functions clients), `lib/api.ts`
- `popup/`: `App.tsx`, `useSession.ts`, `useDictionary.ts`, `views/`, `App.styles.ts` (styled-components, imported as `* as S`)

### Popup gating (`gate.ts`)
The manifest has `"action": {}` with **no default popup**. `resolveGate()` returns `login`, `setup` or `popup` from the stored session and `notionSetup`, and `syncPopup()` sets or clears the popup to match. The worker calls it on install, startup, storage changes, icon click and context-menu click. `chrome.action.onClicked` only fires while no popup is set.

### Auth handoff (web app → content script → background)
1. The Netlify site calls `window.postMessage({ type: "NOTIONARY_AUTH_SUCCESS", session, hasNotionSetup })`.
2. `content.ts` is injected only on the Netlify origin. It checks origin, source and shape (`parsePageMessage`) and forwards `AUTH_SUCCESS`.
3. `background.ts` checks `sender.id`, `sender.origin`, `frameId` and the shape again, then calls `adoptSession`, which verifies the tokens with a non-persisting client first, so a rejected message leaves the stored session alone (plain `auth.setSession` would delete it).

`hasNotionSetup` must be a boolean. The web app's routes that pass on a session from the URL omit it, so they are rejected on purpose. `NOTIONARY_NOTION_SETUP_COMPLETE` sets `notionSetup` only when a session exists, and, if it carries a `userId`, only when that matches the signed-in user. Any change to these message strings or fields has to be made in notionary-netlify too.

### Session
`chrome.storage.local` under `notionaryAuth` is the only session store; auth-js reads, refreshes and writes it through an adapter. Content scripts are blocked from storage with `setAccessLevel`. Logout is `scope: "local"`, so the web app stays signed in. Updating from a version that stored `session` deletes it, so users log in once more.

Do not switch back to `@supabase/supabase-js` without checking the worker: its realtime client calls `require("ws")` when `window` is undefined and the service worker fails to load.

### Context menu search
On click the worker opens `index.html?word=…` in a new tab. `useDictionary` reads the word once, removes it from the URL and searches.

### Popup app
`useDictionary` holds one state union (`idle | loading | error | success | saving | saved`). A failed save stays in `success` with `saveError`. `lib/api.ts` sends the user's access token, throws `AppError` on failure and never calls a function without a session. `saveToNotion` returns `null` if the save worked but no link came back. The `Result` shape must match `DictionaryResponse` in notionary-server's `supabase/functions/_shared/types/dictionary.ts`; `/notion` skips `definition2` only when it is exactly `null`.

### Edge Functions (notionary-server repo)
Deno functions under `~/Documents/notionary-server/supabase/functions/`, deployed to the same Supabase project the extension calls:
- `gemini/index.ts` → `_shared/api/gemini.ts` → `_shared/services/GeminiService.ts` (model `gemini-3.1-flash-lite`). `verify_jwt = false` in `supabase/config.toml`.
- `notion/index.ts` → `UserService.getUserNotionConfig(userId)` reads the user's row from the `notion` table (`api_key`, `page_id`) with the service role key (`_shared/config/database.ts`). Then `_shared/api/notion.ts` → `NotionService`. `page_id` holds the Notion **page URL** the user entered on the web app. The function extracts the ID (`_shared/utils.ts` `extractNotionPageId`), finds or creates a database under that page, and adds the word as a row. If the page is gone or not shared with the integration, it returns 400 with `❌ Page not found: <id>`.
- `userId` comes from the request body and is not checked against the caller's JWT. The extension already sends the user's token, so a replacement function can identify the user from it.
- `notion` table (`supabase/migrations/20250804171426_remote_schema.sql`): `user_id` is the primary key, and `api_key` and `page_id` are each unique, so a user has at most one row. `UserService.updateDatabaseId` also writes `database_id` / `database_created_at`, which the migrations don't define, so the live schema may differ from the migrations.
- That repo's own `CLAUDE.md` is outdated: it still describes an `enkoextension` function and OpenAI. The root `test-*.js` scripts are ad-hoc model tests.
- Deploy with `supabase functions deploy <name>` from that repo. Its `.env` files hold secrets.
- `notion` has no entry in that repo's `config.toml`, so a redeploy uses the default JWT setting.

### Config gotchas
- The Supabase URL, anon key and Netlify origin are hardcoded in `src/config.ts` (no env vars). The Netlify origin is also in `public/manifest.json` (`content_scripts.matches`), and the Supabase host in `host_permissions`.
- Code comments and log messages are in Korean. Logs use `[BACKGROUND]`, `[CONTENT]`, etc. prefixes. Never log sessions, tokens or message payloads.
