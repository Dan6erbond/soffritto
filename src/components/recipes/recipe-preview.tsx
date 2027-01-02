import { Photo } from "#/components/photo";
import { useRecipePreview } from "#/hooks/use-recipe";
import { RecipeFacts } from "./recipe-facts";

/** The preview of a recipe's badge. */
export function RecipePreview({ id }: { id: string }) {
	const recipe = useRecipePreview(id);
	if (!recipe) return null;
	return (
		<>
			<Photo url={recipe.photoUrl} className="aspect-video w-full" />
			<RecipeFacts recipe={recipe} />
		</>
	);
}
