# Product direction

Soffritto is a shared kitchen app. A workspace connects the food people cook, the supplies they have, and the meals they plan together. This page describes intended behavior across those features. Linked GitHub issues track implementation and acceptance criteria.

## Workspaces and food knowledge

Members share a kitchen within a workspace, with distinct roles for managing it. Instance administration is separate. The same ingredient can have editable names in English and German, so recipes written in either language can refer to it.

Keep the cook's original amount. Use densities, ingredient-specific measures and yields to convert where there is enough information. An unknown conversion stays visible and can make a nutrition total incomplete. Shopping can combine separately used parts of one ingredient, such as the juice and zest of the same lemon. Starter foods provide attributed reference data that members can copy into their kitchen and edit independently.

[Workspaces](https://github.com/Dan6erbond/soffritto/issues/11) · [Ingredients](https://github.com/Dan6erbond/soffritto/issues/30) · [Food data](https://github.com/Dan6erbond/soffritto/issues/40) · [More content languages](https://github.com/Dan6erbond/soffritto/issues/47)

## Recipes and cooking

The recipe's ingredient list expresses the total for shopping and nutrition. A step can use some or all of the remaining amount, with preparation specific to that step. The editor helps reconcile the step allocations with the total. Scaling applies to both, including recipes used inside recipes. Steps and descriptions support formatted text and mentions, and translations are optional. Browse visual cards, combine search with filters and preview a linked record in place.

Keep changes made during cooking with the session. The cook can deliberately apply a successful change to the recipe, which has its own version history. Cook mode displays readable steps and independent timers, with hands-on time distinguished from waiting. A finished session can record the result and offer to put leftovers away. Derive how often a recipe was cooked from its sessions. People can rate a recipe individually and see its average.

[Recipes](https://github.com/Dan6erbond/soffritto/issues/62) · [Recipe history](https://github.com/Dan6erbond/soffritto/issues/67) · [Cooking and comments](https://github.com/Dan6erbond/soffritto/issues/113) · [Workspace search](https://github.com/Dan6erbond/soffritto/issues/49)

## Import and workspace assistance

A link, pasted text, photo or PDF produces a recipe draft to review in the create form. The workspace chat helps people invent and revise recipes and carry out common kitchen tasks through the same authorized operations used by the app. It asks when the match is ambiguous and respects the member's workspace and permissions. Imported content is input data. People review destructive and bulk changes and can undo supported writes. Longer-lived preferences should be visible and editable.

[Import from a link](https://github.com/Dan6erbond/soffritto/issues/68) · [Import from files and text](https://github.com/Dan6erbond/soffritto/issues/83) · [AI chat](https://github.com/Dan6erbond/soffritto/issues/77) · [Tools, approval and undo](https://github.com/Dan6erbond/soffritto/issues/80)

## Groceries, meal planning and stock

The shared grocery list is quick to use in a shop. It groups items by aisle, supports a visual picker with optional details and can be viewed and checked off without reception. A recipe, meal plan, event or cooking session can suggest purchases. Members choose what actually goes on the list. Suggestions can scale portions, combine comparable amounts, account for parts and available stock, and round to purchasable units. Show ingredients that cannot be compared and make stock deductions visible and reversible.

The meal calendar gives a household a way to plan breakfast, lunch and dinner for a week or a few days. A slot can hold a recipe, ingredient, product, leftover or note, with portions where useful. A planned recipe can start a cooking session.

Stock helps people identify leftovers and packaged products after putting them away. Each pack or batch keeps its own dates, location and container description while retaining the link to the product or food. Product variants have their own preparation instructions. Show expiry information with its basis and allow members to override suggestions. Staples and restocking prompts help maintain a pantry. The shopping list remains under the members' control.

[Groceries](https://github.com/Dan6erbond/soffritto/issues/98) · [Offline groceries](https://github.com/Dan6erbond/soffritto/issues/101) · [Products and stock](https://github.com/Dan6erbond/soffritto/issues/123) · [Shelf-life suggestions](https://github.com/Dan6erbond/soffritto/issues/129)

## Events

An organizer can offer dishes at a brunch, coordinate what guests bring to a potluck, or let dinner guests select or vote on menus. Shopping suggestions follow the responses and which dishes the workspace is providing. Date and place can each be fixed or voted on. The organizer decides ties and confirms the outcome.

Guests respond without accounts using an event-scoped link. An organizer can invite individuals or share an entry link that issues a personal response link. Guests can revise their own responses until a deadline. Organizers manage links and control which recipes are visible. Dietary information helps the organizer identify unsuitable dishes. A prep plan can work back from serving time, and a repeat event can reuse the earlier plan.

The design also calls for recipe and event comments. A proposed potluck automation checks for missing kinds of dishes or unmet dietary needs. It can be disabled, limits its reach to the event, and reports gaps without identifying a guest or disclosing dietary details.

The event and meal-planning descriptions record product intent. Their data models and delivery sequence are open.
