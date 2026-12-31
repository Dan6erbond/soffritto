import { z } from "zod";

/**
 * The base of every record schema: `auditableSchema.extend({ … })`. The mutation
 * builders fill these in. The creation time is Convex's `_creationTime`.
 */
export const auditableSchema = z.object({
	createdBy: z.string(),
	updatedAt: z.number(),
	updatedBy: z.string(),
});
export type AuditFields = z.infer<typeof auditableSchema>;
