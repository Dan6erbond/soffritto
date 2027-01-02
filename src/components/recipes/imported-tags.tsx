import { useSelector } from "@tanstack/react-form";
import { Plus } from "lucide-react";
import { useId } from "react";
import { withForm } from "#/components/form/use-app-form";
import { Button } from "#/components/ui/button";
import { foldText } from "#/lib/fold-text";
import { m } from "#/paraglide/messages";
import { recipeInput } from "./empty-recipe";

/** The tags of an imported recipe that it didn't get by itself, to pick from. */
export const ImportedTags = withForm({
	defaultValues: recipeInput,
	props: { suggested: [] as string[] },
	render: function Render({ form, suggested }) {
		const title = useId();
		const picked = useSelector(form.store, ({ values }) => values.tags);
		const names = new Set(picked.map(foldText));
		const offered = suggested.filter((name) => !names.has(foldText(name)));
		if (offered.length === 0) return null;

		return (
			<div className="flex flex-col gap-3 border-t pt-4 text-sm">
				<p id={title} className="font-medium">
					{m.recipe_import_tags()}
				</p>
				<ul aria-labelledby={title} className="flex flex-wrap gap-2">
					{offered.map((name) => (
						<li key={name} className="max-w-full">
							<Button
								variant="outline"
								size="sm"
								className="max-w-full"
								onClick={() =>
									form.setFieldValue("tags", (tags) => [...tags, name])
								}
							>
								<Plus aria-hidden />
								<span className="truncate">{name}</span>
							</Button>
						</li>
					))}
				</ul>
				<p className="text-muted-foreground">{m.recipe_import_tags_hint()}</p>
			</div>
		);
	},
});
