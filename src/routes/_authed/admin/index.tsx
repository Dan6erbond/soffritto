import { createFileRoute } from "@tanstack/react-router";
import { LinkCard, StretchedLink } from "#/components/lists/stretched-link";
import { Page } from "#/components/page";
import { CardDescription, CardHeader, CardTitle } from "#/components/ui/card";
import { adminFoodsLink, usersLink } from "#/lib/links";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute("/_authed/admin/")({
	component: Admin,
});

const places = [
	{
		link: { to: adminFoodsLink.to },
		title: m.foods_title,
		hint: m.foods_hint,
	},
	{ link: usersLink, title: m.users_title, hint: m.users_hint },
];

function Admin() {
	return (
		<Page title={m.admin_title()}>
			<p>{m.admin_text()}</p>
			{places.map(({ link, title, hint }) => (
				<LinkCard key={link.to}>
					<CardHeader>
						<CardTitle>
							<StretchedLink {...link}>{title()}</StretchedLink>
						</CardTitle>
						<CardDescription>{hint()}</CardDescription>
					</CardHeader>
				</LinkCard>
			))}
		</Page>
	);
}
