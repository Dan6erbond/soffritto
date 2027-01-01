import { keyBy, orderBy, uniq, uniqBy } from "es-toolkit";
import type { z } from "zod";
import { foldText } from "#/lib/fold-text";
import { hasSameDetails } from "#/lib/groceries/details";
import type {
	addGrocerySchema,
	FoundGroceries,
	GroceryNeed,
	GroceryThing,
	ShownGrocery,
	updateGrocerySchema,
} from "#/lib/schemas/grocery";
import { MAX_NEEDS } from "#/lib/schemas/grocery";
import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import {
	createArticle,
	findArticle,
	requireArticle,
	restoreArticle,
	updateArticle,
} from "./articles";
import type { ArchiveCtx, FileReader, Reader, Writer } from "./context";
import { type Counter, openGroceryCount } from "./counts";
import { fail } from "./errors";
import { withPhotoUrl } from "./files";
import { requireFood } from "./foods";
import { searchChoices } from "./grocery_choices";
import {
	createGroceryList,
	listGroceryLists,
	requireActiveGroceryList,
} from "./grocery_lists";
import {
	matchIngredient,
	pickFood,
	requireIngredient,
	restoreIngredient,
	updateIngredient,
} from "./ingredients";
import { requireRecipe } from "./recipes";
import { getUser } from "./users";

/** On all lists of a workspace together. */
const MAX_OPEN = 500;
const MAX_BOUGHT = 30;
/** Cards for the same thing with other details, such as red and yellow onions. */
const MAX_VARIANTS = 50;
/** Recipes whose names are read for all cards together. */
const MAX_RECIPES = 100;
const MAX_FOUND_CARDS = 10;
const MAX_USED_DETAILS = 10;

type Workspace = Doc<"workspaces">;
type Card = Doc<"groceryItems">;

/** The open cards of each list. Leaves out archived lists. */
async function openByList(ctx: Reader, workspace: Workspace) {
	const lists = await listGroceryLists(ctx, workspace);
	return Promise.all(
		lists.map(async ({ _id: listId }) => ({
			listId,
			cards: await ctx.db
				.query("groceryItems")
				.withIndex("by_listId_and_addedAt_and_lastUsedAt", (q) =>
					q.eq("listId", listId).gt("addedAt", undefined),
				)
				.take(MAX_OPEN),
		})),
	);
}

export async function countOpenGroceries(
	ctx: Reader & Counter,
	workspace: Workspace,
) {
	const lists = await listGroceryLists(ctx, workspace);
	return Promise.all(
		lists.map(async ({ _id: listId }) => ({
			listId,
			count: await openGroceryCount.sum(ctx, { namespace: listId }),
		})),
	);
}

/** Reads every record once, however many cards need it. */
async function readOnce<Id extends string, Value>(
	ids: Id[],
	read: (id: Id) => Promise<Value>,
) {
	const entries = await Promise.all(
		uniq(ids).map(async (id) => [id, await read(id)] as const),
	);
	return new Map(entries);
}

async function readThing(ctx: FileReader, item: GroceryThing) {
	if ("articleId" in item) {
		const article = await ctx.db.get("articles", item.articleId);
		return article && { ...article, name: { en: article.name } };
	}
	const ingredient = await ctx.db.get("ingredients", item.ingredientId);
	return ingredient && withPhotoUrl(ctx, ingredient);
}

