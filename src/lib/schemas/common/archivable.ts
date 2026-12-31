import { z } from "zod";

/**
 * For a record that is archived instead of deleted, because others point to it:
 * `auditSchema.extend(archivableSchema.shape)`. `ctx.archive` and `ctx.restore` write
 * both of these fields.
 */
export const archivableSchema = z.object({
	archivedAt: z.number().optional(),
	archivedBy: z.string().optional(),
});
export type ArchiveFields = z.infer<typeof archivableSchema>;
