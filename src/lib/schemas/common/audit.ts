import { z } from "zod";

/**
 * The base of every record schema: `auditSchema.extend({ … })`. The mutation
 * builders fill these in. The creation time is Convex's `_creationTime`.
 */
export const auditSchema = z.object({
	createdBy: z.string(),
	updatedAt: z.number(),
	updatedBy: z.string(),
});
export type AuditFields = z.infer<typeof auditSchema>;

/** For `.omit()`: what a person never sends. */
export const auditMask = {
	createdBy: true,
	updatedAt: true,
	updatedBy: true,
} as const;
