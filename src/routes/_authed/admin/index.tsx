import { createFileRoute } from "@tanstack/react-router";
import { LinkCard, StretchedLink } from "#/components/lists/stretched-link";
import { Page } from "#/components/page";
import { CardDescription, CardHeader, CardTitle } from "#/components/ui/card";
import { usersLink } from "#/lib/links";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute("/_authed/admin/")({
	component: Admin,
});

function Admin() {
	return (
		<Page title={m.admin_title()}>
			<p>{m.admin_text()}</p>
			<LinkCard>
				<CardHeader>
					<CardTitle>
						<StretchedLink {...usersLink}>{m.users_title()}</StretchedLink>
					</CardTitle>
					<CardDescription>{m.users_hint()}</CardDescription>
				</CardHeader>
			</LinkCard>
		</Page>
	);
}
