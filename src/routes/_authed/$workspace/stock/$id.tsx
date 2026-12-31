import { createFileRoute, notFound } from "@tanstack/react-router";
import { parseISO } from "date-fns";
import { Photo } from "#/components/photo";
import { RouteDrawer } from "#/components/route-drawer";
import { Section } from "#/components/section";
import { Preparations } from "#/components/stock/preparations";
import { Button } from "#/components/ui/button";
import { ValueList } from "#/components/value-list";
import { useFormatDate } from "#/hooks/use-format-date";
import { useSave } from "#/hooks/use-save";
import { stockItemQuery, useStockItem } from "#/hooks/use-stock";
import { useWorkspace } from "#/hooks/use-workspace";
import { formatNumber } from "#/lib/format-number";
import { behindDrawer, stockLink } from "#/lib/links";
import { placeName } from "#/lib/stock-labels";
import { m } from "#/paraglide/messages";
import { api } from "#convex/api";

export const Route = createFileRoute("/_authed/$workspace/stock/$id")({
	loader: async ({ context, params }) => {
		const item = await context.queryClient.ensureQueryData(
			stockItemQuery(context.workspace, params.id),
		);
		if (!item) throw notFound();
		return { crumb: item.product.name };
	},
	component: StockItem,
});

const shares = [0.75, 0.5, 0.25];

function StockItem() {
	const workspace = useWorkspace();
	const { _id: workspaceId } = workspace;
	const navigate = Route.useNavigate();
	const item = useStockItem(Route.useParams().id);
	const format = useFormatDate();
	const day = (value: string) => format(parseISO(value).getTime());
	const percent = (share: number) => formatNumber(share, { style: "percent" });
	const update = useSave(api.stock.update, { saved: m.saved });
	const finish = useSave(api.stock.setFinished, { saved: m.saved });
	const isFinished = item.finishedAt !== undefined;
	const { product, place, left } = item;

	return (
		<RouteDrawer
			title={product.name}
			leave={() =>
				navigate({ ...stockLink(workspace), ...behindDrawer, replace: true })
			}
		>
			{product.preparations.length > 0 && (
				<Section title={m.preparation_title()}>
					<Preparations preparations={product.preparations} />
				</Section>
			)}
			<Photo url={product.photoUrl} className="max-h-64 w-full" />
			<ValueList
				values={[
					{ label: m.stock_place(), value: placeName(place) },
					{ label: m.stock_stored_on(), value: day(item.storedOn) },
					...(product.brand
						? [{ label: m.product_brand(), value: product.brand }]
						: []),
					...(item.containerNote
						? [{ label: m.stock_container(), value: item.containerNote }]
						: []),
					...(item.bestBefore
						? [{ label: m.stock_best_before(), value: day(item.bestBefore) }]
						: []),
					...(item.openedOn
						? [{ label: m.stock_opened_on(), value: day(item.openedOn) }]
						: []),
				]}
			/>
			{!isFinished && (
				<Section title={m.stock_left()}>
					<div className="flex flex-wrap gap-2">
						{shares.map((share) => {
							const isPicked =
								!!left && "share" in left && left.share === share;
							return (
								<Button
									key={share}
									variant={isPicked ? "default" : "outline"}
									aria-pressed={isPicked}
									onClick={() =>
										update.mutate({
											workspaceId,
											stockItemId: item._id,
											left: isPicked ? null : { share },
										})
									}
								>
									{percent(share)}
								</Button>
							);
						})}
					</div>
				</Section>
			)}
			<Button
				className="mt-auto"
				variant={isFinished ? "outline" : "default"}
				onClick={() =>
					finish.mutate({
						workspaceId,
						stockItemId: item._id,
						isFinished: !isFinished,
					})
				}
			>
				{isFinished ? m.stock_put_back() : m.stock_finish()}
			</Button>
		</RouteDrawer>
	);
}
