import type { Reader } from "#/lib/schemas/chat";

/** What the AI always knows. Short, because it's sent with every call. */
export function contextBlock({
	workspace,
	members,
	asker,
	reader: { language, timeZone },
}: {
	workspace: string;
	members: string[];
	asker: string;
	reader: Reader;
}) {
	const today = new Intl.DateTimeFormat("en", {
		dateStyle: "full",
		timeZone,
	}).format(new Date());
	const facts = {
		Today: today,
		Workspace: workspace,
		Members: members.join(", "),
		"Asking now": asker,
		"Language of their app": language,
	};
	return Object.entries(facts)
		.map(([name, value]) => `${name}: ${value}`)
		.join("\n");
}
