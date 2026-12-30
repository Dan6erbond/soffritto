import type { GenericDataModel } from "convex/server";
import { zid } from "convex-helpers/server/zod4";

/**
 * The id of a record, for tables, arguments and forms. Also has the JSON Schema
 * form that AI tools need, which `zid` lacks.
 */
export function idField<Table extends string>(table: Table) {
	const id = zid<GenericDataModel, Table>(table);
	id._zod.toJSONSchema = () => ({ type: "string" });
	return id;
}
