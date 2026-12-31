import { z } from "zod";
import { idField } from "#/lib/schemas/common/id";
import {
	createPlaceSchema,
	putAwaySchema,
	shownPlaceSchema,
	shownStockSchema,
	updateStockSchema,
} from "#/lib/schemas/stock";
import {
	internalMutation,
	workspaceMutation,
	workspaceQuery,
} from "./lib/functions";
import {
	listStock,
	putAway as putPacksAway,
	refreshStockSearch,
	requireStock,
	setFinished as saveFinished,
	showStock,
	updateStock,
} from "./lib/stock";
import {
	archivePlace as archiveStoragePlace,
	addStartingPlaces as createStartingPlaces,
	createPlace as createStoragePlace,
	listPlaces as listStoragePlaces,
	requirePlace,
} from "./lib/storage_places";

const stockItemId = idField("stockItems");
const placeId = idField("storagePlaces");

export const list = workspaceQuery({
	args: { search: z.string().max(200), placeId: placeId.optional() },
	returns: z.array(shownStockSchema),
	handler: (ctx, args) => listStock(ctx, ctx.workspace, args),
});

export const get = workspaceQuery({
	args: { id: z.string() },
	returns: shownStockSchema.nullable(),
	handler: (ctx, { id }) => showStock(ctx, ctx.workspace, id),
});

export const putAway = workspaceMutation({
	args: putAwaySchema,
	returns: z.array(stockItemId),
	handler: (ctx, args) => putPacksAway(ctx, ctx.workspace, args),
});

export const update = workspaceMutation({
	args: updateStockSchema.extend({ stockItemId }),
	returns: z.null(),
	handler: async (ctx, { stockItemId, ...changes }) => {
		const stock = await requireStock(ctx, ctx.workspace, stockItemId);
		await updateStock(ctx, ctx.workspace, stock, changes);
		return null;
	},
});

export const setFinished = workspaceMutation({
	args: { stockItemId, isFinished: z.boolean() },
	returns: z.null(),
	handler: async (ctx, { stockItemId, isFinished }) => {
		const stock = await requireStock(ctx, ctx.workspace, stockItemId);
		await saveFinished(ctx, stock, isFinished);
		return null;
	},
});

export const refreshSearch = internalMutation({
	args: { productId: idField("products") },
	returns: z.null(),
	handler: async (ctx, { productId }) => {
		await refreshStockSearch(ctx, productId);
		return null;
	},
});

export const listPlaces = workspaceQuery({
	args: {},
	returns: z.array(shownPlaceSchema),
	handler: (ctx) => listStoragePlaces(ctx, ctx.workspace._id),
});

/** Does nothing if the workspace has places already. */
export const addStartingPlaces = workspaceMutation({
	args: {},
	returns: z.null(),
	handler: async (ctx) => {
		await createStartingPlaces(ctx, ctx.workspace._id);
		return null;
	},
});

export const createPlace = workspaceMutation({
	args: { place: createPlaceSchema },
	returns: placeId,
	handler: (ctx, { place }) => createStoragePlace(ctx, ctx.workspace, place),
});

export const archivePlace = workspaceMutation({
	args: { placeId },
	returns: z.null(),
	handler: async (ctx, { placeId }) => {
		await archiveStoragePlace(
			ctx,
			await requirePlace(ctx, ctx.workspace, placeId),
		);
		return null;
	},
});
