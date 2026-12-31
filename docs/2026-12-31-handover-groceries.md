# Handover: groceries

**Goal**: Refine the epic [Groceries (#98)](https://github.com/Dan6erbond/soffritto/issues/98), update its issues, and build [Share grocery lists in a workspace (#99)](https://github.com/Dan6erbond/soffritto/issues/99) in a pull request against `claude/project-thread-x4thv6-step-kinds`.

**State**: The proposal for all tables and queries is written: [2026-12-31-groceries-proposal.md](2026-12-31-groceries-proposal.md). It recommends an extra table, `groceryChoices`, with a row for everything that can be picked, a plain table for shopping trips instead of Convex's presence component, no aggregates, and TanStack DB only with the offline work. No issue and no app code has changed.

**Next**: Once the four questions are answered, update the epic and #99 to #105 on GitHub, then build #99, starting with the tables and functions.

**Needs you**: Answers to four questions: whether to add `groceryChoices`, whether "recently used" means the whole workspace or one person, whether shopping trips go without presence, and whether TanStack DB waits for #101.

## Decided

Nothing yet.

## Done

The proposal is written and pushed on the branch `claude/groceries-99-813d3d`.

## Unfinished

Updating the issues and building #99 have not started.
