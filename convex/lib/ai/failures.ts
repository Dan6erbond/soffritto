import type { StreamChunk } from "@tanstack/ai";
import { z } from "zod";
import { type ErrorCode, errorCodeOf } from "#/lib/errors";

const codeOfStatus: Record<number, ErrorCode> = {
	401: "ai_key_rejected",
	402: "ai_quota_used_up",
	403: "ai_key_rejected",
	404: "ai_model_not_found",
	429: "ai_quota_used_up",
};

const failedSchema = z.object({
	type: z.literal("RUN_ERROR"),
	metadata: z.object({ tanstack: z.object({ status: z.number() }) }),
});

/** Why a provider gave no answer. Undefined for every other chunk of a stream. */
export function failureOf(chunk: StreamChunk): ErrorCode | undefined {
	if (chunk.type !== "RUN_ERROR") return;
	// A provider's own text can hold a part of the key, so nobody gets to see it.
	const { data } = failedSchema.safeParse(chunk);
	const status = data?.metadata.tanstack.status ?? 0;
	return codeOfStatus[status] ?? "ai_answer_failed";
}

export const codeOfFailure = (error: unknown): ErrorCode =>
	errorCodeOf(error) ?? "ai_answer_failed";
