import { TableHistory } from "@convex-dev/table-history";
import type { Triggers } from "convex-helpers/server/triggers";
import { difference, isEqual, keyBy, omit, union, uniq } from "es-toolkit";
import type { PaginationOpts } from "#/lib/lists/query";
import { archivableSchema } from "#/lib/schemas/common/archivable";
import type { AuditFields } from "#/lib/schemas/common/auditable";
import type { Version, VersionEvent } from "#/lib/schemas/history";
import { components } from "../_generated/api";
import type { DataModel, Doc, TableNames } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import type { AuthedMutationCtx } from "./context";
import { fail } from "./errors";
import { getUser } from "./users";

/** Later than every version. The present time would hide one that is saved meanwhile. */
const ALWAYS = Number.MAX_SAFE_INTEGER;

type Audited = {
	[Table in TableNames]: Doc<Table> extends AuditFields ? Table : never;
}[TableNames];

interface HistoryOptions<Table extends TableNames, Shown> {
	/** Fields that follow from others. A version doesn't hold them. */
	ignore: (keyof Doc<Table> & string)[];
	/** A version as the page of the record would show it. */
	show: (
		ctx: QueryCtx,
		workspace: Doc<"workspaces">,
		version: Doc<Table>,
	) => Promise<Shown>;
	/** Changes the record back to a version, by the rules for every other change. */
	restore: (
		ctx: AuthedMutationCtx,
		workspace: Doc<"workspaces">,
		record: Doc<Table>,
		version: Doc<Table>,
	) => Promise<void>;
}

type Fields = Record<string, unknown>;
type Saved<Table extends TableNames> = { id: number; doc: Doc<Table> };

/** Said by the author and the event of a version. */
const notShown = ["updatedAt", "updatedBy"].concat(
	Object.keys(archivableSchema.shape),
);

function eventOf(doc: Fields, before?: Fields): VersionEvent {
	if (!before) return "created";
	if (doc.archivedAt === before.archivedAt) return "changed";
	return doc.archivedAt === undefined ? "restored" : "archived";
}

function changedFields(doc: Fields, before: Fields) {
	const fields = union(Object.keys(doc), Object.keys(before));
	return difference(fields, notShown).filter(
		(field) => !isEqual(doc[field], before[field]),
	);
}

/**
 * Keeps every version of the records in a table. Who saved it and when is in its audit
 * fields. Register it in triggers.ts, so that no function can change a record without it.
 */
export function createHistory<Table extends Audited, Shown>(
	table: Table,
	{ ignore, show, restore }: HistoryOptions<Table, Shown>,
) {
	const history = new TableHistory<DataModel, Table>(components.history, {
		serializability: "document",
	});
	const keptOf = (doc: Doc<Table>) => omit(doc, ignore) as Doc<Table>;

	/** From newest to oldest. */
	async function pageOf(
		ctx: Pick<QueryCtx, "runQuery">,
		record: Doc<Table>,
		paging: PaginationOpts,
		newest = ALWAYS,
	) {
		const { page, isDone, continueCursor, splitCursor } =
			await history.listDocumentHistory(ctx, record._id, newest, paging);
		return {
			page: page.map(({ ts, doc }): Saved<Table> => ({ id: ts, doc })),
			isDone,
			continueCursor,
			splitCursor: splitCursor ?? undefined,
		};
	}

	/** A version and the one before it. */
	async function find(
		ctx: Pick<QueryCtx, "runQuery">,
		record: Doc<Table>,
		id: number,
	) {
		const paging = { numItems: 2, cursor: null };
		const { page } = await pageOf(ctx, record, paging, id);
		const [version, before] = page;
		return version?.id === id ? { version, before } : null;
	}

	async function describe(
		ctx: QueryCtx,
		versions: Saved<Table>[],
		older?: Saved<Table>,
	): Promise<Version[]> {
		const userIds = uniq(versions.map(({ doc }) => doc.updatedBy));
		const users = keyBy(
			await Promise.all(userIds.map((userId) => getUser(ctx, userId))),
			({ id }) => id,
		);
		return versions.map(({ id, doc }, index) => {
			const before = (versions[index + 1] ?? older)?.doc;
			return {
				id,
				author: { by: users[doc.updatedBy], at: doc.updatedAt },
				event: eventOf(doc, before),
				changed: before ? changedFields(doc, before) : [],
			};
		});
	}

	return {
		register(triggers: Triggers<DataModel>) {
			triggers.register(table, async (ctx, { id, oldDoc, newDoc }) => {
				if (!newDoc) return;
				const kept = keptOf(newDoc);
				const isSame =
					oldDoc &&
					eventOf(kept, oldDoc) === "changed" &&
					changedFields(kept, keptOf(oldDoc)).length === 0;
				if (!isSame) await history.update(ctx, id, kept);
			});
		},

		/** The versions of a record, newest first. */
		async list(ctx: QueryCtx, record: Doc<Table>, paging: PaginationOpts) {
			const { page, ...rest } = await pageOf(ctx, record, paging);
			// What changed in the last one shows only next to the first one of the next page.
			const next = rest.isDone
				? undefined
				: await pageOf(ctx, record, {
						numItems: 1,
						cursor: rest.continueCursor,
					});
			return { ...rest, page: await describe(ctx, page, next?.page[0]) };
		},

		/** A version next to the one before it. Null for an unknown one. */
		async compare(
			ctx: QueryCtx,
			workspace: Doc<"workspaces">,
			record: Doc<Table>,
			id: number,
		) {
			const found = await find(ctx, record, id);
			if (!found) return null;
			const { version, before } = found;
			const [described] = await describe(ctx, [version], before);
			const newest = await pageOf(ctx, record, { numItems: 1, cursor: null });
			return {
				...described,
				isCurrent: newest.page[0].id === id,
				after: await show(ctx, workspace, version.doc),
				before: before && (await show(ctx, workspace, before.doc)),
			};
		},

		async restore(
			ctx: AuthedMutationCtx,
			workspace: Doc<"workspaces">,
			record: Doc<Table>,
			id: number,
		) {
			const found = (await find(ctx, record, id)) ?? fail("version_not_found");
			await restore(ctx, workspace, record, found.version.doc);
		},
	};
}
