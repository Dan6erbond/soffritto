import { NoOp } from "convex-helpers/server/customFunctions";
import { zCustomQuery } from "convex-helpers/server/zod4";
import { query } from "./_generated/server";

/**
 * A query on the tables of Better Auth. Only our own functions can call it, not the
 * browser, so the function that calls it has to check who is asking.
 */
export const authTablesQuery = zCustomQuery(query, NoOp);
