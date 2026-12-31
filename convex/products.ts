import { z } from "zod";
import { idField } from "#/lib/schemas/common/id";
import { shownProductSchema, updateProductSchema } from "#/lib/schemas/product";
import { workspaceMutation, workspaceQuery } from "./lib/functions";
import {
	offerProducts,
	requireProduct,
	showProduct,
	updateProduct,
} from "./lib/products";

export const get = workspaceQuery({
	args: { id: z.string() },
	returns: shownProductSchema.nullable(),
	handler: (ctx, { id }) => showProduct(ctx, ctx.workspace, id),
});

export const search = workspaceQuery({
	args: { text: z.string().max(100) },
	returns: z.array(shownProductSchema),
	handler: (ctx, { text }) => offerProducts(ctx, ctx.workspace, text),
});

export const update = workspaceMutation({
	args: updateProductSchema.extend({ productId: idField("products") }),
	returns: z.null(),
	handler: async (ctx, { productId, ...changes }) => {
		const product = await requireProduct(ctx, ctx.workspace, productId);
		await updateProduct(ctx, ctx.workspace, product, changes);
		return null;
	},
});
