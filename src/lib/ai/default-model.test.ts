import { expect, test } from "vitest";
import type { AiTask, ListedAiProvider } from "../schemas/ai-provider";
import { defaultModel } from "./default-model";

const provider = (id: string, models: Record<string, AiTask[]>) => ({
	_id: id as ListedAiProvider["_id"],
	models: Object.entries(models).map(([id, tasks]) => ({
		id,
		tasks,
		contextWindow: 1000,
		abilities: [],
	})),
});
const first = provider("1", { small: ["chat", "suggestions"] });
const second = provider("2", {
	large: ["chat", "recipeImport"],
	small: ["chat", "suggestions"],
});
const chat = { providerId: second._id, model: "small" };

test("a task follows the chat until it has a model of its own", () => {
	const providers = [first, second];
	expect(defaultModel(providers, { chat }, "suggestions")).toEqual(chat);

	const suggestions = { providerId: first._id, model: "small" };
	expect(defaultModel(providers, { chat, suggestions }, "suggestions")).toEqual(
		suggestions,
	);
});

test("a task never follows the chat to a model that isn't allowed for it", () => {
	expect(defaultModel([first, second], { chat }, "recipeImport")).toEqual({
		providerId: second._id,
		model: "large",
	});
	expect(defaultModel([first], {}, "transcription")).toBeUndefined();
	expect(defaultModel([first], {}, "chat")?.model).toBe("small");
});
