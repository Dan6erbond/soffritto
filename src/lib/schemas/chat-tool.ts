import { z } from "zod";
import { idField } from "./common/id";

/** Every tool of the chat. A name never changes, because old chats hold it. */
export const chatToolSchema = z.enum([
	"list_ingredients",
	"find_ingredients",
	"get_ingredient",
	"create_ingredient",
	"update_ingredient",
	"update_ingredients",
	"archive_ingredients",
	"list_recipes",
	"get_recipe",
	"create_recipe",
	"update_recipe",
	"archive_recipe",
	"list_tags",
	"ask_user",
	"suggest_reply",
]);
export type ChatTool = z.infer<typeof chatToolSchema>;

export const askUserSchema = z.object({
	question: z.string().min(1).max(300).describe("One short question"),
	options: z
		.object({
			label: z.string().min(1).max(100).describe("A few words"),
			ingredientId: idField(
				"ingredients",
				"The _id, if the choice is an ingredient of the workspace",
			).optional(),
		})
		.array()
		.min(2)
		.max(5)
		.describe("The choices. People can also type another answer."),
});
export type AskUser = z.infer<typeof askUserSchema>;

export const suggestReplySchema = z.object({
	text: z
		.string()
		.min(1)
		.max(120)
		.describe(
			"A short message to you, as the person would write it, in their language",
		),
});
