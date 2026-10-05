# Multiplayer

Code: `ui/multiplayer.tsx` (`HostDialog`, `GuestDialog`, `JoinFields`, `NameField`), the session code in `App.tsx` (`toggleMp`, `startHost`, `bindGuest`), `join`, `away` and the seats on `World`, `joinKit` in `seat.ts`, `permit` in `sim/mp.ts`, `sim/player.ts`; see [[code-map]]. Transport, messages, digest and resync: [[systems/net]].
Unlocked: from the start.

## Purpose

Up to four players share one farm. The host's farm is the farm; each guest gets their own gardener, hand and inventory on it and works the same fields, machines and Market. Guests can do almost everything the host can, so the farm grows faster with more hands; a few decisions that shape the whole farm stay with the host.

## Rules

### Hosting

The first click on **Multiplayer** in a game that is not in a session opens the farm to others (`startHost`): the dialog says **Opening your farm to the outside world.**, then **Your farm is open. Share this code and friends can drop in.** with the room code and **Copy code**. While the dialog is open the farm is paused. The dialog lists the seats as **Gardeners ({taken} of {cap})**: each seat's name with **you**, **Host**, **playing** or **away**, and **Open seat** for the free ones. **Your name** sets the name the others see.

### Joining

**Join Multiplayer** on the main menu opens the join fields ([[menu]]): **Your name**, **Room code** and **Join**. While it connects the button reads **Connecting**. On success the guest loads the host's farm and plays on it ([[systems/net]] **Joining**).

A join is refused with a line under the fields: a different game version, a full farm (four seats, seats of players who are away included), the host letting someone else in at that moment, or a code that cannot be reached.

### Seats

`World.seats` holds one to four seats; seat 0 is the host, or the only player in a solo game. A new player's seat (`joinKit`) starts with a shovel in hand and an empty inventory of 16 slots, at the house door, shifted sideways by the seat number. A player who joins again with the same player id gets their old seat back, with what it held; the id is kept in the browser ([[systems/net]] **Player identity**).

A seat is `in` or `away`. A guest who leaves, drops or goes silent becomes `away` (`World.away`): the seat keeps its place among the four, its gardener is not drawn and does nothing, its jobs, work, Build tool and input are cleared, and a vehicle it was driving coasts to a stop with no driver. What an away seat holds in its hand and inventory does not lose freshness; fruit on the field, in chests and on the ground does.

### What a guest may do

A guest may send every command the host may send except three (`permit`):

| not for a guest | where it shows |
|---|---|
| picking a skill (`pickSkill`) | Family opens, cards cannot be taken: **Only the host can choose a skill.** ([[features/family]]) |
| buying land (`expand`) | the Expansion lens shows no plates to a guest; the Command Center row has no action ([[features/expansion]]) |
| the cheat menu (`cheat`) | the **Cheat** button is not shown to a guest |

The host drops those commands; they never reach the farm. Everything else, including research, contracts, building, demolishing, machines, vehicles and selling, is open to every player.

### Leaving

A guest leaves with **Leave farm** in their dialog (**You are gardening on someone else’s farm.**) and returns to the main menu. When the host leaves, the host's farm is written to the browser's save slot and every guest returns to the main menu with **The host closed the farm. Anything unsaved stayed with them.** Other reasons a guest is returned to the menu: the host could not be reached again after the retries, or the farm drifted out of step and could not be repaired ([[systems/net]]).

While a session is open, **Load Save** and **Upload Save…** are greyed for every player; the host sees why ([[menu]]).

## Screen

- Top rail: **Multiplayer** button, and a status chip while in a session ([[shell]]).
- Command Center rows when a player joins, leaves, or is dropped for a mismatch ([[shell]], `notices.roster`).
- Each player's gardener wears a hat in that seat's colour.

## Guest

This page is about guests; see **What a guest may do**.

## Save and sync

Saved: every seat, with its name, player id, presence, hand and inventory. The session itself (who is connected, the room code, the pause flag) is not saved. A guest's game is never written to their own save slot by leaving; **Save game** and **Download Save** in the Gear menu work for a guest ([[menu]]). Digest and snapshots: [[systems/net]].

## Invariants

The rules for what a guest may send (`mp.guest`) and for seats (`net.full`) are on [[systems/net]].

## When you change this

- A new command: decide in `permit` whether a guest may send it, and hide its button from a guest if not ([[systems/commands]]).
- A new per-seat state: give it a starting value in `joinKit`, clear it in `World.away` if an absent player should not keep it, and add it to the save and the digest ([[systems/save]], [[systems/net]]).
- Anything shown only to the host: test `world.local !== 0` in the panel, as the Cheat button and the expansion plates do.
