# Handover: products and stock

**Goal**: Let a workspace record what is in the freezer and find it again with its age and preparation, such as the jalapeño poppers from ALDI.

**State**: The epic [Products and stock (#123)](https://github.com/Dan6erbond/soffritto/issues/123) and its seven issues are filed. An unfinished first version of [Put products in the freezer and find them again (#124)](https://github.com/Dan6erbond/soffritto/issues/124) is on the branch `claude/products-stock-124`, without a pull request. The session that built it never opened it in the app.

**Next**: Try the first version in the app, then build what is missing, in the order of the tasks. The issue is finished when every point of its list "Done when" in [#124](https://github.com/Dan6erbond/soffritto/issues/124) is true. Open a pull request only then, and push rarely, because every push costs a Vercel build.

**Needs you**: Say whether the first issue should be finished next. The recommendation is yes, before any later issue, because all of them build on it. Two small details are also open, under "Confirm the pack size and the link to an ingredient".

Legend: 🔴 needs you and 🟡 open.

## What you decided

- **Adding**: One form saves the product and the pack together. A known product only needs its place and date.
- **Preparation**: One entry for each way, such as oven or air fryer, with temperature, minutes and a note.
- **Places**: They belong to the workspace. Each has a required temperature, which a preset such as "Wine cooler" fills in. Frozen or chilled is worked out from the temperature.
- **What is left**: A tap on three quarters, half or a quarter, or an exact amount. "Used up" keeps the pack with its date instead of deleting it. This differs from the product spec, which deletes stock.
- **Dates**: The date it was put away, and optionally best before and opened. The date it was bought, which the spec has, is left out.
- **Names**: A product has one name as printed, and a brand. The spec's separate variant is left out.
- **Tables**: Stock gets no table that mixes all kinds, unlike `groceryChoices` for groceries. The packs themselves hold the text to search.
- **Temperature unit**: It follows the workspace's setting for measures: °F for the US, °C otherwise. Each temperature is stored with the unit it was entered in.
- **Several boxes**: Two boxes of a product are two rows, because they are opened and finished separately. The form takes a number of packs.
- **Starting places**: Every workspace gets Freezer, Fridge and Pantry. A place with packs in it can't be archived.

**Proposed for leftovers**: A pack points to its recipe and holds a number of portions. It has an optional `cookedOn` besides `storedOn`, and its age counts from the day it was cooked. This is written in [Put leftovers and ingredients away (#125)](https://github.com/Dan6erbond/soffritto/issues/125).

## What works in the code so far

This is what the code is written to do. Nobody has recorded trying it in the app.

- "Stock" in the navigation lists the packs at home as cards, oldest first, with a search and a filter by place.
- "Put something away" saves a pack and, if it's new, its product with photo, brand and ways to prepare it. It offers known products while someone types.
- A pack opens in a drawer with its preparation at the top, buttons for 75%, 50% and 25% left, and "Used up", which can be taken back in the same drawer.
- New workspaces get the starting places. Older ones get them from a button in the form.

The logic is in `convex/lib/stock.ts`, `convex/lib/products.ts` and `convex/lib/storage_places.ts`. The pages are `src/routes/_authed/$workspace/stock.tsx` and the folder `stock/` next to it, and the form is `src/components/stock/put-away.tsx`.

## Tasks

### 🔴 Confirm the pack size and the link to an ingredient

**Status**: needs decision

**Pack size**: Products have an optional pack size, as in the spec. Storage instructions from the spec aren't in any issue yet. The recommendation is to keep the pack size, and to leave the storage instructions out until someone misses them, because the place and the best before date cover most of it.

**Link to an ingredient**: It comes with [Put products on a grocery list (#128)](https://github.com/Dan6erbond/soffritto/issues/128), because nothing uses it earlier. The recommendation is to leave it there.

### 🟡 Run the checks and try the first version in the app

**Status**: open

**Done so far**: The type checks of the app and of Convex pass, and so does `src/lib/stock.test.ts`.

**Missing**: `npm run check` on the last changes, `npm run duplicates`, all other tests and the end-to-end tests. Nobody has recorded trying the stock pages in the app.

### 🟡 Write the tests

**Status**: open

**How to run them**: The end-to-end tests need Docker. On Windows on ARM they start the installed Edge, through two commits that this branch has.

**Access**: No test refuses outsiders yet, which `AGENTS.md` asks for with `seedWorkspace`. It concerns every function in `convex/stock.ts` and `convex/products.ts`.

**Behaviour**: Taking back "Used up", two people who save the same product at once, search by note and brand, conversion of temperatures, and places that can't be archived.

**In the app**: An end-to-end test that puts a product away, finds it and uses it up.

### 🟡 Show and edit a product

**Status**: open

**Missing**: A page for a product with its packs at home and "Put another away", a form to edit it, and a way to archive it. Only `products.update` exists in Convex, and nothing in the app calls it. An archived product has to stay readable on its packs.

**Also**: A product isn't an entry in `src/components/entities/entity-types.ts` yet, so it has no badge, preview or mentions.

### 🟡 Edit a pack

**Status**: open

**Missing**: The drawer changes only what is left. Place, note and dates can't be changed after saving, although `stock.update` in Convex accepts them. Who created and last changed the pack isn't shown either, which `AuthorSections` does elsewhere.

### 🟡 Manage places in the settings

**Status**: open

**Missing**: A page in the workspace settings to add a place from a preset, change its name and temperature, drag places into order and archive them. Convex has `createPlace` and `archivePlace`, but nothing to change or reorder places. The issue asks for a job that gives older workspaces their starting places; the button in the form stands in for it.

### 🟡 Enter exact amounts and the pack size

**Status**: open

**Missing**: Typing an exact amount that is left, such as 6 pieces, and the pack size of a product. The schemas accept both, but no form asks for them. The cards in the list also don't show what is left.

### 🟡 Add undo to the message after "Used up"

**Status**: open

**Missing**: The message only says that it was saved. Taking it back works only while the drawer is open, because the pack is no longer in the list.

### 🟡 Start with the place that was used last

**Status**: open

**Missing**: The form always starts with the first place.

### 🟡 Mark and sort by best before

**Status**: open

**Missing**: Packs past their best before date don't stand out, which has to work without colour too, and the list can't sort by that date.

**Watch out for**: Convex sorts missing values first, so packs without a best before date need a stored value to come last, filled by a trigger.

### 🟡 Load more than 200 packs

**Status**: open

**Missing**: `stock.list` returns at most 200 packs, and the list doesn't say that there are more. Use `createListConfig`, `paginateList` and `ListView`, as the other lists do. Renaming a product also refreshes the search text of at most 500 packs.

### 🟡 Merge the recipes first

**Status**: open

**Why**: The branch starts from the recipe branches that aren't merged yet, and needs [Write and browse recipes (#63)](https://github.com/Dan6erbond/soffritto/issues/63). A pull request for the first issue can go to `main` only after them.

### 🟡 Build the later issues

**Status**: open

**What waits for what**:
- [Put leftovers and ingredients away (#125)](https://github.com/Dan6erbond/soffritto/issues/125) needs only the first issue.
- [Manage products and stock in the chat (#126)](https://github.com/Dan6erbond/soffritto/issues/126) also needs [Let the chat use tools, with approval and undo (#80)](https://github.com/Dan6erbond/soffritto/issues/80).
- [Read a product's box from photos (#127)](https://github.com/Dan6erbond/soffritto/issues/127) needs [Import recipes from text, photos and PDFs (#83)](https://github.com/Dan6erbond/soffritto/issues/83).
- [Put products on a grocery list (#128)](https://github.com/Dan6erbond/soffritto/issues/128) needs [Add groceries from a sheet with big cards (#100)](https://github.com/Dan6erbond/soffritto/issues/100).
- [Suggest how long food keeps (#129)](https://github.com/Dan6erbond/soffritto/issues/129) needs leftovers and ingredients in stock.
- [Scan the barcode of a product (#130)](https://github.com/Dan6erbond/soffritto/issues/130) is in the backlog.