/** Adds what cards show. An archived ingredient or recipe is shown like any other. */
async function showCards(
	ctx: QueryCtx,
	cards: Card[],
): Promise<ShownGrocery[]> {
	const needs = cards.flatMap((card) => card.needs);
	const recipeIds = uniq(needs.flatMap(({ recipeId }) => recipeId ?? []));
	const [users, recipes, parts] = await Promise.all([
		readOnce(
			cards.flatMap(({ createdBy, updatedBy }) => [createdBy, updatedBy]),
			(id) => getUser(ctx, id),
		),
		readOnce(recipeIds.slice(0, MAX_RECIPES), (id) =>
			ctx.db.get("recipes", id),
		),
		readOnce(
			needs.flatMap(({ partId }) => partId ?? []),
			(id) => ctx.db.get("ingredients", id),
		),
	]);
	const author = (id: string) => users.get(id) ?? fail("user_not_found");

	const shown = await Promise.all(
		cards.map(async (card) => {
			const thing = await readThing(ctx, card.item);
			if (!thing) return [];
			const own = {
				recipes: uniq(card.needs.map(({ recipeId }) => recipeId)),
				parts: uniq(card.needs.map(({ partId }) => partId)),
			};
			return {
				...thing,
				...card,
				created: { by: author(card.createdBy), at: card._creationTime },
				updated: { by: author(card.updatedBy), at: card.updatedAt },
				recipes: own.recipes.flatMap((id) => (id && recipes.get(id)) || []),
				parts: own.parts.flatMap((id) => {
					const part = id && parts.get(id);
					if (!part) return [];
					return { ...part, gramsPerWhole: part.partOf?.gramsPerWhole };
				}),
			};
		}),
	);
	return shown.flat();
}

/** Every open card of every list, so that changing between lists is instant. */
export async function listOpenGroceries(ctx: QueryCtx, workspace: Workspace) {
	const lists = await openByList(ctx, workspace);
	return showCards(
		ctx,
		// More than that only if a full list was restored.
		lists.flatMap(({ cards }) => cards).slice(0, MAX_OPEN),
	);
}

/** What was bought or removed last comes first. */
export async function listBoughtGroceries(
	ctx: QueryCtx,
	{ _id: listId }: Doc<"groceryLists">,
) {
	const cards = await ctx.db
		.query("groceryItems")
		.withIndex("by_listId_and_addedAt_and_lastUsedAt", (q) =>
			q.eq("listId", listId).eq("addedAt", undefined),
		)
		.order("desc")
		.take(MAX_BOUGHT);
	return showCards(ctx, cards);
}

function findCard(ctx: Reader, workspace: Workspace, clientId: string) {
	return ctx.db
		.query("groceryItems")
		.withIndex("by_workspaceId_and_clientId", (q) =>
			q.eq("workspaceId", workspace._id).eq("clientId", clientId),
		)
		.unique();
}

export async function requireGrocery(
	ctx: Reader,
	workspace: Workspace,
	clientId: string,
) {
	return (
		(await findCard(ctx, workspace, clientId)) ?? fail("grocery_not_found")
	);
}

/** The cards for a thing on a list, whether it's needed or not. */
function cardsFor(ctx: Reader, listId: Id<"groceryLists">, item: GroceryThing) {
	const cards = ctx.db.query("groceryItems");
	return "ingredientId" in item
		? cards.withIndex("by_listId_and_ingredient", (q) =>
				q.eq("listId", listId).eq("item.ingredientId", item.ingredientId),
			)
		: cards.withIndex("by_listId_and_article", (q) =>
				q.eq("listId", listId).eq("item.articleId", item.articleId),
			);
}

/** What fits a name that someone types, best match first. */
export async function findGroceries(
	ctx: QueryCtx,
	workspace: Workspace,
	{ _id: listId }: Doc<"groceryLists">,
	text: string,
): Promise<FoundGroceries> {
	const choices = await searchChoices(ctx, workspace, text);
	const [things, cards] = await Promise.all([
		Promise.all(
			choices.map(async ({ item }) => {
				const thing = await readThing(ctx, item);
				return thing ? { ...thing, item } : [];
			}),
		),
		Promise.all(
			choices.map(({ item }) =>
				cardsFor(ctx, listId, item).take(MAX_FOUND_CARDS),
			),
		),
	]);
	return {
		things: things.flat(),
		cards: await showCards(ctx, cards.flat()),
	};
}

