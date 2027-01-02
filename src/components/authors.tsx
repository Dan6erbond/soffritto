import { ChatBadge } from "#/components/chat/chat-badge";
import { RelativeTime } from "#/components/relative-time";
import { Section } from "#/components/section";
import { UserAvatar } from "#/components/user-avatar";
import type { Author, Authors } from "#/lib/schemas/common/authors";
import { m } from "#/paraglide/messages";

/** One person who did something, and when. */
export function AuthorLine({ author: { by, at, chatId } }: { author: Author }) {
	return (
		<div className="flex flex-wrap items-center gap-2 text-sm">
			<UserAvatar username={by.username} size="sm" />
			<span className="wrap-anywhere">{by.username}</span>
			<RelativeTime moment={at} />
			{chatId && <ChatBadge chatId={chatId} />}
		</div>
	);
}

/** Who created a record and who last changed it, at the end of its view. */
export function AuthorSections({ record }: { record: Authors }) {
	return (
		<>
			<Section title={m.record_created()}>
				<AuthorLine author={record.created} />
			</Section>
			<Section title={m.record_updated()}>
				<AuthorLine author={record.updated} />
			</Section>
		</>
	);
}
