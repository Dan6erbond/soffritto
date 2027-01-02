import { Link } from "@tanstack/react-router";
import { MessageCircle } from "lucide-react";
import { Page } from "#/components/page";
import { buttonVariants } from "#/components/ui/button";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "#/components/ui/empty";
import { useMembers } from "#/hooks/use-members";
import { useWorkspace } from "#/hooks/use-workspace";
import { aiLink } from "#/lib/links";
import { can } from "#/lib/permissions";
import { m } from "#/paraglide/messages";
import { getLocale } from "#/paraglide/runtime";

/** Instead of a chat, while the workspace has no model for it. */
export function NoChatModel() {
	const workspace = useWorkspace();
	const canConnect = can(workspace.role, "ai.manage");

	return (
		<Page title={m.chat_title()}>
			<Empty>
				<EmptyHeader>
					<EmptyMedia variant="icon">
						<MessageCircle />
					</EmptyMedia>
					<EmptyTitle>{m.chat_no_model()}</EmptyTitle>
					<EmptyDescription>
						{canConnect ? m.chat_no_model_owner() : <AskOwners />}
					</EmptyDescription>
				</EmptyHeader>
				{canConnect && (
					<EmptyContent>
						<Link {...aiLink(workspace)} className={buttonVariants()}>
							{m.chat_connect()}
						</Link>
					</EmptyContent>
				)}
			</Empty>
		</Page>
	);
}

function AskOwners() {
	const owners = useMembers()
		.filter(({ role }) => role === "owner")
		.map(({ username }) => username);
	const names = new Intl.ListFormat(getLocale(), { type: "disjunction" });
	return m.chat_no_model_member({ owners: names.format(owners) });
}
