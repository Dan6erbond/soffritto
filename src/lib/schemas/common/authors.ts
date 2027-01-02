import { z } from "zod";
import { publicUserSchema } from "../user";
import { idField } from "./id";

export const authorSchema = z.object({
	by: publicUserSchema,
	at: z.number(),
	chatId: idField("chats").optional(),
});
export type Author = z.infer<typeof authorSchema>;

/** Who created and who last changed a record, for the page that shows it. */
export const authorsSchema = z.object({
	created: authorSchema,
	updated: authorSchema,
});
export type Authors = z.infer<typeof authorsSchema>;
