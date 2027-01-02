/**
 * Schema messages are keys, not text, because Convex uses the same schemas and
 * does not know the reader's language. The form fields translate them.
 */
export type ValidationKey =
	| "username_length"
	| "username_characters"
	| "email_invalid"
	| "password_length"
	| "required"
	| "workspace_name_length"
	| "number_invalid"
	| "food_name_length"
	| "nutrition_too_high"
	| "measure_unknown"
	| "measure_circular"
	| "photo_uploading"
	| "file_uploading"
	| "too_many_files"
	| "reason_length"
	| "tag_length"
	| "tags_too_many"
	| "text_too_long"
	| "minutes_invalid"
	| "url_invalid"
	| "ai_context_window_missing"
	| "ai_models_missing"
	| "ai_models_too_many";

export const validationKey = (key: ValidationKey) => key;
