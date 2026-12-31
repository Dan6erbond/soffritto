# Handover: planning of products and stock

**Goal**: Let a workspace record what is in the freezer and find it again with its age and preparation, such as the jalapeño poppers from ALDI.

**State**: The epic [Products and stock (#123)](https://github.com/Dan6erbond/soffritto/issues/123) and its seven issues are filed. A first version of [Put products in the freezer and find them again (#124)](https://github.com/Dan6erbond/soffritto/issues/124) is on the branch `claude/products-stock-124`. It has never been opened in the app.

**Next**: Try the first version in the app, and add what is missing: access tests, editing a product, managing places in the settings, typing an exact amount that is left, and undo in the message after "Used up".

**Needs you**: Look over the details that were filled in without asking you, under "Tasks".

Legend: 🔴 needs you, 🟡 open.

## What you decided

- **Adding**: One form saves the product and the pack together. A known product only needs its place and date.
- **Preparation**: One entry for each way, such as oven or air fryer, with temperature, minutes and a note.
- **Places**: They belong to the workspace. Each has a required temperature, which a preset such as "Wine cooler" fills in. Frozen or chilled is worked out from the temperature.
- **What is left**: A tap on three quarters, half or a quarter, or an exact amount. "Used up" keeps the pack with its date instead of deleting it. This differs from the product spec, which deletes stock.
- **Dates**: The date it was put away, and optionally best before and opened. The date it was bought, which the spec has, is left out.
- **Names**: A product has one name as printed, and a brand. The spec's separate variant is left out.
- **Tables**: Stock gets no table that mixes all kinds, unlike `groceryChoices` for groceries. The packs themselves hold the text to search.

## Tasks

### 🔴 Confirm the details that nobody asked you about

**Status**: needs decision

**Temperature unit**: You left this open. It follows the workspace's existing setting for measures: °F for the US, °C otherwise. A setting for each person can come later, because each temperature is stored with the unit it was entered in.

**Two boxes are two rows**: They are opened and finished separately. The form takes a number of packs and creates that many rows.

**Starting places**: Every workspace gets Freezer, Fridge and Pantry. A place with packs in it can't be archived.

**Pack size**: Products have an optional pack size, as in the spec. Storage instructions from the spec aren't in any issue yet.

**Link to an ingredient**: It comes with [Put products on a grocery list (#128)](https://github.com/Dan6erbond/soffritto/issues/128), because nothing uses it earlier.

### 🟡 Build the first issue

**Status**: open

**Depends on**: [Write and browse recipes (#63)](https://github.com/Dan6erbond/soffritto/issues/63), whose code is in open pull requests, so the branch has to start from that stack or wait until it's merged.

**Watch out for**: Convex sorts missing values first, so packs without a best before date need a stored value to come last.

### 🟡 Build the later issues

**Status**: open

**What waits for what**:
- [Put leftovers and ingredients away (#125)](https://github.com/Dan6erbond/soffritto/issues/125) needs only the first issue.
- [Manage products and stock in the chat (#126)](https://github.com/Dan6erbond/soffritto/issues/126) also needs [Let the chat use tools, with approval and undo (#80)](https://github.com/Dan6erbond/soffritto/issues/80).
- [Read a product's box from photos (#127)](https://github.com/Dan6erbond/soffritto/issues/127) needs [Import recipes from text, photos and PDFs (#83)](https://github.com/Dan6erbond/soffritto/issues/83).
- [Put products on a grocery list (#128)](https://github.com/Dan6erbond/soffritto/issues/128) needs [Add groceries from a sheet with big cards (#100)](https://github.com/Dan6erbond/soffritto/issues/100).
- [Suggest how long food keeps (#129)](https://github.com/Dan6erbond/soffritto/issues/129) needs leftovers and ingredients in stock.
- [Scan the barcode of a product (#130)](https://github.com/Dan6erbond/soffritto/issues/130) is in the backlog.
