# Tutorial

Code: `sim/tutorial.ts` (`startTutorial`, `markTutorial`, `tutorialStep`, `eventHolds`, `tutorialTick`), `defs/tutorial.ts` (the numbers), `World.tutorial`, `World.delivered` and `seeTutorial` on `World`, `tutorialRows` and the tutorial arm of `doneRows` in `ui/notices.ts`, `playNew` in `App.tsx`; strings `messages/en/tutorial.json`; see [[code-map]].
Unlocked: on a new game started with no saved farm in the browser.

## Purpose

The first farm teaches the loop one step at a time: dig, take seeds, plant, water, refill the bucket, harvest and drop off, plant more, fertilize. Each step is one Command Center row that stays until the player has done it. After the last step, three single rows point at research, sprinklers and contracts when they become useful. The tutorial adds no gameplay.

## Rules

### On or off

`World.tutorial` is one of three shapes:

| shape | is |
|---|---|
| `{ kind: 'off' }` | no tutorial |
| `{ kind: 'chain'; step; marks }` | the nine steps, `step` 1 to 9 |
| `{ kind: 'events'; fired }` | the chain is over; three event lines, each fired once |

A new `World` is `off`. `playNew` sets `startTutorial('new', slotExists())`: a chain at step 1 when no farm is saved in the browser ([[systems/save]]), else `off`. Load, Upload and the `start_now` and `unlockall` starts never call it, so they stay `off`, or keep what the save holds. Nothing turns a tutorial back on.

### Marks

Steps 4, 5 and 8 finish on an action that the farm's state does not show afterwards. `markTutorial` records the action on the chain when it completes, inside the sim:

| mark | set when |
|---|---|
| `poured` | **Water** finishes on a plot |
| `filled` | a bucket fills to its capacity at a pump, well or tap |
| `placed` | a drop puts the held bucket on the ground |
| `fertilized` | **Fertilize** finishes on a plot |

### Steps

`tutorialTick` runs at the end of each tick ([[systems/tick]]). It finds the first step that is not done and moves `step` to it, never back: losing the plants that finished a step does not return the chain to it.

| step | done when |
|---|---|
| 1 | at least `TUTORIAL_PLOTS` tilled plots |
| 2 | seeds in the host's hand, or any plant standing |
| 3 | at least `TUTORIAL_PLOTS` plants standing |
| 4 | mark `poured` |
| 5 | marks `filled` and `placed` |
| 6 | at least one fruit dropped off (`World.delivered` > 0) |
| 7 | at least `TUTORIAL_PLANTS` plants standing |
| 8 | mark `fertilized` |
| 9 | the player right-clicks the row |

A plant standing is a growing or ripe plot, of any crop. `World.delivered` counts the fruit dropped off at the Produce Warehouse over the farm's whole life.

Step 6 shows no row until some plot is ripe (`tutorialStep` returns nothing before that); every other step shows as soon as it is reached.

Right-clicking the step 9 row runs `seeTutorial`, which turns the chain into `{ kind: 'events'; fired: [] }`. It does nothing on steps 1 to 8. It is a direct call on `World`, not a command.

### Event lines

In the `events` shape, `tutorialTick` fires each line once for the farm's life, the first tick its condition holds, and records it in `fired`:

| line | fires when |
|---|---|
| `research` | day `TUTORIAL_RESEARCH_DAY` or later, money above `TUTORIAL_RESEARCH_MONEY`, no research running and nothing researched |
| `irrigation` | day `TUTORIAL_IRRIGATION_DAY` or later and `unlock-auto-irrigation` not done |
| `contracts` | `World.delivered` at least `TUTORIAL_DELIVERED` and `unlock-contracts` not done |

A chain still running fires none of them.

## Screen

- Command Center: the current step is one row at the head of the column (`tutorial`; step 9 is `tutorial-end`), with the tutorial icon, no bar, no tiles and no click action; the text wraps. Step texts are `tutorial_1` to `tutorial_9`, with `TUTORIAL_PLOTS` and `TUTORIAL_PLANTS` passed in. Step 9 ends with **Right click to dismiss.**
- An event line is a one-time row (`tutorial-event`), found by comparing one Command Center run with the last ([[shell]]); right-click dismisses it.

## Guest

A guest page shows no tutorial rows. The marks are set inside the sim, so the host and every guest hold the same `World.tutorial`.

## Save and sync

Saved: `World.tutorial` (shape, step, marks, fired) and `World.delivered`. A load resumes the step the farm was on. The digest carries neither.

## Invariants

| id | rule | test |
|---|---|---|
| `tutorial.on` | the chain starts only at New Game with no farm saved in the browser; a saved farm, `start_now`, Load and Upload are `off`, and a fresh `World` is `off` until `playNew` sets it | `tutorial.test.ts` |
| `tutorial.steps` | the step is the first step not done, recomputed each tick, and never decreases; any crop counts | `tutorial.test.ts` |
| `tutorial.ripe` | step 6 shows nothing until a plot is ripe; every other step shows as soon as it is reached | `tutorial.test.ts` |
| `tutorial.dismiss` | `seeTutorial` closes the chain at step 9, does nothing on steps 1 to 8, and hands over to the event lines | `tutorial.test.ts` |
| `tutorial.events` | each event line fires once for the farm's life, when its condition holds; a farm whose tutorial is off fires none | `tutorial.test.ts` |
| `tutorial.save` | the step, the marks, the fired lines and `World.delivered` are saved; a load resumes the step | `tutorial.test.ts` |
| `tutorial.row` | the chain is one row at the head of the Command Center, with no bar, no tiles and no click action; an event line is a one-time row; a guest sees no tutorial row | `notices.test.ts` |

## When you change this

- A new step: a `TutorialStep`, its arm in `done`, its string in `tutorial.json` and `STEP_TEXT`; a step that waits on an action needs a `TutorialMark` set where the action completes.
- A new event line: a `TutorialEvent` in `TUTORIAL_EVENTS`, its condition in `eventHolds`, its string.
- The numbers are in `defs/tutorial.ts`; the step strings read them, so the text follows a change.
