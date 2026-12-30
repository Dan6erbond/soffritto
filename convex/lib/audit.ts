import type { WithoutSystemFields } from "convex/server";
import type { AuditFields } from "#/lib/schemas/common/audit";
import type { Doc, Id, TableNames } from "../_generated/dataModel";
import type { DatabaseWriter } from "../_generated/server";

type Insert<Table extends TableNames> = Omit<
	WithoutSystemFields<Doc<Table>>,
	keyof AuditFields | "searchText" | "sortName"
>;

export interface AuditedWriter
	extends Omit<DatabaseWriter, "insert" | "patch" | "replace"> {
	insert<Table extends TableNames>(
		table: Table,
		value: Insert<Table>,
	): Promise<Id<Table>>;
	patch<Table extends TableNames>(
		table: Table,
		id: Id<Table>,
		value: Partial<Insert<Table>>,
	): Promise<void>;
}

/**
 * The `ctx.db` of our mutation builders. Fills in the audit fields, and
 * passing them by hand is a type error. So are `searchText` and `sortName`, which a trigger fills in.
 */
export function withAudit(db: DatabaseWriter, userId: string): AuditedWriter {
	const update = () => ({ updatedAt: Date.now(), updatedBy: userId });
	return {
		get: db.get,
		query: db.query,
		normalizeId: db.normalizeId,
		system: db.system,
		vars: db.vars,
		delete: db.delete,
		insert: (table, value) =>
			db.insert(table, {
				...value,
				createdBy: userId,
				...update(),
			} as never),
		patch: (table, id, value) =>
			db.patch(table, id, { ...value, ...update() } as never),
	};
}
