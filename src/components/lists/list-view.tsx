import { cn } from "cn";
import { SearchX } from "lucide-react";
import { type ReactNode, useEffect } from "react";
import { useIntersectionObserver } from "usehooks-ts";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "#/components/ui/empty";
import { Skeleton } from "#/components/ui/skeleton";
import { Spinner } from "#/components/ui/spinner";
import type { List } from "#/hooks/use-list";
import { m } from "#/paraglide/messages";

const grid =
	"grid grid-cols-[repeat(auto-fill,minmax(min(16rem,100%),1fr))] gap-4";

interface ListProps<TRow> {
	list: List<TRow>;
	/** Shown when there is nothing at all, for example with a button to add something. */
	empty: ReactNode;
}

interface ListViewProps<TRow> extends ListProps<TRow> {
	children: (row: TRow) => ReactNode;
}

/** The rows of `useList` as cards. Loads more when the end comes into view. */
export function ListView<TRow extends { _id: string }>({
	children,
	...props
}: ListViewProps<TRow>) {
	const { rows, isRefreshing } = props.list;
	return (
		<ListFrame {...props}>
			<ul
				className={cn(grid, "transition-opacity", isRefreshing && "opacity-60")}
			>
				{rows.map((row) => (
					<li key={row._id}>{children(row)}</li>
				))}
			</ul>
		</ListFrame>
	);
}

/** What cards and tables share: the empty states, and loading more. */
export function ListFrame<TRow>({
	list,
	empty,
	children,
}: ListProps<TRow> & { children: ReactNode }) {
	if (list.rows.length === 0 && list.isDone) {
		return list.isFiltered ? <NothingFound /> : empty;
	}
	return (
		<div aria-busy={list.isRefreshing}>
			{children}
			{!list.isDone && <LoadMore list={list} />}
		</div>
	);
}

/** Goes to the end of a list, and loads the next page when it comes into view. */
/** Loads the next page when it comes into view. */
export function LoadMore({
	list: { canLoadMore, loadMore },
}: {
	list: Pick<List<unknown>, "canLoadMore" | "loadMore">;
}) {
	const { ref, isIntersecting } = useIntersectionObserver({
		rootMargin: "400px",
	});
	// Runs again after each page, because a page can be too short to push the end out
	// of view, or even empty.
	useEffect(() => {
		if (isIntersecting && canLoadMore) loadMore();
	}, [isIntersecting, canLoadMore, loadMore]);

	return (
		<div ref={ref} className="flex justify-center p-6">
			<Spinner aria-label={m.list_loading()} />
		</div>
	);
}

function NothingFound() {
	return (
		<Empty>
			<EmptyHeader>
				<EmptyMedia variant="icon">
					<SearchX />
				</EmptyMedia>
				<EmptyTitle>{m.list_nothing_found()}</EmptyTitle>
				<EmptyDescription>{m.list_nothing_found_hint()}</EmptyDescription>
			</EmptyHeader>
		</Empty>
	);
}

/** For the `pendingComponent` of a route with a list. */
export function ListSkeleton() {
	return (
		<output aria-label={m.list_loading()} className={grid}>
			{["a", "b", "c", "d", "e", "f"].map((key) => (
				<Skeleton key={key} className="h-40 rounded-xl" />
			))}
		</output>
	);
}
