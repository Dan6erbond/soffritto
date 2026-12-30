import type { BeautifulMentionComponentProps } from "lexical-beautiful-mentions";

/** A mention in formatted text. Features will give it a badge with a preview. */
export function Mention({
	value,
}: Pick<BeautifulMentionComponentProps, "value">) {
	return <span className="font-medium text-primary">{value}</span>;
}
