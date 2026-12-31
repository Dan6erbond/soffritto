# Handover: feedback on the recipe pull requests

**Goal**: work through the feedback on the recipe import: make the base mergeable, make ingredient names in the steps more prominent, choose what happens to imported tags, and view attached files inside the app.

**State**: the tag setting and the file viewer work, and all checks pass on every pull request. Two changes that the user asked for afterwards are not started.

**Next**: make the size of cups a setting for owners only, then add pinch to zoom to the file viewer. Push each branch once, when its work is complete.

**Needs you**: say whether the order of food categories is for owners only, too. Then review and merge the pull requests, from the bottom of the stack to the top.

Legend: 🔴 needs the user, 🟡 open or in progress, ✅ done.

## Decisions

- **Imports take over only tags that exist already.** The user confirmed it.
- **Workspace settings are for owners only.** The user said so about the tags and the size of cups.
- **Photos and PDFs share one drawer**, with `?fileId=…` in the address. The user confirmed it.

## Tasks

### ✅ ~~"Write and browse recipes" conflicts with main~~

**Status**: done

<details><summary>Details</summary>

`main` is merged into [Write and browse recipes](https://github.com/Dan6erbond/soffritto/pull/72), and from there with merge commits into every recipe branch above it, up to [Add baking and marinating](https://github.com/Dan6erbond/soffritto/pull/96), and into [Load more in every picker](https://github.com/Dan6erbond/soffritto/pull/92). Nothing was rebased or force-pushed.

`main` brought background jobs that run on Convex Workflow and counts that a trigger keeps. The conflicts were mostly in `convex/lib/ingredients.ts`, `convex/lib/triggers.ts` and `convex/lib/functions.ts`, where both sides are kept.

</details>

### ✅ ~~The amount of an ingredient in a step is larger than its name~~

**Status**: done

<details><summary>Details</summary>

Fixed in [Split ingredients across steps](https://github.com/Dan6erbond/soffritto/pull/74). The badge with the name is now as large as the text around it, and the amount is no longer bold. The badge keeps its link and preview. The same applies to the list of ingredients and to ingredients that the text of a step mentions, because they share the component `LineText`.

</details>

### ✅ ~~Choose what happens to the tags of an imported recipe~~

**Status**: done

<details><summary>Details</summary>

Built in [Choose which tags an imported recipe brings](https://github.com/Dan6erbond/soffritto/pull/109). Until now, an import ignored the tags of a page completely. It now reads the category, cuisine and keywords. `sortImportedTags` in `src/lib/recipes/import-tags.ts` decides which of them the form takes over.

</details>

### 🟡 Only owners change the size of cups

**Status**: open

**What to do**: every member can change it today. Give `updateMeasureRegion` in `convex/workspaces.ts` a permission through `allow`, and hide `MeasureRegionSetting` from everyone else. The test "every member sets the region of cups and spoons" has to change with it. It fits [Choose which tags an imported recipe brings](https://github.com/Dan6erbond/soffritto/pull/109), whose permission `workspace.importTags` could cover both under a more general name.

### 🔴 Is the order of food categories for owners only, too?

**Status**: needs decision

**Question**: every member can change the order today. The user wants workspace settings restricted in general, but named only the tags and the size of cups.

**Recommendation**: restrict it as well, so that all workspace settings follow one rule.

### 🟡 Pinch to zoom in the file viewer

**Status**: open

**What to do**: let two fingers zoom in `src/components/files/pdf-pages.tsx` and for photos. Look for a library first. Two more features could be worth asking the user about: a button that fits a page to the width, and one that rotates the pages.

### 🟡 Check the type of a file before it opens in a new tab

**Status**: open

**What to do**: the viewer shows PDFs only through `react-pdf`, but its button "Open in a new tab" opens the address of the file directly. Check whether the type in storage is verified or only what the browser claimed at the upload.

### ✅ ~~View attached files inside the app~~

**Status**: done

<details><summary>Details</summary>

Built in [Open attached files in the app](https://github.com/Dan6erbond/soffritto/pull/111), and all checks pass, including the end-to-end tests. `react-pdf` loads only when someone opens a PDF, and its worker is bundled with the app.

A long, real PDF such as a scanned cookbook was not tried.

</details>
