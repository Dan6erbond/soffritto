# Handover: groceries

**Goal**: Refine the epic [Groceries (#98)](https://github.com/Dan6erbond/soffritto/issues/98), and build [Share grocery lists in a workspace (#99)](https://github.com/Dan6erbond/soffritto/issues/99).

**State**: The epic and its issues #99, #100, #101 and #104 say what was decided. The first usable part of #99 is in the pull request [Share grocery lists in a workspace (#107)](https://github.com/Dan6erbond/soffritto/pull/107), on the branch `claude/groceries-99-813d3d`, against `claude/project-thread-x4thv6-step-kinds`. The base branch, with its background jobs and counters, was merged into it on 2026-12-31 at 19:48. After that merge the lint, the type check, the search for duplicates and all 457 function tests passed on this machine. The browser tests were not run again after it.

**Next**: Check that GitHub's end-to-end tests pass on the pull request. Then build the remaining parts of #99, which are listed below, in the order in which they stand there.

**Needs you**: Say whether the recently added things belong to each list or to the whole workspace, because the two answers so far differ. Review and merge the pull request. After that, run `npx convex run groceries:prepare` once in each Convex that has data, so that existing workspaces get their first list. Until then, "Groceries" shows "not found" in those workspaces, also in a preview with existing data.

## Decided

- **One table to pick from**: `groceryChoices` has a row for each ingredient and article, and later for each product.
- **"Recently used" is that of the whole workspace**, not of one person. A later message asks for it per list, which is open again.
- **Shopping trips are a plain table**, without Convex's presence component, which signs people off as soon as their phone is locked.
- **TanStack DB comes with the offline work in #101**. The list page uses TanStack Query.
- ~~**No aggregates**: open cards are counted by reading them, at most 500 in a workspace.~~ The user wants aggregates from the start, which is still to be built.
- **Every pull request ships something that works in the app**. The tables and functions therefore share one pull request with the page.

The reasons are in [the proposal](2026-12-31-groceries-proposal.md), which describes every table and query.

## Done

- **Lists**: every new workspace has one, and people add more. Each has its own address, and stands in the sidebar with its number of open cards. A second list adds tabs to the page.
- **Cards**: added by name, grouped by category, ticked off with a tap and with "Undo", and put back from "Recently bought". The details of a card move it to another list, once or always, and remove it.
- **Articles**: a name that no ingredient has becomes an article once, and is found again from then on.
- **Category order**: the settings also sort cleaning, personal care, household and pets.
- **`groceryChoices`** is filled already, for the adding sheet of [Add groceries from a sheet with big cards (#100)](https://github.com/Dan6erbond/soffritto/issues/100).

## Wishes that arrived after the page was built

The coordinating session passed on these wishes of the user. They reached this session at 19:49, too late to build them. The first two differ from what the pull request does.

### 🔴 Show the recently added things per list, not per workspace

**Status**: needs decision

**Wish**: Like in Bring, each grocery list shows what was recently added to it, of every kind in one order. When asked in this session, the user had chosen the recently used things of the whole workspace. It isn't known which of the two answers is the later one.

**What there is**: Each list already shows "Recently bought". `groceryChoices.lastAddedAt` keeps the time for the whole workspace, and only the adding sheet of #100 will show it, so nothing that people see now has to change.

**Recommendation**: Give `groceryItems` a `lastAddedAt` and an index on `listId` and that time. A bought card is already used again, so one paginated query then gives the recent things of a list. Keep `groceryChoices` for the search, the shelves and the staples.

**To solve first**: `removeGrocery` and the merging of two equal cards delete rows, so a removed thing would vanish from the recent ones. It needs a mark such as `removedAt` instead, which every query of open cards leaves out. A card that moves to another list takes its time along, and so leaves the recent things of the old list. The query has to leave out archived ingredients. Existing cards need the time filled in once.

### 🟡 Count the open cards with an aggregate

**Status**: open

**Wish**: Use aggregates from the start ("Definitely now"). This replaces the decision to count by reading.

**What to do**: Add a `TableAggregate` for the open cards per list to `convex/lib/counts.ts`, register it in `convex/lib/triggers.ts`, and read it for the number in the sidebar. Count the existing cards once. Remove the exception for open groceries from `AGENTS.md`.

### 🟡 Compare the proposal with the product spec

**Status**: open

**Wish**: The spec, `docs/Soffritto product spec/Soffritto product spec.md`, is only in the main checkout and isn't committed. It describes one shared "food item": a recipe, an ingredient, a product or free text. Here, free text becomes an article, so that "Matches" is found again and keeps its category. The proposal still has to explain how the two fit together for events, meal plans and stock. Only the headings, "Grocery list" and "Core entities" have been read so far.

**Also open**: The chat can't use the groceries yet. That is issue #103, which waits for the unmerged chat.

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
