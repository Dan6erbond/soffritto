import { FileText, ImageIcon, TriangleAlert, X } from "lucide-react";
import { IconTooltip } from "#/components/icon-tooltip";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Spinner } from "#/components/ui/spinner";
import type { Attachment } from "#/hooks/use-attachments";
import type { ListedMessage } from "#/lib/schemas/chat";
import { type AttachmentType, PDF } from "#/lib/schemas/file";
import { m } from "#/paraglide/messages";

/** The files that go with the message being written. */
export function Attachments({
	attachments,
	readable,
	onRemove,
}: {
	attachments: Attachment[];
	/** What the picked model can read. */
	readable: readonly AttachmentType[];
	onRemove: (key: string) => void;
}) {
	const unreadable = attachments.filter(({ type }) => !readable.includes(type));
	return (
		<div className="flex w-full flex-col gap-2">
			<ul aria-label={m.chat_files()} className="flex flex-wrap gap-2">
				{attachments.map(({ key, name, type, storageId }) => (
					<li key={key} className="flex max-w-full items-center">
						<Badge variant="secondary" className="h-7 max-w-56 gap-1.5 pr-0.5">
							{!storageId ? (
								<Spinner aria-label={m.photo_progress()} />
							) : type === PDF ? (
								<FileText aria-hidden />
							) : (
								<ImageIcon aria-hidden />
							)}
							<span className="truncate">{name}</span>
							<IconTooltip label={m.chat_file_remove({ name })}>
								<Button
									variant="ghost"
									size="icon-xs"
									onClick={() => onRemove(key)}
								>
									<X />
								</Button>
							</IconTooltip>
						</Badge>
					</li>
				))}
			</ul>
			{unreadable.length > 0 && (
				<output className="flex gap-1.5 text-xs font-normal">
					<TriangleAlert aria-hidden className="size-4 shrink-0" />
					{m.chat_file_unreadable({
						names: unreadable.map(({ name }) => name).join(", "),
					})}
				</output>
			)}
		</div>
	);
}

/** The files of a sent message. */
export const SentFiles = ({
	files,
}: {
	files: NonNullable<ListedMessage["files"]>;
}) => (
	<ul
		aria-label={m.chat_files()}
		className="flex flex-wrap justify-end gap-2 px-3"
	>
		{files.map(({ _id, url, name, contentType }) => (
			<li key={_id} className="max-w-full">
				<a
					href={url}
					target="_blank"
					rel="noopener noreferrer"
					className="block rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
				>
					{contentType === PDF || !url ? (
						<Badge variant="secondary" className="h-7 max-w-56">
							<FileText aria-hidden />
							<span className="truncate">{name}</span>
						</Badge>
					) : (
						<img
							src={url}
							alt={name}
							loading="lazy"
							className="size-24 rounded-lg bg-muted object-cover"
						/>
					)}
				</a>
			</li>
		))}
	</ul>
);
