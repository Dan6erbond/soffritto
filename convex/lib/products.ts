import type { z } from "zod";
import { foldText } from "#/lib/fold-text";
import { productSearchText } from "#/lib/products";
import type {
	EnteredProduct,
	updateProductSchema,
} from "#/lib/schemas/product";
import type { Doc, Id } from "../_generated/dataModel";
import type { FileReader, Reader, Writer } from "./context";
import { fail } from "./errors";
import { savePhoto, withPhotoUrl } from "./files";
import { searchWords } from "./lists";

const MAX_OFFERED = 20;

/** Null for an unknown address and for a product of another workspace. */
export async function getProduct(
	ctx: Reader,
	workspace: Doc<"workspaces">,
	address: string,
) {
	const id = ctx.db.normalizeId("products", address);
	const product = id && (await ctx.db.get(id));
	return product?.workspaceId === workspace._id ? product : null;
}

export const requireProduct = async (
	ctx: Reader,
	workspace: Doc<"workspaces">,
	id: Id<"products">,
) => (await getProduct(ctx, workspace, id)) ?? fail("product_not_found");

export async function showProduct(
	ctx: FileReader,
	workspace: Doc<"workspaces">,
	address: string,
) {
	const product = await getProduct(ctx, workspace, address);
	return product && withPhotoUrl(ctx, product);
}

/** The best matches for a name that someone is typing. */
export async function offerProducts(
	ctx: FileReader,
	{ _id }: Doc<"workspaces">,
	text: string,
) {
	const words = searchWords(text);
	const found = words
		? ctx.db
				.query("products")
				.withSearchIndex("search_text", (q) =>
					q
						.search("searchText", words)
						.eq("workspaceId", _id)
						.eq("archivedAt", undefined),
				)
		: ctx.db
				.query("products")
				.withIndex("by_workspaceId_and_archivedAt", (q) =>
					q.eq("workspaceId", _id).eq("archivedAt", undefined),
				)
				.order("desc");
	const products = await found.take(MAX_OFFERED);
	return Promise.all(products.map((product) => withPhotoUrl(ctx, product)));
}

/** The product with this name and brand, or a new one. */
export async function findOrCreateProduct(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	values: EnteredProduct,
) {
	const namesake = await ctx.db
		.query("products")
		.withIndex("by_workspaceId_and_archivedAt_and_searchText", (q) =>
			q
				.eq("workspaceId", workspace._id)
				.eq("archivedAt", undefined)
				.eq("searchText", foldText(productSearchText(values))),
		)
		.first();
	if (namesake) return namesake._id;
	return ctx.db.insert("products", {
		workspaceId: workspace._id,
		...(await savePhoto(ctx, workspace, values)),
	});
}

export async function updateProduct(
	ctx: Writer,
	workspace: Doc<"workspaces">,
	{ _id, photoId }: Doc<"products">,
	changes: z.output<typeof updateProductSchema>,
) {
	await ctx.db.patch(
		"products",
		_id,
		await savePhoto(ctx, workspace, changes, photoId),
	);
}
