import { createFileRoute, redirect } from "@tanstack/react-router";
import { SignUpForm } from "#/components/auth/sign-up-form";
import { FocusedPage } from "#/components/focused-page";
import { isSetUpQuery } from "#/hooks/use-instance";
import { adminLink } from "#/lib/links";
import { m } from "#/paraglide/messages";

/** Creates the first account of a new instance. Convex makes it an admin. */
export const Route = createFileRoute("/setup")({
	beforeLoad: async ({ context }) => {
		const isSetUp = await context.queryClient.ensureQueryData(isSetUpQuery);
		if (isSetUp) throw redirect({ to: "/" });
	},
	component: Setup,
});

function Setup() {
	return (
		<FocusedPage title={m.setup_title()}>
			<div className="flex flex-col gap-6">
				<p>{m.setup_text()}</p>
				<SignUpForm redirect={adminLink.to} />
			</div>
		</FocusedPage>
	);
}
