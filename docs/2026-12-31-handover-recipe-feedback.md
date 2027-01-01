# Handover: feedback on the recipe pull requests

**Goal**: work through the feedback on the recipe import: make the base mergeable, make ingredient names in the steps more prominent, choose what happens to imported tags, and view attached files inside the app.

**State**: all of that works and is pushed. At the last full run, GitHub's checks passed on every pull request named here. Three smaller follow-ups are not started, and no code for them exists.

**Next**: make the size of cups a setting for owners only, on `claude/recipe-import-tags`. Then merge that branch into `claude/file-viewer` and add pinch to zoom there.

**Needs the user**: one decision, about the order of food categories. Then review and merge the pull requests from the bottom of the stack to the top. Twelve branches have to be pushed before they are merged, as the task about the Edge commits explains.

Legend: 🔴 needs the user, 🟡 open or in progress, ✅ done.

## Before merging: twelve branches have commits that are not pushed

Two commits exist only in the local repository on the machine where this work was done: "Take screenshots and videos from the end-to-end tests" and "Run the end-to-end tests in Edge on Windows on ARM". **Each of these branches has to be pushed before its pull request is merged**, or the commits don't reach `main` with it. They were held back because each push costs a Vercel build.

- `claude/project-thread-x4thv6`, for [Write and browse recipes](https://github.com/Dan6erbond/soffritto/pull/72)
- `claude/project-thread-x4thv6-steps`, for [Split ingredients across steps](https://github.com/Dan6erbond/soffritto/pull/74)
- `claude/project-thread-x4thv6-nested`, for [Take recipes as ingredients of other recipes](https://github.com/Dan6erbond/soffritto/pull/76)
- `claude/project-thread-x4thv6-scaling`, for [Scale recipes, and show their nutrition](https://github.com/Dan6erbond/soffritto/pull/89)
- `claude/project-thread-x4thv6-history`, for [Show the history of a recipe and restore old versions](https://github.com/Dan6erbond/soffritto/pull/90)
- `claude/project-thread-x4thv6-import`, for [Import a recipe from a link](https://github.com/Dan6erbond/soffritto/pull/93)
- `claude/project-thread-x4thv6-files`, for [Attach photos and PDFs as the source of a recipe](https://github.com/Dan6erbond/soffritto/pull/94)
- `claude/project-thread-x4thv6-auto-sort`, for [Assign ingredients to the steps that name them](https://github.com/Dan6erbond/soffritto/pull/95)
- `claude/project-thread-x4thv6-step-kinds`, for [Add baking and marinating, and tell active time from waiting](https://github.com/Dan6erbond/soffritto/pull/96)
- `claude/recipe-import-tags`, for [Choose which tags an imported recipe brings](https://github.com/Dan6erbond/soffritto/pull/109)
- `claude/project-thread-6y5wkv-pickers`, for [Load more in every picker, and search all of its records](https://github.com/Dan6erbond/soffritto/pull/92), which builds on the history of recipes
- `claude/project-thread-6y5wkv-region`, for [Let a workspace choose the size of its cups, and show who changed something](https://github.com/Dan6erbond/soffritto/pull/73), which goes straight into `main`

The list follows the order of the stack up to the tags. `claude/file-viewer`, on top of it, is pushed with both commits. If the local commits are lost, take them from there with `git cherry-pick`. With them, the linter, the type check and the end-to-end tests of `e2e/recipes.spec.ts` in Edge passed on `claude/file-viewer`. The other branches were not checked again.

## Decisions

- **An import fills in only tags that exist already**, and suggests the others. The user confirmed it. Many pages list words for search engines as their keywords, which would fill the workspace with tags that nobody uses.
- **Workspace settings are for owners only.** The user said so about the tags and the size of cups, because settings affect everyone in the workspace.
- **Photos and PDFs share one drawer**, with `?fileId=…` in the address. The user confirmed it. It is a search parameter and not a route of its own, because a file can belong to any kind of record. The browser's back button closes it.
- **The user prefers questions over guesses.** Ask before building something that isn't specified and that they would notice.

## Tasks

### 🔴 Is the order of food categories for owners only, too?

**Status**: needs decision

**Question**: every member can change the order today, through `updateCategoryOrder` in `convex/workspaces.ts`. The user wants workspace settings restricted in general, but named only the tags and the size of cups.

**Recommendation**: restrict it as well, so that all workspace settings follow one rule.

### 🟡 Only owners change the size of cups

**Status**: open

**What to do**: every member can change it today. Give `updateMeasureRegion` in `convex/workspaces.ts` a permission through `allow`, and hide `MeasureRegionSetting` from everyone else. The test "every member sets the region of cups and spoons" in `convex/workspaces.access.test.ts` has to change with it. The permission `workspace.importTags` in `src/lib/permissions.ts` can get a more general name and cover both settings.

**Where**: `claude/recipe-import-tags`, which introduced that permission.

### 🟡 Pinch to zoom in the file viewer

**Status**: open

**What to do**: the user wants to zoom with two fingers on a phone. Today there are only two buttons, for PDFs, and photos can't be zoomed at all. PDFs are shown by `src/components/files/pdf-pages.tsx`, photos by `src/components/files/file-viewer.tsx`. Look for a library first.

**Questions for the user**: should the viewer also fit a page to the width, and rotate pages? The recommendation is to offer fitting to the width, which makes text readable on a phone with one tap, and to leave out rotating until someone needs it.

### 🟡 Check what a file really is

**Status**: open

**Evidence**: `convex/lib/files.ts` accepts only JPEG, PNG, WebP and PDF, so HTML and SVG are refused. It reads the type from `upload.contentType`, and nothing there looks at the content of the file.

**What to do**: find out whether that type is only what the browser claimed at the upload. The viewer shows a PDF only through `react-pdf`, but its button "Open in a new tab" opens the file's address directly, and so do the files in an old version of a recipe.

**Recommendation**: compare the first bytes of the file with its type when it is saved, and refuse a file that doesn't match.

### 🟡 Try a long, real PDF

**Status**: open

**What to do**: only a small generated PDF with three pages was tried. Open a scanned cookbook with many pages, on a phone too, and check that scrolling stays smooth.

### ✅ ~~View attached files inside the app~~

**Status**: done

<details><summary>Details</summary>

Built in [Open attached files in the app](https://github.com/Dan6erbond/soffritto/pull/111). `FileList` shows the files of any record, and `FileViewer` the open one. `react-pdf` loads only when someone opens a PDF, and its worker is bundled with the app, so nothing comes from another server.

100% shows a whole page. The first page is fully visible at the start, and its top left corner can be reached at every zoom. Each page loads in a `Suspense` of its own, because otherwise a page that loads hides all others and the viewer jumps back to the top.

</details>

### ✅ ~~Choose what happens to the tags of an imported recipe~~

**Status**: done

<details><summary>Details</summary>

Built in [Choose which tags an imported recipe brings](https://github.com/Dan6erbond/soffritto/pull/109). Until now, an import ignored the tags of a page completely. It now reads the category, cuisine and keywords. `sortImportedTags` in `src/lib/recipes/import-tags.ts` decides which of them the form takes over. New tags are created only when the recipe is saved.

</details>

### ✅ ~~"Write and browse recipes" conflicts with main~~

**Status**: done

<details><summary>Details</summary>

`main` is merged into [Write and browse recipes](https://github.com/Dan6erbond/soffritto/pull/72), and from there with merge commits into every recipe branch above it and into the pickers. `main` brought background jobs that run on Convex Workflow, and counts that a trigger keeps. The conflicts were mostly in `convex/lib/ingredients.ts`, `convex/lib/triggers.ts` and `convex/lib/functions.ts`, where both sides are kept.

</details>

### ✅ ~~The amount of an ingredient in a step is larger than its name~~

**Status**: done

<details><summary>Details</summary>

Fixed in [Split ingredients across steps](https://github.com/Dan6erbond/soffritto/pull/74). The badge with the name is now as large as the text around it, and the amount is no longer bold. The same applies to the list of ingredients and to ingredients that the text of a step mentions, because they share the component `LineText`.

</details>

## Working on this stack

- Merge changes upwards with merge commits, finish all branches locally, and then push each one once.
- Never rebase or force-push the branches of the stack, because other work builds on them.
- On a busy machine, the function tests can time out. `npx vitest run --maxWorkers=4 --testTimeout=30000` passed when the normal run didn't.
