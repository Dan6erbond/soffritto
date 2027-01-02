import { cn } from "cn";
import { FileText } from "lucide-react";
import { isPhotoType, type ShownFile } from "#/lib/schemas/file";
import { Photo } from "./photo";

/** A small picture of a file, next to its name. */
export const FileThumbnail = ({
	file: { contentType, url },
	className,
}: {
	file: Partial<Pick<ShownFile, "url">> & { contentType: string };
	className?: string;
}) =>
	url && isPhotoType(contentType) ? (
		<Photo url={url} className={cn("size-12 shrink-0", className)} />
	) : (
		<span
			className={cn(
				"flex size-12 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground",
				className,
			)}
		>
			<FileText aria-hidden className="size-5" />
		</span>
	);
