import { randomBytes } from "node:crypto";
import { test as base, expect } from "@playwright/test";

export { expect };

/** Details for an account that no other test uses. */
export function newAccount() {
	const username = `cook_${randomBytes(6).toString("hex")}`;
	return {
		username,
		email: `${username}@example.com`,
		password: "correct-horse-battery",
	};
}

type Fixtures = {
	/** A new user of this test's own, already signed in on `page`. */
	user: ReturnType<typeof newAccount>;
};

export const test = base.extend<Fixtures>({
	user: async ({ context, baseURL }, use) => {
		const account = newAccount();
		// The context shares its cookies with the page, so this signs the page in.
		const response = await context.request.post("/api/auth/sign-up/email", {
			headers: { Origin: baseURL ?? "" },
			data: { ...account, name: account.username },
		});
		expect(response.ok(), await response.text()).toBe(true);
		await use(account);
	},
});
