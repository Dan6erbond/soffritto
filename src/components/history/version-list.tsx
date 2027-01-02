import type { LinkProps } from "@tanstack/react-router";
import { AuthorLine } from "#/components/authors";
import { LoadMore } from "#/components/lists/list-view";
import { StretchedLink } from "#/components/lists/stretched-link";
import type { usePaginatedList } from "#/hooks/use-paginated-list";
import type { Version } from "#/lib/schemas/history";
import { m } from "#/paraglide/messages";
import { versionTitle } from "./version-title";

/** The versions of any record, newest first. Each one opens through its link. */
export function VersionList({
	list,
	fields,
	linkTo,
}: {
	list: Pick<
		ReturnType<typeof usePaginatedList>,
		"isDone" | "canLoadMore" | "loadMore"
	> & { rows: Version[] };
	fields: Parameters<typeof versionTitle>[1];
	linkTo: (version: Version) => LinkProps;
}) {
	if (list.rows.length === 0 && list.isDone) {
		return (
			<p className="p-3 text-sm text-muted-foreground">{m.versions_none()}</p>
		);
	}
	return (
		<>
			<ol aria-label={m.version_list()} className="flex flex-col gap-1">
				{list.rows.map((version) => (
					<li
						key={version.id}
						className="relative flex flex-col gap-1.5 rounded-lg p-3 hover:bg-muted/50 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring has-[a[aria-current]]:bg-muted"
					>
						<StretchedLink
							{...linkTo(version)}
							className="text-sm font-medium wrap-anywhere"
						>
							{versionTitle(version, fields)}
						</StretchedLink>
						<AuthorLine author={version.author} />
					</li>
				))}
			</ol>
			{!list.isDone && <LoadMore list={list} />}
		</>
	);
}
