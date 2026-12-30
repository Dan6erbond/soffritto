import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { authErrorText } from "#/components/auth/auth-error-text";
import { FocusedPage } from "#/components/focused-page";
import { FormRoot } from "#/components/form/form-root";
import { parsedSubmit } from "#/components/form/submit";
import { useAppForm } from "#/components/form/use-app-form";
import { FieldError } from "#/components/ui/field";
import { authClient } from "#/lib/auth-client";
import { openAfterSignIn, redirectSearchSchema } from "#/lib/redirect";
import { signInSchema } from "#/lib/schemas/user";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute("/login")({
	validateSearch: redirectSearchSchema,
	beforeLoad: ({ context, search }) => {
		if (context.token) throw redirect({ href: search.redirect ?? "/" });
	},
	component: Login,
});

function Login() {
	const search = Route.useSearch();
	const [error, setError] = useState<string>();
	const form = useAppForm({
		defaultValues: { username: "", password: "" },
		validators: { onChange: signInSchema },
		onSubmit: parsedSubmit(signInSchema, async (account) => {
			setError(undefined);
			const { error } = await authClient.signIn.username(account);
			if (error) setError(authErrorText(error.code));
			else openAfterSignIn(search.redirect);
		}),
	});

	return (
		<FocusedPage
			title={m.login_title()}
			footer={
				<>
					{m.login_no_account()}
					<Link to="/signup" search={search} className="underline">
						{m.signup_title()}
					</Link>
				</>
			}
		>
			<FormRoot form={form}>
				<form.AppField name="username">
					{(field) => (
						<field.TextField
							label={m.field_username()}
							autoComplete="username"
							autoCapitalize="none"
						/>
					)}
				</form.AppField>
				<form.AppField name="password">
					{(field) => (
						<field.TextField
							label={m.field_password()}
							type="password"
							autoComplete="current-password"
						/>
					)}
				</form.AppField>
				{error && <FieldError>{error}</FieldError>}
				<form.SubmitButton>{m.login_submit()}</form.SubmitButton>
			</FormRoot>
		</FocusedPage>
	);
}
