import { addDays } from "date-fns";
import type { z } from "zod";
import type { workspaceInviteSchema } from "./schemas/invite";

export const inviteExpiry = () => addDays(Date.now(), 7).getTime();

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
