# Play API

Code: `sim/play.ts`, `installPlay` and the start-up flags in `App.tsx`, `ui/cheat.tsx`; see [[code-map]].

## Job

Lets an agent play and test the game in a browser without a pointer. `window.play` takes a list of actions written as data, applies them through the same `World` methods the UI calls, runs the game until the local seat has no work left, and returns a report as text and as data. This page also states how an agent opens a test farm in the browser and which **Cheat** rows serve that testing.

## Used by

- Agents testing the game through a browser MCP.
- e2e tests read `window.__world` and `window.__e2e`, installed beside `window.play`; they do not use `window.play` ([[process/testing]]).

## Contract

### Hold

The first `play.turn()` sets the hold (`aiHoldRef` in `App.tsx`). In a solo game the frame loop then stops calling `world.tick`, and the game advances only inside `turn()`, which calls `world.tick(DT_MAX)` itself, the same step the frame loop uses. The hold lasts until the farm is replaced. The host and guest branches of the frame loop do not read it. A player who never calls `window.play` is not affected.

After the first turn of a solo game the map in the browser does not change between turns. Work queued by a click on the page waits for the next turn.

### Turn

`play.turn(actions)` runs in two steps:

1. Each `TurnAction` in list order. Every action except `enqueue` takes effect at once. An action that fails does not stop the list.
2. The game advances in steps of `DT_MAX` until the local seat is idle: empty job list, no work left, not filling. It stops after `DRAIN_MAX` seconds of game time; `drained` is `idle` or `cap`.

A turn with no `wait` still advances the game: walking, digging and carrying take game time, and plants, machines and soil change during it. `{ task: 'wait', sec }` advances the game `sec` seconds at its place in the list.

An action that takes effect at once runs while the queued actions before it are still waiting. A `take` or `swap` in the middle of a list changes the hand before a queued `shovel` reaches its tile, and the queued job is dropped. Put hand changes in their own turn.

Every action goes through a `World` method that commits a `Cmd`, so a turn is in the command log and reaches guests ([[systems/commands]]). `build` is two commands: `buy` selects the SKU, then a click, `placePipe` or `placeSprinkler` places it, then `cancelPlace`.

An end of day inside a turn does not stop it. The end-of-day summary of each finished day is added to `days` and stays unread (`recapUnseen`); the API never sends `dismissRecap`.

### Result of each action

Each `TaskResult` has `ok` and a `note`. Three checks set them:

- before the action: locked (`skuOpen`, `researchOpen`), price against `money`, Market open, contract slots, a contract swap without `export-contracts` or already made today, `QUEUE_CAP`;
- the action's own result: `BuyFail` from `buy`, `blocked` or `noop` from `click`, with the hover line;
- after the turn, for an `enqueue` on a tile: the plot's kind for `shovel`, `mine`, `harvest`, `plant` and `weed-spray`, a rise in water for `water`, a rise in fertilizer for `fertilize` and `compost`, `tended` for `tend`. If that value did not change, the task is marked failed: the job was dropped when it ran. Queued actions without such a check (`walk`, `consign`, machines, stores) are not marked either way.

### Reads

`play.state()` returns the `Snapshot` a turn also ends with. Plots are counted by kind, and only plots that are ripe, dead, rotten, weeds, or in a red range are listed. `play.fields()` lists every plot. Buildings are one row each, however many tiles they cover; rocks are a count. The contract offers are `todayOffers`: today's list, after a swap when one was made, without `takenToday`; reading them changes nothing on the farm ([[features/contracts]]). `text` is the same report as lines for a console read.

`play.look(at)` returns the hover line for a tile and the action a click there would queue. `play.research()`, `play.shop()` and `play.skills()` list what is open; they are not in the report because they do not change from one turn to the next. `play.world` is the `World`. `play.help()` prints the action list; `TurnAction` owns it. Route editing and wire placement are not actions.

### Browser session

| URL | starts |
|---|---|
| `#start_now`, `?start=now` | a new farm, without the main menu, tutorial off |
| `#unlockall`, `?start=unlock` | the same, then `unlockAll()` |
| `?speed=3` | 3× (`setCheatSpeed`) on every farm started or loaded as host or solo (`bootCheat`); any other value is 1× |

The map is a Pixi canvas. A page snapshot or accessibility tree shows the rails, panels, Command Center and inspect column, not tiles, plants or buildings. Read the farm with `play.state()`, `play.fields()` and `play.look(at)`, and change it with `play.turn`. Use the page for the React parts: opening panels, reading their text, pressing their buttons.

### Cheat panel

**Cheat** on the top rail opens the panel. A guest has no button, and `permit` refuses `Act.cheat` from a guest ([[features/multiplayer]]). Every row is an `Act.cheat` command, so it is in the command log, except the Necronomicon row, the weather rows and **Crash the game**. Rows whose label names what they add (money, skill points, tokens, study level, items into the inventory) do that and nothing else. The rows with a rule:

- **Unlock all instantly** (`unlockAll`): every research done, the running research cleared, money and skill points added. Skills are not included; **Unlock all skills** gives them.
- **End day** (`endDay`): sets the clock to the end of the day; the next tick runs the end of day.
- **1×** / **3×** (`setCheatSpeed`): multiplies the frame loop's time. It has no effect inside `play.turn`, which steps by `DT_MAX`.
- **Research speed** (`toggleCheatResearch`): research advances faster while it is on (`cheatFastResearch` in `tick.ts`).
- **Tomorrow: {weather}** (`pinTomorrow`): sets tomorrow's weather on this `World` only. Not a `Cmd`, not saved.
- **Show every Necronomicon page** (`cheatPages`): local, not saved ([[features/necronomicon]]).
- **Crash the game**: throws from render, so the error screen shows ([[menu]]).

`cheatSpeed`, `cheatFastResearch` and `cheatPages` are cleared by `rebase()`.

## Invariants

| id | rule | test |
|---|---|---|
| `play.seam` | an end of day inside a turn is added to `days`; the API never sends `dismissRecap`; a turn does not wait at sundown | `play.test.ts` |

## When you change this

- New action: a `TurnAction` arm, its branch in `act`, its line in `HELP`, and `taskText`. It calls a `World` method that commits a `Cmd`, never `World.enqueue`.
- New check after the turn: `witnessOf` for that act.
- New Cheat row: an `Act.cheat` kind if it changes the farm, so it replays and a guest is refused; local state otherwise, cleared in `rebase()`.

## Decisions

- The hold stops the solo game between turns because an agent reads and decides in wall time while plants grow and dry out in game time.
- `build` is a `buy` and a place, two existing commands, because a separate `Act.build` would change the command log format.
- `Act.cheat` is not a `TurnAction`; Cheat rows are pressed on the page.
