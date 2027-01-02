import type { WithoutSystemFields } from "convex/server";
import type { ArchiveFields } from "#/lib/schemas/common/archivable";
import type { AuditFields, WrittenWith } from "#/lib/schemas/common/auditable";
import type { Doc, Id, TableNames } from "../_generated/dataModel";
import type { DatabaseWriter } from "../_generated/server";

/** `Omit` for each part of a union on its own. Otherwise only the shared fields stay. */
type OmitFromEach<Value, Key extends PropertyKey> = Value extends unknown
	? Omit<Value, Key>
	: never;

type Insert<Table extends TableNames> = OmitFromEach<
	WithoutSystemFields<Doc<Table>>,
	keyof AuditFields | keyof ArchiveFields | "searchText" | "sortName"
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
 * passing them by hand is a type error. So are `searchText` and `sortName`, which a trigger
 * fills in, and what `archiver` writes.
 */
export function withAudit(
	db: DatabaseWriter,
	userId: string,
	writtenWith?: WrittenWith,
): AuditedWriter {
	const update = () => ({
		updatedAt: Date.now(),
		updatedBy: userId,
		updatedWith: writtenWith,
	});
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
				createdWith: writtenWith,
				...update(),
			} as never),
		patch: (table, id, value) =>
			db.patch(table, id, { ...value, ...update() } as never),
	};
}

type ArchivableTable = {
	[Table in TableNames]: keyof ArchiveFields extends keyof Doc<Table>
		? Table
		: never;
}[TableNames];

export type Archiver = {
	archive: <Table extends ArchivableTable>(
		table: Table,
		doc: Doc<Table>,
	) => Promise<void>;
	restore: <Table extends ArchivableTable>(
		table: Table,
		doc: Doc<Table>,
	) => Promise<void>;
};

/** `ctx.archive` and `ctx.restore` of our mutation builders. They do nothing twice. */
export function archiver(
	db: DatabaseWriter,
	userId: string,
	writtenWith?: WrittenWith,
): Archiver {
	const set = (table: TableNames, id: Id<TableNames>, fields: ArchiveFields) =>
		withAudit(db, userId, writtenWith).patch(table, id, fields as never);
	return {
		archive: async (table, doc) => {
			if (doc.archivedAt !== undefined) return;
			await set(table, doc._id, {
				archivedAt: Date.now(),
				archivedBy: userId,
			});
		},
		restore: async (table, doc) => {
			if (doc.archivedAt === undefined) return;
			await set(table, doc._id, {
				archivedAt: undefined,
				archivedBy: undefined,
			});
		},
	};
}
