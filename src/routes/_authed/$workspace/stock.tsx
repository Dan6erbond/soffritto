import { convexQuery } from "@convex-dev/react-query";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { parseISO } from "date-fns";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useDebounceValue } from "usehooks-ts";
import { LinkCard, StretchedLink } from "#/components/lists/stretched-link";
import { Page } from "#/components/page";
import { Photo } from "#/components/photo";
import { RelativeTime } from "#/components/relative-time";
import { Button, buttonVariants } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { placesQuery, usePlaces } from "#/hooks/use-stock";
import { useWorkspace } from "#/hooks/use-workspace";
import { behindDrawer, newStockLink, stockItemLink } from "#/lib/links";
import type { ShownPlace } from "#/lib/schemas/stock";
import { placeName } from "#/lib/stock-labels";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

export const Route = createFileRoute("/_authed/$workspace/stock")({
	loader: async ({ context }) => {
		await context.queryClient.ensureQueryData(placesQuery(context.workspace));
		return { crumb: m.stock_title() };
	},
	component: Stock,
});

function Stock() {
	const workspace = useWorkspace();
	const places = usePlaces();
	const [typed, setTyped] = useState("");
	const [search] = useDebounceValue(typed, 300);
	const [placeId, setPlaceId] = useState<ShownPlace["_id"]>();
	const { data: items } = useQuery(
		convexQuery(api.stock.list, {
			workspaceId: workspace._id,
			search,
			placeId,
		}),
	);

	return (
		<Page
			title={m.stock_title()}
			actions={
				<Link
					{...newStockLink(workspace)}
					{...behindDrawer}
					className={buttonVariants()}
				>
					<Plus />
					{m.stock_add()}
				</Link>
			}
		>
			<Input
				type="search"
				aria-label={m.stock_search()}
				placeholder={m.stock_search()}
				maxLength={200}
				value={typed}
				onChange={(event) => setTyped(event.target.value)}
			/>
			<div className="flex flex-wrap gap-2">
				{places.map((place) => (
					<Button
						key={place._id}
						variant={place._id === placeId ? "default" : "outline"}
						aria-pressed={place._id === placeId}
						onClick={() =>
							setPlaceId(place._id === placeId ? undefined : place._id)
						}
					>
						{placeName(place)}
					</Button>
				))}
			</div>
			{items?.length === 0 && (
				<p className="text-muted-foreground">{m.stock_empty()}</p>
			)}
			<ul className="flex flex-col gap-3">
				{items?.map((item) => (
					<li key={item._id}>
						<LinkCard className="flex-row items-center gap-4 p-4">
							<Photo url={item.product.photoUrl} className="size-16" />
							<div className="flex min-w-0 flex-col">
								<StretchedLink
									{...stockItemLink(workspace, item)}
									{...behindDrawer}
									className="font-medium wrap-anywhere"
								>
									{item.product.name}
								</StretchedLink>
								<span className="text-sm text-muted-foreground">
									{[
										item.product.brand,
										placeName(item.place),
										item.containerNote,
									]
										.filter(Boolean)
										.join(" · ")}
								</span>
								<span className="text-sm">
									<RelativeTime moment={parseISO(item.storedOn).getTime()} />
								</span>
							</div>
						</LinkCard>
					</li>
				))}
			</ul>
			<Outlet />
		</Page>
	);
}
