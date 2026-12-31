import { diffWords } from "diff";
import { useMemo } from "react";
import { languageName } from "#/lib/language-name";
import {
	type Language,
	type Localized,
	languageSchema,
} from "#/lib/schemas/common/localized";
import { richTextToPlain } from "#/lib/schemas/rich-text";
import { m } from "#/paraglide/messages";
import { Added, Removed } from "./marks";

function Words({
	before,
	after,
	language,
}: {
	before: string;
	after: string;
	language: Language;
}) {
	const parts = useMemo(() => diffWords(before, after), [before, after]);
	return (
		<p lang={language} className="whitespace-pre-line wrap-anywhere">
			{parts.map(({ value, added, removed }, index) => {
				const Mark = added ? Added : removed ? Removed : "span";
				// biome-ignore lint/suspicious/noArrayIndexKey: the parts have no ids, and never change places.
				return <Mark key={index}>{value}</Mark>;
			})}
		</p>
	);
}

/** Which words came and went in a localized text, for each language that changed. */
export function WordChanges({
	before = {},
	after = {},
	isRich = false,
}: {
	before: Localized<string> | undefined;
	after: Localized<string> | undefined;
	/** For formatted text. Compares only what it says. */
	isRich?: boolean;
}) {
	const written = languageSchema.options.filter(
		(language) => before[language] ?? after[language],
	);
	const changed = written.filter(
		(language) => before[language] !== after[language],
	);
	const plain = (text: string | undefined) =>
		isRich ? richTextToPlain(text) : (text ?? "");

	return changed.map((language) => {
		const [then, now] = [before[language], after[language]].map(plain);
		return (
			<div key={language} className="flex flex-col gap-0.5">
				{written.length > 1 && (
					<p className="text-xs text-muted-foreground">
						{languageName(language)}
					</p>
				)}
				{then === now ? (
					<p className="text-muted-foreground">{m.change_formatting()}</p>
				) : (
					<Words before={then} after={now} language={language} />
				)}
			</div>
		);
	});
}
