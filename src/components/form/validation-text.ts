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
	file_uploading: m.validation_file_uploading,
	too_many_files: m.validation_too_many_files,
	reason_length: m.validation_reason_length,
	tag_length: m.validation_tag_length,
	tags_too_many: m.validation_tags_too_many,
	text_too_long: m.validation_text_too_long,
	minutes_invalid: m.validation_minutes_invalid,
	url_invalid: m.validation_url_invalid,
	ai_context_window_missing: m.validation_ai_context_window_missing,
	ai_models_missing: m.validation_ai_models_missing,
	ai_models_too_many: m.validation_ai_models_too_many,
};

export function validationText(message: string) {
	return message in texts
		? texts[message as ValidationKey]()
		: m.error_unexpected();
}
