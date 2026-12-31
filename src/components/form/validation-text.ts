import type { ValidationKey } from "#/lib/schemas/common/validation";
import { m } from "#/paraglide/messages";

const texts: Record<ValidationKey, () => string> = {
	username_length: m.validation_username_length,
	username_characters: m.validation_username_characters,
	email_invalid: m.validation_email_invalid,
	password_length: m.validation_password_length,
	required: m.validation_required,
	workspace_name_length: m.validation_workspace_name_length,
	reason_length: m.validation_reason_length,
};

export function validationText(message: string) {
	return message in texts
		? texts[message as ValidationKey]()
		: m.error_unexpected();
}
