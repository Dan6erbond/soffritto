import { convexQuery } from "@convex-dev/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import LocaleSwitcher from "#/components/LocaleSwitcher";
import { Logo } from "#/components/Logo";
import ThemeSwitcher from "#/components/ThemeSwitcher";
import { Button } from "#/components/ui/button";
import { authClient } from "#/lib/auth-client";
import { openLogin } from "#/lib/redirect";
import { m } from "#/paraglide/messages";
import { api } from "../../../convex/_generated/api";

const meQuery = convexQuery(api.users.me, {});

export const Route = createFileRoute("/_authed/")({
	loader: ({ context }) => context.queryClient.ensureQueryData(meQuery),
	component: Home,
});

function Home() {
	const { data: user } = useSuspenseQuery(meQuery);

	return (
		<main className="mx-auto flex max-w-2xl flex-col items-start gap-4 p-8">
			<Logo />
			<h1 className="text-4xl font-semibold tracking-tight">
				{m.home_greeting({ username: user.username })}
			</h1>
			<p className="text-lg text-muted-foreground">{m.home_intro()}</p>
			<Button
				variant="outline"
				onClick={async () => {
					const { error } = await authClient.signOut();
					if (!error) openLogin();
				}}
			>
				{m.sign_out()}
			</Button>
			<div className="flex flex-wrap gap-6">
				<LocaleSwitcher />
				<ThemeSwitcher />
			</div>
		</main>
	);
}
