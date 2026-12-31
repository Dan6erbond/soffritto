import { expect, test } from "vitest";
import { api } from "./_generated/api";
import { setupConvex, signUp } from "./test.setup";

test("me refuses when nobody is signed in", async () => {
	const t = setupConvex();
	await signUp(t, "anna");

	await expect(t.query(api.users.me)).rejects.toThrow("not_signed_in");
});

test("me returns the signed-in user, without the private fields", async () => {
	const t = setupConvex();
	const anna = await signUp(t, "Anna");
	await signUp(t, "ben");

	expect(await anna.query(api.users.me)).toEqual({
		id: expect.any(String),
		username: "Anna",
		role: "admin",
	});
});
