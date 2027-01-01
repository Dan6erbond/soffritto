import { Link } from "@tanstack/react-router";
import { FileThumbnail } from "#/components/file-thumbnail";
import type { ShownFile } from "#/lib/schemas/file";
import { FileViewer } from "./file-viewer";

const card =
	"flex items-center gap-3 rounded-lg border p-2 pr-3 text-sm hover:bg-accent";

/**
 * The files of a record, each with its picture and name. With `opensHere`, they open in a
 * drawer, whose file is in the address as `fileId`. Only one list of a page can do that,
 * and its route has to allow `fileId` in its search. The others open a new tab.
 */
export function FileList({
	files,
	opensHere = false,
}: {
	files: ShownFile[];
	opensHere?: boolean;
}) {
	return (
		<>
			<ul className="flex flex-wrap gap-2">
				{files.map((file) => {
					const content = (
						<>
							<FileThumbnail file={file} />
							<span className="min-w-0 wrap-anywhere">{file.name}</span>
						</>
					);
					return (
						<li key={file._id} className="max-w-full">
							{opensHere ? (
								<Link
									to="."
									search={(search) => ({ ...search, fileId: file._id })}
									resetScroll={false}
									className={card}
								>
									{content}
								</Link>
							) : (
								<a
									href={file.url}
									target="_blank"
									rel="noopener noreferrer"
									className={card}
								>
									{content}
								</a>
							)}
						</li>
					);
				})}
			</ul>
			{opensHere && <FileViewer files={files} />}
		</>
	);
}
