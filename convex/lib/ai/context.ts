import type { Sent } from "#/lib/schemas/chat";
import type { ImportTags } from "#/lib/schemas/tag";

/**
 * What the AI always knows. Only what stays the same between two messages, because a
 * provider charges less for a beginning that it has read before.
 */
export const contextBlock = ({
	workspace,
	members,
	importTags,
}: {
	workspace: string;
	members: string[];
	importTags: ImportTags;
}) =>
	[
		`Workspace: ${workspace}`,
		`Members: ${members.join(", ")}`,
		...(importTags === "existing"
			? [
					"Tags: Only use existing tags is enabled. Be careful when adding new tags, make sure they align with the workspace conventions.",
				]
			: []),
	].join("\n");

/** Goes before each message of a person. Always the same for the same message. */
export function sentLine({ by, at, timeZone }: Sent) {
	const time = new Intl.DateTimeFormat("en", {
		dateStyle: "full",
		timeStyle: "short",
		hourCycle: "h23",
		timeZone,
	}).format(at);
	return `[${by}, ${time}]`;
}
