import { MappedIcon } from "#/components/choices/mapped-icon";
import { LinkCard, StretchedLink } from "#/components/lists/stretched-link";
import { Photo } from "#/components/photo";
import {
	CardAction,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { useLocalized } from "#/hooks/use-localized";
import { useWorkspace } from "#/hooks/use-workspace";
import { foodCategoryIcons, foodCategoryLabels } from "#/lib/food-categories";
import { behindDrawer, ingredientLink } from "#/lib/links";
import type { IngredientRow } from "#/lib/schemas/ingredient";
import { ArchivedBadge } from "./archived-badge";

export function IngredientCard({ ingredient }: { ingredient: IngredientRow }) {
	const { category, archivedAt, photoUrl } = ingredient;
	const workspace = useWorkspace();
	const name = useLocalized()(ingredient.name);

	return (
		<LinkCard size="sm" className="h-full">
			<CardHeader>
				<CardTitle className="wrap-anywhere" lang={name?.language}>
					<StretchedLink
						{...ingredientLink(workspace, ingredient)}
						{...behindDrawer}
					>
						{name?.value}
					</StretchedLink>
				</CardTitle>
				<CardDescription className="flex flex-wrap items-center gap-2">
					{foodCategoryLabels[category]()}
					{archivedAt && <ArchivedBadge />}
				</CardDescription>
				<CardAction>
					{photoUrl ? (
						<Photo url={photoUrl} className="size-12" />
					) : (
						<MappedIcon
							icons={foodCategoryIcons}
							value={category}
							className="size-5 text-primary"
						/>
					)}
				</CardAction>
			</CardHeader>
		</LinkCard>
	);
}
