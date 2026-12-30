import { expect, test } from "vitest";
import { inviteExpiry, inviteState } from "./invites";

const past = Date.now() - 1000;
const expiresAt = inviteExpiry();

test.each([
	["open", { expiresAt }],
	["expired", { expiresAt: past }],
	["used", { expiresAt, acceptedAt: past }],
	["used", { expiresAt: past, acceptedAt: past }],
	["revoked", { expiresAt, revokedAt: past }],
	["revoked", { expiresAt: past, revokedAt: past }],
])("is %s with %o", (state, times) => {
	expect(inviteState(times)).toBe(state);
});
