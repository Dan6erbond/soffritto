import { convexQuery } from "@convex-dev/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import LocaleSwitcher from "#/components/LocaleSwitcher";
import { Logo } from "#/components/Logo";
import ThemeSwitcher from "#/components/ThemeSwitcher";
import { m } from "#/paraglide/messages";
import { api } from "../../convex/_generated/api";

const statusQuery = convexQuery(api.status.get, {});

export const Route = createFileRoute("/")({
	loader: ({ context }) => context.queryClient.ensureQueryData(statusQuery),
	component: Home,
});

function Home() {
	const { data: status } = useSuspenseQuery(statusQuery);

	return (
		<main className="mx-auto flex max-w-2xl flex-col gap-4 p-8">
			<h1>
				<Logo />
			</h1>
			<p className="text-lg text-muted-foreground">{m.home_intro()}</p>
			{status.ok && <p>{m.convex_connected()}</p>}
			<div className="flex flex-wrap gap-6">
				<LocaleSwitcher />
				<ThemeSwitcher />
			</div>
		</main>
	);
}
