# Gardena

A farming game about growing crops, selling them, and then building the water networks, sensors, machines and vehicles that run the farm. It is played in a web browser, alone or with up to three other players.

[Play in the browser](https://rontap.github.io/gardena/) · [Run it locally](#run-it-locally) · [How it is built](#how-it-is-built) · [Made with AI agents](#made-with-ai-agents) · [Game rules](docs-next/index.md)

![The Almanac open on the Carrot page](e2e/shots/almanac.png)

> **Made with AI agents.** Gardena is vibe-coded: AI coding agents wrote the code, the tests, the documentation, the scripts that draw the pixel art and the song scores, and one developer directs them. [Details below.](#made-with-ai-agents)

## About the game

You play a gardener. You shovel untilled ground into plots, plant seeds, keep each plant's water and fertilizer in its green range, harvest the fruit, and take it to the Produce Warehouse with **Drop off**. Money pays for tools, buildings, research, more land and a daily land tax. Each day has weather, from Clear to Drought, that changes how much water the plants need and what the fruit sells for.

After the first plots the work changes. You lay pipes, valves and sprinklers so the water network waters for you. You place sensors and draw wires between them, so that signals switch sprinklers, valves, machines and vehicles. You process fruit in a Mill, Jam machine, Pot still, Barrel, Furnace and Infuser into goods that sell for more than the fruit. You buy a Tractor and a Harvester, write a route, and a vehicle runs it.

The family is the rest of the game. The husband runs Research, the daughter runs the Market, and skill points are spent on skills for any of the three. Grandma writes letters as the days pass, and one of them leads to the Necronomicon, a building with pages that ask for items.

## What is in it

- **Annual crops and trees.** Carrot, Potato, Wheat, Tomato, Raspberry, Grape, Vanilla, Chilli, Sugar cane, Lavender, Soybean and Coffee; Apple, Apricot, Cherry and Olive trees.
- **Plain and Named varieties.** Some crops have a Named variety, such as Potato (Bintje) or Tomato (San Marzano). A well-kept Plain plant can ripen as the Named variety, and you can graft a Named variety onto a plant or a tree stump.
- **Weather and a water network.** Clear, Rain, Dry, Flood and Drought change how much water the plants take and what fruit sells for. Pumps, a Well, Taps, Ponds, pipes, valves and sprinklers supply the water.
- **A Market and a Contracts board.** Selling a lot of one good lowers its price for a while. Contracts ask for goods by freshness, quality and variety, and pay money, items or tokens.
- **Processing machines and storage.** Mill, Jam machine, Pot still, Barrel, Furnace, Infuser, Seed grinder, Compost box, Freezers, silos and a Refueling station.
- **Signals and wires.** Sensors, a Lever, a Button, a Lamp, logic gates, a Pulser, a Counter and a Traffic light, joined by wires you draw.
- **Vehicles on routes.** A Quad or a Tractor with a Seeder, Sprayer or Harvester, driven by you or sent along a route with fuel stops, waits and loads.
- **Research and family skills.** Three research paths and a shared pool of skill points spent on the gardener, the husband or the daughter.
- **Birds & Bees.** A checkbox on New Game that adds Chicken coops with named chickens, Eggs, Beehives with Honey, and the Soybean and Coffee crops.
- **Multiplayer.** A host and up to three guests work one farm in the browser, joined by a room code.
- **An Almanac and a Lens.** The Almanac explains every crop, building, machine and sensor. The Lens colours the map by water need, land quality, ripeness and more.
- **Pixel art and music made from code.** The pictures are SVG files drawn from pixel grids by Python scripts. The songs are written as code and played with Tone.js.

## A day on the farm

1. Shovel plots and plant seeds from the Seed silo.
2. Keep each plot's water and fertilizer in range: bucket, Fertilizer bag, later sprinklers.
3. Harvest ripe fruit and take it to the Produce Warehouse. **Drop off** fills accepted contracts first and sells the rest at once.
4. Spend money in Build, the Seed silo and the Additive store, and start research.
5. At the end of the day grandma's support comes in for the first days, the land tax and the water bill are paid, a skill point is granted when the ended day is odd, and the end-of-day summary opens.

A day has four phases: Sunrise, Midday, Sunset and Twilight. A farm's seed fixes its weather, so the forecast research shows exact weather for tomorrow.

## Growing

**Water and fertilizer.** Each plant has a green range for water and one for fertilizer. Outside the range a plant turns orange, then red. Red slows its growth and lowers its Happiness. A plant whose Happiness reaches 0 dies: too wet leaves Rotten produce, too dry or starved leaves a Dead plant. Quality is set at ripening from the seed's quality, the plant's Happiness and any Expert skill, and fruit of higher quality sells for more.

**Freshness.** Ripe fruit loses freshness. A plant left ripe on its plot rots, a Freezer slows the loss, and fruit below a freshness level sells for less.

**Varieties.** A Named variety has one purpose: Fresh, Preserving or Alcohol. It sells for more only for that purpose. Pink Lady, Bing and Kéknyelű need another Plain plant of the same crop nearby to grow and to fruit. Chopping a grown tree with the grafting skill drops grafts you can put on a growing plant of the same crop or on a Plain sapling or stump.

**Trees.** Trees grow from a seed to a sapling and then fruit in seasons. Fruit falls onto plots near the tree. An Axe or a Chainsaw chops a grown tree.

**Weather.**

| Weather | What it does |
|---|---|
| Clear | adds and removes no water |
| Rain | adds water to every plot and tree; weeds sprout more |
| Dry | removes water; weeds do not sprout; the pump bill is higher |
| Flood | adds more water than Rain; weeds sprout more; fruit prices change |
| Drought | removes more water than Dry; weeds do not sprout; Seed silo and Tools prices double; the pump bill is higher still; fruit prices change |

**Ponds.** A Pond waters every plot and tree within two steps of it, and fills buckets. Several ponds do not add up: a plot takes the strongest pond in reach. **Dig pond** and **Landfill** turn untilled ground into a Pond and back, and paving laid in a straight line crosses a Pond as a bridge.

**Weeds and grass.** Weeds sprout on empty plots. Pull one by hand, dig it, or use Weed spray. Sown grass turns a plot into grass cover.

**Burrows and mushrooms.** A shovel opens a Burrow, and one find comes out of a weighted table: seeds, tree seeds, Fly agaric, Truffle, Bones, money, tokens, and rarely a tool, an expansion permit or a skill point. Mushrooms come up under grown trees at the end of a day, more often after Rain and Flood.

## Selling

**The Market.** A good that you sell a lot of drops in price, up to a cap, and the price recovers over the following days. Each day two fruit goods move in price, one up and one down. Infused goods sell without adding to the price drop. Several Produce Warehouses share one Market.

**Contracts.** The board offers contracts each day. The same farm seed gives the same board. A contract asks for one good or a pair of goods, and can add a minimum freshness, a minimum quality, a Named variety, a short deadline or a large order. It pays money, or a prize such as tree seeds, a skill point or tokens. Completing contracts raises your Reputation and a missed or cancelled one lowers it. Higher Reputation brings harder offers.

**Tokens.** Build has a Tokens tab for items that cost tokens: Large freezer, Produce Warehouse, Beehive, the Necronomicon, hardened tools, Expansion, Vanilla seeds and Truffle.

**Money out.** The land tax rises with the land you own. The water bill covers water taken from Pumps; Wells and Taps are not billed. If money runs low and the Seed silo is empty at the end of a day, a loan of money and seed packs arrives, and on Normal and Hard it is paid back over several days.

**Difficulty and speed.** New Game asks for a Difficulty (Peaceful, Normal, Hard) and a Speed (Leisurely, Normal, Fast). Difficulty changes fertilizer rates, weed chances, contract penalties, grandma's support and whether the loan is paid back. Speed changes how fast game time runs.

## Automating

**The water network.** A Pump, a Pumpjack, a Well or a Tap is a source. Pipes carry water, a Valve closes one pipe, and a Sprinkler, a Vertical sprinkler or a Large sprinkler waters every growing plot and tree in its area. The Sprinkler output slider sets the litres per day for each plot. A sprinkler wired to a signal waters only while the signal is on.

**Sensors, wires and signals.** A signal is on or off. A wire runs from one output to one input, and several wires into one input combine as OR. You draw wires in the Sensors lens, and a wire that would close a loop is refused with **Cannot loop**.

| Part | It sends a signal when |
|---|---|
| Water sensor | a plant around it is Wilting or Overwatered, as ticked |
| Fertilizer sensor | a plant around it is starving for fertilizer |
| Harvest sensor | any plant, or all plants, around it are ripe |
| Variety sensor | a Plain or a Named plant is around it |
| Weather sensor | today's weather is one of the ticked kinds |
| Day sensor | the phase is one of the ticked phases |
| Pressure plate | a vehicle, you, or an item on the ground is on it |

A Lever, a Button, a Lamp, a Logic gate (OR or AND), a NOT gate, a Pulser, a Counter and a Traffic light finish the set. A closed fence around an area lets one crop sensor read every plot inside it.

Two circuits the game supports:

- Water sensor set to Wilting, placed beside the plants and wired to a Sprinkler: the sprinkler waters while a plant is wilting.
- Harvest sensor set to Any, wired to a Vehicle dispatcher with a Tractor and Harvester route: a vehicle drives out each time the sensor turns on, and a Lamp wired to the dispatcher shows that a vehicle is out.

**Machines.**

| Machine | In | Out |
|---|---|---|
| Mill | Sugar cane, Olive, Wheat, Cut grass, Vanilla, Chilli, Truffle, Roasted coffee beans | Sugar, Olive oil, Flour, Extract, vanilla extract, Flakes, Truffle extract, Ground coffee |
| Jam machine | fruit and Sugar (or Honey) | Jam; Ketchup from Tomato; Passata from San Marzano |
| Pot still | Potato, Wheat or Apricot and water | Vodka, Beer or Brandy; Mixed spirit from a mixed load |
| Pot still | Rotten produce and water | Weed spray |
| Barrel | Grape, Apple, Soybean | Wine, Cider, Soy sauce |
| Furnace | wood, oil, spirit, fruit, seeds; Flour; Coffee | Ash; Bread; Roasted coffee beans |
| Infuser | Jam, a cask, a spirit, oil or Extract, and a reagent: vanilla extract, Flakes or Truffle extract | the same good, infused |
| Seed grinder | fruit | seeds of the same crop and variety |
| Compost box | wood, fruit, seeds | Compost |

A Furnace speeds up the other machines within reach, except the Barrel and the Crop Variety Station, and several Furnaces that are running add together. You feed a machine by hand, from a Chest on its left, or from a vehicle. The product goes to a Chest on its right or onto the ground beside it.

**Storage.** Chest, Freezer, Large freezer, Seed silo, Additive store, and the field silos that vehicles use: Seeding silo, Additive silo and Produce silo. With Auto-restock on, a Seeding silo or an Additive silo buys back what a vehicle took.

**Vehicles.** A Vehicle hangar sells and stores Quads, Tractors, Seeders, Sprayers and Harvesters. A Tractor pulls one trailer and works the strip under its boom. A Seeder plants every empty plot the boom passes, a Sprayer fertilizes and sprays weeds, and a Harvester takes ripe fruit. Vehicles use fuel from a Refueling station, which makes Fuel from wood, oil, Sugar cane, spirits and casks. Paving makes a vehicle faster and plots make it slower.

**Routes.** A route is a list of stops: Go, Unload into, Load from, Wait at a Traffic light, and Refuel at. After the last stop the vehicle loops or returns to a Vehicle hangar. A Vehicle dispatcher sends a vehicle out on a route once each time its signal turns on.

## Family, research and the book

**Research.** Three research paths run one project at a time. Each project costs money when it starts and takes game time. One path opens crops, tools and varieties; one opens the automatic water network, sensors and vehicles; one opens processing machines, contracts, land expansion and landscaping.

**Family.** You are the Gardener, the husband runs Research and the daughter runs the Market. Skill points come from odd days, from studying a crop's fruit at the Crop Variety Station, from contract prizes, from Burrows and from the Necronomicon. Skills include Boots, Careful tending, Mycologist, Broker and the Rose, Tropical, Nightshade, Dry Warm and Careless Experts, each covering three crops.

**Land.** A farm starts as one square of land. An expansion permit buys the next square beside it, and each purchase costs more than the last.

**Grandma and the Necronomicon.** Grandma's letters arrive as **A letter is waiting** in the Command Center. After her story is told, the Necronomicon can be bought with tokens and money. Its pages ask for items, such as early fruit, many fruit of one crop, Fly agaric, a large sum of money or a Dinner with CEO from a contract. You Sacrifice items to the open pages, then perform the ritual at Twilight. The ritual closes every full page, and each closed page grants a skill point.

**Tutorial.** A New Game with no saved farm in the browser starts a short chain of steps: dig plots, plant, water, **Drop off** fruit, and fertilize.

## Birds & Bees

The checkbox **DLC: Birds & Bees** on New Game is checked by default. It adds:

- **Chicken coop and chickens.** A Chicken coop stands inside a closed fence with open ground in front of its door. You buy chickens one at a time up to the coop's limit and give each a name from a list. They eat Grass, ripe plants, weeds, and fruit, seeds or Cut grass on the ground. You fill the coop's Feed and water, or leave it on a water network. A chicken lays an Egg on the ground and walks toward a gardener holding food. It dies when its life ends, or when its Happiness is 0 while its water or Food is 0, and it leaves Bones. An open fence keeps the chickens inside the coop until you close it.
- **Beehive and Honey.** A Beehive counts the kinds of plants in the square of ground around it. More kinds make Honey faster. Honey goes into a Chest or Freezer on the hive's east side, or onto the ground. A second bar fills toward a new Beehive you can place. Two hives cannot stand close together, and a plant that ripens near a hive has a better chance of its Named variety.
- **Crops and goods.** Soybean, Coffee, Soy sauce, Roasted coffee beans and Ground coffee.

The flag decides whether the Chicken coop, the Beehive and these crops are offered.

## Playing with other people

Press **Multiplayer** on the top rail to open your farm. A room code appears; friends join from the main menu with their name and that code. A farm holds four seats: the host and up to three guests.

- Everyone works the same fields, machines, Build and Market. Each guest has their own gardener, hand and inventory.
- A guest cannot pick a skill, buy land or open the Cheat menu.
- The farm is paused for everyone while the host's Multiplayer dialog is open.
- A seat that goes silent is marked away, then napping, and its connection is closed after a longer silence. A guest whose link drops retries three times, and the top rail shows **Reconnecting** and then **Catching up**.
- The host and guests must run the same game version.

## The screens

- **Left rail:** Build, Research, Market, Contracts, Automation, Lens and Family. Market, Contracts and Automation appear once the research or skill that opens them is done. Demolish, Rotate and Cancel appear when they apply.
- **Top rail:** Gardena, money, tokens, the day and phase, today's and tomorrow's weather, then Multiplayer, Almanac, Cheat, Pause and Gear.
- **Command Center:** a column of one-line rows on the right: day finished, research done, contract done, a vehicle out of fuel, a plant wilting, drowning or losing freshness, skill points to spend, and a letter from grandma.
- **Lens:** Water need, Land quality, Expansion, Ripeness, Object type, Pipes, Sensors and Vehicle interactions colour the map by one property. **Lock view** keeps a lens on after its panel closes.
- **Almanac:** tabs for Fruits, Tools & Utility, Water, Machines, Vehicles, Sensors, Game concepts and Miscellaneous. Pages link to each other.
- **End-of-day summary:** what you harvested and lost, grandma's support, tax, the water bill, loan payback, research finished, contract outcomes and your balance.
- **Gear menu and Settings:** Quick Save, Download Save, Load Save, Upload Save, Settings, Exit to main menu. Settings has Music, Sound effects, Reduced motion and Pause when this tab is not in front.

A farm is saved to one slot in the browser at each day change, on Quick Save and when you leave to the main menu. **Download Save** writes `gardena.json`.

## Rules worth knowing

- Soybean adds fertilizer to its plot instead of using it, so the next crop starts with what it left.
- A Harvester takes ripe fruit, gives a seed from a young plant, and destroys a part-grown plant.
- A Vehicle dispatcher sends a vehicle only when its signal turns on. A signal held on does not send another.
- Rotten produce and water in a Pot still make Weed spray.
- A sensor holds a new value for a few steps, so a short change in the reading does not reach its output.
- A Burrow find does not depend on the day, the distance from the house or earlier digs.
- A chicken's water and Food level stop changing while it waits inside the coop behind an open fence, and its age keeps rising.
- Dinner with CEO is a contract prize that only appears while the Necronomicon asks for it. Sacrificing it sets your Reputation to 0.

## Pictures and music

**Pictures.** The map pictures are small SVG files on a pixel grid, with every colour taken from one palette of named tokens. Python scripts draw many of them from pixel grids: `scripts/art/designs.py` holds the drawings, `scripts/art/gen.py` writes the SVG, and the file is copied to `src/assets/`. At start `src/game/view/atlas.ts` rasterizes each named group of each SVG into a Pixi texture with nearest-neighbour filtering. The meadow ground is painted in code from the farm's seed, one square block at a time, and chickens are assembled in code from five drawn views.

**Music.** The songs are written as code in `src/game/sim/feature-sound/music/`: lists of notes, scores with drum grids and bend marks, and one song read from a MIDI file. Tone.js plays them. After the first song, a random other song starts 30 seconds after the last ends.

**Sound effects.** Effects are built from Web Audio nodes when they play. The repository holds no recorded audio files.

## Run it locally

You need Node 22, the version the workflow uses.

```sh
npm ci
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | checks the code for defensive patterns, then starts the Vite dev server |
| `npm run build` | checks, builds the browser game into `dist/`, then type-checks with `tsc -b` |
| `npm run preview` | serves `dist/` |
| `npm test` | lints, then runs the unit tests under `src/` with a coverage report |
| `npm run e2e` | lints, then runs the Playwright tests in `e2e/` (needs Chromium: `npx playwright install chromium`) |
| `npm run lint` | checks for defensive patterns, then runs oxlint |
| `npm run electron` | starts the desktop shell on the built `dist/` |
| `npm run electron-build` | builds `dist/`, then makes installers into `release/` |

The build uses `base: './'`, so `dist/` runs from any folder or URL.

Debug pages are chosen by the URL hash: `#atlas` shows every sprite, `#debug-techtree` the research graph, `#debug-contracts` and `#debug-contracts-balance` the contract offers, `#debug-weather` the forecast, `#debug-iconset` every fruit and growth picture, `#debug-balance` the income per crop, and `#debug-chickens` a pen of chickens.

## How it is built

### Stack

| Part | Used for |
|---|---|
| TypeScript, strict | all game code |
| React | HUD, panels, menus, debug pages |
| PixiJS | the farm map on one canvas |
| Tailwind CSS and Radix UI | panel styling and the checkbox, dialog, dropdown, progress, tabs and tooltip pieces |
| Tone.js | music; sound effects use Web Audio directly |
| PeerJS | the browser-to-browser connection for multiplayer |
| Paraglide JS | compiles `messages/en/*.json` into `src/paraglide/` when Vite runs |
| Vite | dev server and browser build |
| Vitest and Playwright | unit tests and browser tests |
| oxlint | lint, with two local rules |
| Electron and electron-builder | the desktop shell and installers |
| Python | the scripts that draw SVG art |

### Folders

```
src/game/sim/    game state and rules: World, tick, commands, saves, multiplayer messages
src/game/defs/   numbers and tables: crops, items, research, shelves, rules
src/game/ui/     React panels, rails and debug pages
src/game/view/   Pixi: atlas, layers, meadow, camera, hit testing
src/game/net/    the PeerJS connection
src/assets/      SVG art
messages/en/     every player string
scripts/art/     Python that draws SVGs from pixel grids
e2e/             Playwright specs, one per feature
docs-next/       the game rules and the process the agents follow
```

`src/game/sim/` imports nothing from React, Pixi or PeerJS. A grep over its non-test files shows this, and no lint rule enforces it. By the rules in `docs-next/systems/view.md`, `src/game/view/` reads `World` and does not write it; no test checks that.

### One click

```
click on the map
  -> hit.ts picks the target
  -> world method builds a Cmd: { a: action, t: step, p: seat, ...arguments }
  -> World.commit
       solo or host: appended to World.log, then applyCmd
       guest:        sent to the host
```

A click becomes a job on the gardener's list, or places a building, or shows why it cannot. Growth, water, machines, vehicles on routes and the end of the day are written by tick code directly and are not commands.

### The simulation

- `World` holds one game: the map grid, buildings, up to four seats, money, research, contracts, the clock and the weather table, plus indexes so tick code visits only the map positions it needs.
- `World.tick(dt)` caps `dt` at `DT_MAX`. The frame loop adds real time times the game speed to an accumulator and runs at most two ticks per frame.
- The big tick moves machine input, weather water, pond water, weed sprouts and wild grass. The day ends when `Clock.advance` crosses `DAY_SECONDS`, and that call runs only the end-of-day work.
- Random draws come from `Rng`: a function of the seed, a stream name and integers that name the decision (position, day, index), so the order of draws does not change a result. Inside `src/game/sim/`, `Math.random` appears only in `rng.ts`, to pick a seed when none is given, and in sound.

### Multiplayer

The host orders the commands. Each `pump` the host ticks its world and sends each guest a `bundle` with the commands since that guest's last one. A guest applies a bundle only when `bundle.t` equals its own step plus one, then ticks. Guests do not predict, so a guest's input takes effect one round trip later. Every `DIGEST_EVERY` ticks the host sends a `digest`, a hash of named sections of the world, and a guest whose hash differs sends `hello` with the sections that differ and receives the host's whole `Save`. The data channel is PeerJS with `reliable: true`. No relay server is configured.

### Saves

`dump(world)` writes a `Save` JSON object: the game name and version, rules, feature flags, seed, clock, money, research, seats, every owned square of land, pipes, wires, fences and items on the ground. `parse(text)` rebuilds a `World` from the current shape only, or returns one of four failure reasons. A save from another game version does not load, and no conversion exists.

### Rendering

`WorldView` owns one Pixi container per layer: ground, plots, ground effects, pipes, props, actors, overlay and effects. The world sends a reason (`act`, `field`, `big`, `speech`, `vfx`) when something changes, and the view patches only the layers that reason touches. The simulation is not interpolated; the view smooths vehicle poses only. Panels are React and sit over the canvas.

### Checks

- `scripts/no-defensive.mjs` runs before dev, lint and build and rejects `typeof` comparisons, `Array.isArray(` and `Number.isFinite(` in `src/`.
- `.oxlintrc.json` adds `no-typeof` and `no-manual-null-guard`, and sets a limit of 2000 lines per file.
- The rules say source files carry no comments. The documentation is `docs-next/**/*.md`.
- Unit tests sit beside the code as `*.test.ts`. A test is named after the rule it checks. End-to-end specs are one file per feature in `e2e/`.
- GitHub Actions runs `npm test` and `npm run e2e` on each push. On the default branch it then publishes `dist/` to GitHub Pages. A commit whose subject starts with a dotted number also creates a GitHub release, with generated notes and no attached files.

### Documentation

`docs-next/index.md` is the map: the game, its features, its systems, every item, the art rules and the process the agents follow. `docs-next/code-map.md` names the folder and file for each part of the code. The pages are written from the code. Where a page and the code differ, the code is right.

## Made with AI agents

Gardena is vibe-coded. Here that means a developer (GitHub `rontap`) describes what the game should do and judges the result by playing it and listening to the music, and AI coding agents write the TypeScript, the unit and browser tests, the documentation, the Python scripts that draw the pixel art and the song scores. The repository has 181 commits from 2026-08-18 to 2026-12-05.

**How the work is organized.**

- One orchestrator session reads `AGENTS.md` and `docs-next/process/`, then hands each task to specialists: an architect writes the rules into `docs-next/`, a designer draws SVG, a coder writes `src/` and unit tests, a code reviewer fixes bugs in the diff and adds a browser test for a new path, a documenter keeps the indexes, and a game-text writer owns every player string. Their definitions are in `.grok/agents/`; skills are in `.claude/skills/` and `.grok/skills/`.
- The rules are written before the code, and the code is written to match them.
- Each game word belongs to one page, and player text uses one list of words (`docs-next/process/lexicon.md`, `docs-next/process/user-facing-text.md`).
- The checks above reject some of the defensive patterns the agents are told not to write. The rule against comments in source is enforced by the code reviewer role, not by a script.

**What that means for you.**

- Read the code before you rely on it, as you would with code from anyone you have not worked with. The tests check the rules the pages name and do not check everything.
- A check made while drafting this README found places where a `docs-next/` page and the code disagree. The code is right.
- This README was drafted by an AI agent from `docs-next/` and the code, with spot checks against `src/`.

Size at the time of writing: about 57,000 lines of TypeScript in 199 files outside tests, about 19,500 lines in 61 unit test files, 22 browser test files, 408 SVG files and 168 pages in `docs-next/`.

## Limits

- Player text is English only. `messages/en/` is the one language compiled.
- Saves do not carry over between game versions.
- Multiplayer uses PeerJS defaults with no relay server, so a connection depends on what the two networks allow.
- Electron installers are set up for Windows, Linux and macOS and are built locally with `npm run electron-build`. No installers are published.
- The page loads two font stylesheets (Nunito and Press Start 2P) from Google when it opens.
- The repository has no license file.
