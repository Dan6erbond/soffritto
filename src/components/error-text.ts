import { type ErrorCode, errorCodeOf } from "#/lib/errors";
import { m } from "#/paraglide/messages";

export const errorTexts: Record<ErrorCode, () => string> = {
	not_signed_in: m.error_not_signed_in,
	not_allowed: m.error_not_allowed,
	not_admin: m.error_not_admin,
	user_not_found: m.error_user_not_found,
	last_admin: m.error_last_admin,
	suspend_self: m.error_suspend_self,
	workspace_not_found: m.error_workspace_not_found,
	member_not_found: m.error_member_not_found,
	last_owner: m.error_last_owner,
	ingredient_not_found: m.error_ingredient_not_found,
	ingredient_part_of_itself: m.error_ingredient_part_of_itself,
	invite_not_found: m.error_invite_not_found,
	invite_used: m.error_invite_used,
	invite_revoked: m.error_invite_revoked,
	invite_expired: m.error_invite_expired,
	job_running: m.error_job_running,
	job_not_found: m.error_job_not_found,
	food_not_found: m.error_food_not_found,
	food_already_linked: m.error_food_already_linked,
	photo_invalid: m.error_photo_invalid,
	ai_provider_not_found: m.error_ai_provider_not_found,
	ai_model_not_found: m.error_ai_model_not_found,
	ai_key_rejected: m.error_ai_key_rejected,
	ai_address_refused: m.error_ai_address_refused,
	ai_quota_used_up: m.error_ai_quota_used_up,
	ai_answer_failed: m.error_ai_answer_failed,
	ai_answer_interrupted: m.error_ai_answer_interrupted,
	chat_not_found: m.error_chat_not_found,
	chat_answer_running: m.error_chat_answer_running,
	chat_already_answered: m.error_chat_already_answered,
	changed_since: m.error_changed_since,
	still_used: m.error_still_used,
};

/** Turns an error from Convex into text. */
export function errorText(error: unknown) {
	const code = errorCodeOf(error);
	return (code ? errorTexts[code] : m.error_unexpected)();
}
