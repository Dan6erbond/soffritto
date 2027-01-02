import { ConvexError } from "convex/values";
import type { ErrorCode } from "#/lib/errors";
import type { Localized } from "#/lib/schemas/common/localized";

/** `names` are those of the records that the text of this error names. */
export function fail(code: ErrorCode, names?: Localized<string>[]): never {
	throw new ConvexError(names ? { code, names } : { code });
}
