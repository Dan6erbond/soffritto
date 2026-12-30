import { createFileRoute } from "@tanstack/react-router";
import { Page } from "#/components/page";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute("/_authed/admin/")({
	component: Admin,
});

function Admin() {
	return (
		<Page title={m.admin_title()}>
			<p>{m.admin_text()}</p>
		</Page>
	);
}
