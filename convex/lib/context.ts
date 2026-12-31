import type { PublicUser } from "#/lib/schemas/user";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Archiver, AuditedWriter } from "./audit";

/** What `convex/lib` functions ask for. The builders in functions.ts provide it. */
export type AuthedQueryCtx = QueryCtx & { user: PublicUser };
export type AuthedMutationCtx = Omit<MutationCtx, "db"> &
	Archiver & {
		db: AuditedWriter;
		user: PublicUser;
	};

/** For functions that only need the database, whoever asks. */
export type Reader = Pick<QueryCtx, "db">;
export type Writer = Pick<AuthedMutationCtx, "db">;
/** For the functions that archive a record and bring it back. */
export type ArchiveCtx = Pick<AuthedMutationCtx, "archive" | "restore">;
