# Handover: groceries

**Goal**: Refine the epic [Groceries (#98)](https://github.com/Dan6erbond/soffritto/issues/98), and build [Share grocery lists in a workspace (#99)](https://github.com/Dan6erbond/soffritto/issues/99).

**State**: The epic and its issues #99, #100, #101 and #104 say what was decided. The first usable part of #99 is in the pull request [Share grocery lists in a workspace (#107)](https://github.com/Dan6erbond/soffritto/pull/107), on the branch `claude/groceries-99-813d3d`, against `claude/project-thread-x4thv6-step-kinds`. The base branch, with its background jobs and counters, was merged into it on 2026-12-31 at 19:48. After that merge the lint, the type check, the search for duplicates and all 457 function tests passed on this machine. The browser tests were not run again after it.

**Next**: Check that GitHub's end-to-end tests pass on the pull request. Then build the remaining parts of #99, which are listed below, in the order in which they stand there.

**Needs you**: Review and merge the pull request. After that, run `npx convex run groceries:prepare` once in each Convex that has data, so that existing workspaces get their first list. Until then, "Groceries" shows "not found" in those workspaces, also in a preview with existing data.

## Decided

- **One table to pick from**: `groceryChoices` has a row for each ingredient and article, and later for each product.
- **Recently added things belong to each list**, and mix all kinds in one order. This replaces the choice of the whole workspace.
- **Shopping trips are a plain table**, without Convex's presence component, which signs people off as soon as their phone is locked.
- **TanStack DB comes with the offline work in #101**. The list page uses TanStack Query.
- ~~**No aggregates**: open cards are counted by reading them, at most 500 in a workspace.~~ The user wants aggregates from the start, which `openGroceryCount` does.
- **Every pull request ships something that works in the app**. The tables and functions therefore share one pull request with the page.

The reasons are in [the proposal](2026-12-31-groceries-proposal.md), which describes every table and query.

## Done

- **Lists**: every new workspace has one, and people add more. Each has its own address, and stands in the sidebar with its number of open cards. A second list adds tabs to the page.
- **Cards**: added by name, grouped by category, ticked off with a tap and with "Undo", and put back from "Recently used". The details of a card move it to another list, once or always, and remove it.
- **Articles**: a name that no ingredient has becomes an article once, and is found again from then on.
- **Category order**: the settings also sort cleaning, personal care, household and pets.
- **`groceryChoices`** is filled already, for the adding sheet of [Add groceries from a sheet with big cards (#100)](https://github.com/Dan6erbond/soffritto/issues/100).

## Wishes that arrived after the page was built

The coordinating session passed on these wishes of the user. They reached this session at 19:49, after the end of new work. The first two were built after the user allowed work until 19:59.

### ✅ ~~Show the recently added things per list, not per workspace~~

**Status**: done

**How**: A card stays in `groceryItems` for good. `addedAt` says since when it's on the list, and is missing once it was bought or removed. `lastUsedAt` sorts what the page shows under "Recently used", up to 30 things of every kind. Only two equal cards on the same list still become one row. A card that moves to another list also leaves the recent things of the old one.

### ✅ ~~Count the open cards with an aggregate~~

**Status**: done

**How**: `openGroceryCount` in `convex/lib/counts.ts` counts the open cards of each list, for the sidebar and for the limit of 500.

### ✅ ~~Compare articles with the "food item" of the product spec~~

**Status**: done

**Decision**: Articles such as "Matches" aren't food items. They belong to an "Other" area, and are only there so that people don't need a second app for them. Events, meal plans and stock don't use them.

### 🟡 Let the chat use the groceries

**Status**: open

**Notes**: That is issue #103, which waits for the unmerged chat.

### 🟡 Check the last change completely

**Status**: open

**Notes**: The state of the cards and the aggregate were built between 19:55 and 19:59. All 458 function tests, the lint, both type checks and the search for duplicates passed. The browser tests were not run after it, and the one for removing a card was adapted without running it. In `groceryChoices`, `lastAddedAt` still sorts by workspace. Decide with #100 whether the adding sheet uses `groceryItems` instead.

### 🟡 Run the browser tests in Edge

**Status**: open

**What to do**: `git cherry-pick 6ecc46b cced594` makes the tests use the installed Edge and brings `screenshot(page, "name")`. Start each run with `bash "$(git rev-parse --git-common-dir)/e2e-queue.sh" npm run test:e2e -- e2e/groceries.spec.ts`, so that only one session tests at a time.

## Unfinished parts of #99

### 🟡 Rename, sort and archive lists in the app

**Status**: open

**Where**: The functions exist and are tested in `convex/groceryLists.ts`. The page `src/routes/_authed/$workspace/groceries/$list.tsx` needs a menu, and `src/components/groceries/list-links.tsx` needs dragging and a mark on the default list. A list's own category order is stored and used, but nobody can set it yet.

### 🟡 Edit the amount, the details and the category of a card

**Status**: open

**Where**: `groceries.update` and `articles.update` accept them already. The drawer `src/routes/_authed/$workspace/groceries/$list/$card.tsx` only moves and removes. Until this is built, every new article stays in the category "Household".

### 🟡 Ask for the usual list and "Usually at home" in the form of an ingredient

**Status**: open

**Where**: `usualListId` and `isStaple` are in the ingredient's schema, and the form `src/components/ingredients/ingredient-form.tsx` doesn't show them. The usual list can be set from the details of a card.

### 🟡 Turn an article into an ingredient

**Status**: open

**Where**: Nothing exists yet. It has to change `item` on every card of the article.

### 🟡 Keep the keyboard focus after ticking a card off

**Status**: open

**Where**: The card moves to another part of the page, so the focus is lost. That makes ticking off several cards with the keyboard slow.

### 🟡 Show who ticked a card off before it moves

**Status**: open

**Where**: The avatar shows on the card under "Recently bought". The issue wants it to show on the card first, and then move.

## Running the browser tests without Docker

They ran here against `npx convex dev` and `npx vite dev` with a temporary Playwright configuration that has no `globalSetup` and uses Edge through `channel: "msedge"`. Two things were needed: setting `SITE_URL` in that local Convex by hand, because the command of the Vite plugin crashes on Windows, and writing the traces outside the project, because Vite reloads the page when they change.
