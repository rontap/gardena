# Necronomicon

Code: `feature-necronomicon/necronomicon.ts`, `defs/necronomicon.ts` (`PAGES`, `PAGE_IDS`, `GRANDMA_DAY`, the amounts), the `Necronomicon` class in `building.ts`, `ui/necronomicon.tsx` (panel), `ui/story.tsx` (letters), `grandmaRows` and `necronomiconRows` in `ui/notices.ts`; see [[code-map]].
Unlocked: the story. From the day change that sets `World.grandma` to `told`, the Tokens tab sells the book ([[features/tokens]]). No research row.

## Purpose

The Necronomicon is the farm's long goal. Grandma falls ill, dies, and leaves a note about a book that can bring a person back. The player buys it with tokens and money, builds it once, and fills its pages with what the farm produces: a lot of one crop, one of each early crop, tree fruit, jam, alcohol, Fly agaric, ash, money, a tool not for sale, a CEO won from a contract at the cost of all Reputation, and a supper that needs named Varieties. Nothing given to the book comes back, so each page costs the farm real output.

## Rules

### Grandma

`World.grandma` is a `Grandma` beat: `well` → `ill` → `care` → `gone` → `told`. `grandmaAt(endedDay)` is the latest beat whose `GRANDMA_DAY` is at or below that day. At each day change `advanceGrandma` moves the beat forward, never back, and pushes every beat it passes onto `World.grandmaUnseen`, so a farm that skips past a beat still gets that letter. Each unseen beat is a Command Center row **A letter is waiting**; clicking it opens the letter (`story.tsx`), and **Close** removes it (`seeGrandma`). The beat word is developer register; the player reads a letter.

The Tokens tab offers the book (`tokenGoodShown` for `necronomicon`) while `World.grandma` is `told`, no book stands and none waits to be placed (`World.prizeBooks` is 0). It costs `TOKEN_PRICE.necronomicon` tokens and `TOKEN_MONEY.necronomicon` money, and needs no research ([[features/tokens]]). The Tokens tab itself shows only after `unlock-contracts`.

### The book

A token buy adds 1 to `World.prizeBooks` and starts placing `buy-necronomicon`. That SKU costs 0 and has `need: 'prize'`: Build shows it and places it only while `prizeBooks` is above 0 (`prizeStock`, [[features/build]]), and placing takes the 1 back. The book is `NECRO_W` × `NECRO_H` and cannot be demolished (**The Necronomicon stays where you put it.**). One book per farm: `World.necronomicon` holds it, and the Tokens tab does not offer it while it stands or waits to be placed. It takes no signal and has no ports or vehicle loading spots. A chest or freezer to its west feeds it on the big tick ([[systems/building-io]]): `pullMachineStores` gives each stack to `feedBook`, which follows the same rule as a sacrifice by hand.

### Pages

`PAGE_IDS` in order. A page opens when enough pages are closed and its research is done (`pageOpen`, `PageLock`); only open pages are listed, with **The book has more pages.** under them while any is not open.

| page | wants | opens after |
|---|---|---|
| `early-fruit` | one fruit of each crop in `EARLY_FRUIT` | start |
| `crop` | `NECRO_CROP` fruit of one crop; the first fruit sets the crop | start |
| `tree-fruit` | `NECRO_TREE_FRUIT` fruit of any tree (`isTreeId`) | 1 page closed |
| `jam` | `NECRO_JAM` jam of any crop, plain or infused | 1 page closed and `unlock-preservatives` |
| `agaric` | `NECRO_AGARIC` Fly agaric | 2 pages closed |
| `gold` | `NECRO_GOLD` money | 4 pages closed |
| `alcohol` | `NECRO_ALCOHOL` spirits or casks of any kind | 2 pages closed and `unlock-fermentation` |
| `ash` | `NECRO_ASH` Ash | 3 pages closed and `unlock-furnace` |
| `tool` | one Rotary shovel, Diamond pickaxe or Electric chainsaw | 5 pages closed |
| `ceo` | **Sacrifice CEO**, after a Dinner with CEO contract is completed | 4 pages closed |
| `supper` | one each of `SUPPER`: Barackpálinka, Premium wine (Kéknyelű) and Bread | 9 pages closed |

### Sacrifice

**Sacrifice** gives the item in hand to the first page in `PAGE_IDS` order that is open, not closed, has room, and takes that item (`openClaim`, over `pageClaim` per page). One sacrifice feeds one page. A page that is not open takes nothing, so an item two pages want goes to whichever of them is open; when both are open, the one listed first takes it until it is full. Pages that share items: `early-fruit`, `crop` and `tree-fruit` (fruit), `alcohol` and `supper` (the two named drinks). `early-fruit` takes one fruit of a crop it still lacks; `crop` takes as many as it has room for, of its crop only. Cut fruit, a full page, and anything no open page asks for are refused. Variety, Quality and freshness are not read, except that `supper` reads the Variety of the drinks (`supperOf`).

`gold` is paid with a panel button, **Sacrifice {amount}**: the whole `NECRO_GOLD` at once, only while the page is open and unpaid and the farm has the money (`sacrificeGoldBody`).

### Dinner with CEO

The `ceo` page is a mission across the book and [[features/contracts]]. `World.ceo` is a `Ceo`:

| `World.ceo` | set when | then |
|---|---|---|
| `locked` | a new farm | no contract pays Dinner with CEO |
| `unlocked` | the ritual that leaves the `ceo` page open (`ritualBody`) | from the next day, each prize offer can pay Dinner with CEO ([[features/contracts]] Prizes); any number can be accepted at once |
| `received` | a Dinner with CEO contract is completed (`payPrize`) | no new offer pays it from the next day; completing another one pays nothing |

