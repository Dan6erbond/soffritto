# Working on Soffritto

The maintainer makes technical decisions. In coordinator and implementation sessions alike, bring new choices to the maintainer for an explicit decision before implementing them or assigning them to another session. A request for a feature gives you its goal. Use the discussion to agree on how to build it.

## Discuss decisions before building

- Read the relevant product spec, GitHub issue, handover, and nearby code. Show which existing conventions apply and where the work requires a new decision.
- Ask before choosing or replacing a library, introducing a reusable component or abstraction, or establishing or changing a project-wide pattern. Examples include pagination, infinite scroll, the structure of `convex/lib/`, and how data is stored or accessed. Apply an existing convention directly when it already settles the choice.
- Explain the decision in technical terms. Put your preferred option first, label it **Recommended**, and explain why you favor it. Show the trade-offs of the other viable options. Include short code snippets that show how the proposed API, schema, call site, or component would look in this repository.
- Before drafting or filing an implementation issue, discuss any proposed library choice, major new pattern, or data model with the maintainer. Show enough of the proposed implementation to review it and wait for an explicit decision. For a library, show how it fits into the feature and what the app still needs to provide. For a new pattern, show how it works where it is defined and where it is used. For example, a proposal for audit fields should show how the mutation context wraps `ctx.db`, where `createdBy`, `updatedAt` and `updatedBy` are filled in, and how the partial Zod update schema is derived and used. For a data model, show tables, fields, relationships, indexes, ownership and any migration or compatibility implications.
- If implementation reveals a gap in an agreed design, bring that decision back to the maintainer. Continue independent work that follows the existing agreement. A delegated session should surface open decisions to the coordinator instead of settling them on its own.

## Learn from other projects

When the maintainer points to another codebase, understand what makes the pattern work and evaluate how it fits Soffritto. Check the installed libraries first and recommend established libraries when they cover roughly 80% or more of the need. Use tools such as `convex-helpers` and Zod where they fit, and keep custom code focused on what the library leaves open. Keep private reference projects out of public repository files, commits, issues, and PRs.

## Share the development machine

Only one local end-to-end test run may be active on the machine. Before starting Playwright or `npm run test:e2e`, ask the coordinator for the test slot and wait for clearance. The coordinator checks for an active run before granting the slot. Report when the run exits so another session can start. This applies to the coordinator's own runs too.

## Prepare previews for review

When the maintainer wants to test a stack, make as much implemented behavior available as possible. Use an integrated preview if it is ready. If branches cover different parts of the stack, offer separate previews and explain what can be tested in each. Route feedback to the session and branch that own the behavior.

## Record what was agreed

GitHub holds the backlog. Use the existing epics and PR stacks, and follow the level of detail in neighboring issues. Write implementation issues with the agreed libraries and patterns, concrete schema or API details, dependencies, and acceptance criteria. Carry those decisions into each session brief. Explain material changes from the agreed plan in the handover or PR so the maintainer can review them without reconstructing the design from the diff.

Record adopted stack conventions in [docs/conventions.md](docs/conventions.md) with their rationale and a code or test reference. The coordinator tracks new decisions as they are made. Once the reference is on `main`, implementation sessions can update it in the same change that establishes a convention. Keep repository-specific instructions in the nearest applicable `AGENTS.md` and the reusable rationale in the reference.
