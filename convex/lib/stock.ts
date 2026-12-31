import type { z } from "zod";
import type { PutAway, updateStockSchema } from "#/lib/schemas/stock";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import type { FileReader, Reader, Writer } from "./context";
import { fail } from "./errors";
import { withPhotoUrl } from "./files";
import { searchWords } from "./lists";
import { findOrCreateProduct, requireProduct } from "./products";
import { fillTexts } from "./search";
import { requirePlace } from "./storage_places";

const MAX_SHOWN = 200;
const MAX_REFRESHED = 500;

/** Null for an unknown address and for stock of another workspace. */
async function getStock(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	address: string,
) {
	const id = ctx.db.normalizeId("stockItems", address);
	const stock = id && (await ctx.db.get(id));
	return stock?.workspaceId === workspace._id ? stock : null;
}

export const requireStock = async (
	ctx: Reader,
	workspace: Doc<"workspaces">,
	id: Id<"stockItems">,
) => (await getStock(ctx, workspace, id)) ?? fail("stock_not_found");

/** A pack with its product and its place. */
async function withDetails(
	ctx: FileReader,
	workspace: Doc<"workspaces">,
	stock: Doc<"stockItems">,
) {
	const [product, place] = await Promise.all([
		requireProduct(ctx, workspace, stock.item.productId),
		requirePlace(ctx, workspace, stock.placeId),
	]);
	return { ...stock, place, product: await withPhotoUrl(ctx, product) };
}

export async function showStock(
	ctx: FileReader,
	workspace: Doc<"workspaces">,
	address: string,
) {
	const stock = await getStock(ctx, workspace, address);
	return stock && withDetails(ctx, workspace, stock);
}

/** What is at home: the oldest first, or the best matches for a text. */
export async function listStock(
	ctx: FileReader,
	workspace: Doc<"workspaces">,
	{ search, placeId }: { search: string; placeId?: Id<"storagePlaces"> },
) {
	const words = searchWords(search);
	const found = words
		? ctx.db.query("stockItems").withSearchIndex("search_text", (q) => {
				const all = q
					.search("searchText", words)
					.eq("workspaceId", workspace._id)
					.eq("finishedAt", undefined);
				return placeId ? all.eq("placeId", placeId) : all;
			})
		: placeId
			? ctx.db
					.query("stockItems")
					.withIndex("by_placeId_and_finishedAt_and_storedOn", (q) =>
						q.eq("placeId", placeId).eq("finishedAt", undefined),
					)
			: ctx.db
					.query("stockItems")
					.withIndex("by_workspaceId_and_finishedAt_and_storedOn", (q) =>
						q.eq("workspaceId", workspace._id).eq("finishedAt", undefined),
					);
	if (placeId) await requirePlace(ctx, workspace, placeId);
	const items = await found.take(MAX_SHOWN);
	return Promise.all(items.map((item) => withDetails(ctx, workspace, item)));
}

/** Saves the packs, and the product too if it's new. */
export async function putAway(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	{ product, packs, ...values }: PutAway,
) {
	await requirePlace(ctx, workspace, values.placeId);
	const productId =
		"productId" in product
			? (await requireProduct(ctx, workspace, product.productId))._id
			: await findOrCreateProduct(ctx, workspace, product);
	const ids: Id<"stockItems">[] = [];
	for (let pack = 0; pack < packs; pack += 1) {
		ids.push(
			await ctx.db.insert("stockItems", {
				workspaceId: workspace._id,
				item: { productId },
				...values,
			}),
		);
	}
	return ids;
}

export async function updateStock(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	{ _id }: Doc<"stockItems">,
	changes: z.output<typeof updateStockSchema>,
) {
	if (changes.placeId) await requirePlace(ctx, workspace, changes.placeId);
	await ctx.db.patch("stockItems", _id, changes);
}

/** Marks a pack as used up, or takes that back. */
export async function setFinished(
	ctx: Writer,
	{ _id, finishedAt }: Doc<"stockItems">,
	isFinished: boolean,
) {
	if (isFinished === (finishedAt !== undefined)) return;
	await ctx.db.patch("stockItems", _id, {
		finishedAt: isFinished ? Date.now() : undefined,
	});
}

/** After a product got another name. Packs that are used up aren't searched. */
export async function refreshStockSearch(
	ctx: MutationCtx,
	productId: Id<"products">,
) {
	const items = await ctx.db
		.query("stockItems")
		.withIndex("by_productId_and_finishedAt", (q) =>
			q.eq("item.productId", productId).eq("finishedAt", undefined),
		)
		.take(MAX_REFRESHED);
	for (const item of items) await fillTexts(ctx.db, "stockItems", item);
}
