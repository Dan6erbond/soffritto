import type { LucideIcon } from "lucide-react";
import { createContext, type ReactNode } from "react";

interface LocalMention {
	kind: string;
	id: string;
}

/**
 * What a text can mention besides records: something in the record that the text is a part
 * of, such as an ingredient of the recipe. Whatever shows or edits that record provides it.
 * Everywhere else, such a mention is only its name.
 */
export interface LocalMentions {
	/** Undefined if it isn't there any more. */
	show: (mention: LocalMention, isEdited?: boolean) => ReactNode;
	icon: LucideIcon;
	/** For the menu of the editor, above the records. */
	offer?: (text: string) => (LocalMention & {
		value: string;
		/** The id of a record that the menu doesn't have to offer again. */
		record?: string;
	})[];
	/** Gets the id of any mention that someone picked. */
	onPick?: (id: string) => void;
}

export const LocalMentionsContext = createContext<LocalMentions | undefined>(
	undefined,
);
