# Done working notes

Tickets from [[todo-tasklist]] that are written into their owner pages. The owner page is the current text; a ticket here is the record of what was asked.

---

## DOC-1 Play API, browser testing, Cheat panel

**Type:** Story
**Owner:** [[systems/play-api]] (listed, no file)
**Source:** `docs/architecture/ai-gameplay-api.md`, `docs/ui/cheat.md`
**Code:** `src/game/sim/play.ts`, `installPlay` and the start-up flags in `App.tsx`, `src/game/ui/cheat.tsx`, `permit` in `mp.ts`

### Description

The page is for an agent that tests the game through a browser MCP. It has three parts: the play API, how the agent drives the browser session, and the Cheat rows that help that testing.

Play API. Turn-based facade over the command log so an agent plays without a pointer. `window.play`, installed for every play `World`, beside `window.__world` and `window.__e2e`. `play.help()` prints the action list; `TurnAction` owns it. The first `turn()` sets the hold: the solo frame loop skips `world.tick`, and `turn()` drives `tick(DT_MAX)` itself. Dispatch, then drain until the local seat is idle, bound by `DRAIN_MAX`. `{ task: 'wait', sec }` adds idle time. A day change inside a turn is captured into `days`; do not call `dismissRecap`. Every action commits a `Cmd`. Route editing and wire placement are not in the action list.

Browser session. Start URLs: `#start_now` / `?start=now` skip the menu with the tutorial off; `#unlockall` / `?start=unlock` do the same, then `unlockAll()`; `?speed=3` boots at 3×, any other value at 1×. The map is a Pixi canvas: a page snapshot shows the React panels and rails, not the tiles, so tile reads go through `play.fields()`, `play.look(at)` and `play.world`.

Cheat panel. Only the rows an agent uses while testing, and what each one sets; not the full row list `cheat.tsx` owns. Host only: the button is hidden for a guest, and `permit` refuses `Act.cheat` from a guest. Weather pins for tomorrow (`pinTomorrow`) are neither saved nor a `Cmd`. **Show every Necronomicon page** (`cheatPages`) is local and cleared by `rebase()`; [[features/necronomicon]] owns it, link there.

### Acceptance

- [[systems/play-api]] exists and is linked from [[systems/_index]].
- Invariant `play.seam` with `play.test.ts`. Other ids only once a test names them.
- No copy of the `TurnAction` union or of `HELP`.
- Start URLs and the canvas-snapshot rule are stated.
- Cheat rows are selected by use in browser testing; guest refusal and weather pins are stated.

---

## DOC-2 Debug pages

**Type:** Story
**Owner:** [[systems/debug-pages]] (listed, no file; linked from [[art/svg]], [[art/_index]], [[features/contracts]])
**Source:** `docs/ui/cheat.md` from the `#debug-*` hashes down
**Code:** `src/main.tsx` hash branches; `ui/debug-*.tsx`; `ui/atlas-view.tsx`; `ui/techtree.ts`

### Description

URL hashes that replace the play tree: `#debug-techtree`, `#debug-contracts`, `#debug-contracts-balance`, `#debug-weather`, `#debug-iconset`, `#debug-balance` / `#debug-view`, `#atlas`. Not play. `#debug-*` and `#atlas` are not wrapped in `ErrorBoundary`. [[features/contracts]] already describes `#debug-contracts-balance`. [[process/stack]] already names mermaid for `#debug-techtree` and chart.js for `#debug-balance`. This page is the catalog and the boot rule.

### Acceptance

- [[systems/debug-pages]] exists and is linked from [[systems/_index]].
- One line per hash: what it shows and the file.
- `#debug-balance` and `#debug-view` are the same page.
- Play `ErrorBoundary` does not wrap these branches.

---

## DOC-3 Release from commit subject

**Type:** Task
**Owner:** [[process/versions]]
**Source:** `docs/infra/index.md`
**Code:** `.github/workflows/push.yml`

### Description

