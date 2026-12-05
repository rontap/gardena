# The screen

Code: `App.tsx`, `game/ui/hud.tsx`, `game/ui/frame.tsx`, `game/ui/panel.ts`, `game/ui/notices.ts(x)`, `game/ui/status.tsx`, `game/ui/queue.tsx`, `game/view/map.tsx`; see [[code-map]].

The UI around the farm map: the rails, the panels, pausing, the Command Center, the inspect column and keyboard input. Each feature page describes the content of its own panel; this page describes the layout and the behaviour shared by all panels.

## Layout

- **Top rail** (`Hud`, full width at the top): **Gardena**, money, tokens once `unlock-contracts` is done ([[features/tokens]]), the day and phase (**Day {n} · {phase}**) with a bar for the time of day, today's weather, tomorrow's weather once the forecast is unlocked (`forecastCount`), frame rate and memory readouts, the multiplayer status chip, and the buttons **Multiplayer**, **Almanac**, **Cheat** (not shown to a guest), **Pause** / **Resume** and **Gear**.
- **Left rail** (`Hud`, below the top rail): **Build**, **Research**, **Market**, **Contracts** (after `unlock-contracts`), **Automation** (after `unlock-dispatch`), **Lens**, **Family**. While Build is open or a Build tool is selected: **Demolish**, **Rotate** (only for rotatable SKUs, `ROTATABLE`) and **Cancel** (only while a tool is selected). A click on a rail or panel button, including the SVG inside it, runs that button (`button svg { pointer-events: none }` in `src/index.css`).
- **Command Center** (`Notices`): the column at the top right. See below.
- **Job list and inspect** (`Queue`, `Status`): a column at the bottom right. `Queue` shows the local seat's job list; `Status` shows the hovered tile's name lines and bars.
- **Map** (`MapView`): the Pixi canvas behind everything.

## Panels

`App` holds one open panel at a time (`Panel` in `panel.ts`). Opening one closes the previous one.

| panel | component wrapper | opened by | pauses solo game |
|---|---|---|---|
| Build, Market, Cheat, Lens | `Dock`, next to the left rail | left rail / top rail button | no |
| Research, Family | `TreePanel` | left rail button | no |
| Contracts, Almanac | `Overlay`, centred over a dark backdrop | left rail / top rail button | yes |
| Gear menu | `Chrome` | **Gear** | yes |
| Inventory, chest, freezer, postbox | `Dialog` | walking up to the house or the building | no |
| Seed silo, Additive store, hangar, research station, Necronomicon, vehicle | own component | walking up to the building or vehicle | no |
| Multiplayer | own dialog | **Multiplayer** | yes, for host and solo |
| end-of-day summary | popup | its Command Center row | yes |

Pausing on open only applies to solo play (`overlayPause` checks `role === 'off'`). If the game was already paused when the panel opened, closing the panel leaves it paused. The Multiplayer dialog pauses a host's session for every player (`host.setPaused`).

Panels opened by walking up to a building (`cued`) clear the seat's walk-up state (`ackCue`) when closed.

With **Pause when this tab is not in front** on ([[menu]]), losing window focus or hiding the tab sets `away` in `App.tsx`: music and sound effects hold, and a solo game that was running pauses. Returning clears `away` and resumes the game if the pause came from that.

## Command Center

One-line rows in the top-right column (`noticeRows` in `notices.ts`, rendered by `notices.tsx`). `noticeRows(world)` reads `World` and writes nothing; it runs every `NOTICE_SECONDS`. A condition must hold on two consecutive runs before its row appears; event rows (end-of-day summary, contract or research completed, a player joined or left) appear at once.

`recap`, `research-done` and `contract-done` are a singleton slot: only one of those three is listed. A new row of those three drops every earlier listed row of those three. A dropped **Day {n} Finished** is marked read (`seeRecap`). Clicking recap opens that day's summary; research-done opens Research; contract-done opens Contracts. Other kinds still stack by their own rules.

Row kinds, in `NOTICE_ORDER`: end-of-day summary, tutorial step, players joining and leaving, contract completed, research completed, grandma letter, then losses (wilting, drowning, starving, freshness, dead plant, rotten produce, weeds, empty fuel), running timers (contracts, research, low water network), and things to spend (Necronomicon page ready, skill points, expansion permits, Beehives to place, [[features/bees]]). Rows of one kind are grouped in one block, up to `NOTICE_GROUP_MAX`, then **and {n} more**.

Hovering a row outlines its tiles on the map. Left click runs the row's action (open Market, Research, Family or Build, the expansion lens, or the popup); right-click dismisses it. A dismissed row whose condition still holds appears again after two runs. Only red ranges produce plant rows. **Hide** moves the column off the right edge.

## Inspect and hover

`Status` shows, for the hovered tile: the name lines from `lookText` (crop and variety, building name and state, sensor on or off, what the plot is waiting for, an item on the ground). Every `lookText` line uses the title face, so Grass and an item on it are both titles. Bars come from `status.tsx` (Growth, Happiness, Water, Fertilizer for a growing plant; Quality and Freshness for a ripe plot or fruit; Weed resistance for an empty plot). The hover line uses the same `readPrompt` result as a click ([[systems/commands]]).

