import {
	type MigrationFunctionReference,
	Migrations,
	runToCompletion,
} from "@convex-dev/migrations";
import { components } from "../_generated/api";
import type { DataModel } from "../_generated/dataModel";
import type { ActionCtx } from "../_generated/server";
import { migrationMutation } from "./functions";
import type { tables } from "./search";

export const migrations = new Migrations<DataModel>(components.migrations, {
	internalMutation: migrationMutation,
});

/**
 * A migration that runs the triggers of every record in a table, such as those that
 * count and make it searchable.
 */
export const runTriggers = (table: (typeof tables)[number]) =>
	migrations.define({
		table,
		migrateOne: ({ db }, { _id }) => db.patch(_id, {}),
	});

/** Runs those that haven't run yet, one after the other, and fails if one fails. */
export async function runMigrations(
	ctx: ActionCtx,
	all: MigrationFunctionReference[],
) {
	for (const migration of all) {
		await runToCompletion(ctx, components.migrations, migration);
	}
}
