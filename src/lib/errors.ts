import { z } from "zod";
import { localized } from "./schemas/common/localized";

/** Codes that Convex functions throw. The interface turns them into text. */
export const errorCodeSchema = z.enum([
	"not_signed_in",
	"not_allowed",
	"not_admin",
	"user_not_found",
	"last_admin",
	"suspend_self",
	"workspace_not_found",
	"member_not_found",
	"last_owner",
	"ingredient_not_found",
	"ingredient_part_of_itself",
	"recipe_not_found",
	"recipe_in_itself",
	"page_unreachable",
	"page_too_slow",
	"page_not_allowed",
	"page_without_recipe",
	"tag_not_found",
	"tag_exists",
	"invite_not_found",
	"invite_used",
	"invite_revoked",
	"invite_expired",
	"job_running",
	"job_not_found",
	"food_not_found",
	"food_already_linked",
	"photo_invalid",
	"file_invalid",
	"version_not_found",
	"version_outdated",
	"grocery_list_not_found",
	"last_grocery_list",
	"too_many_grocery_lists",
	"grocery_not_found",
	"too_many_groceries",
	"too_many_needs",
	"article_not_found",
	"article_exists",
]);
export type ErrorCode = z.infer<typeof errorCodeSchema>;

const codedErrorSchema = z.object({
	data: z.object({
		code: errorCodeSchema,
		/** The records that the text names. */
		names: z.array(localized(z.string())).optional(),
	}),
});

/** What an error says that one of our Convex functions threw on purpose. */
export function codedErrorOf(error: unknown) {
	return codedErrorSchema.safeParse(error).data?.data;
}

export const errorCodeOf = (error: unknown) => codedErrorOf(error)?.code;
