import { z } from "zod";
import { idField } from "./id";

/** The AI model that wrote something for a person. */
export const writtenWithSchema = z.object({
	/** The type of its provider, such as "openrouter". */
	provider: z.string(),
	model: z.string(),
	/** Set when a chat tool wrote the record, so people can jump back to the discussion. */
	chatId: idField("chats").optional(),
});
export type WrittenWith = z.infer<typeof writtenWithSchema>;

/**
 * The base of every record schema: `auditableSchema.extend({ … })`. The mutation
 * builders fill these in. The creation time is Convex's `_creationTime`.
 */
export const auditableSchema = z.object({
	createdBy: z.string(),
	updatedAt: z.number(),
	updatedBy: z.string(),
	/** Missing if the person did it by hand. */
	createdWith: writtenWithSchema.optional(),
	updatedWith: writtenWithSchema.optional(),
});
export type AuditFields = z.infer<typeof auditableSchema>;
