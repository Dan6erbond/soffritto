import { useNavigate, useSearch } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { lazy, Suspense, useRef } from "react";
import { IconTooltip } from "#/components/icon-tooltip";
import { buttonVariants } from "#/components/ui/button";
import {
	Sheet,
	SheetContent,
	SheetHeader,
	SheetTitle,
} from "#/components/ui/sheet";
import { Spinner } from "#/components/ui/spinner";
import { useRouteDrawer } from "#/hooks/use-route-drawer";
import { isPhotoType, type ShownFile } from "#/lib/schemas/file";
import { m } from "#/paraglide/messages";

// Large, and works only in a browser.
const PdfPages = lazy(() => import("./pdf-pages"));

/** Shows the one of these files that the address names as `fileId`. */
export function FileViewer({ files }: { files: ShownFile[] }) {
	const { fileId } = useSearch({ strict: false });
	const navigate = useNavigate();
	const file = files.find(({ _id }) => _id === fileId);
	if (!file) return null;
	return (
		<FileDrawer
			key={file._id}
			file={file}
			leave={() =>
				navigate({
					to: ".",
					search: (search) => ({ ...search, fileId: undefined }),
					resetScroll: false,
				})
			}
		/>
	);
}

/** A photo or a PDF in a drawer of its own, whatever record it belongs to. */
function FileDrawer({
	file: { name, url, contentType },
	leave,
}: {
	file: ShownFile;
	leave: () => void;
}) {
	const popup = useRef<HTMLDivElement>(null);
	return (
		<Sheet {...useRouteDrawer(leave)}>
			<SheetContent
				ref={popup}
				initialFocus={popup}
				className="gap-0 outline-none data-[side=right]:w-full data-[side=right]:sm:max-w-4xl"
			>
				<SheetHeader className="flex-row items-center gap-2 border-b pr-12">
					<SheetTitle className="min-w-0 flex-1 truncate">{name}</SheetTitle>
					<IconTooltip label={m.file_open_tab()}>
						<a
							href={url}
							target="_blank"
							rel="noopener noreferrer"
							className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
						>
							<ExternalLink />
						</a>
					</IconTooltip>
				</SheetHeader>
				{isPhotoType(contentType) ? (
					<div className="flex min-h-0 flex-1 bg-muted p-4">
						<img
							src={url}
							alt={name}
							className="m-auto max-h-full max-w-full object-contain"
						/>
					</div>
				) : (
					<Suspense fallback={<Spinner className="m-auto" />}>
						<PdfPages url={url} />
					</Suspense>
				)}
			</SheetContent>
		</Sheet>
	);
}
