import type { BeautifulMentionComponentProps } from "lexical-beautiful-mentions";
import { useContext } from "react";
import { EntityBadge, EntityChip } from "#/components/entities/entity-badge";
import { entityKindSchema } from "#/lib/schemas/entity";
import type { RichTextMention } from "#/lib/schemas/rich-text";
import { LocalMentionsContext } from "./local-mentions";

type MentionProps = Pick<RichTextMention, "value" | "data">;

/** A mention in formatted text. One of a kind we don't know is only its name. */
export function Mention({ value, data }: MentionProps) {
	const local = useContext(LocalMentionsContext);
	const { data: kind } = entityKindSchema.safeParse(data.kind);
	if (!kind) return local?.show(data) ?? value;
	return <EntityBadge kind={kind} id={data.id} name={value} />;
}

/** The same in the editor, where a click only places the cursor. */
export function EditedMention({
	value,
	data,
}: BeautifulMentionComponentProps<Partial<MentionProps["data"]>>) {
	const local = useContext(LocalMentionsContext);
	const { data: kind } = entityKindSchema.safeParse(data?.kind);
	if (!data?.kind || !data.id) return value;
	if (!kind) {
		return local?.show({ kind: data.kind, id: data.id }, true) ?? value;
	}
	return <EntityChip kind={kind} id={data.id} name={value} />;
}
