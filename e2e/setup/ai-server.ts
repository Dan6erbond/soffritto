import { type FixtureMatch, getTextContent, LLMock } from "@copilotkit/aimock";
import { hostName } from "./convex";

/** The only key that the server below takes. */
export const aiKey = "sk-e2e-right-key-1234";

const countTo40 = Array.from(
	{ length: 40 },
	(_, index) => `${index + 1}. Step ${index + 1}\n`,
).join("");

/**
 * Matches a question only while nothing has been said after it. `userMessage` would also
 * match once its answer is continued, or after its tool has run.
 */
const asked = (question: string): FixtureMatch => ({
	predicate: ({ messages }) => {
		const last = messages.at(-1);
		return (
			last?.role === "user" &&
			!!getTextContent(last.content)?.includes(question)
		);
	},
});

/** Stands in for an AI provider with an OpenAI-compatible API and three models. */
export async function serveAi() {
	const ai = new LLMock({
		// Convex calls it from its container.
		host: "0.0.0.0",
		port: 0,
		auth: { apiKeys: [aiKey] },
	});
	ai.on(
		{
			endpoint: "catalog",
			catalogRequest: { provider: "openai", path: "/v1/models" },
		},
		{
			status: 200,
			json: {
				data: [
					{ id: "basil-small", context_length: 32000 },
					{ id: "basil-large" },
					{ id: "whisper-1" },
				],
			},
		},
	);
	addAnswers(ai);
	await ai.start();
	return { url: `http://${hostName}:${ai.port}`, stop: () => ai.stop() };
}

/** The first match answers, so what fits everything comes last. */
function addAnswers(ai: LLMock) {
	ai.on({ systemMessage: "Write a title" }, { content: "Counting steps" });
	ai.on(asked("Break off"), { error: { message: "Broken" }, status: 500 });
	ai.on(
		asked("Count to 40"),
		{ content: countTo40 },
		{ chunkSize: 12, latency: 200 },
	);
	ai.on(
		asked("Never stop"),
		{ content: "on and on ".repeat(2000) },
		{ chunkSize: 10, latency: 100 },
	);
	ai.on(asked("Add saffron"), {
		toolCalls: [
			{
				name: "create_ingredient",
				arguments: {
					name: { en: "Saffron" },
					category: "herbs_and_spices",
				},
			},
		],
	});
	ai.on(asked("Create leek soup"), {
		toolCalls: [
			{
				name: "create_recipe",
				arguments: {
					title: { en: "Leek Soup" },
					description: { en: "A **warm** bowl." },
					servings: 4,
					lines: [
						{
							id: "l1",
							item: {
								newIngredient: {
									name: { en: "Potato" },
									category: "produce",
								},
							},
							amount: { value: 500, unit: "g" },
							isOptional: false,
						},
					],
					steps: [
						{
							id: "s1",
							text: { en: "Simmer the **potatoes** until soft." },
							uses: [{ id: "u1", lineId: "l1" }],
						},
					],
					tags: ["Soup"],
					source: {
						url: "https://example.com/leek-soup",
						author: "Example Kitchen",
					},
				},
			},
		],
	});
	ai.on(asked("Archive "), ({ messages }) => {
		const last = messages.at(-1);
		const id =
			last && getTextContent(last.content)?.match(/Archive (\w+)/)?.[1];
		if (!id) throw new Error("The archive fixture needs an ingredient ID.");
		return {
			toolCalls: [
				{
					name: "archive_ingredients",
					arguments: JSON.stringify({ ingredientIds: [id] }),
				},
			],
		};
	});
	ai.on(asked("Which leek"), {
		toolCalls: [
			{
				name: "ask_user",
				arguments: {
					question: "Green or white?",
					options: [{ label: "The green one" }, { label: "The white one" }],
				},
			},
		],
	});
	ai.on(asked("Suggest something"), {
		content: "Roast it.",
		toolCalls: [{ name: "suggest_reply", arguments: { text: "How long?" } }],
	});
	ai.on(
		{
			predicate: ({ messages }) => {
				const last = messages.at(-1);
				return (
					last?.role === "user" &&
					JSON.stringify(last.content).includes("data:image/")
				);
			},
		},
		{ content: "I see a pot." },
	);
	ai.on(
		{
			predicate: ({ messages }) =>
				messages.some(
					(m) =>
						m.role === "system" &&
						getTextContent(m.content)?.includes("extract a recipe"),
				),
		},
		{
			content: JSON.stringify({
				language: "en",
				title: "AI Tomato Pasta",
				description: "Quick **weeknight** pasta.",
				servings: 2,
				lines: [{ text: "200 g spaghetti" }, { text: "3 tomatoes, chopped" }],
				steps: [{ text: "Boil the spaghetti and toss with **tomatoes**." }],
				tags: ["Quick"],
				minutes: { prep: 5, cook: 15, total: 20 },
			}),
		},
	);
	ai.on({}, { content: "Toast it with **butter**." });
}
