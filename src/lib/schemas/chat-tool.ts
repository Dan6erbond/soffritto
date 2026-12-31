import { z } from "zod";

/** Every tool of the chat. A name never changes, because old chats hold it. */
export const chatToolSchema = z.enum([
	"list_ingredients",
	"find_ingredients",
	"get_ingredient",
	"create_ingredient",
	"update_ingredient",
	"archive_ingredient",
]);
export type ChatTool = z.infer<typeof chatToolSchema>;
