# Handover: feedback on the recipe pull requests

**Goal**: work through the feedback on the recipe import: make the base mergeable, make ingredient names in the steps more prominent, choose what happens to imported tags, and view attached files inside the app.

**State**: everything is built and pushed. All checks pass on the existing recipe pull requests and on [Choose which tags an imported recipe brings](https://github.com/Dan6erbond/soffritto/pull/109). For [Open attached files in the app](https://github.com/Dan6erbond/soffritto/pull/111), the end-to-end tests have to pass once more after a fix.

**Next**: look at the checks of [Open attached files in the app](https://github.com/Dan6erbond/soffritto/pull/111).

**Needs you**: review and merge the pull requests, from the bottom of the stack to the top. The two choices under "Decisions to look at" are yours to change.

Legend: 🟡 open or in progress, ✅ done.

## Decisions to look at

- **Imports take over only tags that exist already.** Many pages list words for search engines as their keywords, which would fill the workspace with tags that nobody uses. The other tags are suggested below the link.
- **Only owners can change this setting.** It affects the tags of everyone in the workspace. The region for cups, in contrast, can be changed by every member.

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

### 🟡 View attached files inside the app

**Status**: in progress

**What is left**: the end-to-end tests of [Open attached files in the app](https://github.com/Dan6erbond/soffritto/pull/111) have to pass for the last commit.

**Why they failed before**: scrolling to a page of the PDF that wasn't loaded yet jumped back to the top. Each page now loads on its own, in `src/components/files/pdf-pages.tsx`. In the local app, scrolling to the third page at 300% then kept its place.

**What was checked in the local app**: the first page is fully visible at 100%, on a desktop and on a phone. At 300%, its top left corner isn't cut off. The file stays open after a reload.

**Not checked**: a long, real PDF such as a scanned cookbook, and pinching to zoom on a phone, which the viewer doesn't support. Zooming works with the two buttons.
