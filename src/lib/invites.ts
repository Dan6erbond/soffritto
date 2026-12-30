import type { z } from "zod";
import type { workspaceInviteSchema } from "./schemas/invite";

const INVITE_LIFETIME = 7 * 24 * 60 * 60 * 1000;

export const inviteExpiry = () => Date.now() + INVITE_LIFETIME;

type InviteTimes = Pick<
	z.infer<typeof workspaceInviteSchema>,
	"expiresAt" | "acceptedAt" | "revokedAt"
>;

/** Only an open invite lets someone join. */
export function inviteState({ expiresAt, acceptedAt, revokedAt }: InviteTimes) {
	if (acceptedAt) return "used";
	if (revokedAt) return "revoked";
	return expiresAt > Date.now() ? "open" : "expired";
}
