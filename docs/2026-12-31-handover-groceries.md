# Handover: groceries

**Goal**: Refine the epic [Groceries (#98)](https://github.com/Dan6erbond/soffritto/issues/98), and build [Share grocery lists in a workspace (#99)](https://github.com/Dan6erbond/soffritto/issues/99).

**State**: The grocery lists, the search and the adding sheet work, and are in the pull request [Share grocery lists in a workspace (#107)](https://github.com/Dan6erbond/soffritto/pull/107), on the branch `claude/groceries-99-813d3d`, against `claude/project-thread-x4thv6-step-kinds`. It covers most of #99 and the first part of #100. The epic and its issues say what was decided.

**Next**: Build the unfinished parts below, in the order in which they stand there.

**Needs you**: Merge the migrations of #134 first, then review and merge this pull request. Until its preparation is a migration too, existing workspaces have no grocery list, and "Groceries" shows "not found" there. `npx convex run groceries:prepare` fixes that by hand.

## Decided

- **One table to pick from**: `groceryChoices` has a row for each ingredient and article, and later for each product.
- **Recently added things belong to each list**, and mix all kinds in one order. This replaces the choice of the whole workspace.
- **Shopping trips are a plain table**, without Convex's presence component, which signs people off as soon as their phone is locked.
- **TanStack DB comes with the offline work in #101**. The list page uses TanStack Query.
- ~~**No aggregates**: open cards are counted by reading them, at most 500 in a workspace.~~ The user wants aggregates from the start, which `openGroceryCount` does.
- **Tags separate cards, amounts don't**: milk "jug" and milk "UHT" are two cards, and 1 l and 2 l of the same milk are one card with 3 l. A tag that reads as an amount is saved as the amount.
- **Weighed and counted amounts stand side by side**, such as "1 clove + 100 g", also when the weight of a clove is known. This isn't built yet.
- **Tags to tap are those used before for this thing**, on any list of the workspace, and then a few common ones. They're read from earlier cards, so there is no table for them.
- **Every pull request ships something that works in the app**. The tables and functions therefore share one pull request with the page.

The reasons are in [the proposal](2026-12-31-groceries-proposal.md), which describes every table and query.

## Done

- **Lists**: every new workspace has one, and people add more. Each has its own address, and stands in the sidebar with its number of open cards. A second list adds tabs to the page.
- **Adding**: a sheet on a phone, and a panel next to the list on a wide screen. Both are `AddPanel`. Before someone types, it shows what the list had last. The search shows earlier entries, ingredients, articles and starter foods, and offers what is new.
- **Typed amounts and tags**: "500 g leek" and "milk, UHT" are read by `src/lib/groceries/typed.ts`.
- **Cards**: grouped by category, ticked off with a tap and with "Undo". The details have amounts and tags to tap or type, add the same thing as another entry, move the card to another list, once or always, and remove it.
- **Articles**: a name that no ingredient has becomes an article once, and is found again from then on.
- **Category order**: the settings also sort cleaning, personal care, household and pets.
- **`groceryChoices`** is what the search reads. It also has the indexes for the shelves and staples of #100.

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

## Before this reaches `main`

### 🟠 Replace `groceries:prepare` with migrations

**Status**: blocked

**Waits for**: [Change stored data with migrations, and keep it on the live site (#134)](https://github.com/Dan6erbond/soffritto/pull/134). Once it's merged and has reached this branch, the migrations run by themselves after each deployment, and nobody has to run a command.

**What to do**: Add two migrations at the end of `all` in `convex/migrations.ts`. One gives each workspace without a grocery list its first one, as `addMissingGroceryLists` does now. The other is `runTriggers("ingredients")` under a new name, which fills `groceryChoices`. It can't share `countLinkedFoods`, because a Convex that has run that one doesn't run it again. Then remove `prepare`, `addMissingGroceryLists` and `fillChoices`, move their test to the migrations, and take the command out of `AGENTS.md`, this document and the description of #107.

**Conflicts to expect**: `AGENTS.md`, `convex/convex.config.ts`, `convex/lib/functions.ts` and `convex/_generated/api.d.ts`.

## Amounts on a card

### 🟡 Show weighed and counted amounts side by side

**Status**: open

**What happens now**: 100 g and 1 clove of the same garlic, with the same tags, are on one card. Without a known weight for a clove, it shows "1 clove + 100 g". If a clove weighs 5 g, it shows "21 cloves", which is correct but odd to read in a shop.

**What to do**: The user agreed on 1 January 2027 to show both amounts side by side whenever one is counted and the other is weighed. Only `totalOf` in `src/lib/groceries/total.ts` would change, and nothing that is stored.

## Unfinished parts of #100

### 🟡 Show everything by category in the adding sheet

**Status**: open

**Where**: `AddPanel` shows only what the list had before, so the sheet of a new list starts with a hint. `groceryChoices` has the indexes for shelves in pages, and for staples.

### 🟡 Paste several lines at once

**Status**: open

**Where**: `groceries.add` takes up to 50 things already. The field in `AddPanel` adds only one.

## Unfinished parts of #99

### 🟡 Rename, sort and archive lists in the app

**Status**: open

**Where**: The functions exist and are tested in `convex/groceryLists.ts`. The page `src/routes/_authed/$workspace/groceries/$list.tsx` needs a menu, and `src/components/groceries/list-links.tsx` needs dragging and a mark on the default list. A list's own category order is stored and used, but nobody can set it yet.

### 🟡 Change the category of an article

**Status**: open

**Where**: `articles.update` accepts it already. The details of a card, in `src/components/groceries/grocery-drawer.tsx`, don't ask for it, so every new article stays in "Other".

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

**Where**: The avatar shows on the card under "Recently used". The issue wants it to show on the card first, and then move.

## Running the browser tests

They run in the installed Edge, with Docker. Start each run with `bash "$(git rev-parse --git-common-dir)/e2e-queue.sh" npm run test:e2e -- e2e/groceries.spec.ts`, so that only one session tests at a time. `E2E_SCREENSHOTS=on` takes the screenshots of a phone and a wide screen.