Two bar shapes, both 16 px tall (`BAR`). A fill bar (`FillBar`: Growth, Quality, gauges) fills blue (`GROWTH_BLUE`) up to the value. A range bar (`SegmentBar`: Happiness, Water, Fertilizer, Freshness, Weed resistance) shows its red, orange and green ranges, and a triangle above the bar points down at the value, filled with the colour of the range it points at (`segmentAt`), so the triangle says both where the value is and whether it is good. While a growing plant or a growing tree has Extract time left (`boost` > 0), a lighter band (`SweepBand`) sweeps left to right across the blue part of its Growth bar once a second (`.bar-sweep` in `src/index.css`). The same band, once every 3 seconds (`.bar-sweep-slow`), sweeps across a range bar from its left end to the triangle while a growing crop is changing that value: the Fertilizer bar of a crop with a negative `fertUseMul` while the plot is below `fertMax`, and the Weed resistance bar of a crop with `weedDropPerDay` above 0 while `weedChance` is above `WEED_SPRAYED` ([[features/plants]]). With **Reduced motion** on none of them show.

`Status` repaints every `REFRESH_MS` (`useRefresh`), so its name lines and bars follow the tile while the pointer rests on it. Hovering a Build card or a disabled control shows its detail in the right-hand callout (`callout-hover.tsx`).

`CalloutHover` shows a title and a description, to the right of its host (`placement` `right`) or under it (`below`, the top-rail weather glyphs). It takes no pointer events. A control that is blocked adds, at the end of the description, a bold line in `roof` saying why. Such a control is marked `aria-disabled` and its `onClick` returns while blocked; it does not use the `disabled` attribute, so it still receives the pointer and the callout shows the reason.

## Lens

A lens colours the map by one property: `water` (**Water need**), `land` (**Land quality**), `expand` (**Expansion**, [[features/expansion]]), `ripe` (**Ripeness**), `kind` (**Object type**), `variety`, `pipes` (**Pipes**), `sensors`, `vehicles` (**Vehicle interactions**), or `off`. **Expansion** and **Land quality** need `unlock-expand`. **Lock view** keeps the lens after its panel closes; the × on the rail button clears it. The `water` lens adds a drop on each plot and tree a Pond feeds, and a pointer line on hover ([[features/water]]).

## Input

- Left click on the map: `world.click` ([[systems/commands]]). Shift held keeps the Build tool selected after placing.
- Right click on the map: removes a route stop in the route editor; cancels a selected Build tool; with no tool selected and an item in hand, queues a drop on that plot.
- W, A, S, D: walk the gardener (clears the job list), or drive when in a vehicle. Enter: gets out of the vehicle being driven, or into the nearest vehicle on the field that has no driver (`enterBody`).
- Escape: cancels the Build tool, closes the sensor or sprinkler panel, closes the end-of-day summary (marking it read), otherwise closes the open panel.

## Menus

The main menu, the Gear menu, Settings and the version history are on [[menu]].

## Sound

A new Command Center row pushes a `notice` cue, once per row `id`. Every rail button, and the × that clears a locked lens, plays a click when pressed (`clickSound`). **Pause** does not stop music or sound effects; leaving the window with **Pause when this tab is not in front** on holds both. The volumes are in Settings ([[systems/sound]], [[menu]]).

## Type and colour

Colour tokens and type steps are defined in `src/index.css` ([[art/palette]]). UI parts (`Chrome`, `Btn`, `Bar`, `Coin`, `Slider`, tab classes) are in `frame.tsx`.

## Invariants

| id | rule | test |
|---|---|---|
| `notices.pure` | `noticeRows(world)` reads `World` and writes nothing; no row is a command, saved or in the digest; removing `notices.ts` and `notices.tsx` leaves the game running | `notices.test.ts` |
| `notices.red` | only a red range makes a plant or tree row; too wet is drowning, too dry wilting, red fertilizer starving; dead plants and Rotten produce have rows without a bar; weeds are one row for the whole farm | `notices.test.ts` |
| `notices.once` | contract and research completion are found by comparing one run with the last; a missed contract makes no row | `notices.test.ts` |
| `notices.group` | rows of one kind form one block, blocks in `NOTICE_ORDER`; a row's id stays the same across runs while its condition holds on the same tile | `notices.test.ts` |
| `notices.popup` | left click runs the row's action; the end-of-day row opens that day's summary, and opening it does not mark it read | `notices.test.ts` |
| `notices.dismiss` | right-click removes the row without running its action; an end-of-day row is also marked read; a condition row returns after two runs if its condition still holds | `notices.test.ts` |
| `notices.roster` | players joining, leaving and being dropped for a mismatch are rows stamped from the multiplayer roster, never by `noticeRows`; they are not saved and a solo game has none | `notices.test.ts` |
| `inspect.gauge` | a tool's gauge is Durability (`usesLeft`) and a bucket's or bag's is Content (litres), each against the item's own maximum; a store shows what it holds against its capacity, a pump or well its stored water; a plot shows none | `inspect.test.ts` |
| `inspect.need-tool` | a blocked click on a tile that has an action says **I need a tool to {action}** with an empty hand and **I cannot use this {tool} to {action}** with an item in hand | `inspect.test.ts` |
| `inspect.open` | an action whose prompt is the thing's own name reads **Open {name}** | `inspect.test.ts` |

## When you change this

- New panel: add a `Panel` arm, a rail or walk-up entry, a wrapper (`Dock` or `Overlay`), and decide whether it pauses (`overlayHold`) and whether it is a walk-up panel (`cued`).
- New Command Center row: add a `NoticeKind`, its place in `NOTICE_ORDER`, whether it is red (`BAD`), and its string in `notices.json`.
- New key binding: `App.tsx` key handlers; check it does not conflict with walking and driving keys.
