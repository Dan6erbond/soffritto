# Proposal for the data behind the grocery lists

**Changed after the decisions**: Recently used things belong to each list, not to the whole workspace. Cards stay in `groceryItems` with `addedAt` and `lastUsedAt` instead of `boughtAt`, and open cards are counted with an aggregate. `groceryChoices` therefore has no `lastAddedAt`. Different tags make different cards, while amounts add up. New articles start in "Other". [The handover](2026-12-31-handover-groceries.md) describes both.

**Goal**: Settle the tables, queries and counting of the epic [Groceries (#98)](https://github.com/Dan6erbond/soffritto/issues/98) before anything is built.

**State**: All four questions are answered, each with the recommendation, on 2026-12-31. The issues say what was decided.

**Next**: [Share grocery lists in a workspace (#99)](https://github.com/Dan6erbond/soffritto/issues/99) is being built.

**Needs you**: Nothing. ✅ marks what you decided, and 🟡 what I build as described unless you object.

## What Convex allows

These are the limits that shaped the proposals. They come from the Convex documentation installed in the repository.

- One query or mutation may read 32,000 documents, 16 MiB, and 4,096 index ranges. Each `db.get` counts as one index range.
- One query may contain only one paginated database query. A second one throws an error. So "one page of ingredients plus one page of articles" can't be a single query, unless the two are merged with the streams of `convex-helpers` or live in one table.
- Every mutation is serializable. If two people change what the other one has just read, Convex runs one of the two mutations again with the new data. "Look for the card, and create it if it's missing" is therefore safe without a lock.
- A query must not depend on the current time, because it doesn't run again when time passes. Something that expires needs a scheduled function that changes a record.

## Proposals

### ✅ Remember what people buy: `articles`, plus one table of everything that can be picked

**Status**: decided as proposed

**Proposal**: Your question was which table "Matches" goes into for later selecting. It goes into `articles`, as the epic says. I would add a second table, `groceryChoices`, with one small row for everything that can be picked: each ingredient, each article, and later each product. The adding sheet reads only `groceryChoices`.

**Why**: The sheet needs the most recently used things of any kind, shelves that mix kinds, staples, and a search over all of them. With one table, each of these is a single index, read page by page. Products then need a new kind and a trigger, and no query changes. The app already does the same for recipes: a trigger copies the items of all recipe lines into `recipeUses`, because Convex can't index them otherwise.

```ts
// articles: what someone buys that isn't an ingredient
{
  workspaceId, name, category,       // one of the grocery categories, starts as "household"
  isStaple?, usualListId?,
  searchText?,                       // the name without case and accents, filled by a trigger
  archivedAt?, archivedBy?, createdBy, updatedAt, updatedBy,
}
// index: workspaceId + searchText, to find an article by its name

// groceryChoices: one row for each ingredient, article and later product
{
  workspaceId,
  item: { ingredientId } | { articleId },   // later also { productId }
  category, isStaple, archivedAt?,          // copied by a trigger
  sortName: { en, de }, searchText,         // copied by a trigger
  lastAddedAt?,                             // when somebody last put it on a list
}
// indexes:
//   workspaceId + archivedAt + lastAddedAt
//   workspaceId + archivedAt + category + sortName.en, and the same for sortName.de
//   workspaceId + archivedAt + isStaple
//   item.ingredientId, and item.articleId, to find the row of a record
// search index: searchText, filtered by workspaceId and archivedAt
```

**Two people at once**: Creating "Matches" first reads the index for that name. If two people do it in the same moment, Convex runs the second one again, and it finds the first one's article.

**Cost**: Changing an ingredient writes one more small row. Existing ingredients need their row once, from a job that runs in batches of 100.

**Rejected, reading both tables and merging them**: The streams of `convex-helpers` can merge two tables into one sorted page. But each table then needs all of the indexes above, for two languages, and products would add a third set. A search can't be merged this way at all, because Convex ranks each table on its own.

**Rejected, one table for ingredients and articles**: A roll of kitchen paper would then have nutrition, measures and a place in every ingredient picker.

### ✅ Show the most recently used things first

**Status**: decided as proposed

**Proposal**: The sheet opens with the 30 things that anyone in the workspace added most recently, whatever their kind. The order stays still while the sheet is open, so that cards don't move away under your thumb after a tap.

**Query**: `groceries.recentChoices` reads `groceryChoices` by `lastAddedAt`, newest first, and takes 30. It isn't paginated, because the shelves below hold everything else. Adding a card sets `lastAddedAt` in the same mutation.

**Decided**: "Recently" means the whole workspace. The list is shared, and what one person bought last week is what the other one needs this week. "Only yourself" would need one more table with a row for each person and thing, which could be added later without changing the rest.

**Two people at once**: If both add the same thing, the later time wins, which is also the right answer.

**Rejected, working it out from the cards**: A card belongs to one list, disappears when it's removed, and exists several times for red and yellow onions. Finding the last 30 different things would mean reading an unknown number of cards.

### ✅ Show who is shopping: the `shoppingTrips` table without Convex's presence component

**Status**: decided as proposed

**Proposal**: Keep the `shoppingTrips` table of the epic, and don't use the presence component.

**Why**: Presence answers "who has this page open right now", and a shopping trip is something a person has declared, which must hold while the phone is in a pocket. I read the source of the current version, 0.4.1:

- The page sends a sign of life every 10 seconds, and without one the person counts as gone after 25 seconds.
- As soon as the page is hidden, which includes a locked phone, it signs the person off at once. In a shop, the status would switch on and off all the time.
- Without reception there is no sign of life, so the person also counts as gone.
- A longer interval only stretches the 25 seconds. It doesn't stop the sign-off when the phone is locked.
- It can store extra data for a person, such as "in the shop". But that data has no type and never expires, so we would write our own expiry around it and end up with the same table.
- Every open page writes to the database every 10 seconds, about 360 times an hour. A trip writes two or three times in total.

```ts
// shoppingTrips: at most one for each person in a workspace
{
  workspaceId, listId, userId,
  headedAt?, arrivedAt?,   // "on my way" and "in the shop" follow from these
  endsAt,                  // three hours after the last change
  createdBy, updatedAt, updatedBy,
}
// index: workspaceId + userId
```

**Query**: `shoppingTrips.list` reads all trips of the workspace, at most 100, because a workspace has at most that many members. The list page and the sidebar share it, and group it by list.

**How it ends**: "Done" deletes the trip. A function scheduled for `endsAt` deletes it otherwise, and does nothing if the trip was extended meanwhile. The page also hides a trip whose time is over. Leaving the workspace deletes it, and so does ticking off the last open card while in the shop.

**Two people at once**: Each person has their own row, so they never collide. If one person starts trips on two devices, the second one finds the first one's row and changes it.

**Combination that could come later**: Presence would fit "Anna is looking at this list too", with live avatars. Nothing in the epic asks for that, so I would leave it out.

### ✅ Build #99 with TanStack Query, and bring in TanStack DB only with the offline work

**Status**: decided as proposed

**Proposal**: The epic puts the list page on TanStack DB from the start. I would build #99 with TanStack Query like every other page, behind the one hook `useGroceryActions`, and move that hook to TanStack DB in [Use the grocery list without reception (#101)](https://github.com/Dan6erbond/soffritto/issues/101).

**Why**: The only reason for TanStack DB is offline use, and #101 itself starts with an experiment because it isn't known whether that works on an iPhone and with pages rendered by the server. `@tanstack/react-db` and `@tanstack/convex-db-collection` are release candidates (1.0.0-rc.1.10). If the experiment fails, #99 would depend on them for nothing. Changes still appear at once, because `useSave` supports that already.

**What it costs**: The inside of one hook and the loading of one page are written twice.

**Prepared for it now**: Each card and each need already gets an id that is made on the device, so that sending a change twice has no effect.

### 🟡 Keep lists and cards: `groceryLists` and `groceryItems`

**Status**: open

```ts
// groceryLists
{
  workspaceId,
  name?,                    // missing for the first list, which the app then names
  position,                 // a number, the lowest one is the default list
  categoryOrder?,           // missing: the order of the workspace
  archivedAt?, archivedBy?, createdBy, updatedAt, updatedBy,
}
// index: workspaceId + archivedAt + position

// groceryItems: one card
{
  workspaceId, listId, clientId,
  item: { ingredientId } | { articleId },
  details: string[],        // up to 10, such as "red"
  needs: [{ id, amount?, recipeId?, partId? }],   // up to 50
  boughtAt?,
  createdBy, updatedAt, updatedBy,
}
// indexes:
//   listId + boughtAt                    open cards, and recently bought ones
//   listId + item.ingredientId           is it on this list already?
//   listId + item.articleId              the same for articles
//   workspaceId + clientId               was this change applied already?
```

**Changed while building**: Open cards are read list by list, not through an index on the whole workspace, because cards on archived lists would otherwise use up the limit of 500. The first list has no stored name, so that it's called "Groceries" or "Einkauf" in the language of the reader.

**Open cards**: `groceries.listOpen` reads the open cards of all lists, at most 500, so changing between lists is instant. For each card it reads the ingredient or article and its photo, and the names of up to 100 different recipes. That is about 1,600 documents and 1,600 index ranges in the worst case, well within the limits. It isn't paginated: the page groups by category and folds finished ones, so it needs every card. Adding a 501st open card is refused with a message.

**Two people add leek at once**: The mutation first reads the cards for leek on that list. If both do it in the same moment, Convex runs the second one again. It finds the card and adds its need, so there is one card with both needs.

**Two people tick the same card**: The first time counts, and the second tick changes nothing.

**Order of the lists**: Dragging sends all lists in their new order, as the shared sortable list does everywhere in the app, and only positions that changed are written. The epic wanted the package `fractional-indexing`, which writes one row instead of a few. With at most 20 lists that isn't worth a package, and it fails when two lists end up with the same position.

**The first list**: A new workspace gets "Groceries" when it's created. Existing workspaces get theirs from the same one-time job that fills `groceryChoices`.

### 🟡 Show shelves by category that mix ingredients and articles

**Status**: open

**Proposal**: `groceries.listShelf` takes one category and a language, and returns pages of 40 from `groceryChoices`, sorted by name. The sheet loads the shelves in the order of the list's categories: the next one starts when the end of the previous one comes into view, and a tap on a category starts with that shelf. Staples are one more shelf, read by `isStaple`, at most 100.

**Limits**: A page reads 40 rows, 40 ingredients or articles, and their photos, so about 120 documents.

**Why one query for each shelf**: The index sorts categories by their stored names, and each workspace and list has its own order. One long paginated query can't follow an order that people choose.

**Search**: Typing uses the search index of `groceryChoices`, which returns the best 20 of all kinds together.

**Two people at once**: Convex keeps loaded pages up to date. A new article appears in its place, without gaps or duplicates.

### 🟡 Count the open cards for the sidebar by reading them

**Status**: open

**Proposal**: `groceries.openCounts` reads the open cards of the workspace through the index, at most 500, and returns a number for each list. I would use no aggregate, here or anywhere else in the epic.

**Why**: Convex's aggregate component (0.4.2) pays off when there are thousands of rows, because it reads only a few nodes of a tree instead of all rows. A real list has 10 to 60 open cards, which is one small index read. The aggregate would add writes to every tick, and two people who tick at once would often change the same node, so one of the two would run again. The query is separate from the names of the lists, so a tick doesn't load those again.

**Rejected, a counter on the list**: It would be one read, but each tick would change the list itself, and a mistake in one mutation would leave a wrong number for good. Counting what is there is always correct.

**When to change it**: If the limit of 500 open cards is ever raised to thousands.

### 🟡 Show what was bought recently

**Status**: open

**Proposal**: `groceries.listBought` reads the 30 cards of the open list that were bought last, through `listId` + `boughtAt`, newest first. There is no "load more", because older things are found faster in the adding sheet.

**Why it doesn't grow without end**: A bought card is used again the next time, with its needs emptied. So there is at most one card for each thing and its details on a list.

**Two people at once**: One person puts leek back while the other one adds it. Both change the same card, so it ends up open, once.

### 🟡 Apply changes from a phone only once

**Status**: open

**Proposal**: As in #101, `mutationReceipts` holds `userId` and `key`, with an index on both, and a daily job deletes rows after 30 days through the creation time that Convex indexes by itself.

**Gap in the issue that I would close**: Two phones without reception can both add leek. The server makes one card of them, so the second phone's waiting change "leek is bought" names a card that never existed. Each change therefore also carries the thing and its details, and the server uses those if it doesn't know the card.

## Changes to the issues that would follow

- **[Groceries (#98)](https://github.com/Dan6erbond/soffritto/issues/98)**: gets `groceryChoices` in its data model, and says why there is no aggregate and no presence.
- **[Share grocery lists in a workspace (#99)](https://github.com/Dan6erbond/soffritto/issues/99)**: gets the tables above, a number as the position, and TanStack Query instead of TanStack DB.
- **[Add groceries from a sheet with big cards (#100)](https://github.com/Dan6erbond/soffritto/issues/100)**: starts with the most recently used things of any kind, and reads one table.
- **[Use the grocery list without reception (#101)](https://github.com/Dan6erbond/soffritto/issues/101)**: takes over the move to TanStack DB, and the rule for a card that the server doesn't know.
- **[Show who is shopping (#104)](https://github.com/Dan6erbond/soffritto/issues/104)**: says why it doesn't use presence, and how a trip ends.
- **Add the ingredients of recipes (#102), Manage groceries in the chat (#103) and "Last chance!" (#105)**: only follow the new names.
