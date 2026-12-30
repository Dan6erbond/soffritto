import type { PublicUser } from "#/lib/schemas/user";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { AuditedWriter } from "./audit";

/** What `convex/lib` functions ask for. The builders in functions.ts provide it. */
export type AuthedQueryCtx = QueryCtx & { user: PublicUser };
export type AuthedMutationCtx = Omit<MutationCtx, "db"> & {
	db: AuditedWriter;
	user: PublicUser;
};