/** The details that a thing had on any list, the last ones first. */
export async function listUsedDetails(
	ctx: Reader,
	workspace: Workspace,
	{ item }: Card,
) {
	const lists = await listGroceryLists(ctx, workspace);
	const cards = await Promise.all(
		lists.map(({ _id }) => cardsFor(ctx, _id, item).take(MAX_VARIANTS)),
	);
	const details = orderBy(
		cards.flat(),
		[({ lastUsedAt }) => lastUsedAt],
		["desc"],
	).flatMap((card) => card.details);
	return uniqBy(details, foldText).slice(0, MAX_USED_DETAILS);
}

/** The card for a thing with the same details, open or bought. */
async function findSame(
	ctx: Reader,
	{ listId, item, details }: Pick<Card, "listId" | "item" | "details">,
	except?: Id<"groceryItems">,
) {
	const cards = await cardsFor(ctx, listId, item).take(MAX_VARIANTS);
	return cards.find(
		(card) => card._id !== except && hasSameDetails(card.details, details),
	);
}

function requireThing(ctx: Reader, workspace: Workspace, item: GroceryThing) {
	return "ingredientId" in item
		? requireIngredient(ctx, workspace, item.ingredientId)
		: requireArticle(ctx, workspace, item.articleId);
}

/** What someone means by a name. What nothing is called becomes an article. */
async function thingCalled(
	ctx: Writer & ArchiveCtx,
	workspace: Workspace,
	name: string,
): Promise<GroceryThing> {
	const ingredient = await matchIngredient(ctx, workspace, name);
	if (ingredient) {
		await restoreIngredient(ctx, ingredient);
		return { ingredientId: ingredient._id };
	}
	const article = await findArticle(ctx, workspace, name);
	if (article) {
		await restoreArticle(ctx, article);
		return { articleId: article._id };
	}
	return { articleId: await createArticle(ctx, workspace, name) };
}

async function wantedThing(
	ctx: Writer & ArchiveCtx,
	workspace: Workspace,
	wanted: z.output<typeof addGrocerySchema>["item"],
): Promise<GroceryThing> {
	if ("name" in wanted) return thingCalled(ctx, workspace, wanted.name);
	if (!("foodId" in wanted)) return wanted;
	const food = await requireFood(ctx, wanted.foodId);
	return { ingredientId: await pickFood(ctx, workspace, food) };
}

async function checkNeeds(
	ctx: Reader,
	workspace: Workspace,
	needs: GroceryNeed[],
) {
	const recipeIds = uniq(needs.flatMap(({ recipeId }) => recipeId ?? []));
	const partIds = uniq(needs.flatMap(({ partId }) => partId ?? []));
	await Promise.all([
		...recipeIds.map((id) => requireRecipe(ctx, workspace, id)),
		...partIds.map((id) => requireIngredient(ctx, workspace, id)),
	]);
}

/** Says nothing that being on the list doesn't say already. */
const isBare = ({ amount, recipeId, partId }: GroceryNeed) =>
	!amount && !recipeId && !partId;

function joinNeeds(before: GroceryNeed[], added: GroceryNeed[]) {
	const needs = uniqBy([...before, ...added], ({ id }) => id);
	const telling = needs.filter((need) => !isBare(need));
	const bare = needs.find(isBare);
	// One without an amount stays, because it can mean more than the others add up to.
	const joined = bare ? [bare, ...telling] : telling;
	if (joined.length > MAX_NEEDS) fail("too_many_needs");
	return joined;
}

/**
 * Puts things on lists. What is there already gets one more need, and a bought card is
 * used again with only the new one. Does nothing for a need that was added before.
 */
