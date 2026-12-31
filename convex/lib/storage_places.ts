import type { z } from "zod";
import type { createPlaceSchema } from "#/lib/schemas/stock";
import { presetTemperatures, startingPlaces } from "#/lib/stock";
import type { Doc, Id } from "../_generated/dataModel";
import type { ArchiveCtx, Reader, Writer } from "./context";
import { fail } from "./errors";

const MAX_PLACES = 50;

/** The places of a workspace, in the order that people gave them. */
export const listPlaces = (ctx: Reader, workspaceId: Id<"workspaces">) =>
	ctx.db
		.query("storagePlaces")
		.withIndex("by_workspaceId_and_archivedAt_and_position", (q) =>
			q.eq("workspaceId", workspaceId).eq("archivedAt", undefined),
		)
		.take(MAX_PLACES);

export async function requirePlace(
	ctx: Reader,
	{ _id }: Doc<"workspaces">,
	id: Id<"storagePlaces">,
) {
	const place = await ctx.db.get("storagePlaces", id);
	return place?.workspaceId === _id ? place : fail("place_not_found");
}

export async function createPlace(
	ctx: Writer,
	{ _id: workspaceId }: Doc<"workspaces">,
	values: z.output<typeof createPlaceSchema>,
) {
	const places = await listPlaces(ctx, workspaceId);
	if (places.length === MAX_PLACES) fail("too_many_places");
	return ctx.db.insert("storagePlaces", {
		workspaceId,
		...values,
		position: (places.at(-1)?.position ?? -1) + 1,
	});
}

/** For a new workspace, and for one from before there were places. */
export async function addStartingPlaces(
	ctx: Writer,
	workspaceId: Id<"workspaces">,
) {
	if ((await listPlaces(ctx, workspaceId)).length > 0) return;
	for (const [position, preset] of startingPlaces.entries()) {
		await ctx.db.insert("storagePlaces", {
			workspaceId,
			preset,
			temperature: presetTemperatures[preset],
			position,
		});
	}
}

export async function archivePlace(
	ctx: Reader & ArchiveCtx,
	place: Doc<"storagePlaces">,
) {
	const used = await ctx.db
		.query("stockItems")
		.withIndex("by_placeId_and_finishedAt", (q) =>
			q.eq("placeId", place._id).eq("finishedAt", undefined),
		)
		.first();
	if (used) fail("place_in_use");
	if ((await listPlaces(ctx, place.workspaceId)).length === 1) {
		fail("last_place");
	}
	await ctx.archive("storagePlaces", place);
}
