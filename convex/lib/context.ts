import type { CurrentUser } from "#/lib/schemas/user";
import type { WorkspaceAccess } from "#/lib/schemas/workspace";
import type { ActionCtx, MutationCtx, QueryCtx } from "../_generated/server";
import type { Archiver, AuditedWriter } from "./audit";

/** What `convex/lib` functions ask for. The builders in functions.ts provide it. */
export type AuthedQueryCtx = QueryCtx & { user: CurrentUser };
export type AuthedMutationCtx = Omit<MutationCtx, "db"> &
	Archiver & {
		db: AuditedWriter;
		/** Fills in nothing. Only for putting an old version back as it was. */
		unauditedDb: MutationCtx["db"];
		user: CurrentUser;
	};

/** What `workspaceAction` provides. */
export type WorkspaceActionCtx = ActionCtx & WorkspaceAccess;

/** For functions that only need the database, whoever asks. */
export type Reader = Pick<QueryCtx, "db">;
/** Also knows who is asking, for records that belong to one person. */
export type AuthedReader = Reader & { user: Pick<CurrentUser, "id"> };
/** Also for the addresses of files. */
export type FileReader = Pick<QueryCtx, "db" | "storage">;
export type Writer = Pick<AuthedMutationCtx, "db">;
/** For the functions that archive a record and bring it back. */
export type ArchiveCtx = Pick<AuthedMutationCtx, "archive" | "restore">;
