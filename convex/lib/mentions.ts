import { pick } from "es-toolkit";
import { mentionsIn } from "#/lib/mentions";
import type { EntityKind } from "#/lib/schemas/entity";
import type { Doc } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { showIngredient } from "./ingredients";
import { getRecipe } from "./recipes";

/** A message can name more, but then the AI looks them up itself. */
const MAX_MENTIONS = 20;

/** What the AI should know of a record that someone mentions. Null if it isn't there. */
const factsOf: Record<
	EntityKind,
	(
		ctx: QueryCtx,
		workspace: Doc<"workspaces">,
		id: string,
	) => Promise<object | null>
> = {
	ingredient: async (ctx, workspace, id) => {
		const ingredient = await showIngredient(ctx, workspace, id);
		return (
			ingredient &&
			pick(ingredient, ["_id", "name", "category", "measures", "archivedAt"])
		);
	},
	recipe: async (ctx, workspace, id) => {
		const recipe = await getRecipe(ctx, workspace, id);
		return recipe && pick(recipe, ["_id", "title", "servings", "archivedAt"]);
	},
};

/** The records that a text mentions, as they are now, each on a line. */
export async function describeMentions(
	ctx: QueryCtx,
	workspace: Doc<"workspaces">,
	text: string,
) {
	const mentions = mentionsIn(text).slice(0, MAX_MENTIONS);
	const lines = await Promise.all(
		mentions.map(async ({ kind, id, name }) => {
			const facts = await factsOf[kind](ctx, workspace, id);
			return facts
				? `[Mentioned ${kind}: ${JSON.stringify(facts)}]`
				: `[Mentioned ${kind}: ${JSON.stringify({ name, isGone: true })}]`;
		}),
	);
	return [...new Set(lines)].join("\n");
}
