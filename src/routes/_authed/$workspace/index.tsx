import { convexQuery } from "@convex-dev/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Page } from "#/components/page";
import { m } from "#/paraglide/messages";
import { api } from "../../../../convex/_generated/api";

const meQuery = convexQuery(api.users.me, {});

export const Route = createFileRoute("/_authed/$workspace/")({
	loader: async ({ context }) => {
		await context.queryClient.ensureQueryData(meQuery);
	},
	component: Start,
});

function Start() {
	const { data: user } = useSuspenseQuery(meQuery);

	return (
		<Page title={m.home_greeting({ username: user.username })}>
			<p className="text-lg text-muted-foreground">{m.home_intro()}</p>
		</Page>
	);
}