While `World.ceo` is `received`, the panel's **Sacrifice CEO** fills the page (`Necronomicon.ceo`, `sacrificeCeoBody`) and sets Reputation to 0 at once; today's list of offers still reads `repDay`, so the drop shows from the next day. The ritual then closes the page as any other. Until then the button is grey with **Complete a contract that pays Dinner with CEO first.**

### Ritual

**Perform the ritual** works only at Twilight (`ritualBody`). It closes every open page that is full, at once; closing pages can open new ones in the same ritual. Each page it closes grants `NECRO_PAGE_POINT` skill points ([[features/family]]); a ritual that closes nothing grants none. `ritualReady` is true while some open page is full and not closed: the Command Center shows **A page is ready for the ritual** and the book's prop shows its lit art.

## Screen

Prompts: **Sacrifice** with an item a page wants; **Read the Necronomicon** otherwise; **No open page wants what you are carrying.**; **Every open page already has what it asked for.** Panel: title **Necronomicon**, **Each open page names what it wants. Sacrifice it, then perform the ritual at twilight.**, a scrolling list of open pages (name, description and **{have} of {want}** or **Done**), the gold button, **Sacrifice CEO** while the `ceo` page is open and unfilled, **Perform the ritual** (with **The ritual can only be performed at twilight.** or **No page has everything it asked for yet.** when it cannot run), and **Put what a page asks for in your hands and walk up to the book. A chest to the west of the book feeds it for you.** The page list scrolls; intro, gold, ritual and footer stay. The Cheat panel's **Show every Necronomicon page** (`World.cheatPages`, local, not a command, cleared by `rebase()`) lists every page in `PAGE_IDS` order, a page that is not open drawn with a dashed border and **Not open yet** in place of its count, and drops **The book has more pages.**; it opens no page, and the gold and CEO buttons and the hover still read the open pages only. Hover: **{done} of {open} pages done**. Command Center: **A letter is waiting**, **A page is ready for the ritual**.

## Guest

A guest can sacrifice, pay the gold page, sacrifice the CEO and perform the ritual (`permit` allows `Act.necronomicon` for both kinds).

## Save and sync

`SaveCell` `necronomicon` carries the locked crop, `cropCount`, the early fruit given, `ash`, `gold`, `agaric`, `treeFruit`, `jam`, `alcohol`, `tool`, `ceo`, the supper given and the closed pages, saved once from the origin tile. `Save` carries `grandma`, `grandmaUnseen`, `ceo` and `prizeBooks`. The digest carries the book's crop, counts, fruit, Fly agaric, tree fruit, jam, alcohol, tool, `ceo`, supper and closed pages, and `World.ceo` with the contracts ([[systems/net]]).

## Art

`prop-necronomicon.svg`, atlas keys `necronomicon-off` and `necronomicon-on` (while `ritualReady`).

## Invariants

| id | rule | test |
|---|---|---|
| `necronomicon.tokens` | the Tokens tab offers the book from the day change that sets `grandma` to `told`, with no research done; a buy takes `TOKEN_PRICE.necronomicon` tokens and `TOKEN_MONEY.necronomicon` money and adds 1 to `prizeBooks`; placing takes it back; `buy-necronomicon` is an Automation prize SKU | `necronomicon.test.ts` |
| `necronomicon.grandma` | the beat only moves forward, and every beat passed becomes an unseen letter, one Command Center row that skips the two-pass delay | `necronomicon.test.ts` |
| `necronomicon.one` | one book per farm: the Tokens tab and the shelf stop offering it and a second buy is refused while one stands; it cannot be demolished | `necronomicon.test.ts` |
| `necronomicon.pages` | pages open as the table says; an item goes to the first open, unclosed page in `PAGE_IDS` order that takes it, so `early-fruit` claims fruit before `crop`, one unit at a time, and a page that is not open takes nothing; cut fruit and items no page asks for are refused | `necronomicon.test.ts` |
| `necronomicon.sacrifice` | a chest west of the book feeds the open pages only, by the same rule; the gold page is paid whole, only while open and only when the farm can pay | `necronomicon.test.ts` |
| `necronomicon.ritual` | the ritual runs only at Twilight and closes every full open page at once; each closed page grants `NECRO_PAGE_POINT` skill points; a book with a full page raises one Command Center row | `necronomicon.test.ts` |
| `necronomicon.ceo` | the ritual that opens the `ceo` page sets `World.ceo` to `unlocked`, and the day change copies it into `ceoDay`; **Sacrifice CEO** works only while `World.ceo` is `received`, fills the page and sets `rep` to 0, leaving `repDay` | `necronomicon.test.ts` |
| `necronomicon.save` | the save keeps the locked crop, the counts (tree fruit, jam and alcohol included), the fruit given, `ceo` and the closed pages, and the farm keeps `grandma` with every unread letter and `World.ceo` | `necronomicon.test.ts` |

## When you change this

- A new page: a `PageId` and its place in `PAGE_IDS` (that order is the claim order), its `PAGES` entry with `need` and `lock`, its field on `Necronomicon`, `pageFilled`, its case in `pageClaim` and `applyClaim`, its player strings, the save cell and the digest ([[systems/save]], [[systems/net]]).
- A new letter: a `Grandma` beat, its `GRANDMA_DAY`, its title and body in `story.tsx`.

## Decisions

- Nothing comes back from the book: a sacrifice is not a sale or a machine input, which is why it has its own word.
- The supper reads Variety so that the last page needs Named work, not only volume.
