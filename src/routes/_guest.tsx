import { createFileRoute, redirect } from "@tanstack/react-router";
import { isSetUpQuery } from "#/hooks/use-instance";
import { redirectSearchSchema } from "#/lib/redirect";

/** Everything under _guest/ is for people who aren't signed in yet. */
export const Route = createFileRoute("/_guest")({
	validateSearch: redirectSearchSchema,
	beforeLoad: async ({ context, search }) => {
		if (context.token) throw redirect({ href: search.redirect ?? "/" });
		const isSetUp = await context.queryClient.ensureQueryData(isSetUpQuery);
		if (!isSetUp) throw redirect({ to: "/setup" });
	},
});
