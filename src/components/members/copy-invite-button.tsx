import { useRouter } from "@tanstack/react-router";
import { CopyButton } from "#/components/copy-button";
import { inviteLink } from "#/lib/links";
import type { ListedInvite } from "#/lib/schemas/invite";
import { m } from "#/paraglide/messages";

/** The whole address of the page that an invite opens, for sending it to someone. */
export function useInviteUrl({ token }: Pick<ListedInvite, "token">) {
	const router = useRouter();
	return router.origin + router.buildLocation(inviteLink({ token })).href;
}

export function CopyInviteButton({ token }: Pick<ListedInvite, "token">) {
	return (
		<CopyButton text={useInviteUrl({ token })}>{m.invite_copy()}</CopyButton>
	);
}
