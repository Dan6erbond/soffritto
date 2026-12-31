import { z } from "zod";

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
	"invite_not_found",
	"invite_used",
	"invite_revoked",
	"invite_expired",
	"job_running",
	"job_not_found",
	"food_not_found",
	"food_already_linked",
	"photo_invalid",
	"ai_provider_not_found",
	"ai_model_not_found",
	"ai_key_rejected",
	"ai_address_refused",
	"ai_quota_used_up",
	"ai_answer_failed",
	"ai_answer_interrupted",
	"chat_not_found",
	"chat_answer_running",
	"chat_already_answered",
	"changed_since",
	"still_used",
]);
export type ErrorCode = z.infer<typeof errorCodeSchema>;

const codedErrorSchema = z.object({
	data: z.object({ code: errorCodeSchema }),
});

/** The code of an error that one of our Convex functions threw on purpose. */
export function errorCodeOf(error: unknown) {
	return codedErrorSchema.safeParse(error).data?.data.code;
}
