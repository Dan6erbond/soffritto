import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { AuthCard } from "#/components/auth/auth-card";
import { authErrorText } from "#/components/auth/auth-error-text";
import { parsedSubmit } from "#/components/form/parsed-submit";
import { useAppForm } from "#/components/form/use-app-form";
import { FieldError, FieldGroup } from "#/components/ui/field";
import { authClient } from "#/lib/auth-client";
import { openAfterSignIn, redirectSearchSchema } from "#/lib/redirect";
import { signUpRequestSchema, signUpSchema } from "#/lib/schemas/user";
import { m } from "#/paraglide/messages";

export const Route = createFileRoute("/signup")({
	validateSearch: redirectSearchSchema,
	beforeLoad: ({ context, search }) => {
		if (context.token) throw redirect({ href: search.redirect ?? "/" });
	},
	component: SignUp,
});

function SignUp() {
	const search = Route.useSearch();
	const [error, setError] = useState<string>();
	const form = useAppForm({
		defaultValues: { username: "", email: "", password: "" },
		validators: { onChange: signUpSchema },
		onSubmit: parsedSubmit(signUpRequestSchema, async (account) => {
			setError(undefined);
			const { error } = await authClient.signUp.email(account);
			if (error) setError(authErrorText(error.code));
			else openAfterSignIn(search.redirect);
		}),
	});

	return (
		<AuthCard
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
			<form
				method="post"
				noValidate
				onSubmit={(event) => {
					event.preventDefault();
					void form.handleSubmit();
				}}
			>
				<FieldGroup>
					<form.AppField name="username">
						{(field) => (
							<field.TextField
								label={m.field_username()}
								autoComplete="username"
								autoCapitalize="none"
							/>
						)}
					</form.AppField>
					<form.AppField name="email">
						{(field) => (
							<field.TextField
								label={m.field_email()}
								type="email"
								autoComplete="email"
							/>
						)}
					</form.AppField>
					<form.AppField name="password">
						{(field) => (
							<field.TextField
								label={m.field_password()}
								type="password"
								autoComplete="new-password"
							/>
						)}
					</form.AppField>
					{error && <FieldError>{error}</FieldError>}
					<form.AppForm>
						<form.SubmitButton>{m.signup_submit()}</form.SubmitButton>
					</form.AppForm>
				</FieldGroup>
			</form>
		</AuthCard>
	);
}
