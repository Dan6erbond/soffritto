# Handover: cooking and comments

**Goal**: people comment on recipes and rate them, cook them step by step, and keep a log of what they cooked. The epic is [Cooking and comments](https://github.com/Dan6erbond/soffritto/issues/113).

**State** (1 January 2027): the first issue, [Comment on and rate recipes](https://github.com/Dan6erbond/soffritto/issues/114), is partly built in the draft pull request [Comment on recipes, answer and give stars](https://github.com/Dan6erbond/soffritto/pull/132). Nobody has looked at it in the running app. Cook mode isn't started.

**Next**: open a recipe in the app and try the comments, then build what is missing from the first issue, starting with comments on a step or an ingredient.

**Needs the user**: the two decisions marked 🔴 under "Tasks". Neither holds up the next step.

Badges: 🔴 needs the user, 🟡 open, ✅ done.

## What works

These parts are covered by function tests, but not by end-to-end tests:

- A feed below each recipe, newest first, with a button that loads more.
- Stars from 1 to 5, with or without a text. The heading shows the average of all ratings.
- Answers, one level deep, folded behind a button with their number. They load oldest first, with their own button for more.
- "For next time" marks a comment as an idea, and every member can mark it as tried.
- People change and delete their own comments, and an owner can delete any. A background job deletes the answers.

The code is in `src/lib/schemas/comment.ts`, `convex/lib/comments.ts`, `convex/comments.ts`, `src/components/comments/` and `src/components/stars.tsx`. The tests are in `convex/comments.access.test.ts`.

The branch also holds two commits made in another session: one adds `E2E_SCREENSHOTS`, `E2E_VIDEO` and `E2E_SLOWMO` to the end-to-end tests, the other runs them in the installed Edge on Windows on ARM.

## What was checked

- On GitHub, the linter, the type check, the function tests, the build and the existing end-to-end tests passed for commit `1ff36f1`. That is before the two commits for the end-to-end tests, which nobody has run on this branch.
- On a busy machine, 12 tests ran out of the usual 5 seconds. All passed with `--testTimeout 30000`.
- The duplicate check finds one clone, in `e2e/entities.spec.ts`. It was there before.
- Vercel didn't build commit `1ff36f1`, because the daily limit of deployments was reached. That isn't an error in the code, but it means there is no preview of it.

## Decisions and their reasons

All of these were made or confirmed by the user on 31 December 2026.

- **Comments, ratings and the cooking log belong together.** A cooking session holds the facts of one time a recipe was cooked, and everything people write is a comment, which can belong to a session and carry stars. That way, answers, mentions and editing are built once, and several people can rate the same meal.
- **There are two new tables**, `cookingSessions` and `comments`. The number of times cooked and the average are counted from them, never stored on the recipe.
- **A comment can be about the recipe, one step or one ingredient**, because both parts have ids that never change, and cook mode can show the comment where it matters.
- **Comments use Lexical with a small toolbar**, where the spec had planned a plain field, so there is only one way to write a mention.
- **Stars can be given at any time and as often as someone wants.** Every rating counts the same in the average.
- **An idea for next time is a mark on a comment**, so there is no extra record to fill in.
- **Answers go one level deep and have no stars.** The feed and the answers are the same query by `parentId`, each with a button that loads more.
- **Deleting a comment deletes its answers.** Deleting a cooking session keeps its comments and stars as plain comments of the recipe, through a background job.
- **Cook mode shows one step at a time.** Its session is shared in the workspace from the start, so two people can cook together and a closed browser loses nothing. Each recipe has its own session.
- **Everyone in a session sees which steps are done, but each device can show another step**, for example while something marinates.
- **A session that nobody finished doesn't count as cooked.** The app asks about it a day later.
- **A timer saves when it ends, and devices count down by themselves**, so nothing is written every second. The time a step really took is worked out from it.
- **Photos become part of any formatted text**, with the id of our file in the text, instead of a field on comments.
- **Comments are built before cook mode**, because they're useful at once and finishing a session needs them.

## Tasks

### 🟡 Try the comments in the running app

**Status**: open

**Notes**: check writing, stars, answers, "For next time", changing and deleting, on a phone and a large screen and in both languages. `convex/_generated/api.d.ts` was changed by hand, so run `npx convex dev` and commit it if the file changes.

### 🟡 Comment on a step or an ingredient

**Status**: open

**Notes**: the table and the functions already accept `part`, with a `stepId` or a `lineId`, but nothing in the app sets or shows it. Missing are "Comment" in the menu of a step and an ingredient, the name of the part on the comment, and the number of comments at the part. A comment on a part that was removed stays in the feed without the link, which needs a test.

### 🟡 Show the stars on recipe cards

**Status**: open

**Notes**: the average and the number come from `starCount` in `convex/lib/counts.ts`. Add them to the finished page of the list, not in `toRow`, which runs for every document that's read.

### 🟡 Give comments a small toolbar

**Status**: open

**Notes**: the field uses the editor of the recipe steps as it is. The toolbar should show only when it's needed, and the code of the editor should load only when someone starts to write.

### 🟡 Write end-to-end tests for comments

**Status**: open

**Notes**: cover a rating without text, an answer, loading more, and deleting a comment with stars, which has to correct the average.

### 🟡 Merge the pull request for baking and marinating first

**Status**: open

**Notes**: the comments build on the branch of [Add baking and marinating, and tell active time from waiting](https://github.com/Dan6erbond/soffritto/pull/96), which was still open on 1 January 2027. The user merges. Don't rebase or force-push.

### 🔴 Decide whether to merge comments before the first issue is complete

**Status**: needs decision

**Recommendation**: keep the pull request a draft until someone has tried it in the app and it has end-to-end tests. Comments on steps, stars on cards and the small toolbar could follow in a second pull request, because the feed is useful without them.

### 🔴 Decide whether the issue about step photos is still needed

**Status**: needs decision

**Recommendation**: close [Add photos to recipe steps](https://github.com/Dan6erbond/soffritto/issues/69), because [Put photos into any formatted text](https://github.com/Dan6erbond/soffritto/issues/120) covers it: steps are formatted text too.

### 🟡 Build cook mode and the log

**Status**: open

**Notes**: in this order, after the comments:

1. [Cook a recipe step by step](https://github.com/Dan6erbond/soffritto/issues/115)
2. [Set timers for the steps while cooking](https://github.com/Dan6erbond/soffritto/issues/116)
3. [Finish and log a cooking session](https://github.com/Dan6erbond/soffritto/issues/117)
4. [Show earlier comments and ideas while cooking](https://github.com/Dan6erbond/soffritto/issues/118)

### 🟡 Find out how one feed can page through sessions and comments

**Status**: open

**Notes**: nobody has checked whether the merged streams of `convex-helpers` can do it. Do this before "Finish and log a cooking session", whose issue also names the other way.

### 🟡 Keep photos inside of texts from being deleted

**Status**: open

**Notes**: the daily job that deletes unused files has to learn about photos in texts, also in old versions of a recipe. This belongs to "Put photos into any formatted text".

### ✅ ~~Close the older issue about cooking sessions~~

**Status**: done

**Notes**: [Add cooking sessions with a timer for each step](https://github.com/Dan6erbond/soffritto/issues/70) is closed with a link to the epic.

## Backlog of the epic

- [Suggest better times for recipe steps](https://github.com/Dan6erbond/soffritto/issues/119)
- [Put photos into any formatted text](https://github.com/Dan6erbond/soffritto/issues/120)
- [Comment on selected words of a recipe](https://github.com/Dan6erbond/soffritto/issues/121)
- [Log cooking and use comments in the chat](https://github.com/Dan6erbond/soffritto/issues/122)
