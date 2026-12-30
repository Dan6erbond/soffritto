import { ConvexError } from "convex/values";
import type { ErrorCode } from "#/lib/errors";

export function fail(code: ErrorCode): never {
	throw new ConvexError({ code });
}
