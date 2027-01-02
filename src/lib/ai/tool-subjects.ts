import { z } from "zod";
import { m } from "#/paraglide/messages";
import { foodCategoryLabels } from "../food-categories";
import { ingredientFieldLabels } from "../ingredient-labels";
import type { ChatTool } from "../schemas/chat-tool";
import type { EntityKind } from "../schemas/entity";
import { foodCategorySchema } from "../schemas/food";

/** A record that a tool is about to change, for the question that comes before. */
export type ToolSubject = {
	kind: EntityKind;
	id: string;
	/** What will change about it. Missing if the name of the tool says it all. */
	changes?: string;
};

const parts = (input: unknown, key: string) =>
	z.object({ [key]: z.array(z.unknown()) }).safeParse(input).data?.[key] ?? [];

const ingredientChangeSchema = z.looseObject({ ingredientId: z.string() });
const recipeIdInputSchema = z.object({ recipeId: z.string() });

function describeChange([field, value]: [string, unknown]) {
	const label =
		ingredientFieldLabels[field as keyof typeof ingredientFieldLabels]?.() ??
		field;
	if (value === null) return m.chat_change_cleared({ field: label });
	const category = foodCategorySchema.safeParse(value).data;
	return field === "category" && category
		? `${label}: ${foodCategoryLabels[category]()}`
		: label;
}

/** For every tool that asks first. The AI writes the input, so it can be anything. */
export const toolSubjects: Partial<
	Record<ChatTool, (input: unknown) => ToolSubject[]>
> = {
	archive_ingredients: (input) =>
		parts(input, "ingredientIds").map((id) => ({
			kind: "ingredient",
			id: String(id),
		})),
	archive_recipe: (input) => {
		const id = recipeIdInputSchema.safeParse(input).data?.recipeId;
		return id ? [{ kind: "recipe", id }] : [];
	},
	update_ingredients: (input) =>
		parts(input, "changes").flatMap((change) => {
			const { data } = ingredientChangeSchema.safeParse(change);
			if (!data) return [];
			const { ingredientId: id, ...fields } = data;
			const changes = Object.entries(fields).map(describeChange).join(", ");
			return { kind: "ingredient", id, changes };
		}),
};
