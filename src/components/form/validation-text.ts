import type { ValidationKey } from "#/lib/schemas/common/validation";
import { m } from "#/paraglide/messages";

const texts: Record<ValidationKey, () => string> = {
	username_length: m.validation_username_length,
	username_characters: m.validation_username_characters,
	email_invalid: m.validation_email_invalid,
	password_length: m.validation_password_length,
	required: m.validation_required,
	workspace_name_length: m.validation_workspace_name_length,
	number_invalid: m.validation_number_invalid,
	food_name_length: m.validation_food_name_length,
	nutrition_too_high: m.validation_nutrition_too_high,
	measure_unknown: m.validation_measure_unknown,
	measure_circular: m.validation_measure_circular,
	photo_uploading: m.validation_photo_uploading,
	reason_length: m.validation_reason_length,
};

export function validationText(message: string) {
	return message in texts
		? texts[message as ValidationKey]()
		: m.error_unexpected();
}
