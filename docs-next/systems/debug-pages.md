# Debug pages

Code: the hash branches in `src/main.tsx`; `ui/debug-*.tsx`, `ui/debug-balance.ts`, `ui/atlas-view.tsx`, `ui/techtree.ts`; see [[code-map]].

## Job

Developer pages opened by URL hash. Each one replaces the play tree: no farm runs, no `World` is ticked, nothing is saved. They show generated content, art and numbers so a change can be checked without playing to it.

## Used by

- [[features/contracts]] — offers and generation settings.
- [[features/research]] — the unlock graph.
- [[features/weather-day]] — the weather forecast.
- [[art/svg]], [[art/_index]] — every texture and SVG group.

## Contract

`main.tsx` reads `location.hash` once at load. A debug hash renders its page in a scrolling root (`openScroll`); any other hash, or none, renders the game.

| hash | shows | file |
|---|---|---|
| `#debug-techtree` | the research unlock graph, drawn with mermaid | `debug-techtree.tsx`, `techtree.ts` |
| `#debug-contracts` | contract offers for each difficulty (`rollBoardAtD`) and for each day, with a seed and a reputation to change | `debug-contracts.tsx` |
| `#debug-contracts-balance` | an editable copy of `CONTRACT_TUNING` and the offers it makes ([[features/contracts]]) | `debug-contracts-balance.tsx` |
| `#debug-weather` | the weather forecast (`forecastWeather`) for a seed, with a button for another seed | `debug-weather.tsx` |
| `#debug-chickens` | a fenced area on the meadow with chickens and a gardener who walks where you click, with zoom, feather colour, time and chicken count, and switches for the motion rules; below it every chicken pose in all eight bearings. The page runs its own copy of the behaviour with `Math.random`, not the game's; the drawing is the game's `view/chicken-art.ts` and `view/chicken-pose.ts` ([[features/chickens]]) | `debug-chickens.tsx`, `debug-chickens-sim.ts` |
| `#debug-iconset` | every fruit, growth and tree SVG group, per crop | `debug-iconset.tsx` |
| `#debug-balance`, `#debug-view` | an editable copy of the economy numbers (`snapshot()`), the income of each crop and variety from them (`compute`), and the income of planting by hand on a chart | `debug-balance.tsx`, `debug-balance.ts`, `debug-balance-chart.tsx` |
| `#atlas` | every atlas texture at map scale, with a filter and picture effects over props | `atlas-view.tsx` |

`#debug-balance` and `#debug-view` are the same page. Edits on `#debug-balance` and `#debug-contracts-balance` change their own copy only; the game reads `src/game/defs/` and `CONTRACT_TUNING`. Both pages download their settings as CSV.

`#debug-techtree` and `#atlas` are loaded with a dynamic `import()`, and `#debug-balance` loads chart.js the same way, so mermaid and chart.js stay out of the game bundle ([[process/stack]]).

The play tree is wrapped in `ErrorBoundary` ([[menu]]); the debug pages are not, so an error on one shows in the console and leaves the page blank.

## When you change this

- New debug page: a hash branch in `main.tsx`, a row here, and a link from the page of the feature it checks.
- New economy number in `src/game/defs/`: its field in `snapshot()` and `compute` on `#debug-balance` if it changes income.
