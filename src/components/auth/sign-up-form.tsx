import { useState } from "react";
import { FormRoot } from "#/components/form/form-root";
import { parsedSubmit } from "#/components/form/submit";
import { useAppForm } from "#/components/form/use-app-form";
import { FieldError } from "#/components/ui/field";
import { authClient } from "#/lib/auth-client";
import { openAfterSignIn } from "#/lib/redirect";
import { signUpRequestSchema, signUpSchema } from "#/lib/schemas/user";
import { m } from "#/paraglide/messages";
import { authErrorText } from "./auth-error-text";

/** Creates an account, signs in with it and opens `redirect`. */
export function SignUpForm({ redirect }: { redirect?: string }) {
	const [error, setError] = useState<string>();
	const form = useAppForm({
		defaultValues: { username: "", email: "", password: "" },
		validators: { onChange: signUpSchema },
		onSubmit: parsedSubmit(signUpRequestSchema, async (account) => {
			setError(undefined);
			const { error } = await authClient.signUp.email(account);
			if (error) setError(authErrorText(error.code));
			else openAfterSignIn(redirect);
		}),
	});

	return (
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
			<form.SubmitButton>{m.signup_submit()}</form.SubmitButton>
		</FormRoot>
	);
}
