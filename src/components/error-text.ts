import { codedErrorOf, type ErrorCode } from "#/lib/errors";
import { pickLanguage } from "#/lib/schemas/common/localized";
import { m } from "#/paraglide/messages";
import { getLocale } from "#/paraglide/runtime";

/** The names of the records that an error is about, as in "Eggs Benedict › Hollandaise". */
type ErrorInputs = { names?: string };

export const errorTexts: Record<ErrorCode, (inputs?: ErrorInputs) => string> = {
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
	recipe_not_found: m.error_recipe_not_found,
	recipe_in_itself: ({ names } = {}) =>
		names
			? m.error_recipe_in_itself_through({ names })
			: m.error_recipe_in_itself(),
	page_unreachable: m.error_page_unreachable,
	page_too_slow: m.error_page_too_slow,
	page_not_allowed: m.error_page_not_allowed,
	page_without_recipe: m.error_page_without_recipe,
	tag_not_found: m.error_tag_not_found,
	tag_exists: m.error_tag_exists,
	invite_not_found: m.error_invite_not_found,
	invite_used: m.error_invite_used,
	invite_revoked: m.error_invite_revoked,
	invite_expired: m.error_invite_expired,
	job_running: m.error_job_running,
	job_not_found: m.error_job_not_found,
	food_not_found: m.error_food_not_found,
	food_already_linked: m.error_food_already_linked,
	photo_invalid: m.error_photo_invalid,
	file_invalid: m.error_file_invalid,
	version_not_found: m.error_version_not_found,
	version_outdated: m.error_version_outdated,
	grocery_list_not_found: m.error_grocery_list_not_found,
	last_grocery_list: m.error_last_grocery_list,
	too_many_grocery_lists: m.error_too_many_grocery_lists,
	grocery_not_found: m.error_grocery_not_found,
	too_many_groceries: m.error_too_many_groceries,
	too_many_needs: m.error_too_many_needs,
	article_not_found: m.error_article_not_found,
	article_exists: m.error_article_exists,
};

/** Turns an error from Convex into text. */
export function errorText(error: unknown) {
	const coded = codedErrorOf(error);
	if (!coded) return m.error_unexpected();
	const names = coded.names?.map(
		(name) => pickLanguage(name, getLocale())?.value,
	);
	return errorTexts[coded.code]({ names: names?.join(" › ") });
}
