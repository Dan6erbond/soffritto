import { Fragment } from "react";
import { EntityBadge } from "#/components/entities/entity-badge";
import { splitMentions } from "#/lib/mentions";

/** What a person wrote, as they typed it, with a badge for each record. */
export const MentionedText = ({ text }: { text: string }) =>
	splitMentions(text).map((part, index) => (
		// biome-ignore lint/suspicious/noArrayIndexKey: a sent message never changes.
		<Fragment key={index}>
			{typeof part === "string" ? part : <EntityBadge {...part} />}
		</Fragment>
	));
