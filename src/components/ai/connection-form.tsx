import { ExternalLink } from "#/components/external-link";
import { FormRoot } from "#/components/form/form-root";
import { parsedSubmit } from "#/components/form/submit";
import { useAppForm } from "#/components/form/use-app-form";
import { aiProviders } from "#/lib/ai/providers";
import {
	type AiConnection,
	type AiProviderType,
	aiConnectionInput,
	isOwnServer,
} from "#/lib/schemas/ai-provider";
import { m } from "#/paraglide/messages";

/** The key of a provider, and the address of a server of one's own. */
export function ConnectionForm({
	type,
	baseUrl = "",
	submit,
	onSubmit,
}: {
	type: AiProviderType;
	baseUrl?: string;
	/** What the button says. */
	submit: string;
	onSubmit: (connection: AiConnection) => Promise<unknown>;
}) {
	const { name, link } = aiProviders[type];
	const isServer = isOwnServer(type);
	const form = useAppForm({
		defaultValues: { type, baseUrl, apiKey: "" },
		validators: { onChange: aiConnectionInput },
		onSubmit: parsedSubmit(aiConnectionInput, onSubmit),
	});

	return (
		<FormRoot form={form}>
			{isServer && (
				<form.AppField name="baseUrl">
					{(field) => (
						<field.TextField
							type="url"
							inputMode="url"
							autoComplete="off"
							placeholder="https://ai.example.com/v1"
							label={m.ai_address()}
							description={m.ai_address_hint()}
						/>
					)}
				</form.AppField>
			)}
			<form.AppField name="apiKey">
				{(field) => (
					<field.TextField
						type="password"
						// Browsers would offer to save it as the password of this app.
						autoComplete="new-password"
						label={isServer ? m.ai_key_optional() : m.ai_key()}
						description={m.ai_key_hint()}
					/>
				)}
			</form.AppField>
			<p className="text-sm">
				<ExternalLink href={link}>
					{isServer ? m.ai_server_docs() : m.ai_key_get({ provider: name })}
				</ExternalLink>
			</p>
			<form.SubmitButton>{submit}</form.SubmitButton>
		</FormRoot>
	);
}
