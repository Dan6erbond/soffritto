# Handover: the next epic, cooking and comments

**Goal**: choose what Soffritto gets next and turn it into an epic with issues.

**State**: the choice is made and everything is filed on GitHub as [Cooking and comments](https://github.com/Dan6erbond/soffritto/issues/113). Nothing is built.

**Next**: build [Comment on and rate recipes](https://github.com/Dan6erbond/soffritto/issues/114), once the pull requests for recipes are merged.

**Needs the user**: read the choices that nobody asked about yet, listed under "Choices to confirm", and decide whether the older issue about cooking sessions can be closed.

## What was decided with the user

- Comments, ratings and the cooking log belong together. A cooking session holds the facts of one time a recipe was cooked. Everything people write is a comment, which can belong to a session and carry stars.
- There are two new tables, `cookingSessions` and `comments`.
- A comment can be about the recipe, one step or one ingredient. It's written with Lexical and a small toolbar, where the spec had planned a plain field.
- Stars from 1 to 5 can be given at any time and as often as someone wants. Every rating counts the same in the average.
- An idea for next time is a mark on a comment, not a record of its own.
- Cook mode shows one step at a time. Its session is shared in the workspace from the start, and each recipe has its own session.
- A session that nobody finished doesn't count. The app asks about it a day later.
- A timer saves when it ends, and devices count down by themselves.
- Photos become part of any formatted text, with the id of our file in the text, instead of a field on comments.
- Comments are built first, then cook mode.

## Issues, in the order of work

1. [Comment on and rate recipes](https://github.com/Dan6erbond/soffritto/issues/114)
2. [Cook a recipe step by step](https://github.com/Dan6erbond/soffritto/issues/115)
3. [Set timers for the steps while cooking](https://github.com/Dan6erbond/soffritto/issues/116)
4. [Finish and log a cooking session](https://github.com/Dan6erbond/soffritto/issues/117)
5. [Show earlier comments and ideas while cooking](https://github.com/Dan6erbond/soffritto/issues/118)

In the backlog:

- [Suggest better times for recipe steps](https://github.com/Dan6erbond/soffritto/issues/119)
- [Put photos into any formatted text](https://github.com/Dan6erbond/soffritto/issues/120)
- [Comment on selected words of a recipe](https://github.com/Dan6erbond/soffritto/issues/121)
- [Log cooking and use comments in the chat](https://github.com/Dan6erbond/soffritto/issues/122)

## Choices to confirm

These are in the issues, but the user wasn't asked about them.

- **Deleting comments**: people delete their own, and an owner of the workspace can delete any. The answers to a comment go with it.
- **Answers**: one level deep, without stars.
- **Deleting a session**: its comments and stars stay, as plain comments of the recipe.
- **Two people in one session**: everyone sees which steps are done, but each device can show another step.
- **The time a step really took**: worked out from its timer and saved with the session, because it costs no extra writes.

## Still open

- **Close the older issue?** [Add cooking sessions with a timer for each step](https://github.com/Dan6erbond/soffritto/issues/70) is covered by the new epic. It's still open, and the groceries epic and the issue about hands-free cook mode point to it.
- **Is the older issue about step photos still needed?** [Add photos to recipe steps](https://github.com/Dan6erbond/soffritto/issues/69) would be covered by photos in any formatted text.
- **One feed from two tables**: nobody has checked yet whether the merged streams of `convex-helpers` can page through sessions and comments together. The issue about finishing a session names the other way.
- **Files inside of texts**: the daily job that deletes unused files has to learn about photos in texts, also in old versions of a recipe.
