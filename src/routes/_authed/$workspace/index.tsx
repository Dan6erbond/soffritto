import { createFileRoute } from "@tanstack/react-router";
import { Page } from "#/components/page";
import { useMe } from "#/hooks/use-me";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute("/_authed/$workspace/")({
	component: Start,
});

function Start() {
	const { username } = useMe();

	return (
		<Page title={m.home_greeting({ username })}>
			<p className="text-lg text-muted-foreground">{m.home_intro()}</p>
		</Page>
	);
}
