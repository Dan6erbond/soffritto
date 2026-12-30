import { expect, test } from "vitest";
import { z } from "zod";
import { updateSchemaOf } from "./update";

const schema = updateSchemaOf(
	z.object({
		title: z.string().trim().min(1),
		description: z.string().optional(),
		servings: z.number().default(4),
	}),
);

test("leaves out what is missing, without filling in defaults", () => {
	expect(schema.parse({ title: " Soup " })).toEqual({ title: "Soup" });
});

test("null clears a field that may be empty", () => {
	const changes = schema.parse({ description: null });
	// Convex removes a field that is there with the value undefined.
	expect(Object.entries(changes)).toEqual([["description", undefined]]);
});

test("null is refused for a field that is required or has a default", () => {
	expect(schema.safeParse({ title: null }).success).toBe(false);
	expect(schema.safeParse({ servings: null }).success).toBe(false);
});
