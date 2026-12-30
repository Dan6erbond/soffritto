import { zodOutputToConvex } from "convex-helpers/server/zod4";
import { expect, test } from "vitest";
import { z } from "zod";
import { idField } from "./id";

test("an id works in a table and in the JSON Schema of an AI tool", () => {
	const schema = z.object({ recipeId: idField("recipes") });
	expect(zodOutputToConvex(schema).fields.recipeId).toMatchObject({
		kind: "id",
		tableName: "recipes",
	});
	expect(z.toJSONSchema(schema).properties).toEqual({
		recipeId: { type: "string" },
	});
});
