import type { Sent } from "#/lib/schemas/chat";

/**
 * What the AI always knows. Only what stays the same between two messages, because a
 * provider charges less for a beginning that it has read before.
 */
export const contextBlock = ({
	workspace,
	members,
}: {
	workspace: string;
	members: string[];
}) => `Workspace: ${workspace}
Members: ${members.join(", ")}`;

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
