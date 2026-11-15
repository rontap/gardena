# Leftover working notes

Facts that are in the game and have no `docs-next` page. Source notes under `docs/` are the old wording; the code is the truth. Write into the owner page named on each ticket. Copy [[features/_template]] or [[systems/_template]]. Link a new system page from [[systems/_index]]. A written ticket moves to [[task-list-done]].

Gameplay tickets below. **Law** is the quoted statement, exact. The ticket names the change. Do not add work the Law does not name. Do not redo work the game already does. A finished ticket moves to [[task-list-done]].

---

## PLAY-1 End-of-day summary history

**Type:** Story
**Owner:** [[features/weather-day]]
**Code:** `ui/recap.tsx`, `World.recaps`, Almanac `NavArrow` in `ui/feature-almanac/almanac.tsx`
**Law:** "day summary is good, previous day summaries should be saved in array, and in the day summary window <- -> buttons (like in almanac) should be usable to revisit previous days' achievements."

### Description

The end-of-day summary body stays as it is.

`World.recaps` already holds every ended day's `Recap` and is saved. Do not add a second array.

The summary window gets the Almanac's `<-` `->` controls. They step through `World.recaps` so a previous day's summary can be opened again.

### Acceptance

- Every ended day's `Recap` remains in `World.recaps` and in the save.
- The summary window has Almanac-style `<-` `->`.
- Those buttons open earlier and later days' summaries.
- Summary lines and layout are unchanged.

---

## PLAY-2 New Game skips the option screen

**Type:** Story
**Owner:** [[menu]]
**Code:** `ui/menu.tsx`, `ui/new-game.tsx`, Gear art `ui-btn-gear` (`UI_BTN_GEAR` in `hud.tsx`)
**Law:** "new game by default skips the option screen. A config cog (reused from main game) is there however, span-6 for normal button span-1 for textless icon button for customization. Customization is existing behaviour, new game by default is normal-normal combo."

### Description

**New Game** on the main menu starts a farm at **Normal** difficulty and **Normal** speed. It does not open the option screen.

On that same row: **New Game** is `span-6`; beside it a textless icon button is `span-1`. The icon is the running game's Gear (`ui-btn-gear`). The icon button opens the existing new-game option screen (difficulty and speed as they are now).

### Acceptance

- **New Game** starts a farm at **Normal** / **Normal**.
- The Gear icon sits on that row, `span-6` + `span-1`, with no label on the icon.
- The icon opens the existing difficulty and speed screen.
- Difficulty and speed themselves are not redesigned.

---

## PLAY-3 New-game seed field

**Type:** Task
**Owner:** [[menu]], [[systems/rng]]
**Code:** `ui/new-game.tsx`, `playNew` in `App.tsx`, `World` constructor `seed?: number`
**Law:** "To detailed options for new game, add seed input field, which is the root seed for the game."

### Description

On the detailed new-game options screen (PLAY-2 Gear), add a seed field. The value is the game's root seed: `World` / `Rng` `seed`.

### Acceptance

- The detailed options screen has a seed field.
- A farm started from that screen uses that value as `World.rng.seed`.

---

## PLAY-4 Almanac remaining pages

**Type:** Story
**Owner:** [[features/almanac]]
**Code:** `ui/feature-almanac/` (`panes.tsx` `Pane`/`Plate` fallback, `nav.tsx` `LISTS`, `concepts.tsx`), `messages/en/almanac.json`, `messages/en/catalog.json`
**Law:** "almanac rework started in 2.10.1 and continued throughout. This includes the new card layout for icon previews, rewriting of text. Almanac mostly done, but not done: chest, freezer, [vehicles]*, game concepts not already changed since 2.10.0"

### Description

Finish the Almanac card layout and text rewrite on the pages still on the old plate. Leave pages already on the new cards.

Still on the old plate:

- Chest, Freezer (`utility` storage; `Pane` `Plate` fallback)
- Vehicles tab `*`: Overview, Vehicle hangar, Refueling station, Vehicle dispatcher, Traffic light
- Game concepts (`ConceptId`) that have not already been rewritten in that rework. Pool: `variety`, `quality`, `freshness`, `happiness`, `day`, `market`, `skills`, `family`, `research`, `burrow`, `mushrooms`, `infusion`. Skip a concept already rewritten.

