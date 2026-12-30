import { createFileRoute, Link } from "@tanstack/react-router";
import { SignUpForm } from "#/components/auth/sign-up-form";
import { FocusedPage } from "#/components/focused-page";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute("/_guest/signup")({
	component: SignUp,
});

function SignUp() {
	const search = Route.useSearch();

	return (
		<FocusedPage
			title={m.signup_title()}
			footer={
				<>
					{m.signup_has_account()}
					<Link to="/login" search={search} className="underline">
						{m.login_title()}
					</Link>
				</>
			}
		>
			<SignUpForm redirect={search.redirect} />
		</FocusedPage>
	);
}
