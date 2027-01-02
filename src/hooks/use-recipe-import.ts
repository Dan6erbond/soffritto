import { convexQuery, useConvexAction } from "@convex-dev/react-query";
import { StreamProcessor } from "@tanstack/ai/client";
import {
	useMutation,
	useQuery as useTanStackQuery,
} from "@tanstack/react-query";
import { useQuery } from "convex/react";
import { useEffect, useRef, useState } from "react";
import type { z } from "zod";
import { parseChunks } from "#/lib/chats";
import type { ModelChoice } from "#/lib/schemas/ai-provider";
import type { startRecipeImportSchema } from "#/lib/schemas/recipe-draft";
import { api } from "#convex/api";
import type { Id } from "#convex/dataModel";
import { useSave } from "./use-save";
import { useWorkspace } from "./use-workspace";

/** The models configured for AI recipe import in this workspace. */
export function useRecipeImportModels() {
	const { _id: workspaceId } = useWorkspace();
	const { data = [] } = useTanStackQuery(
		convexQuery(api.aiProviders.offered, {
			workspaceId,
			feature: "recipeImport",
		}),
	);
	return data;
}

/** Extracts the accumulated assistant text from a streaming `chatRuns` run. */
function useStreamedText(runId: Id<"chatRuns"> | undefined) {
	const { _id: workspaceId } = useWorkspace();
	const [processor, setProcessor] = useState(() => new StreamProcessor());
	const [text, setText] = useState("");
	const [after, setAfter] = useState(0);
	const processed = useRef(0);
	const activeRun = useRef(runId);

	if (activeRun.current !== runId) {
		activeRun.current = runId;
		processed.current = 0;
		setProcessor(new StreamProcessor());
		setText("");
		setAfter(0);
	}

	const pieces = useQuery(
		api.chatRuns.pieces,
		runId ? { workspaceId, runId, after } : "skip",
	);

	useEffect(() => {
		if (!pieces || pieces.length === 0) return;
		for (const { number, chunks } of pieces) {
			if (number <= processed.current) continue;
			for (const chunk of parseChunks(chunks)) processor.processChunk(chunk);
			processed.current = number;
		}
		const content = processor
			.getMessages()
			.filter(({ role }) => role === "assistant")
			.flatMap(({ parts }) =>
				parts.flatMap((part) => (part.type === "text" ? [part.content] : [])),
			)
			.join("");
		setText(content);
		setAfter(processed.current);
	}, [pieces, processor]);

	return text;
}

/** Starts, watches, stops, and retries an AI recipe import. */
export function useRecipeImport(importId: Id<"chats"> | undefined) {
	const { _id: workspaceId } = useWorkspace();
	const importDoc = useQuery(
		api.recipeImports.get,
		importId ? { workspaceId, importId } : "skip",
	);
	const runningId =
		importDoc?.lastRun && importDoc.lastRun.finishedAt === undefined
			? importDoc.lastRun._id
			: undefined;
	const streamedText = useStreamedText(runningId);

	const startMutation = useSave(api.recipeImports.start);
	const retryMutation = useSave(api.recipeImports.retry);
	const stopMutation = useSave(api.chatRuns.stop);
	const runImport = useConvexAction(api.recipeImportAnswers.run);
	const readPageText = useConvexAction(api.recipes.readPageText);

	const launchRun = (runId: Id<"chatRuns">) => {
		runImport({ workspaceId, runId }).catch(() => {
			// The run settles its own error state so the UI shows it.
		});
	};

	const start = async (
		args: z.input<typeof startRecipeImportSchema>,
	): Promise<Id<"chats">> => {
		const started = await startMutation.mutateAsync({ workspaceId, ...args });
		launchRun(started.runId);
		return started.importId;
	};

	const startFromUrl = useMutation({
		mutationFn: async ({
			url,
			model,
		}: {
			url: string;
			model?: ModelChoice;
		}) => {
			const page = await readPageText({ workspaceId, url });
			return start({ text: page.text, sourceUrl: page.url, model });
		},
	});

	const retry = async (id: Id<"chats">, model?: ModelChoice) => {
		const started = await retryMutation.mutateAsync({
			workspaceId,
			importId: id,
			model,
		});
		launchRun(started.runId);
		return started.importId;
	};

	const stop = (runId: Id<"chatRuns">) =>
		stopMutation.mutateAsync({ workspaceId, runId });

	return {
		importDoc,
		streamedText,
		isRunning: runningId !== undefined,
		isStarting:
			startMutation.isPending ||
			retryMutation.isPending ||
			startFromUrl.isPending,
		isStopping: stopMutation.isPending,
		start,
		startFromUrl,
		retry,
		stop,
	};
}
