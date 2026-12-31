import { z } from "zod";
import { idField } from "#/lib/schemas/common/id";
import {
	addGroceriesSchema,
	foundGroceriesSchema,
	groceryItemSchema,
	openCountSchema,
	shownGrocerySchema,
	updateGrocerySchema,
} from "#/lib/schemas/grocery";
import { internal } from "./_generated/api";
import {
	internalMutation,
	workspaceMutation,
	workspaceQuery,
} from "./lib/functions";
import {
	addGroceries,
	countOpenGroceries,
	findGroceries,
	listBoughtGroceries,
	listOpenGroceries,
	listUsedDetails,
	markGroceries,
	requireGrocery,
	updateGrocery,
} from "./lib/groceries";
import { fillChoices } from "./lib/grocery_choices";
import {
	addMissingGroceryLists,
	requireGroceryList,
} from "./lib/grocery_lists";

const { clientId } = groceryItemSchema.shape;

export const listOpen = workspaceQuery({
	args: {},
	returns: z.array(shownGrocerySchema),
	handler: (ctx) => listOpenGroceries(ctx, ctx.workspace),
});

export const listBought = workspaceQuery({
	args: { listId: idField("groceryLists") },
	returns: z.array(shownGrocerySchema),
	handler: async (ctx, { listId }) =>
		listBoughtGroceries(
			ctx,
			await requireGroceryList(ctx, ctx.workspace, listId),
		),
});

export const search = workspaceQuery({
	args: { listId: idField("groceryLists"), text: z.string().max(100) },
	returns: foundGroceriesSchema,
	handler: async (ctx, { listId, text }) =>
		findGroceries(
			ctx,
			ctx.workspace,
			await requireGroceryList(ctx, ctx.workspace, listId),
			text,
		),
});

/** To tap again in the details of a card. */
export const usedDetails = workspaceQuery({
	args: { clientId },
	returns: groceryItemSchema.shape.details,
	handler: async (ctx, { clientId }) =>
		listUsedDetails(
			ctx,
			ctx.workspace,
			await requireGrocery(ctx, ctx.workspace, clientId),
		),
});

/** For the sidebar, apart from the names of the lists, which change less often. */
export const openCounts = workspaceQuery({
	args: {},
	returns: z.array(openCountSchema),
	handler: (ctx) => countOpenGroceries(ctx, ctx.workspace),
});

export const add = workspaceMutation({
	args: { items: addGroceriesSchema },
	returns: z.null(),
	handler: async (ctx, { items }) => {
		await addGroceries(ctx, ctx.workspace, items);
		return null;
	},
});

export const mark = workspaceMutation({
	args: { clientIds: z.array(clientId).max(50), isBought: z.boolean() },
	returns: z.null(),
	handler: async (ctx, { clientIds, isBought }) => {
		await markGroceries(ctx, ctx.workspace, clientIds, isBought);
		return null;
	},
});

export const update = workspaceMutation({
	args: updateGrocerySchema.extend({ clientId }),
	returns: z.null(),
	handler: async (ctx, { clientId, ...changes }) => {
		const card = await requireGrocery(ctx, ctx.workspace, clientId);
		await updateGrocery(ctx, ctx.workspace, card, changes);
		return null;
	},
});

const steps = {
	lists: addMissingGroceryLists,
	choices: fillChoices,
};

/**
 * Prepares what was there before groceries: a first list for every workspace, and a row
 * in `groceryChoices` for every ingredient. Run it once with
 * `npx convex run groceries:prepare`. A second time changes nothing.
 */
export const prepare = internalMutation({
	args: {
		step: z.enum(["lists", "choices"]).default("lists"),
		cursor: z.string().nullable().default(null),
	},
	returns: z.null(),
	handler: async (ctx, { step, cursor }) => {
		const next = await steps[step](ctx, cursor);
		const following = next
			? { step, cursor: next }
			: step === "lists" && { step: "choices" as const, cursor: null };
		if (following) {
			await ctx.scheduler.runAfter(0, internal.groceries.prepare, following);
		}
		return null;
	},
});
