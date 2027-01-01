import type { RecipeDraft, RecipePage } from "#/lib/schemas/recipe-draft";
import { internal } from "../_generated/api";
import type { ActionCtx } from "../_generated/server";

/** The recipe on a web page, for the form. Its photo is a copy in our storage. */
export async function readDraft(
	{ runAction, storage }: Pick<ActionCtx, "runAction" | "storage">,
	url: string,
): Promise<RecipeDraft> {
	const { draft, photo }: RecipePage = await runAction(
		internal.recipePages.read,
		{ url },
	);
	if (!photo) return draft;
	// Not in the Node action, which stores files through the public address of Convex. A
	// server at home often can't reach that from inside.
	const storageId = await storage.store(
		new Blob([photo.bytes], { type: photo.type }),
	);
	const photoUrl = await storage.getUrl(storageId);
	return photoUrl ? { ...draft, photo: { storageId, url: photoUrl } } : draft;
}
