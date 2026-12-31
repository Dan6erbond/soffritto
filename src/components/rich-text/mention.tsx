import type { BeautifulMentionComponentProps } from "lexical-beautiful-mentions";
import { EntityBadge, EntityChip } from "#/components/entities/entity-badge";
import { entityKindSchema } from "#/lib/schemas/entity";
import type { RichTextMention } from "#/lib/schemas/rich-text";

type MentionProps = Pick<RichTextMention, "value" | "data">;

/** A mention in formatted text. One of a kind we don't know is only its name. */
export function Mention({ value, data }: MentionProps) {
	const { data: kind } = entityKindSchema.safeParse(data.kind);
	if (!kind) return value;
	return <EntityBadge kind={kind} id={data.id} name={value} />;
}

/** The same in the editor, where a click only places the cursor. */
export function EditedMention({
	value,
	data,
}: BeautifulMentionComponentProps<Partial<MentionProps["data"]>>) {
	const { data: kind } = entityKindSchema.safeParse(data?.kind);
	if (!kind || !data?.id) return value;
	return <EntityChip kind={kind} id={data.id} name={value} />;
}