export async function addGroceries(
	ctx: Writer & ArchiveCtx & Counter,
	workspace: Workspace,
	added: z.output<typeof addGrocerySchema>[],
) {
	if ((await listGroceryLists(ctx, workspace)).length === 0) {
		await createGroceryList(ctx, workspace);
	}
	const active = await listGroceryLists(ctx, workspace);
	const lists = keyBy(active, ({ _id }) => _id);
	const [defaultList] = active;
	await checkNeeds(
		ctx,
		workspace,
		added.map(({ need }) => need),
	);
	const counts = await countOpenGroceries(ctx, workspace);
	const now = Date.now();
	let open = counts.reduce((sum, { count }) => sum + count, 0);
	const countOneMore = () => {
		open += 1;
		if (open > MAX_OPEN) fail("too_many_groceries");
	};

	// One after the other, because two can be the same thing.
	for (const { clientId, item: wanted, listId, details, need } of added) {
		let same = await findCard(ctx, workspace, clientId);
		if (!same) {
			const item = await wantedThing(ctx, workspace, wanted);
			const { usualListId } = await requireThing(ctx, workspace, item);
			const list = listId
				? (lists[listId] ?? fail("grocery_list_not_found"))
				: ((usualListId && lists[usualListId]) ?? defaultList);
			const place = { listId: list._id, item, details };
			same = (await findSame(ctx, place)) ?? null;
			if (!same) {
				countOneMore();
				await ctx.db.insert("groceryItems", {
					...place,
					workspaceId: workspace._id,
					clientId,
					needs: [need],
					addedAt: now,
					lastUsedAt: now,
				});
				continue;
			}
		}
		if (same.needs.some(({ id }) => id === need.id)) continue;
		const isBought = same.addedAt === undefined;
		if (isBought) countOneMore();
		await ctx.db.patch("groceryItems", same._id, {
			needs: isBought ? [need] : joinNeeds(same.needs, [need]),
			addedAt: same.addedAt ?? now,
			lastUsedAt: now,
		});
	}
}

/** Takes cards off the list, or puts them back. Keeps their needs, so that nothing is lost. */
export async function markGroceries(
	ctx: Writer,
	workspace: Workspace,
	clientIds: string[],
	isBought: boolean,
) {
	for (const clientId of uniq(clientIds)) {
		const card = await requireGrocery(ctx, workspace, clientId);
		if ((card.addedAt === undefined) === isBought) continue;
		await ctx.db.patch("groceryItems", card._id, {
			addedAt: isBought ? undefined : Date.now(),
			lastUsedAt: Date.now(),
		});
	}
}

async function setUsualList(
	ctx: Writer,
	workspace: Workspace,
	{ item, listId }: Pick<Card, "item" | "listId">,
) {
	const usual = { usualListId: listId };
	if ("ingredientId" in item) {
		const ingredient = await requireIngredient(
			ctx,
			workspace,
			item.ingredientId,
		);
		await updateIngredient(ctx, workspace, ingredient, usual);
	} else {
		const article = await requireArticle(ctx, workspace, item.articleId);
		await updateArticle(ctx, workspace, article, usual);
	}
}

/** If the list has the same thing with the same details already, the two become one. */
export async function updateGrocery(
	ctx: Writer,
	workspace: Workspace,
	card: Card,
	{ isUsualList, ...changes }: z.output<typeof updateGrocerySchema>,
) {
	if (changes.listId) {
		await requireActiveGroceryList(ctx, workspace, changes.listId);
	}
	if (changes.needs) await checkNeeds(ctx, workspace, changes.needs);
	const changed = { ...card, ...changes };
	const same = await findSame(ctx, changed, card._id);
	if (!same) {
		await ctx.db.patch("groceryItems", card._id, changes);
	} else if (same.addedAt === undefined || card.addedAt === undefined) {
		// Only one of them is still needed, or none.
		const open = same.addedAt === undefined ? changed : same;
		await ctx.db.delete("groceryItems", same._id);
		await ctx.db.patch("groceryItems", card._id, {
			...changes,
			needs: open.needs,
			addedAt: open.addedAt,
			lastUsedAt: Math.max(same.lastUsedAt, card.lastUsedAt),
		});
	} else {
		await ctx.db.delete("groceryItems", same._id);
		await ctx.db.patch("groceryItems", card._id, {
			...changes,
			needs: joinNeeds(same.needs, changed.needs),
		});
	}
	if (isUsualList) await setUsualList(ctx, workspace, changed);
}
