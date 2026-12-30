import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { useEffect } from "react";
import { meQuery } from "#/hooks/use-me";
import { errorCodeOf } from "#/lib/errors";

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
	component: SignedIn,
});

function SignedIn() {
	const { error } = useQuery(meQuery);
	const isSignedOut = errorCodeOf(error) === "not_signed_in";

	// Someone was suspended, or signed out in another tab. What the page has loaded would
	// stay on the screen. Loading it anew leads to the sign-in page.
	useEffect(() => {
		if (isSignedOut) window.location.reload();
	}, [isSignedOut]);

	return isSignedOut ? null : <Outlet />;
}
