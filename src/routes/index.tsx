import { convexQuery } from "@convex-dev/react-query";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import LocaleSwitcher from "#/components/LocaleSwitcher";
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
			<h1 className="text-4xl font-bold">Soffritto</h1>
			<p className="text-lg">{m.home_intro()}</p>
			{status.ok && <p>{m.convex_connected()}</p>}
			<LocaleSwitcher />
		</main>
	);
}
