import { isEqual } from "es-toolkit";
import type { ChatActionType, ListedAction } from "#/lib/schemas/chat";
import { archivableSchema } from "#/lib/schemas/common/archivable";
import {
	type AuditFields,
	auditableSchema,
	type WrittenWith,
} from "#/lib/schemas/common/auditable";
import type { EntityKind } from "#/lib/schemas/entity";
import type { Doc, Id, TableNames } from "../_generated/dataModel";
import type { DatabaseWriter } from "../_generated/server";
import { withAudit } from "./audit";
import { requireRun } from "./chat_runs";
import type { AuthedMutationCtx, AuthedReader, Reader } from "./context";
import { fail } from "./errors";
import { isPartOfOthers } from "./ingredients";
import { isRecipeUsed } from "./recipe_uses";

type ToolCallId = { runId: Id<"chatRuns">; toolCallId: string };
export type ToolCall = ToolCallId & { writtenWith: WrittenWith };

type UndoableTable = "ingredients" | "recipes";

/** The records that tools can change. */
const undoable: {
	[Table in UndoableTable]: {
		kind: EntityKind;
		/** Whether others point to it, so that it can't just go away. */
		isUsed: (ctx: Reader, id: Id<Table>) => Promise<boolean>;
	};
} = {
	ingredients: { kind: "ingredient", isUsed: isPartOfOthers },
	recipes: { kind: "recipe", isUsed: isRecipeUsed },
};
const undoableOf = (table: string) =>
	undoable[table as UndoableTable] as
		| {
				kind: EntityKind;
				isUsed: (ctx: Reader, id: Id<UndoableTable>) => Promise<boolean>;
		  }
		| undefined;

/** The answer that a tool belongs to says which model it was. */
export async function requireToolCall(
	ctx: AuthedReader,
	workspace: Doc<"workspaces">,
	{ runId, toolCallId }: ToolCallId,
): Promise<ToolCall> {
	const { run } = await requireRun(ctx, workspace, runId);
	if (run.finishedAt !== undefined) fail("chat_not_found");
	const provider = await ctx.db.get("aiProviders", run.model.providerId);
	return {
		runId,
		toolCallId,
		writtenWith: {
			provider: provider?.type ?? "",
			model: run.model.model,
			chatId: run.chatId,
		},
	};
}

const isOwnField = (field: string) =>
	!(field in auditableSchema.shape) && !(field in archivableSchema.shape);

function typeOf(value: object): ChatActionType {
	if (!("archivedAt" in value)) return "changed";
	return value.archivedAt === undefined ? "restored" : "archived";
}

/**
 * Keeps the old version of every record that a tool changes, in the same transaction, so
 * that no feature needs code of its own to be undone.
 */
export function withUndo(
	db: DatabaseWriter,
	userId: string,
	{ runId, toolCallId }: ToolCall,
): DatabaseWriter {
	const noted = new Set<string>();
	async function note(
		table: string,
		recordId: string,
		change: Pick<
			Doc<"chatActions">,
			"type" | "fields" | "before" | "changedAt"
		>,
	) {
		// Only undoable tables, and only how it was before the first change counts.
		if (!undoableOf(table) || noted.has(recordId)) return;
		noted.add(recordId);
		await withAudit(db, userId).insert("chatActions", {
			runId,
			toolCallId,
			table,
			recordId,
			...change,
		});
	}
	return {
		get: db.get,
		query: db.query,
		normalizeId: db.normalizeId,
		system: db.system,
		vars: db.vars,
		replace: db.replace,
		delete: db.delete,
		insert: async (table: TableNames, value: AuditFields) => {
			const id = await db.insert(table, value as never);
			await note(table, id, {
				type: "created",
				fields: [],
				changedAt: value.updatedAt,
			});
			return id;
		},
		patch: async (
			table: TableNames,
			id: Id<TableNames>,
			value: AuditFields,
		) => {
			const before = (await db.get(table, id)) as Record<string, unknown>;
			await note(table, id, {
				type: typeOf(value),
				fields: Object.entries(value)
					.filter(([key, now]) => isOwnField(key) && !isEqual(before[key], now))
					.map(([key]) => key),
				before: JSON.stringify(before),
				changedAt: value.updatedAt,
			});
			await db.patch(table, id, value as never);
		},
	} as DatabaseWriter;
}

async function actionsOf(ctx: Reader, { runId, toolCallId }: ToolCallId) {
	const actionsIn = (id: Id<"chatRuns">) =>
		ctx.db
			.query("chatActions")
			.withIndex("by_runId_and_toolCallId", (q) =>
				q.eq("runId", id).eq("toolCallId", toolCallId),
			)
			// A tool that changes several records has a limit far below this.
			.take(500);
	const actions = await actionsIn(runId);
	if (actions.length > 0) return actions;
	// A tool that asked first ran in the answer after the yes, which can take a few tries.
	const later = await ctx.db
		.query("chatRuns")
		.withIndex("by_continues", (q) => q.eq("continues", runId))
		.take(20);
	return (await Promise.all(later.map(({ _id }) => actionsIn(_id)))).flat();
}

export async function listActions(
	ctx: Reader,
	call: ToolCallId,
): Promise<ListedAction[]> {
	return (await actionsOf(ctx, call)).flatMap(
		({ _id, table, recordId, type, fields, undoneAt }) => {
			const kind = undoableOf(table)?.kind;
			return kind ? { _id, kind, recordId, type, fields, undoneAt } : [];
		},
	);
}

/** Puts back everything that a tool call changed, or nothing if one of it can't be. */
export async function undoToolCall(ctx: AuthedMutationCtx, call: ToolCallId) {
	const actions = await actionsOf(ctx, call);
	// The newest first, because it can point to one that was created before it.
	for (const action of actions.reverse()) {
		if (action.undoneAt !== undefined) continue;
		const table = action.table as UndoableTable;
		const id = action.recordId as Id<UndoableTable>;
		const record = await ctx.db.get(table, id);
		if (record?.updatedAt !== action.changedAt) fail("changed_since");
		if (action.before !== undefined) {
			await ctx.unauditedDb.replace(table, id, JSON.parse(action.before));
		} else {
			if (await undoableOf(table)?.isUsed(ctx, id)) fail("still_used");
			await ctx.unauditedDb.delete(table, id);
		}
		await ctx.db.patch("chatActions", action._id, { undoneAt: Date.now() });
	}
}
