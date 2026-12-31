import { CookingPot } from "lucide-react";
import { LinkCard, StretchedLink } from "#/components/lists/stretched-link";
import { Photo } from "#/components/photo";
import { CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { useLocalized } from "#/hooks/use-localized";
import { useWorkspace } from "#/hooks/use-workspace";
import { recipeLink } from "#/lib/links";
import type { RecipeRow } from "#/lib/schemas/recipe";
import { RecipeFacts } from "./recipe-facts";

export function RecipeCard({ recipe }: { recipe: RecipeRow }) {
	const workspace = useWorkspace();
	const title = useLocalized()(recipe.title);

	return (
		<LinkCard size="sm" className="h-full pt-0">
			{recipe.photoUrl ? (
				<Photo
					url={recipe.photoUrl}
					className="aspect-video w-full rounded-b-none"
				/>
			) : (
				<div className="flex aspect-video items-center justify-center bg-muted">
					<CookingPot
						aria-hidden
						className="size-10 text-muted-foreground/50"
					/>
				</div>
			)}
			<CardHeader>
				<CardTitle className="wrap-anywhere" lang={title?.language}>
					<StretchedLink {...recipeLink(workspace, recipe)}>
						{title?.value}
					</StretchedLink>
				</CardTitle>
			</CardHeader>
			<CardContent className="empty:hidden">
				<RecipeFacts recipe={recipe} />
			</CardContent>
		</LinkCard>
	);
}
