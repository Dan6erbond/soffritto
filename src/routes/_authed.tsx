import { createFileRoute, redirect } from "@tanstack/react-router";

/** Everything under _authed/ needs a signed-in user. Convex checks again in each function. */
export const Route = createFileRoute("/_authed")({
	beforeLoad: ({ context, location }) => {
		if (!context.token) {
			throw redirect({
				to: "/login",
				search: { redirect: location.href === "/" ? undefined : location.href },
			});
		}
	},
});