On the default branch, with `npm test` and `npm run e2e` both green, a HEAD subject matching `N.N.N…` tags that version and opens a GitHub Release, and Vite `dist/` deploys to GitHub Pages. A commit subject is therefore a release action. `package.json` `version`, the wordmark and `GAME_VERSION` are not read by this workflow.

### Acceptance

- [[process/versions]] states that a subject starting with a version tags a release.
- No job-by-job copy of `push.yml`.
- No version digits except on [[process/versions]].

---

## DOC-4 Player strings

**Type:** Story
**Owner:** [[systems/i18n]] (listed on the index, page not written)
**Source:** `docs/architecture/i18n.md`
**Code:** `messages/en/*.json`, `paraglideVitePlugin` in `vite.config.ts`, `m.*` call sites

### Description

English only. Locale `en`, pinned. Message files `messages/en/{section}.json`. The Vite plugin compiles into `src/paraglide/` (gitignored) during `npm run dev`, `npm run build` and `npm test`; there is no compile script. `npm run build` runs `vite build` before `tsc -b` so the generated types exist when `tsc` reads them. Sim and React call `m.*`. Keys unique across files. `skuLabel` / `cropName` / `faceName` are maps `Id →` message fn. Changelog is not a message file ([[menu]], [[process/update-notes]]). New strings: [[process/agents]] game-text-writer.

### Acceptance

- [[systems/i18n]] exists and is linked from [[systems/_index]]. The page states what the plugin does.
- The page states that the plugin is the only compile and there is no script to run.
- No table of the files in `messages/en/`.

---

## DOC-5 Oops

**Type:** Story
**Owner:** [[menu]]
**Source:** `docs/ui/error-boundary.md`
**Code:** `src/game/ui/error-boundary.tsx`, wrap in `src/main.tsx`

### Description

`ErrorBoundary` wraps the play branch only (`<App/>`). `#debug-*` and `#atlas` stay unwrapped. `getDerivedStateFromError` sets `failed`; `componentDidCatch` logs the error and `componentStack`. Once `failed`, **Oops** replaces the tree; only a reload clears it. Catches render, lifecycle and constructor throws under `App`. Does not catch event handlers, `setTimeout`, rAF, the Pixi ticker, or the worker sink.

**Download save** writes `readSlot()` as `DOWNLOAD_NAME`. It does not call `dump(world)`. With no slot the button is disabled with a reason line. **Exit to main menu** is `window.location.reload()`. Copy: `menu_error_*` in `messages/en/menu.json`. Cheat **Crash the game** throws from render so the boundary sees it.

### Acceptance

- [[menu]] has an Oops section with the two buttons and the no-slot case, naming the `menu_error_*` keys, not their sentences.
- Play wrap vs debug hashes is stated.
- Download uses the slot, not `dump`.

---

## DOC-6 Paving kerb

**Type:** Task
**Owner:** [[items/buildings/paving]], [[art/variants]]
**Source:** `docs/items/tiles.md`
**Code:** `tile-kerb` in `atlas.ts` `PADDED`, drawn in `view/layers/ground.ts`

### Description

Every paved cell paints `tile-kerb` on each side whose neighbour is not the same tile. Same `EDGE_PAD` raster as `tile-dirt-edge` / `tile-dirt-inset`.

### Acceptance

- [[items/buildings/paving]] Art states the kerb rule in one sentence.
- [[art/variants]] names `tile-kerb` among the padded files.

---

## DOC-7 Callout reason line

**Type:** Task
**Owner:** [[shell]]
**Source:** `docs/ui/callout-hover.md`
**Code:** `src/game/ui/callout-hover.tsx`; `aria-disabled` on blocked controls

### Description

A blocked control adds a bold reason line under the callout's title and description. Blocked controls use `aria-disabled` and a guarded `onClick`, not the `disabled` attribute, so the control still receives the pointer and the reason line shows. [[shell]] already names the file.

### Acceptance

- [[shell]] states the reason line and the `aria-disabled` rule.
- No list of the panels that use the callout.
