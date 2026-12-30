import type { CurrentUser } from "#/lib/schemas/user";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { AuditedWriter } from "./audit";

/** What `convex/lib` functions ask for. The builders in functions.ts provide it. */
export type AuthedQueryCtx = QueryCtx & { user: CurrentUser };
export type AuthedMutationCtx = Omit<MutationCtx, "db"> & {
	db: AuditedWriter;
	user: CurrentUser;
};

/** For functions that only need the database, whoever asks. */
export type Reader = Pick<QueryCtx, "db">;
export type Writer = Pick<AuthedMutationCtx, "db">;