### Acceptance

- Chest, Freezer, and every Vehicles tab page use the card layout for icon previews, with rewritten text.
- Game concepts not already rewritten in that rework use the same card layout and rewritten text.
- Pages already on the new cards are left alone.

---

## PLAY-5 Two research bars

**Type:** Bug
**Owner:** [[features/research]]
**Code:** `ui/research.tsx` footer `Bar`; `ui/tree-panel.tsx` right-hand `ResearchDetail` `Bar`
**Law:** "bug: there is now two research bars showing (should be one) in research screen. keep the one on the right view."

### Description

Research shows two bars while a project runs: the footer in `research.tsx` and the bar on the right-hand detail in `tree-panel.tsx`. Keep the right-hand one. Remove the other.

### Acceptance

- One bar on the Research screen, on the right-hand view.
- The footer bar is gone.

---

## PLAY-6 Infertile soil art

**Type:** Task
**Owner:** [[art/variants]], [[features/plants]]
**Code:** `src/assets/tiles/tile-infertile.svg`, reference `tile-grass-1.svg`
**Law:** "<infertile soil> gets a new visual: like grass-1, but more parched, dry"

### Description

Redraw `tile-infertile` from `tile-grass-1`: same grass drawing, more parched, dry.

### Acceptance

- Infertile soil uses the new `tile-infertile` art.
- The file reads as `tile-grass-1` made drier.

---

## PLAY-7 Shovel and Pickaxe price

**Type:** Task
**Owner:** [[items/other/shovel]], [[items/other/pickaxe]]
**Code:** `SKUS` in `defs/research.ts`; `defs/research.test.ts` expects the old prices
**Law:** "price rebalance: shovel 12 -> 14, pickaxe 18 -> 20"

### Description

Set `buy-shovel` price to 14. Set `buy-pickaxe` price to 20.

### Acceptance

- `SKUS['buy-shovel'].price` is 14.
- `SKUS['buy-pickaxe'].price` is 20.

---

## PLAY-8 Hangar one view

**Type:** Story
**Owner:** [[features/vehicles]], [[items/buildings/hangar]]
**Code:** `ui/hangar.tsx` (`Tabs` **Vehicles** / **Buy**)
**Law:** "vehicle hangar vehicles|buy becomes one unified view, buy on left side 1 width, on right vehicles."

### Description

The hangar panel's **Vehicles** and **Buy** tabs become one view. Buy sits on the left at 1 width. Vehicles sit on the right. Buy cards and the vehicle / trailer pick stay the existing ones.

### Acceptance

- One hangar view: buy left (1 width), vehicles right.
- The Vehicles | Buy tab row is gone.

---

## PLAY-9 Tree water and fertilizer bars

**Type:** Bug
**Owner:** [[features/trees]], [[systems/view]]
**Code:** `view/layers/plots.ts` tree `feet.forEach` bars
**Law:** "visual bug: trees get their low fertilizer/water on both of their cells, they should only get it on the lower cell."

### Description

A tree's low water and fertilizer bars are drawn on both of its tiles. Draw them on the lower tile only.

### Acceptance

- Low water and fertilizer bars on a tree appear on the lower tile only.

---

## PLAY-10 Starting apple tree

**Type:** Task
**Owner:** [[features/trees]], [[features/expansion]]
**Code:** `spawnAppleTree` in `sim/gen.ts` (chunk `(0, 0)`)
**Law:** "remove starting apple tree"

### Description

Stop placing the wild apple tree on a new map's first chunk.

### Acceptance

- A new farm's chunk `(0, 0)` has no wild apple tree.
- `spawnAppleTree` is gone.

---

## PLAY-11 Heirloom crops research

**Type:** Task
**Owner:** [[features/research]]
**Code:** `unlock-heirloom` in `defs/research.ts` (`grants: []`, `effect: {kind: 'feature'}`); `SKILLS.heirloom` gate
**Law:** "heirloom crops research is deprecated; it does not have any effect anyways"

### Description

Retire `unlock-heirloom` (**Heirloom crops**). The row's `grants` is already empty.

`SKILLS.heirloom` (**Őstermelő**) is gated on this row. The Law does not name that skill. Do not invent a new gate here.

### Acceptance

- `unlock-heirloom` is gone from `RESEARCH` and the tree.
